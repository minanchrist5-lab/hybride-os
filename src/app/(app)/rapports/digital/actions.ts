"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { exigerActeur } from "@/lib/auth/session";
import { peut, peutVoirMarque } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { claude, MODELE_CLAUDE, IA_CONFIGUREE, messageErreurIA } from "@/lib/claude";
import { agregerMois, type Chiffres } from "@/lib/rapport/agregation";

/**
 * Rapport digital mensuel.
 *
 * Deux natures de contenu, traitées différemment parce qu'elles n'engagent
 * pas de la même façon :
 *
 *  - **Les chiffres** sont agrégés sans assistant et figés à la génération.
 *    Ils ne se modifient pas à la main. Un bilan dont on pourrait retoucher
 *    les résultats ne vaudrait rien devant un client.
 *  - **Le commentaire** est proposé par l'assistant et entièrement
 *    réécrivable. C'est le community manager qui signe l'analyse, pas la
 *    machine.
 */

export type EtatRapport = { erreur?: string; succes?: string };

const SchemaCommentaire = z.object({
  synthese: z
    .string()
    .describe(
      "Le mois en trois à cinq phrases, pour un client non spécialiste. Pas de jargon, pas de superlatifs creux.",
    ),
  faitsMarquants: z
    .array(z.string())
    .describe(
      "Ce qui s'est réellement passé ce mois-ci, lu dans les chiffres fournis. Trois à cinq points.",
    ),
  recommandations: z
    .array(z.string())
    .describe(
      "Ce qu'il faut faire le mois prochain, découlant des chiffres. Concret et actionnable.",
    ),
});

const SYSTEME = `Tu rédiges le commentaire d'un bilan mensuel de réseaux sociaux, pour une agence de communication ivoirienne qui le présentera à son client.

Règles absolues :
- N'invente aucun chiffre. Tu ne disposes que de ceux qui te sont fournis ; n'en déduis pas d'autres.
- Ne compare pas à un mois précédent : tu n'as pas ces données.
- Si le bilan signale des lacunes (publications non mesurées, budget inconnu), dis-le franchement dans la synthèse plutôt que de commenter comme si tout était mesuré.
- Pas de superlatifs sans appui chiffré. « Une belle performance » ne veut rien dire ; « 8,6 % d'engagement sur la portée » se vérifie.
- Écris pour un client qui n'est pas spécialiste : explique ce qu'un taux signifie quand c'est utile.

Réponds en français.`;

/** Chiffres mis en français lisible, pour le prompt. */
function resumerPourAssistant(c: Chiffres, marque: string): string {
  const l: string[] = [
    `Marque : ${marque}. Mois : ${c.mois}.`,
    `${c.publications} publication(s) parues, dont ${c.mesurees} avec des chiffres relevés.`,
    `Portée cumulée : ${c.portee}. Impressions : ${c.impressions}. Engagements : ${c.engagements}. Clics : ${c.clics}.`,
    `Taux d'engagement sur la portée : ${(c.tauxEngagementCentiemes / 100).toFixed(2)} %.`,
  ];
  if (c.sponsorisees > 0) {
    l.push(
      `${c.sponsorisees} publication(s) sponsorisée(s), budget ${c.budgetDepense} XOF.`,
    );
  }
  l.push("\nPar plateforme :");
  for (const p of c.parPlateforme) {
    l.push(
      `- ${p.plateforme} : ${p.publications} publication(s), ${p.mesurees} mesurée(s), portée ${p.portee}, engagements ${p.engagements}, taux ${(p.tauxEngagementCentiemes / 100).toFixed(2)} %.`,
    );
  }
  if (c.meilleures.length > 0) {
    l.push("\nPublications les plus engageantes :");
    for (const m of c.meilleures) {
      l.push(`- « ${m.titre} » (${m.plateforme}, ${m.date}) : ${m.engagements} engagements, portée ${m.portee}.`);
    }
  }
  if (c.lacunes.length > 0) {
    l.push("\nLacunes du relevé :");
    for (const x of c.lacunes) l.push(`- ${x}`);
  }
  return l.join("\n");
}

export async function genererRapport(
  _precedent: EtatRapport,
  data: FormData,
): Promise<EtatRapport> {
  const acteur = await exigerActeur();

  const brandId = String(data.get("brandId") ?? "");
  const moisBrut = String(data.get("mois") ?? "");

  if (!brandId || !peutVoirMarque(acteur, brandId)) {
    return { erreur: "Choisissez une marque de votre portefeuille." };
  }
  if (!peut(acteur, "editorial.produire", { brandId })) {
    return { erreur: "La production des bilans revient au community management." };
  }
  if (!/^\d{4}-\d{2}$/.test(moisBrut)) {
    return { erreur: "Choisissez un mois." };
  }

  const [annee, m] = moisBrut.split("-").map(Number);
  const mois = new Date(Date.UTC(annee, m - 1, 1));

  const marque = await prisma.brand.findFirst({
    where: { id: brandId, organizationId: acteur.organizationId },
    select: { name: true },
  });
  if (!marque) return { erreur: "Marque introuvable." };

  const chiffres = await agregerMois(brandId, mois);

  if (chiffres.publications === 0) {
    return {
      erreur: `Aucune publication marquée « Publiée » sur ${moisBrut} pour ${marque.name}. Rien à rapporter.`,
    };
  }

  // Le commentaire est un confort : sans assistant, le bilan chiffré existe
  // quand même et le community manager l'écrit lui-même.
  let commentaire: z.infer<typeof SchemaCommentaire> | null = null;
  if (IA_CONFIGUREE) {
    try {
      const reponse = await claude().messages.parse({
        model: MODELE_CLAUDE,
        max_tokens: 4000,
        system: SYSTEME,
        output_config: { format: zodOutputFormat(SchemaCommentaire), effort: "medium" },
        messages: [
          {
            role: "user",
            content: `${resumerPourAssistant(chiffres, marque.name)}\n\nRédige le commentaire de ce bilan.`,
          },
        ],
      });
      if (reponse.stop_reason !== "refusal" && reponse.parsed_output) {
        commentaire = reponse.parsed_output;
      }
    } catch (erreur) {
      console.error("Échec du commentaire de bilan", erreur);
      // On garde les chiffres : perdre le bilan parce que la rédaction a
      // échoué serait absurde.
      const rapport = await enregistrer(
        acteur.organizationId,
        brandId,
        mois,
        chiffres,
        null,
        acteur.id,
      );
      revalidatePath("/rapports/digital");
      redirect(`/rapports/digital/${rapport.id}?avertissement=${encodeURIComponent(messageErreurIA(erreur))}`);
    }
  }

  const rapport = await enregistrer(
    acteur.organizationId,
    brandId,
    mois,
    chiffres,
    commentaire,
    acteur.id,
  );

  revalidatePath("/rapports/digital");
  redirect(`/rapports/digital/${rapport.id}`);
}

/**
 * Crée ou régénère le bilan du mois.
 *
 * Régénérer écrase les chiffres — c'est le but quand on a complété des
 * relevés — mais **conserve le commentaire déjà écrit** : on ne jette pas
 * l'analyse d'un community manager parce qu'il a corrigé une ligne.
 */
async function enregistrer(
  organizationId: string,
  brandId: string,
  mois: Date,
  chiffres: Chiffres,
  commentaire: z.infer<typeof SchemaCommentaire> | null,
  acteurId: string,
) {
  const existant = await prisma.rapportDigital.findUnique({
    where: { brandId_mois: { brandId, mois } },
    select: { id: true, synthese: true, statut: true },
  });

  if (existant) {
    return prisma.rapportDigital.update({
      where: { id: existant.id },
      data: {
        chiffres: chiffres as never,
        // Le commentaire proposé ne remplace que le vide.
        synthese: existant.synthese ?? commentaire?.synthese ?? null,
        faitsMarquants: existant.synthese
          ? undefined
          : ((commentaire?.faitsMarquants ?? []) as never),
        recommandations: existant.synthese
          ? undefined
          : ((commentaire?.recommandations ?? []) as never),
        modele: commentaire ? MODELE_CLAUDE : null,
        genereLe: new Date(),
        // Régénérer ramène toujours au brouillon, y compris un bilan déjà
        // validé ou envoyé : ses chiffres ne sont plus ceux qui ont été
        // transmis, il doit repasser par une relecture.
        statut: "BROUILLON",
        valideParId: null,
        valideLe: null,
      },
      select: { id: true },
    });
  }

  return prisma.rapportDigital.create({
    data: {
      organizationId,
      brandId,
      mois,
      chiffres: chiffres as never,
      synthese: commentaire?.synthese ?? null,
      faitsMarquants: (commentaire?.faitsMarquants ?? []) as never,
      recommandations: (commentaire?.recommandations ?? []) as never,
      modele: commentaire ? MODELE_CLAUDE : null,
      genereLe: new Date(),
      createdById: acteurId,
    },
    select: { id: true },
  });
}

/** Enregistre le commentaire retravaillé. Les chiffres ne bougent pas. */
export async function enregistrerCommentaire(
  _precedent: EtatRapport,
  data: FormData,
): Promise<EtatRapport> {
  const acteur = await exigerActeur();
  const id = String(data.get("id") ?? "");

  const rapport = await prisma.rapportDigital.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: { id: true, brandId: true },
  });
  if (!rapport) return { erreur: "Bilan introuvable." };
  if (!peut(acteur, "editorial.produire", { brandId: rapport.brandId })) {
    return { erreur: "Vous ne pouvez pas modifier ce bilan." };
  }

  const lignes = (valeur: FormDataEntryValue | null) =>
    String(valeur ?? "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 20);

  await prisma.rapportDigital.update({
    where: { id: rapport.id },
    data: {
      synthese: String(data.get("synthese") ?? "").trim() || null,
      faitsMarquants: lignes(data.get("faitsMarquants")) as never,
      recommandations: lignes(data.get("recommandations")) as never,
    },
  });

  revalidatePath(`/rapports/digital/${rapport.id}`);
  return { succes: "Commentaire enregistré." };
}

export async function validerRapport(data: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(data.get("id") ?? "");

  const rapport = await prisma.rapportDigital.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: { id: true, brandId: true, synthese: true },
  });
  if (!rapport) return;
  // Valider relève du chef de publicité : c'est lui qui répond du bilan
  // devant le client.
  if (!peut(acteur, "recommandation.valider", { brandId: rapport.brandId })) return;
  // Un bilan sans analyse n'est qu'un tableau de chiffres.
  if (!rapport.synthese) return;

  await prisma.rapportDigital.update({
    where: { id: rapport.id },
    data: { statut: "VALIDE", valideParId: acteur.id, valideLe: new Date() },
  });

  revalidatePath(`/rapports/digital/${rapport.id}`);
}

/** Consigne que le bilan est parti au client. N'envoie rien par lui-même. */
export async function marquerEnvoye(data: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(data.get("id") ?? "");

  const rapport = await prisma.rapportDigital.findFirst({
    where: { id, organizationId: acteur.organizationId, statut: "VALIDE" },
    select: { id: true, brandId: true },
  });
  if (!rapport) return;
  if (!peut(acteur, "editorial.produire", { brandId: rapport.brandId })) return;

  await prisma.rapportDigital.update({
    where: { id: rapport.id },
    data: { statut: "ENVOYE", envoyeLe: new Date() },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: acteur.organizationId,
      actorType: "USER",
      actorId: acteur.id,
      action: "rapport.marque_envoye",
      entityType: "RapportDigital",
      entityId: rapport.id,
      after: { envoyeLe: new Date().toISOString() },
    },
  });

  revalidatePath(`/rapports/digital/${rapport.id}`);
}
