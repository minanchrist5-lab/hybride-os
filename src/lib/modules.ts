/**
 * Documentation des modules.
 *
 * Aucun module n'est « à activer » : tous sont ouverts dès la connexion. Ce
 * qui manquait, c'est de savoir par où entrer dans chacun et ce qu'il faut
 * avoir avant. Un module qui exige un projet paraît cassé tant qu'on n'a pas
 * lancé de brief — d'où la colonne « ce qu'il faut avant ».
 *
 * Source unique : l'écran /guide et les documents de prise en main générés
 * par `npm run guides` lisent tous les deux ce fichier.
 */

export type Module = {
  nom: string;
  href: string;
  /** À quoi sert le module, en une phrase. */
  role: string;
  /** Ce qui doit exister avant, ou null si le module s'ouvre directement. */
  prerequis: string | null;
  /** La première action concrète à y faire. */
  premierPas: string;
  /** Métiers principalement concernés. */
  pour: string;
};

export const MODULES: Module[] = [
  {
    nom: "Aujourd'hui",
    href: "/aujourdhui",
    role: "Le point du jour : ce qui est en retard, ce qui attend une validation, la charge de l'équipe.",
    prerequis: null,
    premierPas: "C'est l'écran d'accueil. Le consulter chaque matin suffit.",
    pour: "Tout le monde",
  },
  {
    nom: "Mon espace",
    href: "/mon-espace",
    role: "Vos tâches à vous, tous projets confondus.",
    prerequis: "Des tâches vous ont été affectées.",
    premierPas: "Vide au départ : il se remplit dès qu'un projet vous confie du travail.",
    pour: "Tout le monde",
  },
  {
    nom: "Mon temps",
    href: "/mon-temps",
    role: "Vos activités du jour, mesurées au minuteur, et le bilan de la semaine : combien de temps prend chaque chose, et quoi optimiser.",
    prerequis: null,
    premierPas:
      "Créez une catégorie, ajoutez vos activités, et lancez le minuteur. Vos tâches de la semaine remontent ici automatiquement.",
    pour: "Tout le monde",
  },
  {
    nom: "Progress",
    href: "/progress",
    role: "Le suivi des tâches : cocher, réaffecter, redater. C'est le seul écran où une tâche se modifie.",
    prerequis: null,
    premierPas:
      "Importez votre export PDF de Microsoft Loop. Les tâches de vos marques entrent directement dans votre espace ; celles des autres marques attendent votre décision. Réimportez chaque semaine : les échéances s'actualisent au lieu de se dupliquer.",
    pour: "Tout le monde",
  },
  {
    nom: "Clients",
    href: "/clients",
    role: "Les 15 marques et leur passeport : positionnement, ton, piliers, contraintes, KPI.",
    prerequis: null,
    premierPas:
      "Ouvrez une de vos marques et relisez son passeport. Les contenus stratégiques sont marqués « Proposé » — corrigez-les, vos briefs en hériteront.",
    pour: "Chefs de publicité, direction",
  },
  {
    nom: "Brief Lab",
    href: "/brief-lab",
    role: "Qualifier un brief client : objectifs, cible, messages, questions à poser, risques.",
    prerequis: "Une marque, et la clé de l'assistant configurée.",
    premierPas:
      "« Nouveau brief » → choisissez la marque, collez le brief du client ou importez le PDF. L'analyse arrive en quelques secondes.",
    pour: "Chefs de publicité",
  },
  {
    nom: "Projets",
    href: "/projets",
    role: "Le dossier de travail : tâches, livrables, validations, échéances.",
    prerequis:
      "Un brief qualifié et lancé. C'est le seul chemin : un projet ne se crée pas à la main.",
    premierPas:
      "Ouvrez un brief qualifié dans le Brief Lab, puis « Lancer le projet ». Le projet reçoit un code, vous en devenez responsable.",
    pour: "Chefs de publicité, direction",
  },
  {
    nom: "Brainstormings",
    href: "/brainstormings",
    role: "Séances d'idéation : l'assistant amorce, l'équipe complète et l'animateur trie.",
    prerequis: "Une marque. Rattacher un brief est possible mais facultatif.",
    premierPas:
      "« Nouvelle séance » → posez le défi. Puis chacun ajoute ses idées, questions, références ou risques dans « Apports de l'équipe ».",
    pour: "Tout le monde",
  },
  {
    nom: "Recommandations",
    href: "/recommandations",
    role: "Construire la recommandation stratégique à présenter au client.",
    prerequis: "Une marque. Partir d'un brief qualifié donne un meilleur résultat.",
    premierPas: "« Nouvelle recommandation » → choisissez la marque et le brief d'appui.",
    pour: "Chefs de publicité, direction",
  },
  {
    nom: "Création",
    href: "/creation",
    role: "Notes d'intention et directions artistiques, rattachées à un projet.",
    prerequis: "Un projet lancé.",
    premierPas:
      "Ouvrez un projet, puis créez-y la note d'intention. Le module Création liste ensuite tout ce qui est en cours.",
    pour: "Direction artistique",
  },
  {
    nom: "Calendriers",
    href: "/calendriers",
    role: "Calendriers éditoriaux et plan média : publications, plateformes, budgets sponsorisés.",
    prerequis: "Une marque.",
    premierPas:
      "« Nouveau calendrier » → choisissez la marque et le mois. Ajoutez ensuite les publications une à une.",
    pour: "Community managers",
  },
  {
    nom: "Production",
    href: "/production",
    role: "Tournages et prises de vue : plannings, équipes, matériel.",
    prerequis: "Un projet lancé.",
    premierPas: "« Nouveau dossier » → rattachez-le au projet concerné.",
    pour: "Production, direction artistique",
  },
  {
    nom: "Budgets et devis",
    href: "/budgets",
    role: "Chiffrage, marges et devis. Les marges se recalculent sur les totaux, jamais en moyenne.",
    prerequis: "Un projet lancé.",
    premierPas: "Ouvrez un projet, puis créez son budget depuis sa fiche.",
    pour: "Chefs de publicité, direction",
  },
  {
    nom: "Automatisations",
    href: "/automatisations",
    role: "Règles qui agissent seules : créer une tâche, prévenir quelqu'un, préparer un brouillon.",
    prerequis: "Aucun, mais les neuf règles livrées sont désactivées.",
    premierPas:
      "« Installer les règles d'usine », puis activez-en une seule pour commencer et observez ce qu'elle produit.",
    pour: "Direction",
  },
  {
    nom: "Rapports digitaux",
    href: "/rapports/digital",
    role: "Le bilan mensuel de chaque marque : portée, engagement, budget sponsorisé, meilleures publications. C'est le livrable que le client attend chaque mois.",
    prerequis:
      "Des publications marquées « Publiée » dans un calendrier, avec leurs chiffres saisis. Sans relevé, le bilan le dit au lieu d'afficher zéro.",
    premierPas:
      "Choisissez la marque et le mois, puis « Produire le bilan ». Les chiffres sont agrégés, le commentaire vous est proposé — réécrivez-le, c'est vous qui le signez.",
    pour: "Community managers",
  },
  {
    nom: "Rapports",
    href: "/rapports",
    role: "Activité, charge et performance par marque et par personne.",
    prerequis: "Quelques semaines d'usage réel : un rapport sur une base vide ne dit rien.",
    premierPas: "À consulter une fois les premiers projets lancés.",
    pour: "Direction",
  },
  {
    nom: "Gbairai",
    href: "/potins",
    role: "Le fil interne anonyme de l'agence — le gbairai. Aucun nom n'est enregistré.",
    prerequis: null,
    premierPas: "Écrivez, publiez. C'est tout.",
    pour: "Tout le monde",
  },
  {
    nom: "Administration",
    href: "/administration",
    role: "Comptes, rôles, marques, imports de l'historique, journal d'audit, intégration Microsoft.",
    prerequis: null,
    premierPas:
      "Commencez par corriger les identités marquées « à confirmer » dans Utilisateurs.",
    pour: "Direction, administrateurs",
  },
  {
    nom: "Invitations",
    href: "/administration/invitations",
    role: "Un lien personnel par membre : la personne choisit elle-même son mot de passe, que personne d'autre ne connaîtra jamais. Cela remplace la distribution de mots de passe provisoires.",
    prerequis: "Le rôle à attribuer doit exister.",
    premierPas:
      "Cliquez sur un nom de l'équipe pour préremplir, générez, puis copiez le lien : il ne s'affiche qu'une fois.",
    pour: "Direction, administrateurs",
  },
  {
    nom: "Mon compte",
    href: "/mon-compte",
    role: "Vos marques, votre rôle, et le changement de mot de passe.",
    prerequis: null,
    premierPas: "Changez votre mot de passe provisoire dès la première connexion.",
    pour: "Tout le monde",
  },
];

/**
 * Enchaînement principal, dans l'ordre où le travail se fait réellement.
 * C'est ce que le dispatching appelle « du brief reçu au livrable archivé ».
 */
export const ENCHAINEMENT = [
  { etape: "Le client envoie un brief", module: "Brief Lab", href: "/brief-lab" },
  { etape: "On le qualifie, on le lance", module: "Projets", href: "/projets" },
  { etape: "On cherche des idées", module: "Brainstormings", href: "/brainstormings" },
  { etape: "On construit la reco", module: "Recommandations", href: "/recommandations" },
  { etape: "On chiffre", module: "Budgets et devis", href: "/budgets" },
  { etape: "On crée", module: "Création", href: "/creation" },
  { etape: "On produit", module: "Production", href: "/production" },
  { etape: "On programme les publications", module: "Calendriers", href: "/calendriers" },
];
