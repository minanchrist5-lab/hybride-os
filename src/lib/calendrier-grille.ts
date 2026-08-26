import {
  startOfMonth,
  startOfWeek,
  addDays,
  format,
  parseISO,
  isSameMonth,
} from "date-fns";

/**
 * Grilles de calendrier, pures et déterministes (aucune horloge lue ici :
 * l'appelant fournit la date). Semaine commençant le lundi, comme en France.
 * Sert la vue mois (6 semaines pleines) et la vue semaine.
 */

export type CelluleJour = {
  /** Date du jour, AAAA-MM-JJ. */
  date: string;
  /** Numéro du jour dans le mois. */
  jour: number;
  /** Faux pour les jours débordant du mois affiché (grille mois). */
  dansLeMois: boolean;
};

const LUNDI = { weekStartsOn: 1 as const };

/** 42 cellules (6 × 7), lundi d'abord, couvrant le mois de `moisIso`. */
export function grilleMois(moisIso: string): CelluleJour[] {
  const mois = startOfMonth(parseISO(moisIso));
  const debut = startOfWeek(mois, LUNDI);
  return Array.from({ length: 42 }, (_, i) => {
    const d = addDays(debut, i);
    return {
      date: format(d, "yyyy-MM-dd"),
      jour: d.getDate(),
      dansLeMois: isSameMonth(d, mois),
    };
  });
}

/** 7 cellules de la semaine (lundi → dimanche) contenant `dateIso`. */
export function semaineDe(dateIso: string): CelluleJour[] {
  const debut = startOfWeek(parseISO(dateIso), LUNDI);
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(debut, i);
    return { date: format(d, "yyyy-MM-dd"), jour: d.getDate(), dansLeMois: true };
  });
}

/** Décale d'une semaine (utilisé par la navigation de la vue semaine). */
export function decalerSemaine(dateIso: string, sens: 1 | -1): string {
  return format(addDays(parseISO(dateIso), 7 * sens), "yyyy-MM-dd");
}

export const JOURS_COURTS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
