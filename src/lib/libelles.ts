/**
 * Libellés d'affichage des énumérations.
 *
 * Les valeurs stockées en base restent en majuscules techniques ; l'interface
 * ne montre jamais « VALIDATION_INTERNE » à un utilisateur.
 */

export const STATUT_PROJET: Record<string, string> = {
  A_QUALIFIER: "À qualifier",
  EN_STRATEGIE: "En stratégie",
  EN_PRODUCTION: "En production",
  EN_VALIDATION: "En validation",
  LIVRE: "Livré",
  ARCHIVE: "Archivé",
  ANNULE: "Annulé",
};

export const STATUT_TACHE: Record<string, string> = {
  A_QUALIFIER: "À qualifier",
  A_PLANIFIER: "À planifier",
  A_FAIRE: "À faire",
  EN_COURS: "En cours",
  BLOQUE: "Bloqué",
  VALIDATION_INTERNE: "Validation interne",
  VALIDATION_CLIENT: "Validation client",
  CORRECTIONS: "Corrections",
  APPROUVE: "Approuvé",
  LIVRE: "Livré",
  ARCHIVE: "Archivé",
};

export const STATUT_LIVRABLE: Record<string, string> = {
  BROUILLON: "Brouillon",
  VALIDATION_INTERNE: "Validation interne",
  CORRECTIONS_INTERNES: "Corrections internes",
  VALIDATION_CLIENT: "Validation client",
  CORRECTIONS_CLIENT: "Corrections client",
  APPROUVE: "Approuvé",
  LIVRE: "Livré",
  ARCHIVE: "Archivé",
};

export const PRIORITE: Record<string, string> = {
  BASSE: "Basse",
  NORMALE: "Normale",
  HAUTE: "Haute",
  CRITIQUE: "Critique",
};

export const METIER: Record<string, string> = {
  DIRECTION: "Direction",
  CHEF_DE_PUBLICITE: "Chef de publicité",
  DIRECTION_ARTISTIQUE: "Direction artistique",
  COMMUNITY_MANAGEMENT: "Community Management",
  PRODUCTION: "Production",
  ADMINISTRATION: "Administration",
};

export const SECTION_PASSEPORT: Record<string, string> = {
  IDENTITE: "Identité",
  STRATEGIE: "Stratégie",
  EDITORIAL: "Identité éditoriale",
  VISUEL: "Identité visuelle",
  PRODUCTION: "Production",
  MEMOIRE: "Mémoire de la relation",
};

/** Couleur de badge par statut : le rouge est réservé à ce qui bloque. */
export function tonStatut(statut: string): "neutre" | "info" | "succes" | "attention" | "alerte" {
  switch (statut) {
    case "BLOQUE":
    case "ANNULE":
    case "CORRECTIONS":
    case "CORRECTIONS_INTERNES":
    case "CORRECTIONS_CLIENT":
      return "alerte";
    case "VALIDATION_INTERNE":
    case "VALIDATION_CLIENT":
    case "EN_VALIDATION":
      return "attention";
    case "APPROUVE":
    case "LIVRE":
      return "succes";
    case "EN_COURS":
    case "EN_PRODUCTION":
    case "EN_STRATEGIE":
      return "info";
    default:
      return "neutre";
  }
}
