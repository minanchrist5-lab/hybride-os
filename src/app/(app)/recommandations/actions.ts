"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { claude, MODELE_CLAUDE, IA_CONFIGUREE, messageErreurIA } from "@/lib/claude";
import { genererBudgetEtDevisDepuisReco } from "@/lib/finance/generation";

/**
 * Recommandations : génération assistée d'une recommandation stratégique,
 * de préférence à partir d'un brief déjà qualifié dans Brief Lab.
 *
 * Comme Brief Lab, l'appel part du serveur, rejoue la portée marque, et rend
 * une structure imposée. La reco naît « à valider » : rien n'est présenté au
 * client tant qu'un rôle habilité ne l'a pas validée.
 */

export type EtatRecommandation = { erreur?: string };

/**
 * Forme d'une recommandation.
 *
 * Calquée sur les recommandations réellement produites par l'agence, et non
 * sur une trame générique. Quatre rubriques manquaient et changent la nature
 * du document : l'audit des canaux existants, les personas, les indicateurs
 * et le budget. Une reco sans état des lieux se lit comme une proposition
 * hors sol ; une reco sans KPI ne permet pas de dire, six mois plus tard, si
 * elle a marché.
 */
const SchemaContenu = z.object({
  // ---- 1. Le diagnostic ---------------------------------------------------
  contexte: z
    .string()
    .describe("La situation du client telle qu'elle ressort du brief."),
  objectifs: z
    .array(z.string())
    .describe("Les objectifs poursuivis, formulés de façon vérifiable."),
  cibles: z
    .array(
      z.object({
        nom: z.string().describe("Nom court du segment, ex. « Commerçante de Treichville »."),
        description: z.string().describe("Qui c'est, en une ou deux phrases."),
        attente: z.string().describe("Ce que cette personne attend, concrètement."),
      }),
    )
    .describe("Les cibles incarnées. Deux à quatre : au-delà, elles ne tranchent plus."),
  concurrence: z
    .array(
      z.object({
        nom: z.string().describe("L'acteur comparable."),
        priseDeParole: z.string().describe("Ce qu'il dit et où."),
        faille: z.string().describe("L'espace qu'il laisse libre."),
      }),
    )
    .describe(
      "Liste vide si le contexte fourni ne documente aucun concurrent — ne jamais en inventer.",
    ),
  auditMarque: z
    .array(
      z.object({
        canal: z.string().describe("Canal ou plateforme."),
        etat: z.string().describe("« actif », « absent », « irrégulier »…"),
        correction: z.string().describe("Ce qu'il faut y changer."),
      }),
    )
    .describe("Ce que fait déjà la marque, canal par canal. Un canal absent se dit."),
  enseignements: z
    .array(z.string())
    .describe("Ce que le diagnostic enseigne, et qui fonde la proposition."),

  // ---- 2. La proposition --------------------------------------------------
  synthese: z.string().describe("Le pitch de la reco en deux à quatre phrases."),
  insight: z.string().describe("L'insight central. Il porte sur la cible, pas sur le marché."),
  ideeDirectrice: z.string().describe("L'idée directrice qui porte le dispositif."),
  axesStrategiques: z.array(z.string()).describe("Les grands axes retenus."),
  dispositif: z
    .array(
      z.object({
        canal: z.string().describe("Canal ou levier — digital comme hors digital."),
        role: z.string().describe("Ce que ce canal joue dans le dispositif."),
        actions: z.array(z.string()).describe("Actions concrètes sur ce canal."),
      }),
    )
    .describe("Le dispositif, canal par canal."),
  phases: z
    .array(
      z.object({
        nom: z.string().describe("Nom de la phase, ex. Teasing, Lancement."),
        objectif: z.string().describe("Objectif de la phase."),
        duree: z.string().describe("Durée indicative. Chaîne vide si indéterminée."),
      }),
    )
    .describe("Le déroulé en phases."),

  // ---- 3. Ce qui engage ---------------------------------------------------
  mesure: z
    .array(
      z.object({
        indicateur: z.string().describe("L'indicateur, ex. « Taux d'engagement »."),
        cible: z
          .string()
          .describe(
            "Le niveau visé s'il est justifiable, sinon « à définir avec le client ». Jamais un chiffre inventé pour faire sérieux.",
          ),
        source: z.string().describe("Où se relève la mesure, ex. « Meta Business Suite »."),
      }),
    )
    .describe("Comment on saura, dans six mois, si la recommandation a marché."),
  budgetIndicatif: z
    .array(
      z.object({
        poste: z.string().describe("Poste de dépense, ex. « Production vidéo »."),
        montant: z
          .string()
          .describe("Fourchette en FCFA si le brief permet de l'estimer, sinon « à chiffrer »."),
      }),
    )
    .describe("Structure de budget, pas un devis. Vide si le brief ne dit rien des coûts."),
  pointsAValider: z
    .array(z.string())
    .describe("Ce qui reste à trancher avec le client avant de lancer."),
  prochainEtapes: z
    .array(z.string())
    .describe("Prochaines étapes concrètes pour l'équipe."),
});

const SchemaFormulaire = z.object({
  brandId: z.string().min(1, "Choisissez une marque."),
  titre: z.string().trim().min(1, "Donnez un titre à la recommandation.").max(160),
  briefId: z.string().optional(),
  consignes: z.string().trim().max(4000).optional(),
});

const SYSTEME = `Tu es directeur du conseil et de la stratégie dans une agence de communication ivoirienne (Abidjan). Tu bâtis une recommandation stratégique et créative à présenter à un client.

Une reco d'agence se défend en deux temps, et le premier fonde le second.

1. LE DIAGNOSTIC. Contexte du client, objectifs, cibles décrites comme des personnes, ce que font les concurrents, ce que fait déjà la marque canal par canal, et ce que tout cela enseigne. Sans ce temps-là, l'idée qui suit ressemble à une trouvaille plutôt qu'à une conséquence.

2. LA PROPOSITION. Insight, idée directrice, axes, dispositif, phases, mesure.

Règles :
- N'invente jamais un concurrent, un chiffre d'audience ou un compte de réseau social. Si le contexte fourni n'en dit rien, laisse la liste vide — un diagnostic honnêtement incomplet vaut mieux qu'un diagnostic inventé, parce que le client, lui, connaît son marché.
- L'agence travaille au-delà du digital : TV, radio, presse, affichage, activation terrain, relations presse, points de vente. Un dispositif qui ne parlerait que d'Instagram serait sous-dimensionné.
- Ancre tout dans les réalités ivoiriennes et ouest-africaines : usages, langues, moments de l'année, pouvoir d'achat.
- L'insight porte sur la cible, pas sur le marché. « Les Ivoiriens utilisent de plus en plus le mobile » est un constat ; « on préfère emprunter à un inconnu qu'avouer à ses proches qu'on manque d'argent » est un insight.
- Pas de superlatif sans appui. Pas de remplissage : mieux vaut trois axes solides que six creux.
- Termine par ce qui engage l'agence : indicateurs de succès avec leur source de mesure, structure de budget, et points restant à trancher avec le client. Une reco qu'on ne peut pas évaluer six mois plus tard n'engage personne. Quand un chiffre n'est pas justifiable, écris « à définir avec le client » — un nombre inventé dans une reco finit dans un contrat.

Réponds en français.`;

type AnalyseBrief = {
  synthese?: string;
  objectifs?: string[];
  cible?: string[];
  messagesCles?: string[];
};

export async function genererRecommandation(
  _etat: EtatRecommandation,
  formData: FormData,
): Promise<EtatRecommandation> {
  const acteur = await exigerActeur();

  const analyse = SchemaFormulaire.safeParse({
    brandId: formData.get("brandId"),
    titre: formData.get("titre"),
    briefId: formData.get("briefId") || undefined,
    consignes: formData.get("consignes") || undefined,
  });
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Formulaire invalide." };
  }
  const { brandId, titre, briefId, consignes } = analyse.data;

  if (!peut(acteur, "recommandation.creer", { brandId })) {
    return { erreur: "Vous n'avez pas accès à cette marque." };
  }
  if (!IA_CONFIGUREE) {
    return {
      erreur:
        "L'assistant n'est pas configuré (ANTHROPIC_API_KEY absent). Rien n'a été généré.",
    };
  }

  const marque = await prisma.brand.findFirst({
    where: { id: brandId, organizationId: acteur.organizationId },
    select: { id: true, name: true, client: { select: { sector: true } } },
  });
  if (!marque) return { erreur: "Marque introuvable." };

  // Le brief, s'il est fourni, doit appartenir à la même marque.
  let brief: { texteSource: string; synthese: string | null; analyse: unknown } | null =
    null;
  if (briefId) {
    brief = await prisma.brief.findFirst({
      where: { id: briefId, brandId },
      select: { texteSource: true, synthese: true, analyse: true },
    });
    if (!brief) return { erreur: "Brief introuvable pour cette marque." };
  }

  const contexte: string[] = [
    `Marque : ${marque.name}${
      marque.client?.sector ? ` — secteur : ${marque.client.sector}` : ""
    }.`,
  ];
  if (brief) {
    const a = (brief.analyse ?? {}) as AnalyseBrief;
    contexte.push(`\nBrief qualifié :`);
    if (brief.synthese) contexte.push(`Synthèse : ${brief.synthese}`);
    if (a.objectifs?.length) contexte.push(`Objectifs : ${a.objectifs.join(" ; ")}`);
    if (a.cible?.length) contexte.push(`Cible : ${a.cible.join(" ; ")}`);
    if (a.messagesCles?.length)
      contexte.push(`Messages-clés : ${a.messagesCles.join(" ; ")}`);
    contexte.push(`\nBrief source :\n"""\n${brief.texteSource}\n"""`);
  }
  if (consignes) contexte.push(`\nConsignes de l'équipe : ${consignes}`);

  let contenu;
  try {
    const reponse = await claude().messages.parse({
      model: MODELE_CLAUDE,
      max_tokens: 12000,
      system: SYSTEME,
      output_config: { format: zodOutputFormat(SchemaContenu), effort: "high" },
      messages: [
        {
          role: "user",
          content: `${contexte.join("\n")}\n\nBâtis la recommandation stratégique.`,
        },
      ],
    });
    if (reponse.stop_reason === "refusal" || !reponse.parsed_output) {
      return {
        erreur: "L'assistant n'a pas pu générer la recommandation. Réessayez.",
      };
    }
    contenu = reponse.parsed_output;
  } catch (erreur) {
    console.error("Échec de la génération de recommandation", erreur);
    return { erreur: messageErreurIA(erreur) };
  }

  const reco = await prisma.recommandation.create({
    data: {
      organizationId: acteur.organizationId,
      brandId,
      briefId: briefId ?? null,
      titre,
      consignes: consignes ?? null,
      synthese: contenu.synthese,
      contenu,
      modele: MODELE_CLAUDE,
      genereLe: new Date(),
      statut: "A_VALIDER",
      createdById: acteur.id,
    },
    select: { id: true },
  });

  revalidatePath("/recommandations");
  redirect(`/recommandations/${reco.id}`);
}

export async function validerRecommandation(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const reco = await prisma.recommandation.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: { id: true, brandId: true, titre: true },
  });
  if (!reco || !peut(acteur, "recommandation.valider", { brandId: reco.brandId })) {
    return;
  }

  await prisma.recommandation.update({
    where: { id: reco.id },
    data: { statut: "VALIDEE", valideePar: acteur.id, valideeLe: new Date() },
  });

  // Événement de domaine : c'est lui que guette la règle qui ouvre les
  // tâches de création et de production. La validation reste une décision
  // humaine ; ce qu'elle déclenche ensuite dépend des règles activées.
  await prisma.domainEvent.create({
    data: {
      organizationId: acteur.organizationId,
      type: "recommandation.validee",
      entityType: "Recommandation",
      entityId: reco.id,
      brandId: reco.brandId,
      actorType: "USER",
      actorId: acteur.id,
      payload: { titre: reco.titre },
    },
  });

  // Une reco validée engage l'agence : on ouvre aussitôt le budget et un
  // devis brouillon, pré-remplis depuis le dispositif. C'est un plus, pas une
  // condition — si la génération échoue (droit manquant, contenu vide), la
  // validation reste acquise et l'équipe chiffrera à la main.
  try {
    await genererBudgetEtDevisDepuisReco(acteur, reco.id);
  } catch (erreur) {
    console.error("Génération budget/devis depuis reco échouée", erreur);
  }

  revalidatePath(`/recommandations/${reco.id}`);
}

export async function supprimerRecommandation(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const reco = await prisma.recommandation.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: { id: true, brandId: true },
  });
  if (!reco || !peut(acteur, "recommandation.creer", { brandId: reco.brandId })) {
    return;
  }

  await prisma.recommandation.delete({ where: { id: reco.id } });
  revalidatePath("/recommandations");
  redirect("/recommandations");
}
