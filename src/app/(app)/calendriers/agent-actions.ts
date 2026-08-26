"use server";

import { revalidatePath } from "next/cache";
import { exigerActeur } from "@/lib/auth/session";
import { genererProgramme } from "@/lib/social/agent";
import { Plateforme } from "@/generated/prisma/enums";

export type EtatAgent = { erreur?: string; succes?: string };

/**
 * Génère un programme social pour une marque et le dépose dans le calendrier.
 *
 * L'action ne fait que valider la saisie et déléguer à l'agent (permissions,
 * limite de débit et écriture y sont gérées). Elle ne publie rien : les posts
 * arrivent en « à rédiger », prêts à être relus.
 */
export async function genererProgrammeSocial(
  _precedent: EtatAgent,
  formData: FormData,
): Promise<EtatAgent> {
  const acteur = await exigerActeur();

  const brandId = String(formData.get("brandId") ?? "");
  if (!brandId) return { erreur: "Choisissez une marque." };

  const plateformes = formData
    .getAll("plateformes")
    .map(String)
    .filter((p): p is Plateforme => p in Plateforme);
  if (plateformes.length === 0) return { erreur: "Choisissez au moins un réseau." };

  const debutBrut = String(formData.get("debut") ?? "");
  const debut = debutBrut
    ? new Date(`${debutBrut}T09:00:00.000Z`)
    : new Date();
  if (Number.isNaN(debut.getTime())) return { erreur: "Date de début invalide." };

  const resultat = await genererProgramme(acteur, {
    brandId,
    thematique: String(formData.get("thematique") ?? "").trim() || undefined,
    objectif: String(formData.get("objectif") ?? "").trim() || undefined,
    consignes: String(formData.get("consignes") ?? "").trim() || undefined,
    plateformes,
    nombre: Number(formData.get("nombre") ?? 6),
    debut,
    cadenceJours: Number(formData.get("cadence") ?? 2),
  });

  if (!resultat.ok) return { erreur: resultat.erreur };

  revalidatePath("/calendriers");
  for (const id of resultat.calendriers) revalidatePath(`/calendriers/${id}`);

  return {
    succes: `${resultat.crees} post(s) générés et placés dans le calendrier, en « à rédiger ». Relisez-les avant publication.`,
  };
}
