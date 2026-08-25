"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { dateMetier } from "@/lib/routine";
import { TypeActivite, FrequenceActivite } from "@/generated/prisma/enums";

/**
 * « Mon temps » : tout est personnel. Chaque opération est bornée à
 * l'utilisateur courant — on ne lit ni ne modifie la routine d'un autre.
 */

export type EtatFormulaire = { erreur?: string; message?: string };

const COULEURS = [
  "#2f7dff", "#a78bfa", "#f26522", "#2dd4bf", "#fbbf24",
  "#f472b6", "#34d399", "#60a5fa", "#f87171",
];

export async function creerCategorie(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const nom = String(formData.get("nom") ?? "").trim();
  if (!nom) return;

  const nb = await prisma.routineCategorie.count({ where: { userId: acteur.id } });
  await prisma.routineCategorie.create({
    data: {
      organizationId: acteur.organizationId,
      userId: acteur.id,
      nom,
      couleur: COULEURS[nb % COULEURS.length],
      position: nb,
    },
  });
  revalidatePath("/mon-temps");
}

const SchemaActivite = z.object({
  titre: z.string().trim().min(1, "Le titre est obligatoire.").max(200),
  categorieId: z.string().optional(),
  type: z.nativeEnum(TypeActivite),
  cibleMinutes: z.string().optional(),
  frequence: z.nativeEnum(FrequenceActivite),
  jours: z.string().optional(),
});

export async function creerActivite(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const analyse = SchemaActivite.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Saisie invalide." };
  }
  const d = analyse.data;

  // La catégorie, si fournie, doit appartenir à la personne.
  let categorieId: string | null = null;
  if (d.categorieId) {
    const cat = await prisma.routineCategorie.findFirst({
      where: { id: d.categorieId, userId: acteur.id },
      select: { id: true },
    });
    categorieId = cat?.id ?? null;
  }

  const cibleMinutes = Math.max(0, Number(d.cibleMinutes) || 0);
  const nb = await prisma.routineActivite.count({
    where: { userId: acteur.id, archivee: false },
  });

  await prisma.routineActivite.create({
    data: {
      organizationId: acteur.organizationId,
      userId: acteur.id,
      categorieId,
      titre: d.titre,
      type: d.type,
      cibleSecondes: d.type === "MINUTEUR" ? cibleMinutes * 60 : 0,
      frequence: d.frequence,
      jours: d.frequence === "JOURS_CHOISIS" ? (d.jours || null) : null,
      position: nb,
    },
  });
  revalidatePath("/mon-temps");
  return { message: "Activité ajoutée." };
}

async function activiteDeLacteur(acteurId: string, activiteId: string) {
  return prisma.routineActivite.findFirst({
    where: { id: activiteId, userId: acteurId },
    select: { id: true, type: true },
  });
}

/** Coche / décoche une activité pour aujourd'hui (date métier). */
export async function basculerCoche(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const activiteId = String(formData.get("activiteId") ?? "");
  const activite = await activiteDeLacteur(acteur.id, activiteId);
  if (!activite) return;

  const date = dateMetier();
  const existant = await prisma.routineJournal.findUnique({
    where: { activiteId_date: { activiteId, date } },
    select: { id: true },
  });
  if (existant) {
    await prisma.routineJournal.delete({ where: { id: existant.id } });
  } else {
    await prisma.routineJournal.create({
      data: { activiteId, date, realise: 1 },
    });
  }
  revalidatePath("/mon-temps");
}

/** Ajoute des secondes mesurées au journal du jour (activité au minuteur). */
export async function enregistrerTemps(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const activiteId = String(formData.get("activiteId") ?? "");
  const secondes = Math.round(Number(formData.get("secondes")) || 0);
  if (secondes <= 0) return;

  const activite = await activiteDeLacteur(acteur.id, activiteId);
  if (!activite) return;

  const date = dateMetier();
  await prisma.routineJournal.upsert({
    where: { activiteId_date: { activiteId, date } },
    update: { realise: { increment: secondes } },
    create: { activiteId, date, realise: secondes },
  });
  revalidatePath("/mon-temps");
}

/**
 * Mesure le temps passé sur une tâche d'agence. La tâche de la semaine est
 * ainsi chronométrée sans quitter « Mon temps » : on crée à la volée une
 * activité miroir (catégorie « Tâches »), puis on cumule les secondes du jour.
 * C'est ce qui répond à « combien de temps prennent mes tâches ».
 */
export async function enregistrerTempsTache(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const taskId = String(formData.get("taskId") ?? "");
  const secondes = Math.round(Number(formData.get("secondes")) || 0);
  if (secondes <= 0) return;

  const tache = await prisma.task.findFirst({
    where: { id: taskId, assigneeId: acteur.id },
    select: { id: true, title: true, estimatedMinutes: true },
  });
  if (!tache) return;

  // Activité miroir, une par (personne, tâche).
  let activite = await prisma.routineActivite.findFirst({
    where: { userId: acteur.id, taskId: tache.id },
    select: { id: true },
  });
  if (!activite) {
    // Catégorie « Tâches », créée une fois.
    let categorie = await prisma.routineCategorie.findFirst({
      where: { userId: acteur.id, nom: "Tâches" },
      select: { id: true },
    });
    if (!categorie) {
      categorie = await prisma.routineCategorie.create({
        data: {
          organizationId: acteur.organizationId,
          userId: acteur.id,
          nom: "Tâches",
          couleur: "#2f7dff",
          position: -1,
        },
        select: { id: true },
      });
    }
    activite = await prisma.routineActivite.create({
      data: {
        organizationId: acteur.organizationId,
        userId: acteur.id,
        categorieId: categorie.id,
        taskId: tache.id,
        titre: tache.title,
        type: "MINUTEUR",
        cibleSecondes: (tache.estimatedMinutes ?? 0) * 60,
      },
      select: { id: true },
    });
  }

  const date = dateMetier();
  await prisma.routineJournal.upsert({
    where: { activiteId_date: { activiteId: activite.id, date } },
    update: { realise: { increment: secondes } },
    create: { activiteId: activite.id, date, realise: secondes },
  });
  revalidatePath("/mon-temps");
}

export async function archiverActivite(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const activiteId = String(formData.get("activiteId") ?? "");
  const activite = await activiteDeLacteur(acteur.id, activiteId);
  if (!activite) return;
  await prisma.routineActivite.update({
    where: { id: activite.id },
    data: { archivee: true },
  });
  revalidatePath("/mon-temps");
}
