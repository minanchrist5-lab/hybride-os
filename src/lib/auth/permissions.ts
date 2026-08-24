/**
 * Catalogue des permissions et moteur de décision.
 *
 * Règles non négociables :
 *  1. Aucune décision d'autorisation ne se prend dans le navigateur.
 *     L'interface masque des boutons ; le serveur refuse indépendamment.
 *  2. La visibilité est bornée par l'affectation de marque. Un accès à une
 *     marque non affectée renvoie 404, jamais 403 : un 403 confirmerait
 *     l'existence de la ressource et permettrait de l'énumérer.
 *  3. Les rôles sont configurables : ceux définis ici sont des valeurs de
 *     départ, pas une liste fermée.
 */

import type { Metier } from "@/generated/prisma/enums";

export const PERMISSIONS = {
  // Portefeuille et marques
  "portefeuille.voir": "Consulter l'ensemble du portefeuille de l'agence",
  "marque.gerer": "Créer et modifier les marques",
  "client.gerer": "Créer et modifier les clients et leurs contacts",
  "affectation.gerer": "Affecter des collaborateurs aux marques",

  // Briefs et stratégie
  "brief.creer": "Importer et créer un brief",
  "brief.qualifier": "Qualifier un brief et préparer les questions client",
  "recommandation.creer": "Rédiger et générer une recommandation",
  "recommandation.valider": "Valider une recommandation",
  "brainstorm.animer": "Lancer et animer un brainstorming",

  // Production créative
  "creation.produire": "Produire territoires, notes d'intention et créations",
  "editorial.produire": "Produire les calendriers et publications",
  "production.gerer": "Gérer les dossiers de production photo et vidéo",

  // Finance
  "budget.creer": "Créer et modifier un budget",
  "budget.valider": "Valider un budget",
  "budget.voir_marges": "Voir les coûts internes et les marges",
  "devis.creer": "Créer et versionner un devis",
  "devis.valider": "Valider un devis avant envoi au client",

  // Travail
  "tache.affecter": "Affecter et réaffecter des tâches",
  "temps.saisir": "Saisir du temps passé",

  // Validations et livraison
  "livrable.soumettre": "Soumettre un livrable à validation interne",
  "livrable.approuver": "Approuver un livrable avant envoi au client",
  "livrable.partager": "Partager un livrable au client via un lien",

  // Passeport
  "passeport.voir": "Consulter le passeport d'une marque",
  "passeport.editer": "Modifier le passeport d'une marque",
  "passeport.approuver_regle": "Approuver la modification d'une règle structurante",

  // Communication externe
  "email.envoyer": "Envoyer un email au client depuis l'application",

  // Pilotage et administration
  "rapport.voir": "Consulter les rapports de l'agence",
  "automatisation.gerer": "Créer, modifier et activer les automatisations",
  "admin.utilisateurs": "Gérer les utilisateurs",
  "admin.roles": "Gérer les rôles et les permissions",
  "admin.parametres": "Modifier les paramètres de l'organisation",
  "audit.voir": "Consulter le journal d'audit",
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;

export const TOUTES_LES_PERMISSIONS = Object.keys(PERMISSIONS) as PermissionKey[];

/**
 * Permissions dont la portée est bornée par l'affectation de marque.
 * Une permission absente de cette liste (ex. admin.roles) est globale :
 * l'affectation ne la restreint pas.
 */
const PERMISSIONS_PORTEE_MARQUE = new Set<PermissionKey>([
  "brief.creer",
  "brief.qualifier",
  "recommandation.creer",
  "brainstorm.animer",
  "creation.produire",
  "editorial.produire",
  "production.gerer",
  "budget.creer",
  "devis.creer",
  "tache.affecter",
  "temps.saisir",
  "livrable.soumettre",
  "livrable.partager",
  "passeport.voir",
  "passeport.editer",
  "email.envoyer",
]);

// ---------------------------------------------------------------------------
// Rôles système livrés d'usine
// ---------------------------------------------------------------------------

export type DefinitionRole = {
  key: string;
  label: string;
  description: string;
  metier: Metier;
  permissions: PermissionKey[];
};

/**
 * Ouverture des accès (choix d'agence).
 *
 * Tout le monde peut ouvrir tous les modules et y travailler : l'outil ne
 * cloisonne plus les métiers. Ne restent réservées que trois familles de
 * droits, parce qu'elles engagent l'agence ou l'outil, pas parce qu'elles
 * appartiennent à un métier :
 *   — les VALIDATIONS, qui font avancer un sujet (BU Manager, chef de pub) ;
 *   — l'ADMINISTRATION système, qui configure l'outil (BU Manager, admin) ;
 *   — les MARGES internes, donnée sensible (BU Manager, chef de pub).
 */

/** Franchir l'étape engage l'agence ou le client : validations réservées. */
const PERMISSIONS_VALIDATION: PermissionKey[] = [
  "recommandation.valider",
  "budget.valider",
  "devis.valider",
  "livrable.approuver",
  "passeport.approuver_regle",
];

/** Configuration de l'outil : ce n'est pas « un sujet qui avance ». */
const PERMISSIONS_ADMIN_SYSTEME: PermissionKey[] = [
  "admin.utilisateurs",
  "admin.roles",
  "admin.parametres",
  "audit.voir",
];

/** Ce qui ne s'ouvre pas à tout le monde. */
const PERMISSIONS_RESERVEES = new Set<PermissionKey>([
  ...PERMISSIONS_VALIDATION,
  ...PERMISSIONS_ADMIN_SYSTEME,
  "budget.voir_marges",
]);

/** Socle commun : tous les modules et toutes les actions de production. */
const PERMISSIONS_TOUS: PermissionKey[] = TOUTES_LES_PERMISSIONS.filter(
  (p) => !PERMISSIONS_RESERVEES.has(p),
);

export const ROLES_SYSTEME: DefinitionRole[] = [
  {
    key: "administrateur",
    label: "Administrateur",
    description: "Accès complet, y compris la configuration technique.",
    metier: "ADMINISTRATION",
    permissions: TOUTES_LES_PERMISSIONS,
  },
  {
    key: "bu_manager",
    label: "BU Manager",
    description:
      "Pilote le portefeuille, arbitre, valide et approuve. Accès à l'ensemble de l'application.",
    metier: "DIRECTION",
    permissions: TOUTES_LES_PERMISSIONS,
  },
  {
    key: "chef_de_publicite",
    label: "Chef de publicité",
    description:
      "Accès à tous les modules. Peut valider les recommandations, budgets, devis et livrables, et voir les marges.",
    metier: "CHEF_DE_PUBLICITE",
    permissions: [
      ...PERMISSIONS_TOUS,
      ...PERMISSIONS_VALIDATION,
      "budget.voir_marges",
    ],
  },
  {
    key: "direction_artistique",
    label: "Direction artistique",
    description:
      "Accès à tous les modules. Les validations restent au BU Manager et au chef de publicité.",
    metier: "DIRECTION_ARTISTIQUE",
    permissions: PERMISSIONS_TOUS,
  },
  {
    key: "community_manager",
    label: "Community Manager",
    description:
      "Accès à tous les modules. Les validations restent au BU Manager et au chef de publicité.",
    metier: "COMMUNITY_MANAGEMENT",
    permissions: PERMISSIONS_TOUS,
  },
  {
    key: "production",
    label: "Production photo et vidéo",
    description:
      "Accès à tous les modules. Les validations restent au BU Manager et au chef de publicité.",
    metier: "PRODUCTION",
    permissions: PERMISSIONS_TOUS,
  },
];

// ---------------------------------------------------------------------------
// Moteur de décision
// ---------------------------------------------------------------------------

/** Identité résolue d'un utilisateur, telle qu'utilisée par le moteur. */
export type Acteur = {
  id: string;
  organizationId: string;
  metier: Metier;
  /** Union des permissions de tous ses rôles. */
  permissions: ReadonlySet<PermissionKey>;
  /** Marques auxquelles il est affecté, tous métiers confondus. */
  brandIds: ReadonlySet<string>;
};

export type Portee = {
  /** Marque concernée. Obligatoire pour toute permission à portée marque. */
  brandId?: string | null;
  /** Organisation de la ressource, comparée à celle de l'acteur. */
  organizationId?: string | null;
};

/**
 * Seule fonction habilitée à répondre « oui ». Tout le reste de
 * l'application l'interroge.
 */
export function peut(
  acteur: Acteur,
  permission: PermissionKey,
  portee: Portee = {},
): boolean {
  // Cloisonnement de l'organisation, avant toute autre considération.
  if (
    portee.organizationId &&
    portee.organizationId !== acteur.organizationId
  ) {
    return false;
  }

  if (!acteur.permissions.has(permission)) return false;

  if (!PERMISSIONS_PORTEE_MARQUE.has(permission)) return true;

  // Voir tout le portefeuille dispense de l'affectation marque par marque.
  if (acteur.permissions.has("portefeuille.voir")) return true;

  // Une permission à portée marque exige une marque, et l'affectation.
  if (!portee.brandId) return false;
  return acteur.brandIds.has(portee.brandId);
}

/** Vrai si l'acteur peut voir quoi que ce soit de cette marque. */
export function peutVoirMarque(acteur: Acteur, brandId: string): boolean {
  return (
    acteur.permissions.has("portefeuille.voir") || acteur.brandIds.has(brandId)
  );
}

/**
 * Filtre de requête Prisma. À utiliser dans **toutes** les lectures
 * portant sur des données de marque : c'est la barrière qui empêche
 * qu'un oubli d'appel à `peut()` expose des données.
 */
export function filtreMarquesVisibles(acteur: Acteur) {
  if (acteur.permissions.has("portefeuille.voir")) {
    return { organizationId: acteur.organizationId };
  }
  return {
    organizationId: acteur.organizationId,
    brandId: { in: [...acteur.brandIds] },
  };
}
