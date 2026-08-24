"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { exiger, exigerActeur } from "@/lib/auth/session";
import { creerJeton, dateExpiration, lienInvitation } from "@/lib/invitations";
import type { Metier } from "@/generated/prisma/enums";

export type EtatGeneration = {
  /** Le lien en clair, renvoyé une seule fois — jamais relu depuis la base. */
  lien?: string;
  pour?: string;
  erreur?: string;
};

/**
 * Émet une invitation.
 *
 * Une seule invitation vivante par adresse : les précédentes encore en
 * attente sont révoquées. Sans cela, un lien remis il y a trois semaines
 * resterait exploitable en parallèle du nouveau, et personne ne saurait
 * lequel circule.
 */
export async function genererInvitation(
  _precedent: EtatGeneration,
  data: FormData,
): Promise<EtatGeneration> {
  const acteur = await exigerActeur();
  exiger(acteur, "admin.utilisateurs");

  const email = String(data.get("email") ?? "").trim().toLowerCase();
  const nom = String(data.get("nom") ?? "").trim();
  const metier = String(data.get("metier") ?? "");
  const roleKey = String(data.get("roleKey") ?? "");

  if (!email || !nom || !metier || !roleKey) {
    return { erreur: "Nom, adresse, métier et rôle sont tous nécessaires." };
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { erreur: "Adresse email invalide." };
  }

  const role = await prisma.role.findUnique({
    where: { organizationId_key: { organizationId: acteur.organizationId, key: roleKey } },
    select: { key: true },
  });
  if (!role) return { erreur: "Rôle inconnu." };

  const { jeton, empreinte } = creerJeton();

  await prisma.invitation.updateMany({
    where: {
      organizationId: acteur.organizationId,
      email,
      statut: "EN_ATTENTE",
    },
    data: { statut: "REVOQUEE", revoqueeLe: new Date() },
  });

  await prisma.invitation.create({
    data: {
      organizationId: acteur.organizationId,
      email,
      nom,
      metier: metier as Metier,
      roleKey: role.key,
      tokenHash: empreinte,
      expiresAt: dateExpiration(),
      createdById: acteur.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: acteur.organizationId,
      actorType: "USER",
      actorId: acteur.id,
      action: "invitation.emise",
      entityType: "Invitation",
      entityId: empreinte.slice(0, 12),
      after: { email, role: roleKey },
    },
  });

  revalidatePath("/administration/invitations");
  // Le lien remonte jusqu'ici et s'arrête là : il n'est ni journalisé, ni
  // stocké. S'il se perd, on en régénère un.
  return { lien: lienInvitation(jeton), pour: nom };
}

export async function revoquerInvitation(data: FormData): Promise<void> {
  const acteur = await exigerActeur();
  exiger(acteur, "admin.utilisateurs");

  const id = String(data.get("id") ?? "");
  if (!id) return;

  // Le filtre sur l'organisation empêche d'agir sur l'invitation d'une autre
  // structure en devinant un identifiant.
  await prisma.invitation.updateMany({
    where: { id, organizationId: acteur.organizationId, statut: "EN_ATTENTE" },
    data: { statut: "REVOQUEE", revoqueeLe: new Date() },
  });

  revalidatePath("/administration/invitations");
}
