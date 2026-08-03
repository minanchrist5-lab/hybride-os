/**
 * Utilitaires du domaine éditorial : manipulation des mois et des créneaux
 * de publication.
 *
 * Toutes les dates sont raisonnées en heure d'Abidjan. La Côte d'Ivoire est
 * à UTC+0 sans changement d'heure : une date « à minuit heure locale » est
 * donc aussi minuit UTC, ce qui évite toute conversion hasardeuse entre le
 * navigateur, le serveur et la base.
 */

const FORMATEUR_MOIS = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const FORMATEUR_HEURE = new Intl.DateTimeFormat("fr-FR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

const FORMATEUR_JOUR_COURT = new Intl.DateTimeFormat("fr-FR", {
  weekday: "short",
  day: "2-digit",
  timeZone: "UTC",
});

const FORMATEUR_JOUR_LONG = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/** « janvier 2026 », avec majuscule initiale. */
export function formaterMois(date: Date | string): string {
  const rendu = FORMATEUR_MOIS.format(new Date(date));
  return rendu.charAt(0).toUpperCase() + rendu.slice(1);
}

/** « 14:30 ». */
export function formaterHeure(date: Date | string): string {
  return FORMATEUR_HEURE.format(new Date(date));
}

/** « lun. 12 » — en-tête compact d'un groupe de jour. */
export function formaterJourCourt(date: Date | string): string {
  return FORMATEUR_JOUR_COURT.format(new Date(date));
}

/** « lundi 12 janvier » — titre d'un groupe de jour. */
export function formaterJourLong(date: Date | string): string {
  const rendu = FORMATEUR_JOUR_LONG.format(new Date(date));
  return rendu.charAt(0).toUpperCase() + rendu.slice(1);
}

/** Premier jour du mois à minuit UTC, forme canonique du champ `mois`. */
export function debutDeMois(annee: number, moisIndex: number): Date {
  return new Date(Date.UTC(annee, moisIndex, 1, 0, 0, 0, 0));
}

/** Convertit « 2026-01 » en début de mois canonique. Null si invalide. */
export function moisDepuisValeur(valeur: string): Date | null {
  const correspondance = /^(\d{4})-(\d{2})$/.exec(valeur);
  if (!correspondance) return null;
  const annee = Number(correspondance[1]);
  const mois = Number(correspondance[2]);
  if (mois < 1 || mois > 12) return null;
  return debutDeMois(annee, mois - 1);
}

/** Forme « 2026-01 » d'une date, pour les valeurs de `<select>` et d'`<input type=month>`. */
export function valeurMois(date: Date | string): string {
  const d = new Date(date);
  const mois = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${d.getUTCFullYear()}-${mois}`;
}

/** Clé « YYYY-MM-DD » d'un jour, pour regrouper les publications. */
export function cleJour(date: Date | string): string {
  return new Date(date).toISOString().slice(0, 10);
}

/**
 * Découpe une chaîne saisie en hashtags propres : on accepte les séparateurs
 * espace et virgule, on retire un éventuel « # » de tête, on déduplique.
 */
export function analyserHashtags(saisie: string): string[] {
  const vus = new Set<string>();
  for (const brut of saisie.split(/[\s,]+/)) {
    const tag = brut.replace(/^#+/, "").trim();
    if (tag) vus.add(tag);
  }
  return [...vus];
}

/** Nombre de jours du mois d'une date donnée. */
export function joursDansLeMois(mois: Date | string): number {
  const d = new Date(mois);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
}

/** Heures proposées à la génération, dans l'ordre du cycle. */
const HEURES_GENERATION = [9, 12, 17] as const;

/**
 * Répartit des créneaux de publication sur les jours ouvrés du mois.
 *
 * Chaque semaine reçoit `postsParSemaine` créneaux, étalés sur ses jours
 * ouvrés (lundi à vendredi). Les heures tournent sur un cycle matin / midi /
 * fin d'après-midi pour éviter que tout parte à la même heure. La fonction
 * est pure : elle ne connaît ni la base ni les piliers, seulement le calendrier.
 */
export function planifierCreneaux(
  mois: Date | string,
  postsParSemaine: number,
): Date[] {
  const base = new Date(mois);
  const annee = base.getUTCFullYear();
  const moisIndex = base.getUTCMonth();
  const nbJours = joursDansLeMois(base);

  // Regroupe les jours ouvrés par semaine (une nouvelle semaine commence
  // chaque lundi).
  const semaines: number[][] = [];
  let courante: number[] = [];
  for (let jour = 1; jour <= nbJours; jour++) {
    const date = new Date(Date.UTC(annee, moisIndex, jour));
    const jourSemaine = date.getUTCDay(); // 0 = dimanche … 6 = samedi
    if (jour > 1 && jourSemaine === 1 && courante.length > 0) {
      semaines.push(courante);
      courante = [];
    }
    if (jourSemaine !== 0 && jourSemaine !== 6) courante.push(jour);
  }
  if (courante.length > 0) semaines.push(courante);

  const creneaux: Date[] = [];
  let cycle = 0;
  for (const semaine of semaines) {
    const combien = Math.min(postsParSemaine, semaine.length);
    if (combien <= 0) continue;
    // Étale les créneaux sur la semaine plutôt que de les tasser en début.
    const pas = semaine.length / combien;
    for (let k = 0; k < combien; k++) {
      const jour = semaine[Math.floor(k * pas + pas / 2)];
      const heure = HEURES_GENERATION[cycle % HEURES_GENERATION.length];
      creneaux.push(new Date(Date.UTC(annee, moisIndex, jour, heure, 0, 0)));
      cycle++;
    }
  }
  return creneaux;
}

/**
 * Construit une suite d'indices de piliers pondérée par leur part cible, par
 * la méthode du plus fort reste. Rend une liste de la longueur voulue où
 * chaque pilier apparaît à hauteur de sa part — le tirage de la génération
 * n'a plus qu'à lire cette liste en boucle.
 */
export function repartitionPiliers(
  parts: number[],
  longueur: number,
): number[] {
  if (parts.length === 0 || longueur <= 0) return [];
  const total = parts.reduce((s, p) => s + Math.max(0, p), 0);
  // Si aucune part n'est renseignée, on répartit à tour de rôle.
  if (total <= 0) {
    return Array.from({ length: longueur }, (_, i) => i % parts.length);
  }

  const exacts = parts.map((p) => (Math.max(0, p) / total) * longueur);
  const bas = exacts.map((x) => Math.floor(x));
  let restant = longueur - bas.reduce((s, n) => s + n, 0);
  // Le reste va aux piliers dont la partie fractionnaire est la plus forte.
  const ordreRestes = exacts
    .map((x, i) => ({ i, frac: x - Math.floor(x) }))
    .sort((a, b) => b.frac - a.frac);
  const compte = [...bas];
  for (const { i } of ordreRestes) {
    if (restant <= 0) break;
    compte[i]++;
    restant--;
  }

  // Aplatis en une séquence entrelacée pour ne pas grouper un même pilier.
  const sequence: number[] = [];
  const restants = [...compte];
  let reste = longueur;
  while (reste > 0) {
    for (let i = 0; i < restants.length; i++) {
      if (restants[i] > 0) {
        sequence.push(i);
        restants[i]--;
        reste--;
        if (reste <= 0) break;
      }
    }
  }
  return sequence;
}

/**
 * Ramène une date-clé au mois du calendrier : si elle est annuelle, on
 * reporte son jour et son mois sur l'année du calendrier. Rend `null` si la
 * date ne tombe pas dans le mois couvert.
 */
export function marronnierDansLeMois(
  dateCle: Date | string,
  recurrentAnnuel: boolean,
  moisCalendrier: Date | string,
): Date | null {
  const cle = new Date(dateCle);
  const cal = new Date(moisCalendrier);
  const annee = cal.getUTCFullYear();
  const moisIndex = cal.getUTCMonth();

  if (recurrentAnnuel) {
    if (cle.getUTCMonth() !== moisIndex) return null;
    const jour = Math.min(cle.getUTCDate(), joursDansLeMois(cal));
    return new Date(Date.UTC(annee, moisIndex, jour, 8, 0, 0));
  }
  if (cle.getUTCFullYear() !== annee || cle.getUTCMonth() !== moisIndex) {
    return null;
  }
  return new Date(Date.UTC(annee, moisIndex, cle.getUTCDate(), 8, 0, 0));
}
