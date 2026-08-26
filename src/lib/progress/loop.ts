/**
 * Lecture d'un export PDF « imprimer » de Microsoft Loop.
 *
 * Le format est assez régulier pour être lu littéralement : sections par
 * marque, tableaux « Tâche / Attribué à / Date d'échéance / Compartiment »,
 * lignes numérotées, dates françaises. Aucun assistant n'est nécessaire —
 * et c'est mieux ainsi : ce qui est lu noir sur blanc n'a pas à passer par
 * une interprétation qui pourrait se tromper, coûter un appel et rendre le
 * résultat non reproductible.
 *
 * L'IA reste le recours pour les PDF qui ne suivent pas ce format.
 */

/** Entêtes et pieds de page de l'impression Loop, à écarter. */
const BRUIT = [
  /^\d{2}\/\d{2}\/\d{4}\s*\d{2}:\d{2}\s*Microsoft Loop\s*$/,
  /^Page\s+\d+\s+sur\s+\d+\s*https?:\/\//i,
  /^!+$/,
  // Le mot « Compartiment » est coupé par la mise en page.
  /^(ent|ment|iment|cket|ucket)$/,
];

/**
 * Ligne d'entête d'un tableau de tâches.
 *
 * Le même export mélange les deux langues : les compartiments créés dans une
 * interface française donnent « Tâche / Attribué à / Date d'échéance », ceux
 * créés en anglais « Task / Assigned to / Due date ». Ne reconnaître que le
 * français faisait disparaître un tiers des sections — elles étaient avalées
 * par la précédente.
 */
const ENTETE_TABLEAU =
  /^(?:T[âa]che\s+Attribu[ée]\s+[àa]\s+Date\s+d[’']?[ée]ch[ée]ance|Task\s+Assigned(?:\s+to)?\s+Due\s+date)/i;

/** Statuts observés dans la colonne « Compartiment ». */
const STATUTS = ["a faire", "à faire", "to do", "en cours", "termine", "terminé", "done"];

const MOIS: Record<string, number> = {
  janvier: 0, janv: 0,
  fevrier: 1, "février": 1, fevr: 1, "févr": 1,
  mars: 2,
  avril: 3, avr: 3,
  mai: 4,
  juin: 5,
  juillet: 6, juil: 6,
  aout: 7, "août": 7,
  septembre: 8, sept: 8,
  octobre: 9, oct: 9,
  novembre: 10, nov: 10,
  decembre: 11, "décembre": 11, "déc": 11, dec: 11,
};

/** Même motif, cherché en milieu de ligne quand la mise en page compacte. */
const DATE_INTERNE =
  /(?:lun|mar|mer|jeu|ven|sam|dim)\.?\s+\d{1,2}\s+[A-Za-zÀ-ÿ]+\.?\s+\d{4}/i;

const JOUR_DATE =
  /^(?:lun|mar|mer|jeu|ven|sam|dim)\.?\s+(\d{1,2})\s+([A-Za-zÀ-ÿ]+)\.?\s+(\d{4})(.*)$/i;

export type LigneLoop = {
  /** Section d'où vient la tâche, telle qu'écrite dans le Loop. */
  section: string;
  numero: number;
  titre: string;
  echeance?: Date;
  statut?: string;
};

function estBruit(ligne: string): boolean {
  return BRUIT.some((r) => r.test(ligne));
}

/** Reconnaît « lun. 3 août 2026 A faire » et rend la date plus le reste. */
function lireDate(ligne: string): { date: Date; reste: string } | null {
  const m = JOUR_DATE.exec(ligne.trim());
  if (!m) return null;

  const jour = Number(m[1]);
  const mois = MOIS[m[2].toLowerCase().replace(/\.$/, "")];
  const annee = Number(m[3]);
  if (mois === undefined) return null;

  // Midi UTC : une date d'échéance n'a pas d'heure, et cette convention
  // évite qu'elle recule d'un jour selon le fuseau d'affichage.
  const date = new Date(Date.UTC(annee, mois, jour, 12));
  if (Number.isNaN(date.getTime())) return null;

  return { date, reste: (m[4] ?? "").trim() };
}

/** Vrai si la ligne est un intitulé de section (nom de marque ou de compte). */
function estSection(ligne: string): boolean {
  const l = ligne.trim();
  if (!l || l.length > 60) return false;
  if (/^\d/.test(l)) return false;
  if (ENTETE_TABLEAU.test(l)) return false;
  if (STATUTS.includes(l.toLowerCase())) return false;
  // Un nom de marque ne contient jamais de date : « AA mar. 18 août 2026 »
  // est une ligne de tâche orpheline (attributaire + échéance), pas une
  // section. Sans ce garde-fou, elle ouvrait une fausse section.
  if (DATE_INTERNE.test(l)) return false;
  // Une section ne contient ni tiret séparateur ni ponctuation de phrase :
  // « BOCK » est une section, « BOCK - Feed RS - Faire les visuels » non.
  return !/[-–—]\s/.test(l) && !/[.,;:]$/.test(l);
}

/**
 * Découpe le texte d'un export Loop en lignes de tâches.
 *
 * Une difficulté réelle du format : un saut de page peut séparer la date
 * d'une tâche de son intitulé, la date apparaissant avant la coupure et le
 * titre après. La date orpheline est donc mise de côté et rattachée à la
 * tâche suivante plutôt que perdue.
 */
export function lireExportLoop(texte: string): LigneLoop[] {
  const lignes = texte
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !estBruit(l));

  // Premier temps : repérer les sections. Le signal fiable n'est pas la forme
  // du nom — un intitulé de tâche coupé en fin de ligne lui ressemble — mais
  // sa position : une section est toujours suivie de l'entête du tableau.
  const sections: { nom: string; debut: number }[] = [];
  for (const [i, l] of lignes.entries()) {
    if (!ENTETE_TABLEAU.test(l)) continue;
    for (let j = i - 1; j >= 0 && j >= i - 3; j -= 1) {
      if (estSection(lignes[j])) {
        sections.push({ nom: lignes[j], debut: i + 1 });
        break;
      }
    }
  }

  const resultat: LigneLoop[] = [];

  // Second temps : lire les lignes de chaque section, jusqu'au nom de la
  // suivante (et non jusqu'à son entête : le nom lui-même n'est pas une tâche).
  for (const [k, section] of sections.entries()) {
    const suivante = sections[k + 1];
    const fin = suivante
      ? trouverNomSection(lignes, suivante.nom, section.debut)
      : lignes.length;

    let numero: number | null = null;
    let titre: string[] = [];
    let dateEnAttente: { date: Date; statut?: string } | null = null;
    // Les lignes d'un tableau sont numérotées sans trou. S'en servir évite
    // de prendre pour un numéro un nombre qui commence une ligne de titre —
    // « 10 secondes en gardant le même esprit » ouvrait une fausse tâche.
    let dernierNumero = 0;

    const cloturer = (date?: Date, statut?: string) => {
      const t = titre.join(" ").replace(/\s+/g, " ").trim();
      if (numero !== null && t.length >= 3) {
        resultat.push({
          section: section.nom,
          numero,
          titre: t,
          echeance: date,
          statut: statut || undefined,
        });
      }
      numero = null;
      titre = [];
    };

    for (let i = section.debut; i < fin; i += 1) {
      const ligne = lignes[i];
      if (ENTETE_TABLEAU.test(ligne)) continue;

      // « 3 » seul, ou « 3 Titre… », éventuellement suivi de la date sur la
      // même ligne quand la mise en page l'a compactée.
      const debutLigne = /^(\d{1,3})(?:\s+(.*))?$/.exec(ligne);
      if (debutLigne && Number(debutLigne[1]) === dernierNumero + 1) {
        dernierNumero += 1;
        cloturer(dateEnAttente?.date, dateEnAttente?.statut);
        dateEnAttente = null;
        numero = Number(debutLigne[1]);
        titre = [];

        const reste = debutLigne[2];
        if (reste) {
          const coupe = extraireDateInterne(reste);
          titre = coupe.avant ? [coupe.avant] : [];
          if (coupe.date) cloturer(coupe.date, coupe.statut);
        }
        continue;
      }

      // Une date referme la tâche en cours, ou attend la suivante lorsqu'un
      // saut de page l'a séparée de son intitulé.
      const date = lireDate(ligne);
      if (date) {
        const statut = STATUTS.includes(date.reste.toLowerCase())
          ? date.reste
          : undefined;
        if (numero !== null && titre.length > 0) cloturer(date.date, statut);
        else dateEnAttente = { date: date.date, statut };
        continue;
      }

      if (STATUTS.includes(ligne.toLowerCase())) continue;

      // La date peut aussi terminer une ligne de titre.
      const interne = extraireDateInterne(ligne);
      if (interne.date && numero !== null) {
        if (interne.avant) titre.push(interne.avant);
        cloturer(interne.date, interne.statut);
        continue;
      }

      if (numero !== null) titre.push(ligne);
    }

    cloturer(dateEnAttente?.date, dateEnAttente?.statut);
  }

  return resultat;
}

/** Index de la ligne portant le nom de section, à partir d'une position. */
function trouverNomSection(lignes: string[], nom: string, depuis: number): number {
  for (let i = depuis; i < lignes.length; i += 1) {
    if (lignes[i] === nom) return i;
  }
  return lignes.length;
}

/**
 * Sépare « Titre de la tâche lun. 3 août 2026 A faire » en ses trois parties.
 * La mise en page de Loop compacte parfois la ligne ainsi.
 */
function extraireDateInterne(ligne: string): {
  avant: string;
  date?: Date;
  statut?: string;
} {
  const m = DATE_INTERNE.exec(ligne);
  if (!m) return { avant: ligne };

  const avant = ligne.slice(0, m.index).trim();
  const lu = lireDate(ligne.slice(m.index));
  if (!lu) return { avant: ligne };

  return {
    avant,
    date: lu.date,
    statut: STATUTS.includes(lu.reste.toLowerCase()) ? lu.reste : undefined,
  };
}
