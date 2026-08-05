/**
 * Catalogue des déclencheurs, conditions et actions.
 *
 * Une règle ne peut référencer que ce qui figure ici : c'est ce qui garantit
 * qu'une automatisation exécute réellement quelque chose, et qu'on sait
 * exactement quoi avant de l'activer.
 */

export const DECLENCHEURS = {
  "brief.importe": "Un brief est importé",
  "brief.analyse": "Un brief vient d'être analysé",
  "brief.incomplet": "Un brief est jugé incomplet",
  "brief.valide": "Un brief est validé",
  "projet.cree": "Un projet est créé",
  "projet.livre": "Un projet est livré",
  "piste.retenue": "Une piste créative est retenue",
  "recommandation.validee": "Une recommandation est validée",
  "devis.emis": "Un devis est émis",
  "devis.approuve": "Un devis est approuvé",
  "livrable.soumis": "Un livrable part en validation",
  "livrable.version_deposee": "Une version de création est déposée",
  "validation.decidee": "Une validation est tranchée",
  "decision.client": "Le client rend une décision",
  "tache.bloquee": "Une tâche est déclarée bloquée",
  "echeance.proche": "Une échéance approche",
  "marque.importee": "Une marque est importée",
} as const;

export type Declencheur = keyof typeof DECLENCHEURS;

/**
 * Actions exécutables.
 *
 * `effetExterne` marque celles qui produisent quelque chose hors de
 * l'agence. Une règle qui en contient une reste inactive tant qu'un
 * administrateur ne l'a pas explicitement activée.
 */
export const ACTIONS = {
  "notifier.responsable": {
    libelle: "Notifier le responsable de la marque",
    detail: "Envoie une notification dans l'application.",
    effetExterne: false,
    parametres: ["titre", "corps"],
  },
  "notifier.utilisateur": {
    libelle: "Notifier une personne précise",
    detail: "Envoie une notification à l'utilisateur désigné par la règle.",
    effetExterne: false,
    parametres: ["titre", "corps"],
  },
  "tache.creer": {
    libelle: "Créer une tâche",
    detail: "Crée une tâche sur le projet concerné.",
    effetExterne: false,
    parametres: ["titre", "metier", "delaiJours"],
  },
  "taches.pour_metier": {
    libelle: "Ouvrir les tâches d'un métier depuis la recommandation",
    detail:
      "Crée, pour chaque métier visé, une tâche par phase du dispositif recommandé. La création et la production n'ont plus à relire la reco pour savoir ce qui leur revient.",
    effetExterne: false,
    parametres: ["metiers", "delaiJours"],
  },
  "taches.depuis_modele": {
    libelle: "Créer un lot de tâches depuis un modèle",
    detail: "Instancie un modèle de tâches sur le projet concerné.",
    effetExterne: false,
    parametres: ["modele"],
  },
  "projet.changer_statut": {
    libelle: "Changer le statut du projet",
    detail: "Fait avancer le projet dans son cycle.",
    effetExterne: false,
    parametres: ["statut"],
  },
  "passeport.proposer_maj": {
    libelle: "Proposer une mise à jour du passeport",
    detail:
      "Dépose une proposition à approuver ; ne modifie jamais le passeport directement.",
    effetExterne: false,
    parametres: ["section", "champ", "valeur", "motif"],
  },
  "rapport.hebdomadaire": {
    libelle: "Produire la revue hebdomadaire",
    detail: "Compose la revue du BU Manager et la lui notifie.",
    effetExterne: false,
    parametres: [],
  },
  "email.preparer": {
    libelle: "Préparer un brouillon d'email",
    detail:
      "Rédige un brouillon. N'envoie rien : l'envoi reste un geste humain.",
    effetExterne: false,
    parametres: ["objet", "corps"],
  },
  "email.envoyer": {
    libelle: "Envoyer un email au client",
    detail:
      "Envoie réellement via Outlook. Demande l'intégration Microsoft et une activation explicite.",
    effetExterne: true,
    parametres: ["objet", "corps"],
  },
  "sharepoint.archiver": {
    libelle: "Archiver le fichier dans SharePoint",
    detail: "Dépose le livrable approuvé dans l'arborescence du projet.",
    effetExterne: true,
    parametres: ["dossier"],
  },
} as const;

export type ActionClef = keyof typeof ACTIONS;

/** Opérateurs de condition, évalués sur la charge utile de l'événement. */
export const OPERATEURS = {
  egal: "est égal à",
  different: "est différent de",
  contient: "contient",
  superieur: "est supérieur à",
  inferieur: "est inférieur à",
  existe: "est renseigné",
  absent: "n'est pas renseigné",
} as const;

export type Operateur = keyof typeof OPERATEURS;

export type Condition = {
  champ: string;
  operateur: Operateur;
  valeur?: string | number;
};

export type ActionConfiguree = {
  type: ActionClef;
  parametres?: Record<string, string | number>;
};

/** Vrai si la règle produit un effet hors de l'agence. */
export function comporteEffetExterne(actions: ActionConfiguree[]): boolean {
  return actions.some((a) => ACTIONS[a.type]?.effetExterne === true);
}
