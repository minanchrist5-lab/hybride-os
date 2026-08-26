import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { prisma } from "@/lib/db";
import { peut, type Acteur } from "@/lib/auth/permissions";
import { claude, MODELE_CLAUDE, IA_CONFIGUREE, messageErreurIA } from "@/lib/claude";
import { autoriserAction } from "@/lib/limite";

/**
 * Veille assistée (sans API réseau).
 *
 * On ne branche pas encore les API Meta/LinkedIn (elles demandent des apps
 * développeur et un OAuth) : en attendant, l'équipe colle ce qu'elle observe
 * — posts d'un concurrent, contenus d'une page, tendances d'un secteur — et
 * l'assistant en tire des angles à jouer et des écueils à éviter, puis les
 * inscrit dans la mémoire de la marque (passeport). Les générations suivantes
 * en tiennent compte : la veille rend l'agent plus précis.
 */

const SchemaVeille = z.object({
  synthese: z.string().describe("Ce que dit ce corpus en deux à quatre phrases."),
  tendances: z.array(z.string()).describe("Tendances ou signaux récurrents observés."),
  angles: z.array(z.string()).describe("Angles concrets que la marque pourrait jouer."),
  aEviter: z.array(z.string()).describe("Écueils, formulations ou codes à éviter."),
  memoire: z
    .array(
      z.object({
        titre: z.string().describe("Titre court de l'apprentissage."),
        corps: z.string().describe("Ce qu'il faut en retenir, actionnable."),
      }),
    )
    .describe("Apprentissages à mémoriser pour la marque. Trois à six, pas plus."),
});

export type ResultatVeille =
  | {
      ok: true;
      synthese: string;
      tendances: string[];
      angles: string[];
      aEviter: string[];
      enregistrees: number;
    }
  | { ok: false; erreur: string };

export async function analyserVeille(
  acteur: Acteur,
  entree: { brandId: string; source?: string; contenu: string },
): Promise<ResultatVeille> {
  if (!peut(acteur, "editorial.produire", { brandId: entree.brandId })) {
    return { ok: false, erreur: "Vous n'avez pas accès à cette marque." };
  }
  if (!IA_CONFIGUREE) {
    return { ok: false, erreur: "L'assistant n'est pas configuré." };
  }
  const contenu = entree.contenu.trim();
  if (contenu.length < 40) {
    return { ok: false, erreur: "Colle un peu plus de matière à analyser." };
  }
  if (!autoriserAction(`veille:${acteur.id}`, 8, 5 * 60 * 1000)) {
    return { ok: false, erreur: "Trop d'analyses d'affilée. Réessayez dans un instant." };
  }

  const marque = await prisma.brand.findFirst({
    where: { id: entree.brandId, organizationId: acteur.organizationId },
    select: { id: true, name: true, client: { select: { sector: true } } },
  });
  if (!marque) return { ok: false, erreur: "Marque introuvable." };

  let sortie;
  try {
    const reponse = await claude().messages.parse({
      model: MODELE_CLAUDE,
      max_tokens: 4000,
      system: `Tu fais la veille sociale pour la marque « ${marque.name} »${marque.client?.sector ? ` (secteur : ${marque.client.sector})` : ""}, en Côte d'Ivoire. À partir du corpus fourni (posts, pages, tendances observées), tu dégages des angles actionnables et des écueils. Reste factuel : n'invente pas de données, appuie-toi sur ce qui est fourni. Réponds en français.`,
      output_config: { format: zodOutputFormat(SchemaVeille), effort: "medium" },
      messages: [
        {
          role: "user",
          content: `${entree.source ? `Source : ${entree.source}\n\n` : ""}Corpus observé :\n"""\n${contenu.slice(0, 60_000)}\n"""`,
        },
      ],
    });
    if (reponse.stop_reason === "refusal" || !reponse.parsed_output) {
      return { ok: false, erreur: "L'assistant n'a pas pu analyser ce corpus." };
    }
    sortie = reponse.parsed_output;
  } catch (erreur) {
    return { ok: false, erreur: messageErreurIA(erreur) };
  }

  // Mémorise dans le passeport de la marque : c'est ce que relira l'agent.
  const passport = await prisma.brandPassport.upsert({
    where: { brandId: marque.id },
    update: {},
    create: { brandId: marque.id },
    select: { id: true },
  });

  const aInscrire = sortie.memoire.filter((m) => m.titre.trim().length >= 2).slice(0, 8);
  if (aInscrire.length > 0) {
    await prisma.passportEntry.createMany({
      data: aInscrire.map((m) => ({
        passportId: passport.id,
        kind: "OPPORTUNITE" as const,
        title: `Veille — ${m.titre.trim()}`.slice(0, 200),
        body: m.corps?.trim() || null,
        origin: "IA" as const,
        createdById: acteur.id,
      })),
    });
  }

  return {
    ok: true,
    synthese: sortie.synthese,
    tendances: sortie.tendances,
    angles: sortie.angles,
    aEviter: sortie.aEviter,
    enregistrees: aInscrire.length,
  };
}
