"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { createHmac } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { adresseIp, condenserJeton } from "@/lib/portail/jetons";
import { DeliverableStatus } from "@/generated/prisma/enums";

/**
 * Actions du portail client.
 *
 * Aucune session interne n'existe ici : l'identité vient du jeton présent
 * dans l'URL, et rien d'autre. Chaque action revérifie le jeton, l'expiration
 * et la révocation — un lien révoqué entre deux clics ne doit pas pouvoir
 * agir.
 */

export type EtatPortail = { erreur?: string; succes?: string };

/** Marque d'un code d'accès validé, liée au lien et au secret du serveur. */
function empreinteCode(shareLinkId: string): string {
  return createHmac("sha256", process.env.AUTH_SECRET ?? "sans-secret")
    .update(`partage:${shareLinkId}`)
    .digest("hex");
}

/** Nom du cookie marquant un code validé. Interne : dans un fichier
 *  « use server », tout export doit être une fonction asynchrone. */
function nomCookieCode(shareLinkId: string): string {
  return `partage_${shareLinkId}`;
}

/**
 * Résout un jeton en lien utilisable. Renvoie null si le lien n'existe pas,
 * a expiré ou a été révoqué — sans distinguer les trois cas côté client.
 */
export async function resoudreLien(jeton: string) {
  const lien = await prisma.shareLink.findUnique({
    where: { tokenHash: condenserJeton(jeton) },
    select: {
      id: true,
      organizationId: true,
      purpose: true,
      label: true,
      passcodeHash: true,
      expiresAt: true,
      revokedAt: true,
      allowDownload: true,
      project: {
        select: {
          id: true,
          name: true,
          brand: { select: { name: true } },
        },
      },
      items: {
        select: {
          deliverable: {
            select: {
              id: true,
              title: true,
              kind: true,
              status: true,
              description: true,
              currentVersion: true,
              versions: {
                orderBy: { version: "desc" },
                take: 1,
                select: { version: true, notes: true, createdAt: true },
              },
            },
          },
        },
      },
    },
  });

  if (!lien) return null;
  if (lien.revokedAt) return null;
  if (lien.expiresAt < new Date()) return null;
  return lien;
}

export async function codeValide(shareLinkId: string): Promise<boolean> {
  const magasin = await cookies();
  return magasin.get(nomCookieCode(shareLinkId))?.value === empreinteCode(shareLinkId);
}

const SchemaCode = z.object({
  jeton: z.string().min(1),
  code: z.string().min(1, "Saisissez le code d'accès."),
});

export async function verifierCode(
  _etat: EtatPortail,
  formData: FormData,
): Promise<EtatPortail> {
  const analyse = SchemaCode.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Saisie invalide." };
  }

  const lien = await resoudreLien(analyse.data.jeton);
  if (!lien?.passcodeHash) return { erreur: "Lien indisponible." };

  const bon = await bcrypt.compare(analyse.data.code, lien.passcodeHash);
  if (!bon) return { erreur: "Code d'accès incorrect." };

  const magasin = await cookies();
  magasin.set(nomCookieCode(lien.id), empreinteCode(lien.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: lien.expiresAt,
    path: `/partage`,
  });

  revalidatePath(`/partage/${analyse.data.jeton}`);
  return {};
}

// ---------------------------------------------------------------------------
// Décision du client
// ---------------------------------------------------------------------------

const SchemaDecision = z.object({
  jeton: z.string().min(1),
  deliverableId: z.string().min(1),
  decision: z.enum(["APPROBATION", "DEMANDE_DE_CORRECTION"]),
  nom: z.string().trim().min(2, "Indiquez votre nom."),
  commentaire: z.string().trim().max(5000).optional(),
});

export async function enregistrerDecisionClient(
  _etat: EtatPortail,
  formData: FormData,
): Promise<EtatPortail> {
  const analyse = SchemaDecision.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Saisie invalide." };
  }

  const donnees = analyse.data;
  const lien = await resoudreLien(donnees.jeton);
  if (!lien) return { erreur: "Ce lien n'est plus valide." };
  if (lien.purpose !== "VALIDATION") {
    return { erreur: "Ce lien est en consultation seule." };
  }
  if (lien.passcodeHash && !(await codeValide(lien.id))) {
    return { erreur: "Code d'accès requis." };
  }

  // Le livrable doit faire partie du périmètre du lien.
  const dansPerimetre = lien.items.some(
    (i) => i.deliverable.id === donnees.deliverableId,
  );
  if (!dansPerimetre) return { erreur: "Élément hors du périmètre partagé." };

  const livrable = await prisma.deliverable.findUnique({
    where: { id: donnees.deliverableId },
    select: { id: true, projectId: true, currentVersion: true },
  });
  if (!livrable) return { erreur: "Élément introuvable." };

  const entetes = await headers();
  const ip = adresseIp(entetes);
  const agent = entetes.get("user-agent");

  // La demande de validation client ouverte, s'il y en a une.
  const demande = await prisma.approval.findFirst({
    where: {
      deliverableId: livrable.id,
      level: "CLIENT",
      status: "EN_ATTENTE",
    },
    select: { id: true },
  });

  await prisma.clientDecision.create({
    data: {
      organizationId: lien.organizationId,
      shareLinkId: lien.id,
      approvalId: demande?.id ?? null,
      declaredName: donnees.nom,
      deliverableId: livrable.id,
      deliverableVersion: livrable.currentVersion,
      decision: donnees.decision,
      comment: donnees.commentaire || null,
      ip,
      userAgent: agent,
    },
  });

  if (demande) {
    await prisma.approval.update({
      where: { id: demande.id },
      data: {
        status:
          donnees.decision === "APPROBATION"
            ? "APPROUVE"
            : "CORRECTIONS_DEMANDEES",
        decidedAt: new Date(),
        decisionNote: donnees.commentaire || null,
      },
    });

    if (donnees.commentaire) {
      await prisma.approvalFeedback.create({
        data: {
          approvalId: demande.id,
          body: donnees.commentaire,
        },
      });
    }
  }

  await prisma.deliverable.update({
    where: { id: livrable.id },
    data: {
      status:
        donnees.decision === "APPROBATION"
          ? DeliverableStatus.APPROUVE
          : DeliverableStatus.CORRECTIONS_CLIENT,
    },
  });

  // Trace côté agence : acteur « CONTACT_CLIENT », pas un utilisateur interne.
  await prisma.auditLog.create({
    data: {
      organizationId: lien.organizationId,
      actorType: "CONTACT_CLIENT",
      actorLabel: donnees.nom,
      action:
        donnees.decision === "APPROBATION"
          ? "client.approuve"
          : "client.corrections",
      entityType: "Deliverable",
      entityId: livrable.id,
      after: { version: livrable.currentVersion },
      ip,
      userAgent: agent,
    },
  });

  await prisma.domainEvent.create({
    data: {
      organizationId: lien.organizationId,
      type: "client.decision",
      entityType: "Deliverable",
      entityId: livrable.id,
      projectId: livrable.projectId,
      actorType: "CONTACT_CLIENT",
      payload: { decision: donnees.decision, nom: donnees.nom },
    },
  });

  revalidatePath(`/partage/${donnees.jeton}`);
  revalidatePath(`/livrables/${livrable.id}`);

  return {
    succes:
      donnees.decision === "APPROBATION"
        ? "Votre approbation a été transmise à l'agence."
        : "Votre demande de correction a été transmise à l'agence.",
  };
}

/** Trace de consultation, appelée à l'affichage de la page. */
export async function tracerConsultation(shareLinkId: string) {
  const entetes = await headers();
  await prisma.shareLinkAccess.create({
    data: {
      shareLinkId,
      ip: adresseIp(entetes),
      userAgent: entetes.get("user-agent"),
    },
  });
  await prisma.shareLink.update({
    where: { id: shareLinkId },
    data: { viewCount: { increment: 1 }, lastViewedAt: new Date() },
  });
}
