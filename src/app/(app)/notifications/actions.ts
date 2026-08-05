"use server";

import { revalidatePath } from "next/cache";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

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
