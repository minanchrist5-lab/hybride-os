"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { deposerFichier } from "@/lib/fichiers";
import { ApprovalLevel, DeliverableStatus } from "@/generated/prisma/enums";

/**
 * Circuit de validation d'un livrable.
 *
 * Deux niveaux successifs et non interchangeables : la validation interne
 * précède toujours la validation client. Un livrable ne part pas chez le
 * client sans que quelqu'un de l'agence l'ait approuvé — c'est la règle
 * métier, et elle est appliquée ici, pas seulement dans l'interface.
 *
 * Chaque aller-retour incrémente le numéro de tour, pour qu'on puisse dire
 * « troisième tour de corrections » plutôt que de deviner.
 */

export type EtatFormulaire = { erreur?: string };

async function livrableAutorise(
  acteur: Awaited<ReturnType<typeof exigerActeur>>,
  deliverableId: string,
) {
  const livrable = await prisma.deliverable.findFirst({
    where: { id: deliverableId, organizationId: acteur.organizationId },
    select: {
      id: true,
      brandId: true,
      projectId: true,
      status: true,
      title: true,
      currentVersion: true,
    },
  });
  if (!livrable) return null;
  // Voir un livrable suppose de voir sa marque ; agir dessus suppose en plus
  // une permission, vérifiée par chaque action.
  return peut(acteur, "livrable.soumettre", { brandId: livrable.brandId }) ||
    peut(acteur, "livrable.approuver", { brandId: livrable.brandId })
    ? livrable
    : null;
}

function rafraichir(projectId: string, deliverableId: string) {
  revalidatePath(`/livrables/${deliverableId}`);
  revalidatePath(`/projets/${projectId}`);
  revalidatePath("/aujourdhui");
  revalidatePath("/mon-espace");
}

async function tracer(
  acteur: Awaited<ReturnType<typeof exigerActeur>>,
  action: string,
  entityId: string,
  after: Record<string, string | number | boolean | null>,
) {
  await prisma.auditLog.create({
    data: {
      organizationId: acteur.organizationId,
      actorType: "USER",
      actorId: acteur.id,
      action,
      entityType: "Deliverable",
      entityId,
      after,
    },
  });
}

// ---------------------------------------------------------------------------
// Soumission
// ---------------------------------------------------------------------------

const SchemaSoumission = z.object({
  deliverableId: z.string().min(1),
  niveau: z.nativeEnum(ApprovalLevel),
  approverId: z.string().optional(),
  clientContactId: z.string().optional(),
  dueAt: z.string().optional(),
});

export async function soumettreValidation(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const analyse = SchemaSoumission.safeParse(Object.fromEntries(formData));
  if (!analyse.success) return { erreur: "Saisie invalide." };

  const { deliverableId, niveau, approverId, clientContactId, dueAt } =
    analyse.data;
  const livrable = await livrableAutorise(acteur, deliverableId);
  if (!livrable) return { erreur: "Livrable introuvable." };

  if (!peut(acteur, "livrable.soumettre", { brandId: livrable.brandId })) {
    return { erreur: "Vous n'avez pas le droit de soumettre ce livrable." };
  }

  // Un livrable ne part au client que s'il a été approuvé en interne.
  if (niveau === "CLIENT") {
    const approbationInterne = await prisma.approval.findFirst({
      where: {
        deliverableId,
        level: "INTERNE",
        status: "APPROUVE",
      },
      select: { id: true },
    });
    if (!approbationInterne) {
      return {
        erreur:
          "Ce livrable doit d'abord être approuvé en interne avant d'être envoyé au client.",
      };
    }
    if (!peut(acteur, "livrable.partager", { brandId: livrable.brandId })) {
      return { erreur: "Vous n'avez pas le droit de le partager au client." };
    }
  }

  // Une demande déjà en attente au même niveau : on ne la duplique pas.
  const enAttente = await prisma.approval.findFirst({
    where: { deliverableId, level: niveau, status: "EN_ATTENTE" },
    select: { id: true },
  });
  if (enAttente) {
    return { erreur: "Une demande est déjà en attente à ce niveau." };
  }

  const tours = await prisma.approval.count({
    where: { deliverableId, level: niveau },
  });

  await prisma.approval.create({
    data: {
      organizationId: acteur.organizationId,
      entityType: "Deliverable",
      entityId: deliverableId,
      deliverableId,
      level: niveau,
      status: "EN_ATTENTE",
      round: tours + 1,
      requestedById: acteur.id,
      approverId: niveau === "INTERNE" ? (approverId || null) : null,
      clientContactId: niveau === "CLIENT" ? (clientContactId || null) : null,
      dueAt: dueAt ? new Date(dueAt) : null,
    },
  });

  await prisma.deliverable.update({
    where: { id: deliverableId },
    data: {
      status:
        niveau === "INTERNE"
          ? DeliverableStatus.VALIDATION_INTERNE
          : DeliverableStatus.VALIDATION_CLIENT,
    },
  });

  // Le valideur interne désigné est prévenu ; sans destinataire, la demande
  // reste visible dans la file sans notification nominative.
  if (niveau === "INTERNE" && approverId) {
    await prisma.notification.create({
      data: {
        userId: approverId,
        kind: "VALIDATION_DEMANDEE",
        title: "Un livrable attend votre approbation",
        body: livrable.title,
        entityType: "Deliverable",
        entityId: deliverableId,
        href: `/livrables/${deliverableId}`,
      },
    });
  }

  await prisma.domainEvent.create({
    data: {
      organizationId: acteur.organizationId,
      type: "validation.demandee",
      entityType: "Deliverable",
      entityId: deliverableId,
      brandId: livrable.brandId,
      projectId: livrable.projectId,
      actorId: acteur.id,
      payload: { niveau, tour: tours + 1 },
    },
  });

  await tracer(acteur, "validation.demandee", deliverableId, {
    niveau,
    tour: tours + 1,
  });

  rafraichir(livrable.projectId, deliverableId);
  return {};
}

// ---------------------------------------------------------------------------
// Décision
// ---------------------------------------------------------------------------

const SchemaDecision = z.object({
  approvalId: z.string().min(1),
  decision: z.enum(["APPROUVE", "CORRECTIONS_DEMANDEES", "REFUSE"]),
  note: z.string().trim().max(5000).optional(),
});

export async function deciderValidation(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const analyse = SchemaDecision.safeParse(Object.fromEntries(formData));
  if (!analyse.success) return { erreur: "Saisie invalide." };

  const { approvalId, decision, note } = analyse.data;

  const demande = await prisma.approval.findFirst({
    where: {
      id: approvalId,
      organizationId: acteur.organizationId,
      status: "EN_ATTENTE",
    },
    select: {
      id: true,
      level: true,
      round: true,
      deliverableId: true,
      approverId: true,
      deliverable: { select: { brandId: true, projectId: true, title: true } },
    },
  });

  if (!demande?.deliverableId || !demande.deliverable) {
    return { erreur: "Demande introuvable ou déjà traitée." };
  }

  // Approuver relève du BU Manager ; un valideur nommément désigné garde la
  // main même s'il n'a pas la permission générale.
  const estDesigne = demande.approverId === acteur.id;
  if (
    !estDesigne &&
    !peut(acteur, "livrable.approuver", {
      brandId: demande.deliverable.brandId,
    })
  ) {
    return { erreur: "Vous n'avez pas le droit de statuer sur ce livrable." };
  }

  await prisma.approval.update({
    where: { id: approvalId },
    data: {
      status: decision,
      decidedAt: new Date(),
      decisionNote: note || null,
      approverId: demande.approverId ?? acteur.id,
    },
  });

  const statutLivrable: DeliverableStatus =
    decision === "APPROUVE"
      ? demande.level === "INTERNE"
        ? DeliverableStatus.BROUILLON // prêt à partir au client
        : DeliverableStatus.APPROUVE
      : demande.level === "INTERNE"
        ? DeliverableStatus.CORRECTIONS_INTERNES
        : DeliverableStatus.CORRECTIONS_CLIENT;

  await prisma.deliverable.update({
    where: { id: demande.deliverableId },
    data: { status: statutLivrable },
  });

  await prisma.domainEvent.create({
    data: {
      organizationId: acteur.organizationId,
      type: "validation.decidee",
      entityType: "Deliverable",
      entityId: demande.deliverableId,
      brandId: demande.deliverable.brandId,
      projectId: demande.deliverable.projectId,
      actorId: acteur.id,
      payload: { niveau: demande.level, tour: demande.round, decision },
    },
  });

  await tracer(acteur, "validation.decidee", demande.deliverableId, {
    niveau: demande.level,
    tour: demande.round,
    decision,
  });

  rafraichir(demande.deliverable.projectId, demande.deliverableId);
  return {};
}

// ---------------------------------------------------------------------------
// Retours de correction
// ---------------------------------------------------------------------------

const SchemaRetour = z.object({
  approvalId: z.string().min(1),
  body: z.string().trim().min(1, "Le retour est vide.").max(5000),
});

export async function ajouterRetour(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const analyse = SchemaRetour.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Saisie invalide." };
  }

  const demande = await prisma.approval.findFirst({
    where: {
      id: analyse.data.approvalId,
      organizationId: acteur.organizationId,
    },
    select: {
      id: true,
      deliverableId: true,
      deliverable: { select: { brandId: true, projectId: true } },
    },
  });
  if (!demande?.deliverableId || !demande.deliverable) {
    return { erreur: "Demande introuvable." };
  }
  if (
    !peut(acteur, "livrable.soumettre", {
      brandId: demande.deliverable.brandId,
    }) &&
    !peut(acteur, "livrable.approuver", {
      brandId: demande.deliverable.brandId,
    })
  ) {
    return { erreur: "Droit insuffisant." };
  }

  await prisma.approvalFeedback.create({
    data: {
      approvalId: demande.id,
      body: analyse.data.body,
      authorUserId: acteur.id,
    },
  });

  rafraichir(demande.deliverable.projectId, demande.deliverableId);
  return {};
}

export async function basculerRetour(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("feedbackId") ?? "");

  const retour = await prisma.approvalFeedback.findUnique({
    where: { id },
    select: {
      id: true,
      isResolved: true,
      approval: {
        select: {
          organizationId: true,
          deliverableId: true,
          deliverable: { select: { brandId: true, projectId: true } },
        },
      },
    },
  });

  if (
    !retour ||
    retour.approval.organizationId !== acteur.organizationId ||
    !retour.approval.deliverableId ||
    !retour.approval.deliverable ||
    !peut(acteur, "livrable.soumettre", {
      brandId: retour.approval.deliverable.brandId,
    })
  ) {
    return;
  }

  await prisma.approvalFeedback.update({
    where: { id },
    data: {
      isResolved: !retour.isResolved,
      resolvedAt: retour.isResolved ? null : new Date(),
    },
  });

  rafraichir(
    retour.approval.deliverable.projectId,
    retour.approval.deliverableId,
  );
}

// ---------------------------------------------------------------------------
// Discussion interne
// ---------------------------------------------------------------------------

const SchemaCommentaire = z.object({
  deliverableId: z.string().min(1),
  body: z.string().trim().min(1, "Le commentaire est vide.").max(5000),
});

export async function ajouterCommentaire(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const analyse = SchemaCommentaire.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Saisie invalide." };
  }

  const livrable = await livrableAutorise(acteur, analyse.data.deliverableId);
  if (!livrable) return { erreur: "Livrable introuvable." };

  const commentaire = await prisma.comment.create({
    data: {
      organizationId: acteur.organizationId,
      entityType: "Deliverable",
      entityId: livrable.id,
      body: analyse.data.body,
      authorId: acteur.id,
    },
    select: { id: true },
  });

  // Mentions « @prenom.nom@agencex.ci » : on notifie les comptes cités.
  const emails = [
    ...new Set(analyse.data.body.match(/@[\w.+-]+@[\w.-]+\.\w+/g) ?? []),
  ].map((m) => m.slice(1).toLowerCase());

  if (emails.length > 0) {
    const cites = await prisma.user.findMany({
      where: { organizationId: acteur.organizationId, email: { in: emails } },
      select: { id: true },
    });
    for (const cite of cites) {
      if (cite.id === acteur.id) continue;
      await prisma.mention.create({
        data: { commentId: commentaire.id, userId: cite.id },
      });
      await prisma.notification.create({
        data: {
          userId: cite.id,
          kind: "MENTION",
          title: "Vous êtes cité dans un commentaire",
          body: livrable.title,
          entityType: "Deliverable",
          entityId: livrable.id,
          href: `/livrables/${livrable.id}`,
        },
      });
    }
  }

  rafraichir(livrable.projectId, livrable.id);
  return {};
}

// ---------------------------------------------------------------------------
// Dépôt de fichiers
// ---------------------------------------------------------------------------

export type EtatDepot = { erreur?: string; message?: string };

/**
 * Dépose une version de création sur un livrable.
 *
 * Chaque dépôt crée une `DeliverableVersion` numérotée ET une version du
 * fichier : le livrable avance d'un cran, l'historique reste intact.
 */
export async function deposerVersionLivrable(
  _etat: EtatDepot,
  formData: FormData,
): Promise<EtatDepot> {
  const acteur = await exigerActeur();
  const livrableId = String(formData.get("livrableId") ?? "");

  const livrable = await livrableAutorise(acteur, livrableId);
  if (!livrable) return { erreur: "Livrable introuvable." };

  if (!peut(acteur, "livrable.soumettre", { brandId: livrable.brandId })) {
    return { erreur: "Vous n'avez pas le droit de déposer une version." };
  }

  const note = String(formData.get("note") ?? "").trim();

  const depot = await deposerFichier(
    acteur,
    formData.get("fichier"),
    { entityType: "Deliverable", entityId: livrable.id },
    note,
  );
  if (!depot.ok) return { erreur: depot.message };

  const version = livrable.currentVersion + 1;

  await prisma.deliverableVersion.create({
    data: {
      deliverableId: livrable.id,
      version,
      assetId: depot.assetId,
      notes: note || null,
      createdById: acteur.id,
    },
  });

  await prisma.deliverable.update({
    where: { id: livrable.id },
    data: { currentVersion: version },
  });

  await prisma.domainEvent.create({
    data: {
      organizationId: acteur.organizationId,
      type: "livrable.version_deposee",
      entityType: "Deliverable",
      entityId: livrable.id,
      brandId: livrable.brandId,
      projectId: livrable.projectId,
      actorId: acteur.id,
      payload: { version, assetId: depot.assetId },
    },
  });

  rafraichir(livrable.projectId, livrable.id);
  return { message: `Version ${version} déposée.` };
}
