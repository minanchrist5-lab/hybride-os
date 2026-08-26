"use server";

import { revalidatePath } from "next/cache";
import { exigerActeur } from "@/lib/auth/session";
import { transfererPost } from "@/lib/social/transfert";

export type EtatTransfert = {
  erreur?: string;
  succes?: string;
  cible?: "creation" | "production";
  id?: string;
};

/**
 * Transfère un post validé vers la fabrication : Création pour une image,
 * Production pour une vidéo. Délègue la logique à `transfererPost` (droits,
 * projet, création de la direction artistique ou du dossier).
 */
export async function transfererPublication(
  _precedent: EtatTransfert,
  formData: FormData,
): Promise<EtatTransfert> {
  const acteur = await exigerActeur();
  const postId = String(formData.get("postId") ?? "");
  const calendarId = String(formData.get("calendarId") ?? "");

  const resultat = await transfererPost(acteur, postId);
  if (!resultat.ok) return { erreur: resultat.erreur };

  if (calendarId) revalidatePath(`/calendriers/${calendarId}/publication/${postId}`);
  revalidatePath("/creation");
  revalidatePath("/production");

  return {
    succes:
      resultat.cible === "creation"
        ? "Publication transférée en Création : une direction artistique est ouverte pour la DA."
        : "Publication transférée en Production : un dossier est ouvert.",
    cible: resultat.cible,
    id: resultat.id,
  };
}
