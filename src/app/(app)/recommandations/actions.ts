"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { claude, MODELE_CLAUDE, IA_CONFIGUREE, messageErreurIA } from "@/lib/claude";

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
 * Forme d'une recommandation, calquée sur celles que l'agence produit
 * réellement (ADVANS 2026 comme référence).
 *
 * L'ancien schéma passait directement à l'idée. Or une reco d'agence
 * consacre sa première moitié au diagnostic — contexte, cibles, ce que font
 * les concurrents, ce que fait déjà la marque — et c'est ce qui la rend
 * défendable devant un client : l'idée arrive comme une conséquence, pas
 * comme une trouvaille.
 */
const SchemaContenu = z.object({
  // ---- Diagnostic ------------------------------------------------------
  contexte: z
    .string()
    .describe(
      "La situation du client cette année : ambitions, enjeux, contraintes. Trois à six phrases.",
    ),
  objectifs: z
    .array(z.string())
    .describe(
      "Objectifs de communication attendus, formulés à l'infinitif et vérifiables. Ex. « Accroître la notoriété », « Générer une hausse des demandes de crédit ».",
    ),
  cibles: z
    .array(
      z.object({
        nom: z.string().describe("Nom court du segment. Ex. « Entrepreneurs TPE »."),
        description: z
          .string()
          .describe("Qui ils sont, concrètement, dans le contexte local."),
        attente: z
          .string()
          .describe("Ce que ce segment attend de la marque, en une phrase."),
      }),
    )
    .describe("Les segments visés, décrits comme des personnes, pas comme des tranches d'âge."),
  concurrence: z
    .array(
      z.object({
        nom: z.string().describe("Nom du concurrent."),
        priseDeParole: z
          .string()
          .describe("Comment il s'exprime aujourd'hui : ton, sujets, promesse."),
        faille: z
          .string()
          .describe("Ce qu'il ne couvre pas, et que la marque peut occuper."),
      }),
    )
    .describe(
      "Ce que font les concurrents. Ne cite que ceux dont tu as connaissance ; liste vide si le contexte n'en fournit aucun — n'invente jamais un concurrent.",
    ),
  auditMarque: z
    .array(
      z.object({
        canal: z.string().describe("Plateforme ou canal. Ex. « LinkedIn », « TikTok »."),
        etat: z
          .string()
          .describe("État constaté : actif, absent, irrégulier — et ce qui s'y publie."),
        correction: z
          .string()
          .describe("Ce qu'il faut y corriger."),
      }),
    )
    .describe(
      "Ce que fait déjà la marque, canal par canal. Liste vide si le brief ne dit rien de sa présence actuelle — ne suppose pas un compte qui n'a pas été mentionné.",
    ),
  enseignements: z
    .array(z.string())
    .describe(
      "Ce que le diagnostic apprend : forces sur lesquelles s'appuyer et angles morts à corriger. C'est ce qui justifie la proposition qui suit.",
    ),

  // ---- Proposition -----------------------------------------------------
  synthese: z.string().describe("Le pitch de la reco en deux à quatre phrases."),
  insight: z
    .string()
    .describe("L'insight central — une vérité sur la cible, pas un constat de marché."),
  ideeDirectrice: z
    .string()
    .describe("L'idée directrice qui porte le dispositif, mémorable et courte."),
  axesStrategiques: z.array(z.string()).describe("Les grands axes retenus."),
  dispositif: z
    .array(
      z.object({
        canal: z
          .string()
          .describe(
            "Levier. L'agence travaille aussi hors ligne : TV, radio, presse, affichage, activation terrain, relations presse, points de vente — pas uniquement les réseaux sociaux.",
          ),
        role: z.string().describe("Ce que ce levier joue dans le dispositif."),
        actions: z.array(z.string()).describe("Actions concrètes sur ce levier."),
      }),
    )
    .describe("Le dispositif, levier par levier."),
  phases: z
    .array(
      z.object({
        nom: z.string().describe("Nom de la phase. Ex. Teasing, Lancement, Prolongation."),
        objectif: z.string().describe("Objectif de la phase."),
      }),
    )
    .describe("Le déroulé en phases."),
  mesure: z
    .array(z.string())
    .describe(
      "Comment on saura que ça a marché : indicateurs rattachés aux objectifs énoncés plus haut.",
    ),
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
