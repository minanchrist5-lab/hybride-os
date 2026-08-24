"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

/**
 * Chaque collaborateur choisit lui-même ses clients : il s'affecte ou se
 * retire d'une marque, pour son métier. La marque doit appartenir à son
 * organisation — on ne s'affecte pas à une marque d'ailleurs.
 */
export async function basculerMarque(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const brandId = String(formData.get("brandId") ?? "");
  const actif = formData.get("actif") === "on";

  const marque = await prisma.brand.findFirst({
    where: { id: brandId, organizationId: acteur.organizationId },
    select: { id: true },
  });
  if (!marque) return;

  if (actif) {
    await prisma.brandAssignment.upsert({
      where: {
        brandId_userId_metier: {
          brandId: marque.id,
          userId: acteur.id,
          metier: acteur.metier,
        },
      },
      update: {},
      create: { brandId: marque.id, userId: acteur.id, metier: acteur.metier },
    });
  } else {
    await prisma.brandAssignment.deleteMany({
      where: { brandId: marque.id, userId: acteur.id, metier: acteur.metier },
    });
  }

  revalidatePath("/mon-compte");
}

/**
 * Changement de mot de passe par la personne elle-même.
 *
 * Nécessaire dès lors que l'équipe reçoit des mots de passe provisoires :
 * un accès qu'on ne peut pas changer reste, de fait, partagé avec celui qui
 * l'a distribué.
 *
 * Trois exigences tenues ici :
 *  - l'ancien mot de passe est vérifié, sinon une session laissée ouverte
 *    suffirait à confisquer un compte ;
 *  - le changement est tracé au journal d'audit, sans jamais y écrire la
 *    moindre valeur, ancienne ou nouvelle ;
 *  - un compte sans mot de passe (connexion Microsoft seule) est refusé
 *    explicitement plutôt que traité comme un échec de saisie.
 */

export type EtatMotDePasse = { erreur?: string; succes?: string };

/** Mêmes règles que les scripts d'administration, pour ne pas diverger. */
function valider(motDePasse: string): string | null {
  if (motDePasse.length < 12) {
    return "Le mot de passe doit faire au moins 12 caractères.";
  }
  if (!/[a-z]/.test(motDePasse) || !/[A-Z]/.test(motDePasse)) {
    return "Le mot de passe doit mêler minuscules et majuscules.";
  }
  if (!/[0-9]/.test(motDePasse)) {
    return "Le mot de passe doit contenir au moins un chiffre.";
  }
  return null;
}

export async function changerMotDePasse(
  _precedent: EtatMotDePasse,
  data: FormData,
): Promise<EtatMotDePasse> {
  const acteur = await exigerActeur();

  const actuel = String(data.get("actuel") ?? "");
  const nouveau = String(data.get("nouveau") ?? "");
  const confirmation = String(data.get("confirmation") ?? "");

  if (!actuel || !nouveau) {
    return { erreur: "Renseigner le mot de passe actuel et le nouveau." };
  }
  if (nouveau !== confirmation) {
    return { erreur: "Les deux saisies du nouveau mot de passe diffèrent." };
  }
  if (nouveau === actuel) {
    return { erreur: "Le nouveau mot de passe doit être différent de l'actuel." };
  }

  const invalide = valider(nouveau);
  if (invalide) return { erreur: invalide };

  const utilisateur = await prisma.user.findUnique({
    where: { id: acteur.id },
    select: { id: true, passwordHash: true },
  });

  if (!utilisateur?.passwordHash) {
    return {
      erreur:
        "Ce compte se connecte via Microsoft : son mot de passe se change du côté de Microsoft 365.",
    };
  }

  if (!(await bcrypt.compare(actuel, utilisateur.passwordHash))) {
    return { erreur: "Le mot de passe actuel est incorrect." };
  }

  await prisma.user.update({
    where: { id: utilisateur.id },
    data: { passwordHash: await bcrypt.hash(nouveau, 12) },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: acteur.organizationId,
      actorType: "USER",
      actorId: acteur.id,
      action: "compte.mot_de_passe_change",
      entityType: "User",
      entityId: acteur.id,
      // Aucune valeur de mot de passe n'est journalisée, même condensée.
      after: { parLutilisateur: true },
    },
  });

  return { succes: "Mot de passe modifié. Il sera demandé à la prochaine connexion." };
}
