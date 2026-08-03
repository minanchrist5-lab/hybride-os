"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigerActeur } from "@/lib/auth/session";
import { peut, type Acteur } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";

/**
 * Réglages éditoriaux d'une marque : piliers de contenu, campagnes et
 * marronniers. Ces données nourrissent la génération de calendrier — sans
 * pilier, pas de répartition possible.
 *
 * Toutes les actions rejouent la même garde : session, puis
 * `peut(..., "editorial.produire", { brandId })`, puis vérification que la
 * marque appartient bien à l'organisation de l'acteur.
 */

export type EtatReglage = { erreur?: string };

/** Résout la marque en s'assurant qu'elle est dans l'organisation et autorisée. */
async function marqueAutorisee(acteur: Acteur, brandId: string) {
  if (!peut(acteur, "editorial.produire", { brandId })) return null;
  const marque = await prisma.brand.findFirst({
    where: { id: brandId, organizationId: acteur.organizationId },
    select: { id: true },
  });
  return marque;
}

function rafraichir(brandId: string) {
  revalidatePath(`/calendriers/marques/${brandId}`);
}

// ---------------------------------------------------------------------------
// Piliers de contenu
// ---------------------------------------------------------------------------

const SchemaPilier = z.object({
  brandId: z.string().min(1),
  label: z.string().trim().min(1, "Donnez un nom au pilier.").max(80),
  description: z.string().trim().max(1000).optional(),
  couleur: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Couleur invalide.")
    .default("#3b6fd4"),
  partCible: z.coerce.number().int().min(0).max(100).default(25),
});

export async function creerPilier(
  _etat: EtatReglage,
  formData: FormData,
): Promise<EtatReglage> {
  const acteur = await exigerActeur();
  const analyse = SchemaPilier.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Formulaire invalide." };
  }
  const { brandId, label, description, couleur, partCible } = analyse.data;
  if (!(await marqueAutorisee(acteur, brandId))) {
    return { erreur: "Marque inaccessible." };
  }

  const dernier = await prisma.contentPillar.findFirst({
    where: { brandId },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  await prisma.contentPillar.create({
    data: {
      brandId,
      label,
      description: description || null,
      couleur,
      partCible,
      position: (dernier?.position ?? -1) + 1,
    },
  });
  rafraichir(brandId);
  return {};
}

const SchemaModifPilier = SchemaPilier.extend({
  id: z.string().min(1),
  isActive: z.union([z.literal("on"), z.undefined()]).optional(),
});

export async function modifierPilier(
  _etat: EtatReglage,
  formData: FormData,
): Promise<EtatReglage> {
  const acteur = await exigerActeur();
  const analyse = SchemaModifPilier.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Formulaire invalide." };
  }
  const { id, brandId, label, description, couleur, partCible, isActive } =
    analyse.data;
  if (!(await marqueAutorisee(acteur, brandId))) {
    return { erreur: "Marque inaccessible." };
  }

  await prisma.contentPillar.updateMany({
    where: { id, brandId },
    data: {
      label,
      description: description || null,
      couleur,
      partCible,
      isActive: isActive === "on",
    },
  });
  rafraichir(brandId);
  return {};
}

export async function supprimerPilier(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  const brandId = String(formData.get("brandId") ?? "");
  if (!id || !brandId || !(await marqueAutorisee(acteur, brandId))) return;
  await prisma.contentPillar.deleteMany({ where: { id, brandId } });
  rafraichir(brandId);
}

// ---------------------------------------------------------------------------
// Campagnes
// ---------------------------------------------------------------------------

const SchemaCampagne = z.object({
  brandId: z.string().min(1),
  name: z.string().trim().min(1, "Donnez un nom à la campagne.").max(120),
  objectif: z.string().trim().max(2000).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  couleur: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Couleur invalide.")
    .default("#f26522"),
});

export async function creerCampagne(
  _etat: EtatReglage,
  formData: FormData,
): Promise<EtatReglage> {
  const acteur = await exigerActeur();
  const brut = Object.fromEntries(formData);
  const analyse = SchemaCampagne.safeParse({
    ...brut,
    startDate: brut.startDate || undefined,
    endDate: brut.endDate || undefined,
  });
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Formulaire invalide." };
  }
  const { brandId, name, objectif, startDate, endDate, couleur } = analyse.data;
  if (!(await marqueAutorisee(acteur, brandId))) {
    return { erreur: "Marque inaccessible." };
  }
  if (startDate && endDate && endDate < startDate) {
    return { erreur: "La fin ne peut pas précéder le début." };
  }

  await prisma.campaign.create({
    data: {
      organizationId: acteur.organizationId,
      brandId,
      name,
      objectif: objectif || null,
      startDate: startDate ? new Date(`${startDate}T00:00:00.000Z`) : null,
      endDate: endDate ? new Date(`${endDate}T00:00:00.000Z`) : null,
      couleur,
      createdById: acteur.id,
    },
  });
  rafraichir(brandId);
  return {};
}

export async function supprimerCampagne(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  const brandId = String(formData.get("brandId") ?? "");
  if (!id || !brandId || !(await marqueAutorisee(acteur, brandId))) return;
  // Les publications rattachées voient simplement leur campagne se vider
  // (onDelete: SetNull côté schéma) : rien n'est perdu.
  await prisma.campaign.deleteMany({ where: { id, brandId } });
  rafraichir(brandId);
}

// ---------------------------------------------------------------------------
// Marronniers (dates-clés)
// ---------------------------------------------------------------------------

const SchemaMarronnier = z.object({
  brandId: z.string().min(1),
  label: z.string().trim().min(1, "Nommez la date-clé.").max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide."),
  recurrentAnnuel: z.union([z.literal("on"), z.undefined()]).optional(),
  portee: z.enum(["marque", "agence"]).default("marque"),
  note: z.string().trim().max(1000).optional(),
});

export async function creerMarronnier(
  _etat: EtatReglage,
  formData: FormData,
): Promise<EtatReglage> {
  const acteur = await exigerActeur();
  const analyse = SchemaMarronnier.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Formulaire invalide." };
  }
  const { brandId, label, date, recurrentAnnuel, portee, note } = analyse.data;
  if (!(await marqueAutorisee(acteur, brandId))) {
    return { erreur: "Marque inaccessible." };
  }

  await prisma.keyDate.create({
    data: {
      organizationId: acteur.organizationId,
      // « agence » : la date vaut pour toutes les marques (brandId nul).
      brandId: portee === "agence" ? null : brandId,
      label,
      date: new Date(`${date}T00:00:00.000Z`),
      recurrentAnnuel: recurrentAnnuel === "on",
      note: note || null,
    },
  });
  rafraichir(brandId);
  return {};
}

export async function supprimerMarronnier(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  const brandId = String(formData.get("brandId") ?? "");
  if (!id || !brandId || !(await marqueAutorisee(acteur, brandId))) return;
  // On ne laisse supprimer que les dates de cette marque OU les dates
  // d'agence de la même organisation : jamais celles d'une autre marque.
  await prisma.keyDate.deleteMany({
    where: {
      id,
      organizationId: acteur.organizationId,
      OR: [{ brandId }, { brandId: null }],
    },
  });
  rafraichir(brandId);
}
