"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

/**
 * Mur des potins : publication anonyme.
 *
 * L'action ne lit l'acteur que pour connaître son organisation — jamais
 * pour l'attribuer au message. Aucune trace de l'auteur n'est écrite : c'est
 * la condition de l'anonymat promis à l'écran.
 */

export type EtatPotin = { erreur?: string; ok?: boolean };

const SchemaPotin = z.object({
  contenu: z
    .string()
    .trim()
    .min(1, "Écrivez quelque chose.")
    .max(1000, "1000 caractères maximum."),
});

export async function publierPotin(
  _etat: EtatPotin,
  formData: FormData,
): Promise<EtatPotin> {
  const acteur = await exigerActeur();

  const analyse = SchemaPotin.safeParse({ contenu: formData.get("contenu") });
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Message invalide." };
  }

  await prisma.potin.create({
    data: {
      organizationId: acteur.organizationId,
      contenu: analyse.data.contenu,
    },
  });

  revalidatePath("/potins");
  return { ok: true };
}

/**
 * Suppression — réservée à la modération. Un mur anonyme a besoin d'un
 * garde-fou : seuls ceux qui gèrent les utilisateurs peuvent retirer un
 * message, et seulement dans leur propre organisation.
 */
export async function supprimerPotin(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  if (!acteur.permissions.has("admin.utilisateurs")) return;

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await prisma.potin.deleteMany({
    where: { id, organizationId: acteur.organizationId },
  });

  revalidatePath("/potins");
}
