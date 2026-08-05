"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { checklistPourType } from "@/lib/production";
import {
  StatutCasting,
  StatutProduction,
  TypeProduction,
} from "@/generated/prisma/enums";

export type EtatFormulaire = { erreur?: string; message?: string };

/** Tout le module passe par « production.gerer », borné à la marque. */
async function dossierAutorise(
  acteur: Awaited<ReturnType<typeof exigerActeur>>,
  dossierId: string,
) {
  const dossier = await prisma.productionDossier.findFirst({
    where: { id: dossierId, organizationId: acteur.organizationId },
    select: { id: true, brandId: true },
  });
  if (!dossier) return null;
  return peut(acteur, "production.gerer", { brandId: dossier.brandId })
    ? dossier
    : null;
}

const SchemaDossier = z.object({
  projectId: z.string().min(1),
  titre: z.string().trim().min(1, "Le titre est obligatoire.").max(200),
  type: z.nativeEnum(TypeProduction),
  resume: z.string().max(5000).optional(),
});

/**
 * Crée un dossier et instancie sa checklist selon le type.
 * Une checklist générique ne serait cochée par personne.
 */
export async function creerDossier(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const analyse = SchemaDossier.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Saisie invalide." };
  }
  const d = analyse.data;

  const projet = await prisma.project.findFirst({
    where: { id: d.projectId, organizationId: acteur.organizationId },
    select: { id: true, brandId: true },
  });
  if (!projet || !peut(acteur, "production.gerer", { brandId: projet.brandId })) {
    return { erreur: "Droit insuffisant." };
  }

  const points = checklistPourType(d.type);

  await prisma.productionDossier.create({
    data: {
      organizationId: acteur.organizationId,
      projectId: projet.id,
      brandId: projet.brandId,
      titre: d.titre,
      type: d.type,
      resume: d.resume || null,
      responsableId: acteur.id,
      createdById: acteur.id,
      checklist: {
        create: points.map((p, index) => ({
          rubrique: p.rubrique,
          libelle: p.libelle,
          position: index,
        })),
      },
    },
  });

  revalidatePath("/production");
  return { message: "Dossier créé." };
}

export async function changerStatutDossier(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  const statut = String(formData.get("statut") ?? "");

  if (!(await dossierAutorise(acteur, id))) return;
  if (!(statut in StatutProduction)) return;

  await prisma.productionDossier.update({
    where: { id },
    data: { statut: statut as StatutProduction },
  });
  revalidatePath(`/production/${id}`);
}

/** Coche ou décoche un point de checklist. */
export async function basculerPoint(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const point = await prisma.productionChecklistItem.findFirst({
    where: { id },
    select: { id: true, fait: true, dossierId: true },
  });
  if (!point) return;
  if (!(await dossierAutorise(acteur, point.dossierId))) return;

  await prisma.productionChecklistItem.update({
    where: { id },
    data: {
      fait: !point.fait,
      faitLe: point.fait ? null : new Date(),
      faitParId: point.fait ? null : acteur.id,
    },
  });
  revalidatePath(`/production/${point.dossierId}`);
}

// ---------------------------------------------------------------------------
// Storyboard et shot list
// ---------------------------------------------------------------------------

export async function ajouterScene(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const titre = String(formData.get("titre") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const lieu = String(formData.get("lieu") ?? "").trim();

  if (!(await dossierAutorise(acteur, dossierId))) {
    return { erreur: "Droit insuffisant." };
  }
  if (!titre) return { erreur: "Le titre de la scène est obligatoire." };

  const derniere = await prisma.productionScene.findFirst({
    where: { dossierId },
    orderBy: { numero: "desc" },
    select: { numero: true },
  });
  const numero = (derniere?.numero ?? 0) + 1;

  await prisma.productionScene.create({
    data: {
      dossierId,
      numero,
      titre,
      description: description || null,
      lieu: lieu || null,
      position: numero,
    },
  });

  revalidatePath(`/production/${dossierId}`);
  return { message: `Scène ${numero} ajoutée.` };
}

export async function ajouterPlan(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const sceneId = String(formData.get("sceneId") ?? "");

  const scene = await prisma.productionScene.findFirst({
    where: { id: sceneId },
    select: { id: true, numero: true, dossierId: true },
  });
  if (!scene) return { erreur: "Scène introuvable." };
  if (!(await dossierAutorise(acteur, scene.dossierId))) {
    return { erreur: "Droit insuffisant." };
  }

  const dernier = await prisma.productionShot.count({
    where: { sceneId: scene.id },
  });

  await prisma.productionShot.create({
    data: {
      sceneId: scene.id,
      numero: `${scene.numero}.${dernier + 1}`,
      valeurPlan: String(formData.get("valeurPlan") ?? "").trim() || null,
      mouvement: String(formData.get("mouvement") ?? "").trim() || null,
      duree: String(formData.get("duree") ?? "").trim() || null,
      description: String(formData.get("description") ?? "").trim() || null,
      position: dernier + 1,
    },
  });

  revalidatePath(`/production/${scene.dossierId}`);
  return { message: "Plan ajouté." };
}

export async function basculerPlanTourne(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const plan = await prisma.productionShot.findFirst({
    where: { id },
    select: { id: true, tourne: true, scene: { select: { dossierId: true } } },
  });
  if (!plan) return;
  if (!(await dossierAutorise(acteur, plan.scene.dossierId))) return;

  await prisma.productionShot.update({
    where: { id },
    data: { tourne: !plan.tourne },
  });
  revalidatePath(`/production/${plan.scene.dossierId}`);
}

// ---------------------------------------------------------------------------
// Casting, lieux, équipe, matériel
// ---------------------------------------------------------------------------

export async function ajouterCasting(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const nom = String(formData.get("nom") ?? "").trim();
  if (!nom || !(await dossierAutorise(acteur, dossierId))) return;

  await prisma.castingCandidate.create({
    data: {
      dossierId,
      nom,
      role: String(formData.get("role") ?? "").trim() || null,
      contact: String(formData.get("contact") ?? "").trim() || null,
    },
  });
  revalidatePath(`/production/${dossierId}`);
}

export async function changerStatutCasting(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  const statut = String(formData.get("statut") ?? "");

  const candidat = await prisma.castingCandidate.findFirst({
    where: { id },
    select: { id: true, dossierId: true },
  });
  if (!candidat) return;
  if (!(await dossierAutorise(acteur, candidat.dossierId))) return;
  if (!(statut in StatutCasting)) return;

  await prisma.castingCandidate.update({
    where: { id },
    data: { statut: statut as StatutCasting },
  });
  revalidatePath(`/production/${candidat.dossierId}`);
}

export async function ajouterLieu(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const nom = String(formData.get("nom") ?? "").trim();
  if (!nom || !(await dossierAutorise(acteur, dossierId))) return;

  await prisma.productionLocation.create({
    data: {
      dossierId,
      nom,
      adresse: String(formData.get("adresse") ?? "").trim() || null,
      autorisationRequise: formData.get("autorisationRequise") === "on",
    },
  });
  revalidatePath(`/production/${dossierId}`);
}

export async function basculerAutorisationLieu(
  formData: FormData,
): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const lieu = await prisma.productionLocation.findFirst({
    where: { id },
    select: { id: true, autorisationObtenue: true, dossierId: true },
  });
  if (!lieu) return;
  if (!(await dossierAutorise(acteur, lieu.dossierId))) return;

  await prisma.productionLocation.update({
    where: { id },
    data: { autorisationObtenue: !lieu.autorisationObtenue },
  });
  revalidatePath(`/production/${lieu.dossierId}`);
}

export async function ajouterMembreEquipe(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const nom = String(formData.get("nom") ?? "").trim();
  const poste = String(formData.get("poste") ?? "").trim();
  if (!nom || !poste || !(await dossierAutorise(acteur, dossierId))) return;

  await prisma.crewAssignment.create({
    data: {
      dossierId,
      nom,
      poste,
      contact: String(formData.get("contact") ?? "").trim() || null,
    },
  });
  revalidatePath(`/production/${dossierId}`);
}

export async function ajouterMateriel(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const libelle = String(formData.get("libelle") ?? "").trim();
  if (!libelle || !(await dossierAutorise(acteur, dossierId))) return;

  const quantite = Number(formData.get("quantite") ?? 1);

  await prisma.equipmentItem.create({
    data: {
      dossierId,
      libelle,
      quantite: Number.isFinite(quantite) && quantite > 0 ? quantite : 1,
      fournisseur: String(formData.get("fournisseur") ?? "").trim() || null,
    },
  });
  revalidatePath(`/production/${dossierId}`);
}

export async function basculerMaterielConfirme(
  formData: FormData,
): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const item = await prisma.equipmentItem.findFirst({
    where: { id },
    select: { id: true, confirme: true, dossierId: true },
  });
  if (!item) return;
  if (!(await dossierAutorise(acteur, item.dossierId))) return;

  await prisma.equipmentItem.update({
    where: { id },
    data: { confirme: !item.confirme },
  });
  revalidatePath(`/production/${item.dossierId}`);
}

// ---------------------------------------------------------------------------
// Feuille de service et droits à l'image
// ---------------------------------------------------------------------------

export async function enregistrerFeuilleService(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const jour = String(formData.get("jour") ?? "");

  if (!(await dossierAutorise(acteur, dossierId))) {
    return { erreur: "Droit insuffisant." };
  }
  if (!jour) return { erreur: "La date du jour de tournage est obligatoire." };

  const donnees = {
    lieuPrincipal: String(formData.get("lieuPrincipal") ?? "").trim() || null,
    heureAppel: String(formData.get("heureAppel") ?? "").trim() || null,
    heureFin: String(formData.get("heureFin") ?? "").trim() || null,
    meteo: String(formData.get("meteo") ?? "").trim() || null,
    transport: String(formData.get("transport") ?? "").trim() || null,
    restauration: String(formData.get("restauration") ?? "").trim() || null,
    hebergement: String(formData.get("hebergement") ?? "").trim() || null,
    contactUrgence: String(formData.get("contactUrgence") ?? "").trim() || null,
    consignes: String(formData.get("consignes") ?? "").trim() || null,
  };

  await prisma.callSheet.upsert({
    where: { dossierId_jour: { dossierId, jour: new Date(jour) } },
    update: donnees,
    create: { dossierId, jour: new Date(jour), ...donnees },
  });

  revalidatePath(`/production/${dossierId}`);
  return { message: "Feuille de service enregistrée." };
}

export async function ajouterAutorisation(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const sujet = String(formData.get("sujet") ?? "").trim();
  if (!sujet || !(await dossierAutorise(acteur, dossierId))) return;

  await prisma.imageRelease.create({
    data: {
      dossierId,
      sujet,
      type: String(formData.get("type") ?? "PERSONNE"),
    },
  });
  revalidatePath(`/production/${dossierId}`);
}

export async function basculerAutorisationSignee(
  formData: FormData,
): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const release = await prisma.imageRelease.findFirst({
    where: { id },
    select: { id: true, signe: true, dossierId: true },
  });
  if (!release) return;
  if (!(await dossierAutorise(acteur, release.dossierId))) return;

  await prisma.imageRelease.update({
    where: { id },
    data: {
      signe: !release.signe,
      signeLe: release.signe ? null : new Date(),
    },
  });
  revalidatePath(`/production/${release.dossierId}`);
}
