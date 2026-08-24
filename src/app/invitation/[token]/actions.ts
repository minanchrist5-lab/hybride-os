"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { empreinteDe, validerMotDePasse } from "@/lib/invitations";
import { estAvatarValide } from "@/lib/avatars";
import type { Metier } from "@/generated/prisma/enums";

/**
 * Acceptation d'une invitation.
 *
 * Route publique, donc traitée comme telle : aucune session n'est supposée,
 * et rien de ce que le formulaire envoie n'est cru sur parole — ni l'adresse,
 * ni le rôle, ni le métier. Tout vient de l'invitation retrouvée en base à
 * partir du jeton. Sans quoi n'importe qui pourrait se créer un compte
 * administrateur en modifiant un champ caché.
 */

export type EtatInvitation = { erreur?: string };

export async function accepterInvitation(
  _precedent: EtatInvitation,
  data: FormData,
): Promise<EtatInvitation> {
  const jeton = String(data.get("jeton") ?? "");
  const motDePasse = String(data.get("motDePasse") ?? "");
  const confirmation = String(data.get("confirmation") ?? "");
  // Avatar : uniquement s'il fait partie de la liste proposée, jamais une
  // valeur arbitraire venue du client.
  const avatarChoisi = String(data.get("avatar") ?? "");
  const avatar = estAvatarValide(avatarChoisi) ? avatarChoisi : null;

  if (!jeton) return { erreur: "Lien invalide." };
  if (motDePasse !== confirmation) {
    return { erreur: "Les deux saisies diffèrent." };
  }
  const invalide = validerMotDePasse(motDePasse);
  if (invalide) return { erreur: invalide };

  // La recherche se fait sur le condensat : le jeton en clair n'est jamais
  // écrit en base, donc jamais comparé depuis elle.
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: empreinteDe(jeton) },
    select: {
      id: true,
      organizationId: true,
      email: true,
      nom: true,
      metier: true,
      roleKey: true,
      statut: true,
      expiresAt: true,
    },
  });

  // Message identique dans tous les cas de refus : ne pas laisser deviner
  // qu'un jeton a existé, ni s'il a déjà servi.
  const refus = { erreur: "Ce lien n'est plus valable. Demandez-en un nouveau." };

  if (!invitation) return refus;
  if (invitation.statut !== "EN_ATTENTE") return refus;
  if (invitation.expiresAt < new Date()) {
    await prisma.invitation.update({
      where: { id: invitation.id },
      data: { statut: "EXPIREE" },
    });
    return refus;
  }

  const role = await prisma.role.findUnique({
    where: {
      organizationId_key: {
        organizationId: invitation.organizationId,
        key: invitation.roleKey,
      },
    },
    select: { id: true, label: true },
  });
  if (!role) return { erreur: "Rôle introuvable. Prévenez un administrateur." };

  const empreinte = await bcrypt.hash(motDePasse, 12);

  // Un compte peut déjà exister — invitation de renfort, ou personne créée
  // par l'import. On l'active plutôt que d'échouer sur l'unicité de l'email.
  const existant = await prisma.user.findUnique({
    where: { email: invitation.email },
    select: { id: true },
  });

  const utilisateur = existant
    ? await prisma.user.update({
        where: { id: existant.id },
        data: {
          name: invitation.nom,
          metier: invitation.metier as Metier,
          status: "ACTIF",
          emailVerified: new Date(),
          passwordHash: empreinte,
          ...(avatar ? { image: avatar } : {}),
          roles: { deleteMany: {}, create: { roleId: role.id } },
        },
        select: { id: true },
      })
    : await prisma.user.create({
        data: {
          organizationId: invitation.organizationId,
          email: invitation.email,
          name: invitation.nom,
          metier: invitation.metier as Metier,
          jobTitle: role.label,
          status: "ACTIF",
          emailVerified: new Date(),
          passwordHash: empreinte,
          image: avatar,
          roles: { create: { roleId: role.id } },
        },
        select: { id: true },
      });

  await prisma.invitation.update({
    where: { id: invitation.id },
    data: {
      statut: "ACCEPTEE",
      accepteeLe: new Date(),
      userId: utilisateur.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: invitation.organizationId,
      actorType: "USER",
      actorId: utilisateur.id,
      action: "invitation.acceptee",
      entityType: "User",
      entityId: utilisateur.id,
      // Aucune trace du mot de passe, ni du jeton : le journal n'a pas à
      // porter de quoi rejouer une authentification.
      after: { email: invitation.email, role: invitation.roleKey },
    },
  });

  redirect("/connexion?bienvenue=1");
}
