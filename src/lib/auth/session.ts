import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import {
  peut,
  type Acteur,
  type PermissionKey,
  type Portee,
} from "./permissions";

/**
 * Résolution de l'acteur courant et gardes d'accès.
 *
 * Toute lecture ou écriture métier doit passer par `exigerActeur()` puis
 * par `exiger()`. Les composants serveur n'interrogent jamais Prisma sans
 * avoir résolu l'acteur au préalable.
 */

/**
 * Charge l'utilisateur, ses rôles et ses affectations.
 * `cache` déduplique l'appel : plusieurs composants de la même page
 * partagent une seule requête.
 */
export const acteurCourant = cache(async (): Promise<Acteur | null> => {
  const session = await auth();
  if (!session?.user?.id) return null;

  const utilisateur = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      organizationId: true,
      metier: true,
      status: true,
      roles: { select: { role: { select: { permissions: true } } } },
      brandAssignments: { select: { brandId: true } },
    },
  });

  if (!utilisateur || utilisateur.status === "SUSPENDU") return null;

  const permissions = new Set<PermissionKey>();
  for (const { role } of utilisateur.roles) {
    for (const clef of role.permissions) {
      permissions.add(clef as PermissionKey);
    }
  }

  return {
    id: utilisateur.id,
    organizationId: utilisateur.organizationId,
    metier: utilisateur.metier,
    permissions,
    brandIds: new Set(utilisateur.brandAssignments.map((a) => a.brandId)),
  };
});

/** Exige une session valide, sinon renvoie vers la page de connexion. */
export async function exigerActeur(): Promise<Acteur> {
  const acteur = await acteurCourant();
  if (!acteur) redirect("/connexion");
  return acteur;
}

/**
 * Exige une permission. En cas de refus : 404, jamais 403.
 *
 * Un 403 confirmerait que la ressource existe et permettrait de deviner
 * la structure du portefeuille en énumérant les identifiants. Le 404 est
 * indiscernable d'une ressource inexistante.
 */
export function exiger(
  acteur: Acteur,
  permission: PermissionKey,
  portee: Portee = {},
): void {
  if (!peut(acteur, permission, portee)) notFound();
}

/**
 * Variante non bloquante, pour l'affichage conditionnel de l'interface.
 * Masquer un bouton n'est pas une mesure de sécurité : le serveur refuse
 * de toute façon. C'est du confort d'usage.
 */
export function autorise(
  acteur: Acteur,
  permission: PermissionKey,
  portee: Portee = {},
): boolean {
  return peut(acteur, permission, portee);
}
