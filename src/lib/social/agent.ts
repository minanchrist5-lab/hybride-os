import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { prisma } from "@/lib/db";
import { peut, type Acteur } from "@/lib/auth/permissions";
import { claude, MODELE_CLAUDE, IA_CONFIGUREE, messageErreurIA } from "@/lib/claude";
import { autoriserAction } from "@/lib/limite";
import { Plateforme, FormatPublication, StatutPublication } from "@/generated/prisma/enums";

/**
 * Agent social : génère un programme de publications pour une marque, décliné
 * par réseau (Instagram, LinkedIn, Facebook…), et le dépose dans le calendrier
 * éditorial existant — chaque post en « à rédiger », prêt à être relu et
 * ajusté. Rien n'est publié : l'agent nourrit le calendrier, la publication
 * reste une décision humaine.
 *
 * Le ton de chaque réseau diffère : LinkedIn parle métier et preuve,
 * Instagram joue le visuel et l'émotion, Facebook s'adresse à une communauté
 * plus large. L'agent adapte la légende à chacun, pas seulement sa longueur.
 */

/** Réseaux que l'agent sait décliner, avec leur intention dominante. */
const TON_RESEAU: Partial<Record<Plateforme, string>> = {
  LINKEDIN:
    "LinkedIn : registre professionnel, preuve et enseignement, première ligne accrocheuse, phrases courtes aérées, peu de hashtags (3 à 5, ciblés).",
  INSTAGRAM:
    "Instagram : émotion et visuel d'abord, légende chaleureuse, appel à l'action doux, emojis mesurés, 8 à 15 hashtags pertinents.",
  FACEBOOK:
    "Facebook : ton communautaire et accessible, on raconte et on invite à réagir, hashtags rares (0 à 3).",
  TIKTOK:
    "TikTok : accroche immédiate, oralité, tendance, hashtags de découverte.",
  X: "X : concis, une idée forte, ton direct.",
  YOUTUBE: "YouTube : description claire, mots-clés, appel à l'abonnement.",
  WHATSAPP: "WhatsApp : message direct, personnel, sans hashtags.",
};

const FORMATS = [
  "IMAGE",
  "CARROUSEL",
  "VIDEO",
  "REEL",
  "STORY",
  "TEXTE",
  "ARTICLE",
  "LIVE",
] as const;

export type BriefProgramme = {
  brandId: string;
  thematique?: string;
  objectif?: string;
  plateformes: Plateforme[];
  /** Nombre de sujets (posts) à produire. */
  nombre: number;
  /** Premier jour de publication. */
  debut: Date;
  /** Jours entre deux publications. */
  cadenceJours: number;
  /** Consignes libres de l'équipe. */
  consignes?: string;
};

export type ResultatProgramme =
  | { ok: true; crees: number; calendriers: string[] }
  | { ok: false; erreur: string };

function schemaSortie(plateformes: Plateforme[]) {
  return z.object({
    posts: z
      .array(
        z.object({
          sujet: z.string().describe("Sujet court du post, pour la carte du calendrier."),
          angle: z.string().describe("L'angle : par quel bout on prend le sujet."),
          accroche: z.string().describe("La première phrase, celle qui arrête le défilement."),
          objectif: z.string().describe("Ce que ce post cherche à obtenir."),
          cible: z.string().describe("À qui ce post parle précisément."),
          format: z.enum(FORMATS).describe("Format le plus adapté au sujet."),
          texteVisuel: z.string().describe("Texte court à incruster sur le visuel. Vide si sans objet."),
          promptImage: z
            .string()
            .describe(
              "Pour un post visuel (image, carrousel, story), un prompt en anglais prêt à coller dans un générateur d'images (sujet, composition, style, lumière, ambiance, couleurs de la marque, ratio). Chaîne vide pour un post texte ou une vidéo.",
            ),
          appelAction: z.string().describe("Appel à l'action clair. Vide si aucun."),
          variantes: z
            .array(
              z.object({
                plateforme: z.enum(plateformes as [Plateforme, ...Plateforme[]]),
                caption: z.string().describe("La légende, écrite dans le ton du réseau."),
                hashtags: z.array(z.string()).describe("Hashtags sans le #, adaptés au réseau."),
              }),
            )
            .describe("Une variante par réseau demandé, aucune de plus."),
        }),
      )
      .describe("Les posts du programme, dans l'ordre de publication."),
  });
}

/** Contexte de marque tiré du passeport, pour ancrer le ton et les cibles. */
async function contexteMarque(brandId: string): Promise<string> {
  const marque = await prisma.brand.findUnique({
    where: { id: brandId },
    select: {
      name: true,
      client: { select: { name: true, sector: true } },
      passport: {
        select: {
          sections: { select: { kind: true, data: true } },
          entries: {
            where: { kind: { in: ["PREFERENCE", "CONTENU_VALIDE", "APPRENTISSAGE"] } },
            orderBy: { createdAt: "desc" },
            take: 12,
            select: { kind: true, title: true, body: true },
          },
        },
      },
    },
  });
  if (!marque) return "";

  const lignes: string[] = [
    `Marque : ${marque.name}${marque.client?.sector ? ` — secteur : ${marque.client.sector}` : ""}${marque.client?.name ? ` (client : ${marque.client.name})` : ""}.`,
  ];

  for (const s of marque.passport?.sections ?? []) {
    const json = JSON.stringify(s.data);
    if (json && json !== "{}") lignes.push(`Passeport — ${s.kind} : ${json.slice(0, 1200)}`);
  }
  for (const e of marque.passport?.entries ?? []) {
    lignes.push(`Mémoire — ${e.kind} : ${e.title}${e.body ? ` — ${e.body.slice(0, 300)}` : ""}`);
  }

  return lignes.join("\n").slice(0, 8000);
}

const SYSTEME = `Tu es responsable du contenu social d'une agence de communication ivoirienne (Abidjan). Tu conçois un programme de publications pour une marque, à décliner par réseau.

Principes :
- Ancre tout dans la marque : son positionnement, son ton, ses cibles, tels que le passeport les décrit. Ne plaque pas une recette générique.
- Réalités ivoiriennes et ouest-africaines : langues, usages, moments de l'année, pouvoir d'achat.
- Chaque réseau a son ton — tu adaptes le fond et la forme, pas seulement la longueur.
- Varie les angles et les formats sur l'ensemble du programme : pas dix posts identiques.
- N'invente pas de chiffre, de promotion ou d'engagement que la marque n'a pas donnés. Dans le doute, reste sur le message et l'émotion.
- Écris en français, prêt à publier.
- Quand le post porte une image (format image, carrousel ou story), rédige aussi un prompt de génération d'image en anglais, précis et actionnable (sujet, cadrage, style, lumière, ambiance, palette de la marque, ratio adapté au réseau). Laisse ce prompt vide pour un post texte ou une vidéo.`;

/**
 * Trouve ou crée le calendrier éditorial du mois d'une date, pour une marque.
 * Le modèle impose un calendrier par mois et par marque.
 */
async function calendrierDuMois(
  organizationId: string,
  brandId: string,
  date: Date,
  acteurId: string,
): Promise<string> {
  const mois = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  const existant = await prisma.editorialCalendar.findUnique({
    where: { brandId_mois: { brandId, mois } },
    select: { id: true },
  });
  if (existant) return existant.id;

  const nomMois = mois.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const cree = await prisma.editorialCalendar.create({
    data: {
      organizationId,
      brandId,
      mois,
      name: `Calendrier ${nomMois}`,
      ownerId: acteurId,
      createdById: acteurId,
    },
    select: { id: true },
  });
  return cree.id;
}

export async function genererProgramme(
  acteur: Acteur,
  brief: BriefProgramme,
): Promise<ResultatProgramme> {
  if (!peut(acteur, "editorial.produire", { brandId: brief.brandId })) {
    return { ok: false, erreur: "Vous n'avez pas accès à cette marque." };
  }
  if (!IA_CONFIGUREE) {
    return {
      ok: false,
      erreur: "L'assistant n'est pas configuré (ANTHROPIC_API_KEY absent).",
    };
  }

  const plateformes = [...new Set(brief.plateformes)].filter((p) => p in Plateforme);
  if (plateformes.length === 0) {
    return { ok: false, erreur: "Choisissez au moins un réseau." };
  }
  const nombre = Math.min(Math.max(1, Math.round(brief.nombre)), 30);

  // Garde-fou de coût : une génération d'un coup, pas en rafale.
  if (!autoriserAction(`social:${acteur.id}`, 6, 5 * 60 * 1000)) {
    return {
      ok: false,
      erreur: "Trop de générations d'affilée. Réessayez dans quelques minutes.",
    };
  }

  const marque = await prisma.brand.findFirst({
    where: { id: brief.brandId, organizationId: acteur.organizationId },
    select: { id: true },
  });
  if (!marque) return { ok: false, erreur: "Marque introuvable." };

  const contexte = await contexteMarque(brief.brandId);
  const tons = plateformes
    .map((p) => TON_RESEAU[p])
    .filter(Boolean)
    .join("\n");

  const demande = [
    contexte,
    "",
    `Programme demandé : ${nombre} post(s).`,
    brief.thematique ? `Thématique : ${brief.thematique}.` : "",
    brief.objectif ? `Objectif : ${brief.objectif}.` : "",
    `Réseaux à décliner : ${plateformes.join(", ")}.`,
    brief.consignes ? `Consignes de l'équipe : ${brief.consignes}` : "",
    "",
    "Tons par réseau :",
    tons,
    "",
    `Produis exactement ${nombre} post(s), chacun décliné pour chaque réseau demandé.`,
  ]
    .filter(Boolean)
    .join("\n");

  let sortie;
  try {
    const reponse = await claude().messages.parse({
      model: MODELE_CLAUDE,
      max_tokens: 16000,
      system: SYSTEME,
      output_config: { format: zodOutputFormat(schemaSortie(plateformes)), effort: "medium" },
      messages: [{ role: "user", content: demande }],
    });
    if (reponse.stop_reason === "refusal" || !reponse.parsed_output) {
      return { ok: false, erreur: "L'assistant n'a pas pu générer le programme. Réessayez." };
    }
    sortie = reponse.parsed_output;
  } catch (erreur) {
    console.error("Échec de génération du programme social", erreur);
    return { ok: false, erreur: messageErreurIA(erreur) };
  }

  const calendriers = new Set<string>();
  let crees = 0;
  const heure = 9; // créneau par défaut, ajustable ensuite dans le calendrier.

  for (const [i, p] of sortie.posts.slice(0, nombre).entries()) {
    const publishAt = new Date(brief.debut.getTime());
    publishAt.setUTCDate(publishAt.getUTCDate() + i * Math.max(1, brief.cadenceJours));
    publishAt.setUTCHours(heure, 0, 0, 0);

    const calendarId = await calendrierDuMois(
      acteur.organizationId,
      brief.brandId,
      publishAt,
      acteur.id,
    );
    calendriers.add(calendarId);

    // La première variante porte le réseau principal du post ; les autres
    // deviennent des déclinaisons.
    const principale = p.variantes[0];
    const format = (FORMATS as readonly string[]).includes(p.format)
      ? (p.format as FormatPublication)
      : "IMAGE";

    const post = await prisma.post.create({
      data: {
        organizationId: acteur.organizationId,
        calendarId,
        brandId: brief.brandId,
        publishAt,
        plateforme: principale?.plateforme ?? plateformes[0],
        format,
        thematique: brief.thematique || p.sujet.slice(0, 120),
        objectif: p.objectif || brief.objectif || null,
        cible: p.cible || null,
        angle: p.angle || null,
        accroche: p.accroche || null,
        texteVisuel: p.texteVisuel || null,
        caption: principale?.caption || null,
        appelAction: p.appelAction || null,
        hashtags: principale?.hashtags ?? [],
        // Le prompt d'image n'a de sens que pour un visuel fixe.
        promptImage:
          ["IMAGE", "CARROUSEL", "STORY"].includes(format) && p.promptImage?.trim()
            ? p.promptImage.trim()
            : null,
        statut: "A_REDIGER" as StatutPublication,
        createdById: acteur.id,
      },
      select: { id: true },
    });

    // Déclinaisons pour les autres réseaux (au-delà du principal).
    const autres = p.variantes.slice(1);
    if (autres.length > 0) {
      await prisma.postVariant.createMany({
        data: autres.map((v) => ({
          postId: post.id,
          plateforme: v.plateforme,
          caption: v.caption || null,
          hashtags: v.hashtags ?? [],
        })),
        skipDuplicates: true,
      });
    }
    crees += 1;
  }

  return { ok: true, crees, calendriers: [...calendriers] };
}
