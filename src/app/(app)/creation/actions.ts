"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { deposerFichier } from "@/lib/fichiers";
import { lireListe, lirePalette, RUBRIQUES_INTENTION } from "@/lib/creation";
import { RubriqueIntention } from "@/generated/prisma/enums";

export type EtatFormulaire = { erreur?: string; message?: string };

/**
 * Création : notes d'intention et directions artistiques.
 * Tout passe par « creation.produire », borné à la marque du projet.
 */

async function projetAutorise(
  acteur: Awaited<ReturnType<typeof exigerActeur>>,
  projectId: string,
) {
  const projet = await prisma.project.findFirst({
    where: { id: projectId, organizationId: acteur.organizationId },
    select: { id: true, brandId: true },
  });
  if (!projet) return null;
  return peut(acteur, "creation.produire", { brandId: projet.brandId })
    ? projet
    : null;
}

// ---------------------------------------------------------------------------
// Notes d'intention
// ---------------------------------------------------------------------------

export async function creerNoteIntention(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const projectId = String(formData.get("projectId") ?? "");
  const titre = String(formData.get("titre") ?? "").trim();

  const projet = await projetAutorise(acteur, projectId);
  if (!projet || !titre) return;

  // Les treize rubriques sont créées vides : une note se remplit, elle ne
  // se construit pas rubrique par rubrique.
  await prisma.intentNote.create({
    data: {
      organizationId: acteur.organizationId,
      projectId: projet.id,
      brandId: projet.brandId,
      titre,
      auteurId: acteur.id,
      sections: {
        create: RUBRIQUES_INTENTION.map((r) => ({
          rubrique: r.clef as RubriqueIntention,
          contenu: "",
        })),
      },
    },
  });

  revalidatePath("/creation");
}

const SchemaRubrique = z.object({
  noteId: z.string().min(1),
  rubrique: z.nativeEnum(RubriqueIntention),
  contenu: z.string().max(20000),
});

export async function enregistrerRubrique(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const analyse = SchemaRubrique.safeParse(Object.fromEntries(formData));
  if (!analyse.success) return { erreur: "Saisie invalide." };
  const d = analyse.data;

  const note = await prisma.intentNote.findFirst({
    where: { id: d.noteId, organizationId: acteur.organizationId },
    select: { id: true, projectId: true, brandId: true },
  });
  if (!note) return { erreur: "Note introuvable." };
  if (!peut(acteur, "creation.produire", { brandId: note.brandId })) {
    return { erreur: "Droit insuffisant." };
  }

  await prisma.intentNoteSection.upsert({
    where: { noteId_rubrique: { noteId: note.id, rubrique: d.rubrique } },
    update: { contenu: d.contenu, origine: "HUMAIN" },
    create: {
      noteId: note.id,
      rubrique: d.rubrique,
      contenu: d.contenu,
      origine: "HUMAIN",
    },
  });

  revalidatePath(`/creation/notes/${note.id}`);
  return { message: "Rubrique enregistrée." };
}

// ---------------------------------------------------------------------------
// Directions artistiques
// ---------------------------------------------------------------------------

export async function creerDirectionArtistique(
  formData: FormData,
): Promise<void> {
  const acteur = await exigerActeur();
  const projectId = String(formData.get("projectId") ?? "");
  const titre = String(formData.get("titre") ?? "").trim();

  const projet = await projetAutorise(acteur, projectId);
  if (!projet || !titre) return;

  await prisma.artDirection.create({
    data: {
      organizationId: acteur.organizationId,
      projectId: projet.id,
      brandId: projet.brandId,
      titre,
      auteurId: acteur.id,
    },
  });

  revalidatePath("/creation");
}

const SchemaTerritoire = z.object({
  artDirectionId: z.string().min(1),
  nom: z.string().trim().min(1, "Le nom du territoire est obligatoire.").max(200),
  intention: z.string().max(5000).optional(),
  motsCles: z.string().max(2000).optional(),
  palette: z.string().max(2000).optional(),
  typographies: z.string().max(2000).optional(),
  principesComposition: z.string().max(5000).optional(),
  reglesDeclinaison: z.string().max(5000).optional(),
  checklistCoherence: z.string().max(5000).optional(),
});

export async function enregistrerTerritoire(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const analyse = SchemaTerritoire.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Saisie invalide." };
  }
  const d = analyse.data;

  const da = await prisma.artDirection.findFirst({
    where: { id: d.artDirectionId, organizationId: acteur.organizationId },
    select: { id: true, brandId: true },
  });
  if (!da) return { erreur: "Direction artistique introuvable." };
  if (!peut(acteur, "creation.produire", { brandId: da.brandId })) {
    return { erreur: "Droit insuffisant." };
  }

  const dernier = await prisma.visualTerritory.findFirst({
    where: { artDirectionId: da.id },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  await prisma.visualTerritory.create({
    data: {
      artDirectionId: da.id,
      nom: d.nom,
      intention: d.intention || null,
      motsCles: lireListe(d.motsCles ?? ""),
      palette: lirePalette(d.palette ?? ""),
      typographies: lireListe(d.typographies ?? ""),
      principesComposition: d.principesComposition || null,
      reglesDeclinaison: d.reglesDeclinaison || null,
      checklistCoherence: lireListe(d.checklistCoherence ?? ""),
      position: (dernier?.position ?? 0) + 1,
    },
  });

  revalidatePath(`/creation/directions/${da.id}`);
  return { message: "Territoire ajouté." };
}

export async function supprimerTerritoire(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const territoire = await prisma.visualTerritory.findFirst({
    where: { id },
    select: { id: true, artDirection: { select: { id: true, brandId: true } } },
  });
  if (!territoire) return;
  if (!peut(acteur, "creation.produire", { brandId: territoire.artDirection.brandId })) {
    return;
  }

  await prisma.visualTerritory.delete({ where: { id } });
  revalidatePath(`/creation/directions/${territoire.artDirection.id}`);
}

/** Retient un territoire : la décision est portée par la direction. */
export async function retenirTerritoire(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const territoire = await prisma.visualTerritory.findFirst({
    where: { id },
    select: { id: true, nom: true, artDirection: { select: { id: true, brandId: true, projectId: true } } },
  });
  if (!territoire) return;
  const da = territoire.artDirection;
  if (!peut(acteur, "creation.produire", { brandId: da.brandId })) return;

  await prisma.artDirection.update({
    where: { id: da.id },
    data: { territoireRetenuId: territoire.id, statut: "VALIDEE" },
  });

  await prisma.domainEvent.create({
    data: {
      organizationId: acteur.organizationId,
      type: "territoire.retenu",
      entityType: "ArtDirection",
      entityId: da.id,
      brandId: da.brandId,
      projectId: da.projectId,
      actorId: acteur.id,
      payload: { territoireId: territoire.id, nom: territoire.nom },
    },
  });

  revalidatePath(`/creation/directions/${da.id}`);
}

const SchemaPrompt = z.object({
  territoryId: z.string().min(1),
  outil: z.string().trim().max(80).optional(),
  prompt: z.string().trim().min(1, "Le prompt est obligatoire.").max(8000),
  promptNegatif: z.string().max(4000).optional(),
  ratio: z.string().trim().max(20).optional(),
  note: z.string().max(2000).optional(),
});

export async function enregistrerPrompt(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const analyse = SchemaPrompt.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Saisie invalide." };
  }
  const d = analyse.data;

  const territoire = await prisma.visualTerritory.findFirst({
    where: { id: d.territoryId },
    select: { id: true, artDirection: { select: { id: true, brandId: true } } },
  });
  if (!territoire) return { erreur: "Territoire introuvable." };
  if (!peut(acteur, "creation.produire", { brandId: territoire.artDirection.brandId })) {
    return { erreur: "Droit insuffisant." };
  }

  await prisma.imagePrompt.create({
    data: {
      territoryId: territoire.id,
      outil: d.outil || "Générique",
      prompt: d.prompt,
      promptNegatif: d.promptNegatif || null,
      ratio: d.ratio || null,
      note: d.note || null,
      createdById: acteur.id,
    },
  });

  revalidatePath(`/creation/directions/${territoire.artDirection.id}`);
  return { message: "Prompt enregistré." };
}

const SchemaReference = z.object({
  territoryId: z.string().min(1),
  url: z.string().trim().min(1, "L'adresse du lien est obligatoire.").max(2000),
  legende: z.string().trim().max(300).optional(),
});

/**
 * Ajoute une référence visuelle externe à un territoire : un lien Pinterest,
 * une vidéo, ou toute page de référence visuelle en appui de la reco.
 * L'adresse est normalisée (https:// ajouté au besoin) puis validée.
 */
export async function enregistrerReference(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const analyse = SchemaReference.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Saisie invalide." };
  }
  const d = analyse.data;

  const brut = /^https?:\/\//i.test(d.url) ? d.url : `https://${d.url}`;
  let url: string;
  try {
    url = new URL(brut).toString();
  } catch {
    return { erreur: "Lien invalide : vérifiez l'adresse (https://…)." };
  }

  const territoire = await prisma.visualTerritory.findFirst({
    where: { id: d.territoryId },
    select: { id: true, artDirection: { select: { id: true, brandId: true } } },
  });
  if (!territoire) return { erreur: "Territoire introuvable." };
  if (!peut(acteur, "creation.produire", { brandId: territoire.artDirection.brandId })) {
    return { erreur: "Droit insuffisant." };
  }

  const dernier = await prisma.visualReference.findFirst({
    where: { territoryId: territoire.id },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  await prisma.visualReference.create({
    data: {
      territoryId: territoire.id,
      url,
      legende: d.legende || null,
      position: (dernier?.position ?? 0) + 1,
    },
  });

  revalidatePath(`/creation/directions/${territoire.artDirection.id}`);
  return { message: "Référence ajoutée." };
}

/**
 * Le DA joint un visuel réalisé : le fichier est déposé, puis rattaché au
 * territoire comme référence. Même liste que les liens externes, avec sa
 * vignette.
 */
export async function televerserVisuel(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const territoryId = String(formData.get("territoryId") ?? "");
  const legende = String(formData.get("legende") ?? "").trim();

  const territoire = await prisma.visualTerritory.findFirst({
    where: { id: territoryId },
    select: { id: true, artDirection: { select: { id: true, brandId: true } } },
  });
  if (!territoire) return { erreur: "Territoire introuvable." };
  if (!peut(acteur, "creation.produire", { brandId: territoire.artDirection.brandId })) {
    return { erreur: "Droit insuffisant." };
  }

  const depot = await deposerFichier(acteur, formData.get("fichier"), {
    entityType: "VisualTerritory",
    entityId: territoire.id,
  });
  if (!depot.ok) return { erreur: depot.message };

  const dernier = await prisma.visualReference.findFirst({
    where: { territoryId: territoire.id },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  await prisma.visualReference.create({
    data: {
      territoryId: territoire.id,
      assetId: depot.assetId,
      legende: legende || null,
      position: (dernier?.position ?? 0) + 1,
    },
  });

  revalidatePath(`/creation/directions/${territoire.artDirection.id}`);
  return { message: "Visuel ajouté." };
}

export async function supprimerReference(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const reference = await prisma.visualReference.findFirst({
    where: { id },
    select: {
      id: true,
      territory: {
        select: { artDirection: { select: { id: true, brandId: true } } },
      },
    },
  });
  if (!reference) return;
  const da = reference.territory.artDirection;
  if (!peut(acteur, "creation.produire", { brandId: da.brandId })) return;

  await prisma.visualReference.delete({ where: { id: reference.id } });
  revalidatePath(`/creation/directions/${da.id}`);
}
