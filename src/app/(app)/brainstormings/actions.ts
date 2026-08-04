"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { claude, MODELE_CLAUDE, IA_CONFIGUREE } from "@/lib/claude";

/**
 * Brainstormings : idéation assistée. On pose un défi (souvent adossé à un
 * brief), l'assistant cadre puis propose des idées exploitables et quelques
 * pistes plus audacieuses. Même socle que Brief Lab et Recommandations.
 */

export type EtatBrainstorming = { erreur?: string };

const SchemaContenu = z.object({
  cadrage: z
    .string()
    .describe("Reformulation du défi en une ou deux phrases, pour cadrer."),
  idees: z
    .array(
      z.object({
        titre: z.string().describe("Nom court et accrocheur de l'idée."),
        description: z.string().describe("L'idée en deux à trois phrases."),
        execution: z
          .string()
          .describe("Comment on la met en œuvre concrètement."),
      }),
    )
    .describe("Des idées exploitables, variées, adaptées au marché ivoirien."),
  pistesAudace: z
    .array(z.string())
    .describe("Quelques pistes plus osées, à débattre en séance."),
});

const SchemaFormulaire = z.object({
  brandId: z.string().min(1, "Choisissez une marque."),
  titre: z.string().trim().min(1, "Donnez un titre à la séance.").max(160),
  sujet: z.string().trim().min(5, "Décrivez le défi à explorer.").max(4000),
  briefId: z.string().optional(),
  consignes: z.string().trim().max(4000).optional(),
});

const SYSTEME = `Tu animes une séance de brainstorming dans une agence de communication ivoirienne (Abidjan). On te soumet un défi créatif.

Génère des idées comme un bon directeur de création :
- Cadre d'abord le vrai problème, sans le reformuler platement.
- Propose des idées variées et exploitables, ancrées dans la culture et le quotidien ivoiriens et ouest-africains — pas des concepts génériques transposables partout.
- Pour chaque idée, dis comment on l'exécute concrètement.
- Termine par quelques pistes plus audacieuses qui feront réagir la salle.

Réponds en français.`;

type AnalyseBrief = {
  synthese?: string;
  cible?: string[];
  messagesCles?: string[];
};

export async function animerBrainstorming(
  _etat: EtatBrainstorming,
  formData: FormData,
): Promise<EtatBrainstorming> {
  const acteur = await exigerActeur();

  const analyse = SchemaFormulaire.safeParse({
    brandId: formData.get("brandId"),
    titre: formData.get("titre"),
    sujet: formData.get("sujet"),
    briefId: formData.get("briefId") || undefined,
    consignes: formData.get("consignes") || undefined,
  });
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Formulaire invalide." };
  }
  const { brandId, titre, sujet, briefId, consignes } = analyse.data;

  if (!peut(acteur, "brainstorm.animer", { brandId })) {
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

  let brief: { synthese: string | null; analyse: unknown } | null = null;
  if (briefId) {
    brief = await prisma.brief.findFirst({
      where: { id: briefId, brandId },
      select: { synthese: true, analyse: true },
    });
    if (!brief) return { erreur: "Brief introuvable pour cette marque." };
  }

  const contexte: string[] = [
    `Marque : ${marque.name}${
      marque.client?.sector ? ` — secteur : ${marque.client.sector}` : ""
    }.`,
    `\nDéfi à explorer : ${sujet}`,
  ];
  if (brief) {
    const a = (brief.analyse ?? {}) as AnalyseBrief;
    if (brief.synthese) contexte.push(`\nContexte du brief : ${brief.synthese}`);
    if (a.cible?.length) contexte.push(`Cible : ${a.cible.join(" ; ")}`);
    if (a.messagesCles?.length)
      contexte.push(`Messages-clés : ${a.messagesCles.join(" ; ")}`);
  }
  if (consignes) contexte.push(`\nConsignes : ${consignes}`);

  let contenu;
  try {
    const reponse = await claude().messages.parse({
      model: MODELE_CLAUDE,
      max_tokens: 10000,
      system: SYSTEME,
      output_config: { format: zodOutputFormat(SchemaContenu), effort: "high" },
      messages: [
        {
          role: "user",
          content: `${contexte.join("\n")}\n\nAnime la séance : cadre le défi, puis propose des idées.`,
        },
      ],
    });
    if (reponse.stop_reason === "refusal" || !reponse.parsed_output) {
      return { erreur: "L'assistant n'a pas pu générer d'idées. Réessayez." };
    }
    contenu = reponse.parsed_output;
  } catch (erreur) {
    console.error("Échec du brainstorming", erreur);
    return { erreur: "L'assistant est momentanément indisponible. Réessayez." };
  }

  const seance = await prisma.brainstorming.create({
    data: {
      organizationId: acteur.organizationId,
      brandId,
      briefId: briefId ?? null,
      titre,
      sujet,
      consignes: consignes ?? null,
      cadrage: contenu.cadrage,
      contenu,
      modele: MODELE_CLAUDE,
      genereLe: new Date(),
      createdById: acteur.id,
    },
    select: { id: true },
  });

  revalidatePath("/brainstormings");
  redirect(`/brainstormings/${seance.id}`);
}

export async function supprimerBrainstorming(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const seance = await prisma.brainstorming.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: { id: true, brandId: true },
  });
  if (!seance || !peut(acteur, "brainstorm.animer", { brandId: seance.brandId })) {
    return;
  }

  await prisma.brainstorming.delete({ where: { id: seance.id } });
  revalidatePath("/brainstormings");
  redirect("/brainstormings");
}
