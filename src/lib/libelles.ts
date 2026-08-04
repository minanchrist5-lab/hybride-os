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

export const PLATEFORME: Record<string, string> = {
  FACEBOOK: "Facebook",
  INSTAGRAM: "Instagram",
  TIKTOK: "TikTok",
  LINKEDIN: "LinkedIn",
  X: "X",
  YOUTUBE: "YouTube",
  WHATSAPP: "WhatsApp",
  SITE_WEB: "Site web",
  AUTRE: "Autre",
};

export const FORMAT_PUBLICATION: Record<string, string> = {
  IMAGE: "Image",
  CARROUSEL: "Carrousel",
  VIDEO: "Vidéo",
  REEL: "Reel",
  STORY: "Story",
  TEXTE: "Texte",
  ARTICLE: "Article",
  LIVE: "Live",
};

export const STATUT_PUBLICATION: Record<string, string> = {
  IDEE: "Idée",
  A_REDIGER: "À rédiger",
  A_CREER: "À créer",
  VALIDATION_INTERNE: "Validation interne",
  VALIDATION_CLIENT: "Validation client",
  CORRECTIONS: "Corrections",
  PROGRAMME: "Programmé",
  PUBLIE: "Publié",
  ANNULE: "Annulé",
};

/**
 * Objectifs publicitaires, repris du référentiel de l'agence tel qu'il
 * figure dans la feuille DATA des plannings.
 */
export const OBJECTIF_PUBLICITAIRE: Record<string, string> = {
  NOTORIETE_MARQUE: "Notoriété de la marque",
  COUVERTURE: "Couverture",
  TRAFIC_SITE: "Trafic vers un site",
  INTERACTIONS: "Interactions",
  RECRUTEMENT_FOLLOWERS: "Recrutement followers",
  INSTALLATIONS_APPS: "Installations apps",
  VUES_VIDEOS: "Vues de vidéos",
  GENERATION_PROSPECTS: "Génération de prospects",
  MESSAGES: "Messages",
  CONVERSIONS: "Conversions",
  VENTES_CATALOGUE: "Ventes catalogue",
  TRAFIC_POINT_VENTE: "Trafic en point de vente",
  APPELS: "Appels",
};

/** Ordre des colonnes du Kanban éditorial : le flux de production. */
export const FLUX_PUBLICATION = [
  "IDEE",
  "A_REDIGER",
  "A_CREER",
  "VALIDATION_INTERNE",
  "VALIDATION_CLIENT",
  "CORRECTIONS",
  "PROGRAMME",
  "PUBLIE",
] as const;

/** Longueur au-delà de laquelle une légende est signalée comme trop longue. */
export const LIMITE_CAPTION: Partial<Record<string, number>> = {
  X: 280,
  INSTAGRAM: 2200,
  TIKTOK: 2200,
  LINKEDIN: 3000,
  FACEBOOK: 63206,
};

export const STATUT_BRIEF: Record<string, string> = {
  BROUILLON: "Brouillon",
  QUALIFIE: "Qualifié",
  ARCHIVE: "Archivé",
};

export const STATUT_RECOMMANDATION: Record<string, string> = {
  BROUILLON: "Brouillon",
  A_VALIDER: "À valider",
  VALIDEE: "Validée",
  ARCHIVE: "Archivée",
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
    case "A_VALIDER":
      return "attention";
    case "APPROUVE":
    case "LIVRE":
    case "QUALIFIE":
    case "VALIDEE":
      return "succes";
    case "EN_COURS":
    case "EN_PRODUCTION":
    case "EN_STRATEGIE":
    case "PROGRAMME":
      return "info";
    case "PUBLIE":
      return "succes";
    case "ANNULE":
      return "alerte";
    default:
      return "neutre";
  }
}
