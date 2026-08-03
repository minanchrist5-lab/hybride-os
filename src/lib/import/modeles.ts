import { z } from "zod";
import { listeDepuisCellule, type Ligne } from "./lecture";

/**
 * Modèles d'import.
 *
 * Deux jeux de colonnes : les marques (avec leur passeport) et l'historique
 * des projets. Les en-têtes sont normalisés à la lecture, donc « Secteur »,
 * « secteur » et « SECTEUR » désignent la même colonne.
 *
 * Les cellules multivaleurs se séparent par une barre verticale :
 *   Facebook | Instagram | TikTok
 *
 * Le point-virgule reste accepté, mais il est aussi le séparateur de
 * colonnes des CSV exportés par Excel en français : l'utiliser dans une
 * cellule décalerait toutes les colonnes suivantes.
 */

export type Colonne = {
  clef: string;
  libelle: string;
  requis?: boolean;
  multivaleur?: boolean;
  exemple: string;
  /** Section du passeport alimentée par cette colonne. */
  section?: "IDENTITE" | "STRATEGIE" | "EDITORIAL" | "VISUEL" | "PRODUCTION";
};

export const COLONNES_MARQUE: Colonne[] = [
  { clef: "marque", libelle: "Marque", requis: true, exemple: "Nyafé" },
  { clef: "client", libelle: "Client (annonceur)", requis: true, exemple: "Cosmivoire" },
  { clef: "secteur", libelle: "Secteur", exemple: "Grande consommation", section: "IDENTITE" },
  { clef: "pays", libelle: "Pays", exemple: "Côte d'Ivoire", section: "IDENTITE" },
  { clef: "presentation", libelle: "Présentation", exemple: "Marque de soins capillaires…", section: "IDENTITE" },
  { clef: "historique", libelle: "Historique", exemple: "Créée en 2011…", section: "IDENTITE" },
  { clef: "produits_services", libelle: "Produits et services", multivaleur: true, exemple: "Shampoing | Après-shampoing", section: "IDENTITE" },
  { clef: "concurrents", libelle: "Concurrents", multivaleur: true, exemple: "Marque A | Marque B", section: "IDENTITE" },

  { clef: "positionnement", libelle: "Positionnement", exemple: "Le soin accessible du quotidien", section: "STRATEGIE" },
  { clef: "promesse", libelle: "Promesse", exemple: "Des cheveux sains sans se ruiner", section: "STRATEGIE" },
  { clef: "valeurs", libelle: "Valeurs", multivaleur: true, exemple: "Proximité | Fiabilité", section: "STRATEGIE" },
  { clef: "audiences", libelle: "Audiences", multivaleur: true, exemple: "Femmes 18-35 Abidjan", section: "STRATEGIE" },
  { clef: "objectifs", libelle: "Objectifs", multivaleur: true, exemple: "Notoriété | Recrutement", section: "STRATEGIE" },
  { clef: "messages_cles", libelle: "Messages clés", multivaleur: true, exemple: "Efficace | Abordable", section: "STRATEGIE" },
  { clef: "differenciation", libelle: "Différenciation", exemple: "Formule adaptée aux cheveux crépus", section: "STRATEGIE" },

  { clef: "ton", libelle: "Ton", exemple: "Proche, direct, optimiste", section: "EDITORIAL" },
  { clef: "vocabulaire_recommande", libelle: "Vocabulaire recommandé", multivaleur: true, exemple: "soin | éclat", section: "EDITORIAL" },
  { clef: "expressions_interdites", libelle: "Expressions interdites", multivaleur: true, exemple: "miracle | garanti", section: "EDITORIAL" },
  { clef: "appels_a_l_action", libelle: "Appels à l'action", multivaleur: true, exemple: "Découvrez | Essayez", section: "EDITORIAL" },
  { clef: "hashtags", libelle: "Hashtags", multivaleur: true, exemple: "#Nyafe | #BeauteCI", section: "EDITORIAL" },
  { clef: "plateformes", libelle: "Plateformes", multivaleur: true, exemple: "Facebook | Instagram | TikTok", section: "EDITORIAL" },
  { clef: "piliers_editoriaux", libelle: "Piliers éditoriaux", multivaleur: true, exemple: "Marque | Produit | Communauté", section: "EDITORIAL" },

  { clef: "couleurs", libelle: "Couleurs", multivaleur: true, exemple: "#0B1B33 | #F26522", section: "VISUEL" },
  { clef: "typographies", libelle: "Typographies", multivaleur: true, exemple: "Inter | Playfair Display", section: "VISUEL" },
  { clef: "photographie", libelle: "Photographie", exemple: "Lumière naturelle, cadrage serré", section: "VISUEL" },
  { clef: "interdits_visuels", libelle: "Interdits visuels", multivaleur: true, exemple: "Fonds noirs | Filtres lourds", section: "VISUEL" },

  { clef: "formats", libelle: "Formats", multivaleur: true, exemple: "1:1 | 4:5 | 9:16", section: "PRODUCTION" },
  { clef: "mentions_obligatoires", libelle: "Mentions obligatoires", multivaleur: true, exemple: "Voir conditions en magasin", section: "PRODUCTION" },
  { clef: "regles_de_nommage", libelle: "Règles de nommage", exemple: "AAAAMMJJ_Marque_Campagne_Format", section: "PRODUCTION" },
  { clef: "delais_habituels", libelle: "Délais habituels", exemple: "Validation sous 48 h ouvrées", section: "PRODUCTION" },

  { clef: "contact_nom", libelle: "Contact client — nom", exemple: "Awa Traoré" },
  { clef: "contact_email", libelle: "Contact client — email", exemple: "awa.traore@cosmivoire.ci" },
  { clef: "contact_fonction", libelle: "Contact client — fonction", exemple: "Directrice marketing" },
];

export const COLONNES_PROJET: Colonne[] = [
  { clef: "code", libelle: "Code projet", requis: true, exemple: "NYA-2024-011" },
  { clef: "projet", libelle: "Nom du projet", requis: true, exemple: "Campagne fête des mères 2024" },
  { clef: "marque", libelle: "Marque", requis: true, exemple: "Nyafé" },
  { clef: "description", libelle: "Description", exemple: "Dispositif digital + affichage" },
  { clef: "date_debut", libelle: "Date de début", exemple: "2024-03-01" },
  { clef: "date_livraison", libelle: "Date de livraison", exemple: "2024-05-20" },
  { clef: "statut", libelle: "Statut", exemple: "ARCHIVE" },
];

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

const email = z.string().email();

/**
 * Contenu d'une section de passeport : une chaîne, ou une liste pour les
 * colonnes multivaleurs. Type volontairement étroit — Prisma refuse
 * `unknown` sur ses colonnes JSON, et l'étroitesse documente le format.
 */
export type ValeurSection = string | string[];
export type SectionsPasseport = Record<string, Record<string, ValeurSection>>;

export type MarqueImportee = {
  ligne: number;
  marque: string;
  client: string;
  contact: { nom: string; email: string; fonction: string } | null;
  sections: SectionsPasseport;
  brut: Ligne;
};

export type ProjetImporte = {
  ligne: number;
  code: string;
  projet: string;
  marque: string;
  description: string | null;
  dateDebut: string | null;
  dateLivraison: string | null;
  statut: string;
};

export type Anomalie = { ligne: number; message: string };

export type Rapport<T> = {
  valides: T[];
  anomalies: Anomalie[];
  /** Colonnes du fichier qui ne correspondent à aucune colonne connue. */
  colonnesInconnues: string[];
};

function construireSections(ligne: Ligne): SectionsPasseport {
  const sections: SectionsPasseport = {};

  for (const colonne of COLONNES_MARQUE) {
    if (!colonne.section) continue;
    const valeur = ligne[colonne.clef];
    if (!valeur) continue;

    sections[colonne.section] ??= {};
    // La clé du passeport reprend la clé de colonne : le rendu est générique,
    // donc enrichir le modèle n'impose aucune migration.
    sections[colonne.section][colonne.clef] = colonne.multivaleur
      ? listeDepuisCellule(valeur)
      : valeur;
  }

  return sections;
}

export function analyserMarques(lignes: Ligne[]): Rapport<MarqueImportee> {
  const valides: MarqueImportee[] = [];
  const anomalies: Anomalie[] = [];
  const connues = new Set(COLONNES_MARQUE.map((c) => c.clef));
  const vues = new Set<string>();

  const colonnesInconnues = [
    ...new Set(
      lignes.flatMap((ligne) => Object.keys(ligne).filter((k) => !connues.has(k))),
    ),
  ];

  lignes.forEach((ligne, index) => {
    // +2 : l'utilisateur compte à partir de 1 et la ligne 1 porte les en-têtes.
    const numero = index + 2;

    const marque = ligne.marque?.trim();
    const client = ligne.client?.trim();

    if (!marque) {
      anomalies.push({ ligne: numero, message: "Colonne « marque » vide." });
      return;
    }
    if (!client) {
      anomalies.push({
        ligne: numero,
        message: `« ${marque} » : colonne « client » vide.`,
      });
      return;
    }

    const clef = marque.toLowerCase();
    if (vues.has(clef)) {
      anomalies.push({
        ligne: numero,
        message: `« ${marque} » apparaît plusieurs fois dans le fichier.`,
      });
      return;
    }
    vues.add(clef);

    const courriel = ligne.contact_email?.trim();
    if (courriel && !email.safeParse(courriel).success) {
      anomalies.push({
        ligne: numero,
        message: `« ${marque} » : adresse de contact invalide (${courriel}).`,
      });
      return;
    }

    valides.push({
      ligne: numero,
      marque,
      client,
      contact: courriel
        ? {
            nom: ligne.contact_nom?.trim() || "Contact",
            email: courriel,
            fonction: ligne.contact_fonction?.trim() || "",
          }
        : null,
      sections: construireSections(ligne),
      brut: ligne,
    });
  });

  return { valides, anomalies, colonnesInconnues };
}

const STATUTS_PROJET = new Set([
  "A_QUALIFIER",
  "EN_STRATEGIE",
  "EN_PRODUCTION",
  "EN_VALIDATION",
  "LIVRE",
  "ARCHIVE",
  "ANNULE",
]);

function normaliserDate(valeur: string | undefined): string | null {
  if (!valeur) return null;
  const nettoye = valeur.trim();
  if (!nettoye) return null;

  // Accepte AAAA-MM-JJ et JJ/MM/AAAA.
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(nettoye);
  if (iso) return nettoye;

  const fr = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(nettoye);
  if (fr) {
    const [, j, m, a] = fr;
    return `${a}-${m.padStart(2, "0")}-${j.padStart(2, "0")}`;
  }

  return null;
}

export function analyserProjets(lignes: Ligne[]): Rapport<ProjetImporte> {
  const valides: ProjetImporte[] = [];
  const anomalies: Anomalie[] = [];
  const connues = new Set(COLONNES_PROJET.map((c) => c.clef));
  const vus = new Set<string>();

  const colonnesInconnues = [
    ...new Set(
      lignes.flatMap((ligne) => Object.keys(ligne).filter((k) => !connues.has(k))),
    ),
  ];

  lignes.forEach((ligne, index) => {
    const numero = index + 2;
    const code = ligne.code?.trim();
    const projet = ligne.projet?.trim();
    const marque = ligne.marque?.trim();

    if (!code || !projet || !marque) {
      anomalies.push({
        ligne: numero,
        message: "Les colonnes « code », « projet » et « marque » sont obligatoires.",
      });
      return;
    }

    if (vus.has(code.toLowerCase())) {
      anomalies.push({
        ligne: numero,
        message: `Le code « ${code} » apparaît plusieurs fois dans le fichier.`,
      });
      return;
    }
    vus.add(code.toLowerCase());

    const statutBrut = (ligne.statut?.trim() || "ARCHIVE").toUpperCase();
    if (!STATUTS_PROJET.has(statutBrut)) {
      anomalies.push({
        ligne: numero,
        message: `« ${code} » : statut « ${statutBrut} » inconnu. Valeurs acceptées : ${[...STATUTS_PROJET].join(", ")}.`,
      });
      return;
    }

    for (const [champ, valeur] of [
      ["date_debut", ligne.date_debut],
      ["date_livraison", ligne.date_livraison],
    ] as const) {
      if (valeur?.trim() && !normaliserDate(valeur)) {
        anomalies.push({
          ligne: numero,
          message: `« ${code} » : ${champ} illisible (${valeur}). Utilisez AAAA-MM-JJ ou JJ/MM/AAAA.`,
        });
        return;
      }
    }

    valides.push({
      ligne: numero,
      code,
      projet,
      marque,
      description: ligne.description?.trim() || null,
      dateDebut: normaliserDate(ligne.date_debut),
      dateLivraison: normaliserDate(ligne.date_livraison),
      statut: statutBrut,
    });
  });

  return { valides, anomalies, colonnesInconnues };
}
