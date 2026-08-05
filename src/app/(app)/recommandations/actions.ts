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

const SchemaContenu = z.object({
  synthese: z
    .string()
    .describe("Le pitch de la reco en deux à quatre phrases."),
  insight: z
    .string()
    .describe("L'insight central qui fonde la recommandation."),
  ideeDirectrice: z
    .string()
    .describe("L'idée directrice / concept qui porte le dispositif."),
  axesStrategiques: z
    .array(z.string())
    .describe("Les grands axes stratégiques retenus."),
  dispositif: z
    .array(
      z.object({
        canal: z.string().describe("Canal ou levier (ex. Instagram, radio…)."),
        role: z.string().describe("Ce que ce canal joue dans le dispositif."),
        actions: z.array(z.string()).describe("Actions concrètes sur ce canal."),
      }),
    )
    .describe("Le dispositif, canal par canal."),
  phases: z
    .array(
      z.object({
        nom: z.string().describe("Nom de la phase (ex. Teasing, Lancement…)."),
        objectif: z.string().describe("Objectif de la phase."),
      }),
    )
    .describe("Le déroulé en phases."),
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

const SYSTEME = `Tu es directeur du conseil et de la stratégie dans une agence de communication ivoirienne (Abidjan). On te demande de bâtir une recommandation stratégique à présenter à un client.

Construis une reco qui tient debout :
- Pars d'un insight vrai et d'une idée directrice mémorable, adaptés au marché ivoirien et ouest-africain.
- Traduis-la en un dispositif concret, canal par canal, avec des actions réalistes.
- Séquence le déroulé en phases claires.
- Reste actionnable et honnête : pas de promesses creuses ni de remplissage.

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
