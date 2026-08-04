"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { condenserJeton, creerJeton, urlPartage } from "@/lib/portail/jetons";

/**
 * Partage d'un livrable au client.
 *
 * Le lien porte un périmètre explicite : on partage des livrables nommés,
 * jamais un projet entier par défaut. Il expire, il est révocable, et son
 * jeton n'est stocké que sous forme de condensat.
 */

export type EtatPartage = { erreur?: string; url?: string };

const SchemaPartage = z.object({
  deliverableId: z.string().min(1),
  purpose: z.enum(["CONSULTATION", "VALIDATION"]),
  joursValidite: z.coerce.number().int().min(1).max(180),
  label: z.string().trim().max(200).optional(),
  passcode: z.string().trim().max(100).optional(),
  allowDownload: z.string().optional(),
});

export async function creerLienPartage(
  _etat: EtatPartage,
  formData: FormData,
): Promise<EtatPartage> {
  const acteur = await exigerActeur();
  const analyse = SchemaPartage.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Saisie invalide." };
  }

  const donnees = analyse.data;

  const livrable = await prisma.deliverable.findFirst({
    where: {
      id: donnees.deliverableId,
      organizationId: acteur.organizationId,
    },
    select: { id: true, brandId: true, projectId: true, title: true },
  });
  if (!livrable) return { erreur: "Livrable introuvable." };

  if (!peut(acteur, "livrable.partager", { brandId: livrable.brandId })) {
    return { erreur: "Vous n'avez pas le droit de partager ce livrable." };
  }

  const jeton = creerJeton();
  const expiration = new Date();
  expiration.setDate(expiration.getDate() + donnees.joursValidite);

  const lien = await prisma.shareLink.create({
    data: {
      organizationId: acteur.organizationId,
      projectId: livrable.projectId,
      tokenHash: condenserJeton(jeton),
      purpose: donnees.purpose,
      label: donnees.label || livrable.title,
      passcodeHash: donnees.passcode
        ? await bcrypt.hash(donnees.passcode, 10)
        : null,
      expiresAt: expiration,
      allowDownload: donnees.allowDownload === "on",
      createdById: acteur.id,
      items: { create: { deliverableId: livrable.id } },
    },
    select: { id: true },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: acteur.organizationId,
      actorType: "USER",
      actorId: acteur.id,
      action: "livrable.partage",
      entityType: "ShareLink",
      entityId: lien.id,
      after: {
        livrable: livrable.title,
        usage: donnees.purpose,
        expire: expiration.toISOString(),
      },
    },
  });

  revalidatePath(`/livrables/${livrable.id}`);

  // Le jeton en clair ne repassera jamais : c'est le seul moment où on peut
  // le remettre à l'utilisateur.
  return { url: urlPartage(jeton) };
}

export async function revoquerLienPartage(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const shareLinkId = String(formData.get("shareLinkId") ?? "");
  const deliverableId = String(formData.get("deliverableId") ?? "");

  const lien = await prisma.shareLink.findFirst({
    where: { id: shareLinkId, organizationId: acteur.organizationId },
    select: { id: true, project: { select: { brandId: true } } },
  });
  if (!lien) return;
  if (!peut(acteur, "livrable.partager", { brandId: lien.project.brandId })) {
    return;
  }

  await prisma.shareLink.update({
    where: { id: lien.id },
    data: { revokedAt: new Date(), revokedById: acteur.id },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: acteur.organizationId,
      actorType: "USER",
      actorId: acteur.id,
      action: "partage.revoque",
      entityType: "ShareLink",
      entityId: lien.id,
      after: {},
    },
  });

  revalidatePath(`/livrables/${deliverableId}`);
}
