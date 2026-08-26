/**
 * Modèles de posts par catégorie, façon bibliothèque d'inspirations.
 *
 * Des points de départ, pas des textes finis : chaque modèle donne un angle et
 * une trame que l'agent ou l'équipe adapte à la marque. Curés à la main pour
 * un usage d'agence ouest-africaine ; volontairement statiques (aucune base à
 * gérer) et faciles à enrichir.
 */

export type CategorieModele =
  | "Storytelling"
  | "Tips"
  | "Cas client"
  | "Opinion"
  | "Coulisses"
  | "Éducatif"
  | "Lead magnet"
  | "Célébration";

export type ModelePost = {
  categorie: CategorieModele;
  titre: string;
  apercu: string;
  /** Trame passée à l'agent comme consigne de départ. */
  gabarit: string;
};

export const MODELES_POSTS: ModelePost[] = [
  {
    categorie: "Storytelling",
    titre: "Le jour où tout a basculé",
    apercu: "Un moment daté, une décision, ce que la marque en a tiré.",
    gabarit:
      "Raconte un moment précis et daté vécu par la marque (ou un client), la décision prise, et l'enseignement. Une idée par ligne, première phrase qui arrête le défilement.",
  },
  {
    categorie: "Storytelling",
    titre: "L'erreur que je ne referai plus",
    apercu: "Un échec assumé, chiffré si possible, et la leçon.",
    gabarit:
      "Pars d'une erreur concrète et assumée, ce qu'elle a coûté, et ce qu'on fait différemment depuis. Ton humble, honnête, utile.",
  },
  {
    categorie: "Tips",
    titre: "3 réflexes pour…",
    apercu: "Trois conseils courts, actionnables tout de suite.",
    gabarit:
      "Donne trois conseils courts et actionnables sur un sujet où la marque est légitime. Un verbe d'action par point, un exemple concret par conseil.",
  },
  {
    categorie: "Tips",
    titre: "L'erreur que tout le monde fait",
    apercu: "Un contre-pied utile + la bonne pratique.",
    gabarit:
      "Nomme une erreur fréquente dans le secteur, explique pourquoi elle coûte cher, puis donne la bonne pratique. Ton direct, pas donneur de leçons.",
  },
  {
    categorie: "Cas client",
    titre: "De X à Y en N semaines",
    apercu: "Situation de départ, ce qu'on a fait, résultat.",
    gabarit:
      "Structure : la situation de départ du client, le problème réel, ce que la marque a fait, le résultat mesuré. Reste factuel, pas de chiffre inventé.",
  },
  {
    categorie: "Opinion",
    titre: "Ce que personne n'ose dire",
    apercu: "Une prise de position argumentée sur le secteur.",
    gabarit:
      "Prends une position claire et argumentée sur une idée reçue du secteur. Un argument par ligne, une conclusion qui engage la conversation.",
  },
  {
    categorie: "Coulisses",
    titre: "Dans les coulisses de…",
    apercu: "Le process, l'envers du décor, l'humain.",
    gabarit:
      "Montre l'envers du décor d'un projet ou d'une journée : le process, les gens, les détails. Rends la marque tangible et humaine.",
  },
  {
    categorie: "Éducatif",
    titre: "Comment ça marche, vraiment",
    apercu: "Vulgariser un mécanisme que la marque maîtrise.",
    gabarit:
      "Explique simplement un mécanisme que la marque maîtrise, en partant de ce que sait le lecteur. Une métaphore locale, pas de jargon.",
  },
  {
    categorie: "Lead magnet",
    titre: "La ressource offerte",
    apercu: "Un contenu utile en échange d'un contact.",
    gabarit:
      "Présente une ressource utile (guide, modèle, checklist) que la marque offre, ce qu'elle contient, et l'appel à l'action pour l'obtenir.",
  },
  {
    categorie: "Célébration",
    titre: "Le cap franchi",
    apercu: "Un jalon, remercier, embarquer la communauté.",
    gabarit:
      "Annonce un jalon (anniversaire, chiffre, nouveauté), remercie sincèrement la communauté, et ouvre sur la suite. Émotion mesurée, pas d'autocongratulation.",
  },
];

export const CATEGORIES_MODELES: CategorieModele[] = [
  "Storytelling",
  "Tips",
  "Cas client",
  "Opinion",
  "Coulisses",
  "Éducatif",
  "Lead magnet",
  "Célébration",
];
