"use server";

import { revalidatePath } from "next/cache";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { CANAUX_NOTIFICATION } from "@/lib/notifications";

/**
 * Notifications.
 *
 * Une notification appartient à une seule personne : toutes les opérations
 * sont bornées à `userId`, sans autre contrôle de permission à faire — on
 * ne peut ni lire ni marquer celle d'un autre.
 */

export async function marquerLue(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  await prisma.notification.updateMany({
    where: { id, userId: acteur.id, readAt: null },
    data: { readAt: new Date() },
  });

  revalidatePath("/notifications");
}

export async function marquerToutLu(): Promise<void> {
  const acteur = await exigerActeur();

  await prisma.notification.updateMany({
    where: { userId: acteur.id, readAt: null },
    data: { readAt: new Date() },
  });

  revalidatePath("/notifications");
}

/**
 * Enregistre les préférences de notification. Une case cochée = canal actif ;
 * on écrit une ligne par canal pour figer le choix, y compris « éteint »,
 * afin qu'il l'emporte sur le défaut.
 */
export async function enregistrerPreferencesNotification(
  formData: FormData,
): Promise<void> {
  const acteur = await exigerActeur();

  for (const canal of CANAUX_NOTIFICATION) {
    const actif = formData.get(canal.cle) === "on";
    await prisma.notificationPreference.upsert({
      where: { userId_cle: { userId: acteur.id, cle: canal.cle } },
      update: { actif },
      create: { userId: acteur.id, cle: canal.cle, actif },
    });
  }

  revalidatePath("/notifications");
}
