import type { ActionConfiguree, Condition, Declencheur } from "./catalogue";

/**
 * Règles livrées d'usine.
 *
 * Toutes arrivent **désactivées**. Une automatisation qui se mettrait à
 * agir sans que personne l'ait décidé serait pire qu'absente : l'équipe
 * les active une par une, en sachant ce que chacune produit.
 */

export type RegleUsine = {
  key: string;
  libelle: string;
  description: string;
  declencheur?: Declencheur;
  cron?: string;
  conditions: Condition[];
  actions: ActionConfiguree[];
};

export const REGLES_USINE: RegleUsine[] = [
  {
    key: "brief_analyse_notifier",
    libelle: "Brief analysé : prévenir le chef de publicité",
    description:
      "Dès qu'un brief est analysé, le référent de la marque est notifié.",
    declencheur: "brief.analyse",
    conditions: [],
    actions: [
      {
        type: "notifier.responsable",
        parametres: {
          titre: "Brief analysé — {marque.name}",
          corps: "Le brief du projet {projet.name} vient d'être analysé.",
        },
      },
    ],
  },
  {
    key: "brief_incomplet_relance",
    libelle: "Brief incomplet : préparer les questions au client",
    description:
      "Sous 70 sur 100, une tâche de qualification est créée et un brouillon d'email préparé. Aucun envoi automatique.",
    declencheur: "brief.analyse",
    conditions: [{ champ: "score", operateur: "inferieur", valeur: 70 }],
    actions: [
      {
        type: "tache.creer",
        parametres: {
          titre: "Préparer les questions au client",
          metier: "CHEF_DE_PUBLICITE",
          delaiJours: 2,
        },
      },
      {
        type: "email.preparer",
        parametres: {
          objet: "Précisions sur le brief — {projet.name}",
          corps: "Bonjour,\n\nQuelques précisions nous seraient utiles pour avancer.",
        },
      },
    ],
  },
  {
    key: "piste_retenue_production",
    libelle: "Piste retenue : lancer la production",
    description:
      "La sélection d'une piste crée le lot de tâches de production et fait avancer le projet.",
    declencheur: "piste.retenue",
    conditions: [],
    actions: [
      { type: "taches.depuis_modele", parametres: { modele: "production" } },
      { type: "projet.changer_statut", parametres: { statut: "EN_PRODUCTION" } },
    ],
  },
  {
    key: "devis_emis_notifier",
    libelle: "Devis émis : prévenir le BU Manager",
    description: "Un devis en attente de validation ne doit pas dormir.",
    declencheur: "devis.emis",
    conditions: [],
    actions: [
      {
        type: "notifier.responsable",
        parametres: {
          titre: "Devis à valider — {marque.name}",
          corps: "Le devis {numero} attend votre décision.",
        },
      },
    ],
  },
  {
    key: "livrable_soumis_notifier",
    libelle: "Livrable soumis : prévenir le valideur",
    description: "Notifie dès qu'une création part en validation.",
    declencheur: "livrable.soumis",
    conditions: [],
    actions: [
      {
        type: "notifier.responsable",
        parametres: {
          titre: "Validation demandée — {marque.name}",
          corps: "Un livrable attend votre approbation.",
        },
      },
    ],
  },
  {
    key: "tache_bloquee_alerter",
    libelle: "Tâche bloquée : alerter le référent",
    description: "Un blocage non vu est un projet qui dérape en silence.",
    declencheur: "tache.bloquee",
    conditions: [],
    actions: [
      {
        type: "notifier.responsable",
        parametres: {
          titre: "Tâche bloquée — {marque.name}",
          corps: "Une tâche du projet {projet.name} est déclarée bloquée.",
        },
      },
    ],
  },
  {
    key: "decision_client_passeport",
    libelle: "Décision client : enrichir le passeport",
    description:
      "Consigne la décision dans la mémoire de la marque. La proposition attend une approbation.",
    declencheur: "decision.client",
    conditions: [],
    actions: [
      {
        type: "passeport.proposer_maj",
        parametres: {
          section: "MEMOIRE",
          champ: "decisions",
          valeur: "Décision client sur {projet.name}",
          motif: "Consignée automatiquement à la décision du client.",
        },
      },
    ],
  },
  {
    key: "projet_livre_passeport",
    libelle: "Projet livré : consigner la campagne",
    description:
      "Ajoute la campagne à la mémoire de la marque, pour approbation.",
    declencheur: "projet.livre",
    conditions: [],
    actions: [
      {
        type: "passeport.proposer_maj",
        parametres: {
          section: "MEMOIRE",
          champ: "campagnes",
          valeur: "{projet.name}",
          motif: "Projet livré.",
        },
      },
    ],
  },
  {
    key: "revue_hebdomadaire",
    libelle: "Vendredi 16 h : revue hebdomadaire",
    description:
      "Compose le point de la semaine pour le BU Manager : projets actifs, blocages, validations en attente.",
    cron: "0 16 * * 5",
    conditions: [],
    actions: [{ type: "rapport.hebdomadaire" }],
  },
  {
    key: "reco_validee_taches_metiers",
    libelle: "Recommandation validée : ouvrir les tâches création et production",
    description:
      "Dès qu'une recommandation est validée, chaque phase du déroulé devient une tâche pour la direction artistique et pour la production, affectée au titulaire du métier sur la marque. Les deux métiers n'ont plus à relire la reco pour savoir ce qui leur revient.",
    declencheur: "recommandation.validee",
    conditions: [],
    actions: [
      {
        type: "taches.pour_metier",
        parametres: {
          metiers: "DIRECTION_ARTISTIQUE,PRODUCTION",
          delaiJours: "7",
        },
      },
    ],
  },
];
