"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import {
  moisDepuisValeur,
  analyserHashtags,
  planifierCreneaux,
  repartitionPiliers,
  marronnierDansLeMois,
} from "@/lib/editorial";
import {
  Plateforme,
  FormatPublication,
  StatutPublication,
  ObjectifPublicitaire,
} from "@/generated/prisma/enums";

/**
 * Écritures du domaine éditorial.
 *
 * Chaque action rejoue les mêmes gardes que la lecture : session, puis
 * `peut(..., "editorial.produire", { brandId })`. La portée marque est la
 * barrière — sans elle, un identifiant deviné suffirait à écrire sous une
 * marque non affectée.
 */

export type EtatFormulaire = { erreur?: string };

// ---------------------------------------------------------------------------
// Calendriers
// ---------------------------------------------------------------------------

const SchemaCalendrier = z.object({
  brandId: z.string().min(1, "Choisissez une marque."),
  mois: z.string().regex(/^\d{4}-\d{2}$/, "Mois invalide."),
  name: z.string().trim().min(1, "Donnez un nom au calendrier.").max(120),
  objectifMensuel: z.string().trim().max(2000).optional(),
});

export async function creerCalendrier(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();

  const analyse = SchemaCalendrier.safeParse({
    brandId: formData.get("brandId"),
    mois: formData.get("mois"),
    name: formData.get("name"),
    objectifMensuel: formData.get("objectifMensuel") || undefined,
  });
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Formulaire invalide." };
  }
  const { brandId, mois, name, objectifMensuel } = analyse.data;

  if (!peut(acteur, "editorial.produire", { brandId })) {
    return { erreur: "Vous n'avez pas accès à cette marque." };
  }

  // La marque doit exister dans l'organisation de l'acteur : on ne se fie
  // jamais au seul identifiant reçu du formulaire.
  const marque = await prisma.brand.findFirst({
    where: { id: brandId, organizationId: acteur.organizationId },
    select: { id: true },
  });
  if (!marque) return { erreur: "Marque introuvable." };

  const debutMois = moisDepuisValeur(mois);
  if (!debutMois) return { erreur: "Mois invalide." };

  const existant = await prisma.editorialCalendar.findUnique({
    where: { brandId_mois: { brandId, mois: debutMois } },
    select: { id: true },
  });
  if (existant) {
    redirect(`/calendriers/${existant.id}`);
  }

  const calendrier = await prisma.editorialCalendar.create({
    data: {
      organizationId: acteur.organizationId,
      brandId,
      mois: debutMois,
      name,
      objectifMensuel: objectifMensuel || null,
      ownerId: acteur.id,
      createdById: acteur.id,
    },
    select: { id: true },
  });

  revalidatePath("/calendriers");
  redirect(`/calendriers/${calendrier.id}`);
}

// ---------------------------------------------------------------------------
// Publications
// ---------------------------------------------------------------------------

const SchemaPublication = z.object({
  id: z.string().optional(),
  calendarId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide."),
  heure: z.string().regex(/^\d{2}:\d{2}$/, "Heure invalide."),
  plateforme: z.nativeEnum(Plateforme),
  format: z.nativeEnum(FormatPublication),
  statut: z.nativeEnum(StatutPublication),
  campaignId: z.string().optional(),
  pillarId: z.string().optional(),
  thematique: z.string().trim().max(160).optional(),
  panier: z.string().trim().max(160).optional(),
  cible: z.string().trim().max(2000).optional(),
  objectif: z.string().trim().max(2000).optional(),
  angle: z.string().trim().max(2000).optional(),
  accroche: z.string().trim().max(2000).optional(),
  texteVisuel: z.string().trim().max(2000).optional(),
  caption: z.string().trim().max(65000).optional(),
  appelAction: z.string().trim().max(200).optional(),
  hashtags: z.string().max(2000).optional(),
  responsableTexteId: z.string().optional(),
  responsableVisuelId: z.string().optional(),
  urlPublication: z.string().trim().max(500).optional(),
});

/** Résout et vérifie le calendrier, puis la permission d'y écrire. */
async function calendrierAutorise(acteur: Awaited<ReturnType<typeof exigerActeur>>, calendarId: string) {
  const calendrier = await prisma.editorialCalendar.findFirst({
    where: { id: calendarId, organizationId: acteur.organizationId },
    select: { id: true, brandId: true },
  });
  if (!calendrier) return null;
  if (!peut(acteur, "editorial.produire", { brandId: calendrier.brandId })) {
    return null;
  }
  return calendrier;
}

export async function enregistrerPublication(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();

  const brut: Record<string, unknown> = {};
  for (const [clef, valeur] of formData.entries()) {
    brut[clef] = valeur === "" ? undefined : valeur;
  }
  const analyse = SchemaPublication.safeParse(brut);
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Formulaire invalide." };
  }
  const d = analyse.data;

  const calendrier = await calendrierAutorise(acteur, d.calendarId);
  if (!calendrier) return { erreur: "Calendrier introuvable ou inaccessible." };

  // Un pilier et une campagne ne valent que s'ils appartiennent à la marque
  // du calendrier : sinon on laisserait fuiter des données entre marques.
  const pillarId = d.pillarId
    ? (await prisma.contentPillar.findFirst({
        where: { id: d.pillarId, brandId: calendrier.brandId },
        select: { id: true },
      }))?.id ?? null
    : null;
  const campaignId = d.campaignId
    ? (await prisma.campaign.findFirst({
        where: { id: d.campaignId, brandId: calendrier.brandId },
        select: { id: true },
      }))?.id ?? null
    : null;

  // Les responsables doivent appartenir à l'organisation.
  const responsableTexteId = await utilisateurDeLOrga(acteur.organizationId, d.responsableTexteId);
  const responsableVisuelId = await utilisateurDeLOrga(acteur.organizationId, d.responsableVisuelId);

  // Abidjan étant à UTC+0, la saisie locale est directement l'heure UTC.
  const publishAt = new Date(`${d.date}T${d.heure}:00.000Z`);
  if (Number.isNaN(publishAt.getTime())) {
    return { erreur: "Date ou heure invalide." };
  }

  const hashtags = d.hashtags ? analyserHashtags(d.hashtags) : [];

  const donnees = {
    publishAt,
    plateforme: d.plateforme,
    format: d.format,
    statut: d.statut,
    thematique: d.thematique ?? null,
    panier: d.panier ?? null,
    cible: d.cible ?? null,
    objectif: d.objectif ?? null,
    angle: d.angle ?? null,
    accroche: d.accroche ?? null,
    texteVisuel: d.texteVisuel ?? null,
    caption: d.caption ?? null,
    appelAction: d.appelAction ?? null,
    hashtags,
    urlPublication: d.urlPublication ?? null,
    campaignId,
    pillarId,
    responsableTexteId,
    responsableVisuelId,
    // Jalons dérivés du statut : posés une fois, jamais effacés à la légère.
    validatedAt:
      d.statut === "PROGRAMME" || d.statut === "PUBLIE" ? new Date() : undefined,
    publishedAt: d.statut === "PUBLIE" ? new Date() : undefined,
  };

  if (d.id) {
    // On confirme que la publication existe bien dans ce calendrier.
    const existante = await prisma.post.findFirst({
      where: { id: d.id, calendarId: calendrier.id },
      select: { id: true, validatedAt: true, publishedAt: true },
    });
    if (!existante) return { erreur: "Publication introuvable." };

    await prisma.post.update({
      where: { id: existante.id },
      data: {
        ...donnees,
        // Ne pas ré-estampiller un jalon déjà franchi.
        validatedAt: existante.validatedAt ?? donnees.validatedAt ?? null,
        publishedAt: existante.publishedAt ?? donnees.publishedAt ?? null,
      },
    });
  } else {
    await prisma.post.create({
      data: {
        organizationId: acteur.organizationId,
        calendarId: calendrier.id,
        brandId: calendrier.brandId,
        createdById: acteur.id,
        ...donnees,
        validatedAt: donnees.validatedAt ?? null,
        publishedAt: donnees.publishedAt ?? null,
      },
    });
  }

  revalidatePath(`/calendriers/${calendrier.id}`);
  redirect(`/calendriers/${calendrier.id}`);
}

export async function supprimerPublication(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  const calendarId = String(formData.get("calendarId") ?? "");
  if (!id || !calendarId) return;

  const calendrier = await calendrierAutorise(acteur, calendarId);
  if (!calendrier) return;

  await prisma.post.deleteMany({
    where: { id, calendarId: calendrier.id },
  });

  revalidatePath(`/calendriers/${calendrier.id}`);
  redirect(`/calendriers/${calendrier.id}`);
}

// ---------------------------------------------------------------------------
// Flux de production : déplacer une publication d'une colonne à l'autre
// ---------------------------------------------------------------------------

const SchemaStatut = z.object({
  postId: z.string().min(1),
  statut: z.nativeEnum(StatutPublication),
});

export async function changerStatutPublication(
  formData: FormData,
): Promise<void> {
  const acteur = await exigerActeur();
  const analyse = SchemaStatut.safeParse({
    postId: formData.get("postId"),
    statut: formData.get("statut"),
  });
  if (!analyse.success) return;
  const { postId, statut } = analyse.data;

  // On rejoint la publication par sa marque pour rejouer la portée.
  const post = await prisma.post.findFirst({
    where: { id: postId, organizationId: acteur.organizationId },
    select: { id: true, brandId: true, validatedAt: true, publishedAt: true },
  });
  if (!post || !peut(acteur, "editorial.produire", { brandId: post.brandId })) {
    return;
  }

  await prisma.post.update({
    where: { id: post.id },
    data: {
      statut,
      // Les jalons se posent au passage, sans jamais s'effacer.
      validatedAt:
        post.validatedAt ??
        (statut === "PROGRAMME" || statut === "PUBLIE" ? new Date() : null),
      publishedAt: post.publishedAt ?? (statut === "PUBLIE" ? new Date() : null),
    },
  });

  revalidatePath("/calendriers/flux");
}

// ---------------------------------------------------------------------------
// Génération de calendrier
// ---------------------------------------------------------------------------

export type EtatGeneration = { erreur?: string; cree?: number };

const SchemaGeneration = z.object({
  calendarId: z.string().min(1),
  postsParSemaine: z.coerce.number().int().min(1).max(14).default(3),
  inclureMarronniers: z.union([z.literal("on"), z.undefined()]).optional(),
});

export async function genererCalendrier(
  _etat: EtatGeneration,
  formData: FormData,
): Promise<EtatGeneration> {
  const acteur = await exigerActeur();

  const analyse = SchemaGeneration.safeParse({
    calendarId: formData.get("calendarId"),
    postsParSemaine: formData.get("postsParSemaine") ?? undefined,
    inclureMarronniers: formData.get("inclureMarronniers") ?? undefined,
  });
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Formulaire invalide." };
  }
  const { calendarId, postsParSemaine, inclureMarronniers } = analyse.data;

  // Plateformes cochées, filtrées sur l'énumération connue.
  const plateformesValides = Object.values(Plateforme) as string[];
  const plateformes = formData
    .getAll("plateformes")
    .map(String)
    .filter((p) => plateformesValides.includes(p)) as Plateforme[];
  if (plateformes.length === 0) plateformes.push(Plateforme.INSTAGRAM);

  const calendrier = await prisma.editorialCalendar.findFirst({
    where: { id: calendarId, organizationId: acteur.organizationId },
    select: { id: true, brandId: true, mois: true },
  });
  if (
    !calendrier ||
    !peut(acteur, "editorial.produire", { brandId: calendrier.brandId })
  ) {
    return { erreur: "Calendrier introuvable ou inaccessible." };
  }

  const [piliers, marronniers] = await Promise.all([
    prisma.contentPillar.findMany({
      where: { brandId: calendrier.brandId, isActive: true },
      orderBy: { position: "asc" },
      select: { id: true, label: true, partCible: true },
    }),
    inclureMarronniers === "on"
      ? prisma.keyDate.findMany({
          where: {
            organizationId: acteur.organizationId,
            OR: [{ brandId: calendrier.brandId }, { brandId: null }],
          },
          select: { label: true, date: true, recurrentAnnuel: true, note: true },
        })
      : Promise.resolve([]),
  ]);

  const base = {
    organizationId: acteur.organizationId,
    calendarId: calendrier.id,
    brandId: calendrier.brandId,
    createdById: acteur.id,
    format: FormatPublication.IMAGE,
    statut: StatutPublication.IDEE,
    hashtags: [] as string[],
    accroche: null as string | null,
  };

  const creneaux = planifierCreneaux(calendrier.mois, postsParSemaine);
  const sequence = repartitionPiliers(
    piliers.map((p) => p.partCible),
    creneaux.length,
  );

  const aCreer = creneaux.map((publishAt, i) => {
    const pilier = piliers.length > 0 ? piliers[sequence[i]] : undefined;
    return {
      ...base,
      publishAt,
      plateforme: plateformes[i % plateformes.length],
      pillarId: pilier?.id ?? null,
      objectif: pilier ? `Pilier : ${pilier.label}` : null,
      position: i,
    };
  });

  // Les marronniers deviennent des publications à part entière, seeds prêts
  // à être étoffés par l'équipe.
  for (const marronnier of marronniers) {
    const quand = marronnierDansLeMois(
      marronnier.date,
      marronnier.recurrentAnnuel,
      calendrier.mois,
    );
    if (!quand) continue;
    aCreer.push({
      ...base,
      publishAt: quand,
      plateforme: plateformes[0],
      pillarId: null,
      objectif: `Marronnier : ${marronnier.label}`,
      accroche: marronnier.note ?? null,
      position: aCreer.length,
    });
  }

  if (aCreer.length === 0) {
    return { erreur: "Rien à générer : ajoutez des piliers ou des marronniers." };
  }

  await prisma.post.createMany({ data: aCreer });

  revalidatePath(`/calendriers/${calendrier.id}`);
  return { cree: aCreer.length };
}

/** Renvoie l'identifiant si l'utilisateur appartient à l'organisation, sinon null. */
async function utilisateurDeLOrga(
  organizationId: string,
  userId: string | undefined,
): Promise<string | null> {
  if (!userId) return null;
  const utilisateur = await prisma.user.findFirst({
    where: { id: userId, organizationId },
    select: { id: true },
  });
  return utilisateur?.id ?? null;
}

// ---------------------------------------------------------------------------
// Déclinaisons et performance d'une publication
// ---------------------------------------------------------------------------

/** Résout une publication et rejoue la portée marque. Rend le calendrier
 *  parent pour savoir quelle page revalider. */
async function postAutorise(
  acteur: Awaited<ReturnType<typeof exigerActeur>>,
  postId: string,
) {
  const post = await prisma.post.findFirst({
    where: { id: postId, organizationId: acteur.organizationId },
    select: { id: true, calendarId: true, brandId: true },
  });
  if (!post || !peut(acteur, "editorial.produire", { brandId: post.brandId })) {
    return null;
  }
  return post;
}

const SchemaVariante = z.object({
  postId: z.string().min(1),
  plateforme: z.nativeEnum(Plateforme),
  caption: z.string().trim().max(65000).optional(),
  hashtags: z.string().max(2000).optional(),
});

export async function enregistrerVariante(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const analyse = SchemaVariante.safeParse({
    postId: formData.get("postId"),
    plateforme: formData.get("plateforme"),
    caption: formData.get("caption") || undefined,
    hashtags: formData.get("hashtags") || undefined,
  });
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Formulaire invalide." };
  }
  const { postId, plateforme, caption, hashtags } = analyse.data;

  const post = await postAutorise(acteur, postId);
  if (!post) return { erreur: "Publication introuvable." };

  const tags = hashtags ? analyserHashtags(hashtags) : [];

  // Une seule déclinaison par plateforme : on remplace si elle existe déjà.
  await prisma.postVariant.upsert({
    where: { postId_plateforme: { postId, plateforme } },
    create: { postId, plateforme, caption: caption || null, hashtags: tags },
    update: { caption: caption || null, hashtags: tags },
  });

  revalidatePath(`/calendriers/${post.calendarId}/publication/${postId}`);
  return {};
}

export async function supprimerVariante(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  const postId = String(formData.get("postId") ?? "");
  if (!id || !postId) return;
  const post = await postAutorise(acteur, postId);
  if (!post) return;
  await prisma.postVariant.deleteMany({ where: { id, postId } });
  revalidatePath(`/calendriers/${post.calendarId}/publication/${postId}`);
}

/** Champ métrique : vide → non renseigné, sinon entier positif. */
const metrique = z.coerce.number().int().min(0).optional();

const SchemaPerformance = z.object({
  postId: z.string().min(1),
  impressions: metrique,
  portee: metrique,
  engagements: metrique,
  clics: metrique,
  note: z.string().trim().max(2000).optional(),
});

export async function enregistrerPerformance(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const brut = Object.fromEntries(formData);
  const analyse = SchemaPerformance.safeParse({
    postId: brut.postId,
    impressions: brut.impressions || undefined,
    portee: brut.portee || undefined,
    engagements: brut.engagements || undefined,
    clics: brut.clics || undefined,
    note: brut.note || undefined,
  });
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Formulaire invalide." };
  }
  const { postId, impressions, portee, engagements, clics, note } = analyse.data;

  const post = await postAutorise(acteur, postId);
  if (!post) return { erreur: "Publication introuvable." };

  const valeurs = {
    impressions: impressions ?? null,
    portee: portee ?? null,
    engagements: engagements ?? null,
    clics: clics ?? null,
    note: note || null,
    saisiParId: acteur.id,
  };

  await prisma.postPerformance.upsert({
    where: { postId },
    create: { postId, ...valeurs },
    // La date de saisie suit la dernière mise à jour.
    update: { ...valeurs, saisiLe: new Date() },
  });

  revalidatePath(`/calendriers/${post.calendarId}/publication/${postId}`);
  return {};
}

// ---------------------------------------------------------------------------
// Plan média
// ---------------------------------------------------------------------------

/** Entier positif tolérant les espaces et séparateurs de milliers saisis. */
const entierPositif = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s.]/g, ""))
  .refine((v) => v === "" || /^\d+$/.test(v), "Montant invalide")
  .transform((v) => (v === "" ? null : Number(v)));

const SchemaPlanMedia = z.object({
  postId: z.string().min(1),
  plateforme: z.nativeEnum(Plateforme),
  budgetPrevu: entierPositif,
  budgetDepense: entierPositif,
  dureeJours: entierPositif,
  audience: z.string().trim().max(2000).optional(),
  objectif: z.string().trim().optional(),
  boutonRedirection: z.string().trim().max(200).optional(),
});

/**
 * Crée ou met à jour l'achat média d'une publication sur une plateforme.
 * Une seule ligne par couple publication × plateforme : réenregistrer
 * remplace au lieu de dupliquer.
 */
export async function enregistrerPlanMedia(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const analyse = SchemaPlanMedia.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Saisie invalide." };
  }

  const donnees = analyse.data;
  const post = await postAutorise(acteur, donnees.postId);
  if (!post) return { erreur: "Publication introuvable." };

  const objectif =
    donnees.objectif && donnees.objectif in ObjectifPublicitaire
      ? (donnees.objectif as ObjectifPublicitaire)
      : null;

  await prisma.postMedia.upsert({
    where: {
      postId_plateforme: {
        postId: post.id,
        plateforme: donnees.plateforme,
      },
    },
    update: {
      budgetPrevu: donnees.budgetPrevu ?? 0,
      budgetDepense: donnees.budgetDepense,
      dureeJours: donnees.dureeJours,
      audience: donnees.audience || null,
      objectif,
      boutonRedirection: donnees.boutonRedirection || null,
    },
    create: {
      postId: post.id,
      plateforme: donnees.plateforme,
      budgetPrevu: donnees.budgetPrevu ?? 0,
      budgetDepense: donnees.budgetDepense,
      dureeJours: donnees.dureeJours,
      audience: donnees.audience || null,
      objectif,
      boutonRedirection: donnees.boutonRedirection || null,
    },
  });

  // Une publication qui reçoit un budget est de fait sponsorisée.
  await prisma.post.update({
    where: { id: post.id },
    data: { sponsorise: true },
  });

  revalidatePath(`/calendriers/${post.calendarId}/publication/${post.id}`);
  revalidatePath(`/calendriers/${post.calendarId}`);
  return {};
}

export async function supprimerPlanMedia(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const postId = String(formData.get("postId") ?? "");
  const plateforme = String(formData.get("plateforme") ?? "");

  const post = await postAutorise(acteur, postId);
  if (!post) return;

  await prisma.postMedia.deleteMany({
    where: { postId: post.id, plateforme: plateforme as Plateforme },
  });

  // Plus aucune ligne d'achat : la publication redevient organique.
  const restantes = await prisma.postMedia.count({ where: { postId: post.id } });
  if (restantes === 0) {
    await prisma.post.update({
      where: { id: post.id },
      data: { sponsorise: false },
    });
  }

  revalidatePath(`/calendriers/${post.calendarId}/publication/${post.id}`);
  revalidatePath(`/calendriers/${post.calendarId}`);
}

// ---------------------------------------------------------------------------
// Pilotage budgétaire mensuel
// ---------------------------------------------------------------------------

const SchemaBudgetCalendrier = z.object({
  calendarId: z.string().min(1),
  plateforme: z.nativeEnum(Plateforme),
  objectif: z.nativeEnum(ObjectifPublicitaire),
  budgetPrevu: entierPositif,
  budgetDepense: entierPositif,
  deltaReporte: entierPositif,
});

/**
 * Pose ou met à jour une enveloppe budgétaire du mois.
 * Une seule ligne par couple plateforme × objectif.
 */
export async function enregistrerBudgetCalendrier(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const analyse = SchemaBudgetCalendrier.safeParse(
    Object.fromEntries(formData),
  );
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Saisie invalide." };
  }

  const donnees = analyse.data;
  const calendrier = await calendrierAutorise(acteur, donnees.calendarId);
  if (!calendrier) return { erreur: "Calendrier introuvable." };

  await prisma.calendarBudget.upsert({
    where: {
      calendarId_plateforme_objectif: {
        calendarId: calendrier.id,
        plateforme: donnees.plateforme,
        objectif: donnees.objectif,
      },
    },
    update: {
      budgetPrevu: donnees.budgetPrevu ?? 0,
      budgetDepense: donnees.budgetDepense,
      deltaReporte: donnees.deltaReporte ?? 0,
    },
    create: {
      calendarId: calendrier.id,
      plateforme: donnees.plateforme,
      objectif: donnees.objectif,
      budgetPrevu: donnees.budgetPrevu ?? 0,
      budgetDepense: donnees.budgetDepense,
      deltaReporte: donnees.deltaReporte ?? 0,
    },
  });

  revalidatePath(`/calendriers/${calendrier.id}/pilotage`);
  return {};
}

export async function supprimerBudgetCalendrier(
  formData: FormData,
): Promise<void> {
  const acteur = await exigerActeur();
  const calendarId = String(formData.get("calendarId") ?? "");
  const calendrier = await calendrierAutorise(acteur, calendarId);
  if (!calendrier) return;

  await prisma.calendarBudget.deleteMany({
    where: {
      calendarId: calendrier.id,
      plateforme: String(formData.get("plateforme") ?? "") as Plateforme,
      objectif: String(formData.get("objectif") ?? "") as ObjectifPublicitaire,
    },
  });

  revalidatePath(`/calendriers/${calendrier.id}/pilotage`);
}
