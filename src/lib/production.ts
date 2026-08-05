/**
 * Dossiers de production.
 *
 * La checklist est instanciée à la création selon le type : on ne prépare
 * pas un film publicitaire comme une interview, et une checklist générique
 * ne serait cochée par personne.
 */

export const TYPES_PRODUCTION: Record<string, string> = {
  SHOOTING_PHOTO: "Shooting photo",
  FILM_PUBLICITAIRE: "Film publicitaire",
  SNACK_CONTENT: "Snack content",
  INTERVIEW: "Interview",
  EVENEMENT: "Événement",
  MOTION_DESIGN: "Motion design",
  VIDEO_VERTICALE: "Vidéo verticale",
  PRODUCTION_IA: "Production entièrement IA",
};

export const STATUTS_PRODUCTION: Record<string, string> = {
  PREPARATION: "Préparation",
  PRET_A_TOURNER: "Prêt à tourner",
  EN_TOURNAGE: "En tournage",
  POSTPRODUCTION: "Postproduction",
  LIVRE: "Livré",
  ARCHIVE: "Archivé",
};

export const STATUTS_CASTING: Record<string, string> = {
  PRESSENTI: "Pressenti",
  CONTACTE: "Contacté",
  RETENU: "Retenu",
  ECARTE: "Écarté",
};

type PointChecklist = { rubrique: string; libelle: string };

/** Points communs à toute production, quel que soit son type. */
const SOCLE: PointChecklist[] = [
  { rubrique: "Cadrage", libelle: "Concept et note d'intention validés" },
  { rubrique: "Cadrage", libelle: "Formats et déclinaisons attendus listés" },
  { rubrique: "Cadrage", libelle: "Règles de nommage des fichiers arrêtées" },
  { rubrique: "Budget", libelle: "Budget de production validé" },
  { rubrique: "Livraison", libelle: "Livrables et échéances confirmés au client" },
];

const PAR_TYPE: Record<string, PointChecklist[]> = {
  SHOOTING_PHOTO: [
    { rubrique: "Préparation", libelle: "Moodboard et shot list arrêtés" },
    { rubrique: "Casting", libelle: "Modèles retenus et disponibles" },
    { rubrique: "Casting", libelle: "Droits à l'image signés" },
    { rubrique: "Logistique", libelle: "Lieu réservé et autorisation obtenue" },
    { rubrique: "Logistique", libelle: "Stylisme et accessoires réunis" },
    { rubrique: "Équipe", libelle: "Photographe, assistant et maquillage confirmés" },
    { rubrique: "Matériel", libelle: "Boîtiers, optiques et éclairage réservés" },
    { rubrique: "Postproduction", libelle: "Retouche planifiée" },
  ],
  FILM_PUBLICITAIRE: [
    { rubrique: "Préparation", libelle: "Storyboard et découpage validés" },
    { rubrique: "Préparation", libelle: "Feuille de service diffusée la veille" },
    { rubrique: "Casting", libelle: "Comédiens retenus et contrats signés" },
    { rubrique: "Casting", libelle: "Droits à l'image et cession de droits signés" },
    { rubrique: "Logistique", libelle: "Lieux repérés et autorisations obtenues" },
    { rubrique: "Logistique", libelle: "Transport, restauration et hébergement organisés" },
    { rubrique: "Équipe", libelle: "Équipe technique complète et confirmée" },
    { rubrique: "Matériel", libelle: "Caméra, machinerie et son réservés" },
    { rubrique: "Postproduction", libelle: "Montage, étalonnage et mixage planifiés" },
    { rubrique: "Postproduction", libelle: "Droits musicaux réglés" },
  ],
  SNACK_CONTENT: [
    { rubrique: "Préparation", libelle: "Série de sujets validée" },
    { rubrique: "Logistique", libelle: "Lieu unique confirmé" },
    { rubrique: "Matériel", libelle: "Matériel léger vérifié" },
    { rubrique: "Postproduction", libelle: "Sous-titres prévus" },
  ],
  INTERVIEW: [
    { rubrique: "Préparation", libelle: "Trame de questions validée avec l'interviewé" },
    { rubrique: "Casting", libelle: "Autorisation de diffusion signée" },
    { rubrique: "Logistique", libelle: "Lieu calme réservé, fond vérifié" },
    { rubrique: "Matériel", libelle: "Double captation son prévue" },
    { rubrique: "Postproduction", libelle: "Relecture et validation des propos" },
  ],
  EVENEMENT: [
    { rubrique: "Préparation", libelle: "Conducteur de l'événement reçu" },
    { rubrique: "Logistique", libelle: "Accréditations obtenues" },
    { rubrique: "Équipe", libelle: "Répartition des postes de captation définie" },
    { rubrique: "Matériel", libelle: "Batteries et cartes en quantité suffisante" },
    { rubrique: "Livraison", libelle: "Livraison à chaud planifiée" },
  ],
  MOTION_DESIGN: [
    { rubrique: "Préparation", libelle: "Script et storyboard animés validés" },
    { rubrique: "Préparation", libelle: "Chartes graphiques et logos fournis" },
    { rubrique: "Postproduction", libelle: "Voix off enregistrée" },
    { rubrique: "Postproduction", libelle: "Musique et droits réglés" },
  ],
  VIDEO_VERTICALE: [
    { rubrique: "Préparation", libelle: "Accroche des trois premières secondes travaillée" },
    { rubrique: "Préparation", libelle: "Zone de sécurité des interfaces respectée" },
    { rubrique: "Postproduction", libelle: "Sous-titres incrustés" },
  ],
  PRODUCTION_IA: [
    { rubrique: "Préparation", libelle: "Prompts et références de continuité arrêtés" },
    { rubrique: "Préparation", libelle: "Personnages, produits et lieux verrouillés" },
    { rubrique: "Conformité", libelle: "Droits d'usage des rendus vérifiés" },
    { rubrique: "Conformité", libelle: "Mention du recours à l'IA décidée avec le client" },
    { rubrique: "Postproduction", libelle: "Retouche et cohérence entre plans contrôlées" },
  ],
};

/** Checklist d'un dossier : le socle commun, puis les points du type. */
export function checklistPourType(type: string): PointChecklist[] {
  return [...SOCLE, ...(PAR_TYPE[type] ?? [])];
}

/** Part de points cochés, en pourcentage. */
export function avancement(points: { fait: boolean }[]): number {
  if (points.length === 0) return 0;
  return Math.round(
    (points.filter((p) => p.fait).length / points.length) * 100,
  );
}
