/**
 * Logique de « Mon temps » : date métier, séries, grille de contribution et
 * agrégats du bilan hebdomadaire. Fonctions pures, sans accès base — elles
 * servent au rendu comme aux calculs, et se vérifient sans monter de données.
 */
import { differenceInDays, parseISO, format, subDays } from "date-fns";

/** Heure de bascule de journée : valider à 1 h 30 compte pour la veille. */
export const HEURE_BASCULE = 3;

export function dateMetier(maintenant = new Date()): string {
  const base =
    maintenant.getHours() < HEURE_BASCULE ? subDays(maintenant, 1) : maintenant;
  return format(base, "yyyy-MM-dd");
}

/** Numéro de jour ISO d'une date métier : 1 = lundi … 7 = dimanche. */
export function jourIso(dateStr: string): number {
  const j = parseISO(dateStr).getDay(); // 0 = dimanche
  return j === 0 ? 7 : j;
}

/**
 * Série en cours et record, à partir des dates validées ('AAAA-MM-JJ').
 * La série est active si elle contient aujourd'hui ou hier (date métier).
 */
export function calculerSeries(dates: string[]): { actuelle: number; record: number } {
  if (dates.length === 0) return { actuelle: 0, record: 0 };

  const triees = [...new Set(dates)].sort((a, b) => b.localeCompare(a));
  const aujourdhui = dateMetier();
  const hier = format(subDays(parseISO(aujourdhui), 1), "yyyy-MM-dd");

  let record = 0;
  let courante = 0;
  for (let i = 0; i < triees.length; i++) {
    if (i === 0) {
      courante = 1;
    } else {
      const ecart = differenceInDays(parseISO(triees[i - 1]), parseISO(triees[i]));
      if (ecart === 1) {
        courante++;
      } else if (ecart > 1) {
        if (courante > record) record = courante;
        courante = 1;
      }
    }
  }
  if (courante > record) record = courante;

  const debutValide = triees[0] === aujourdhui || triees[0] === hier;
  return { actuelle: debutValide ? courante : 0, record };
}

/** Grille des 365 derniers jours : date → secondes réalisées (0 si rien). */
export function grilleContribution(
  journaux: { date: string; realise: number }[],
): Record<string, number> {
  const parDate = new Map(journaux.map((j) => [j.date, j.realise]));
  const grille: Record<string, number> = {};
  const aujourdhui = new Date();
  for (let i = 0; i < 365; i++) {
    const d = format(subDays(aujourdhui, i), "yyyy-MM-dd");
    grille[d] = parDate.get(d) ?? 0;
  }
  return grille;
}

/** Les sept dates métier d'une semaine, du lundi (inclus) au dimanche. */
export function semaine(lundi: string): string[] {
  return Array.from({ length: 7 }, (_, i) =>
    format(subDays(parseISO(lundi), -i), "yyyy-MM-dd"),
  );
}

/** Lundi de la semaine contenant `dateStr`. */
export function lundiDe(dateStr: string): string {
  const decalage = jourIso(dateStr) - 1;
  return format(subDays(parseISO(dateStr), decalage), "yyyy-MM-dd");
}

export type ActiviteAvecJournaux = {
  id: string;
  titre: string;
  categorie: string | null;
  cibleSecondes: number;
  frequence: "QUOTIDIEN" | "JOURS_CHOISIS";
  jours: string | null;
  journaux: { date: string; realise: number }[];
};

export type LigneRapport = {
  activiteId: string;
  titre: string;
  categorie: string | null;
  cibleSecondes: number;
  realiseSecondes: number;
  ecartSecondes: number;
  joursPrevus: number;
  joursTenus: number;
};

/** Jours de la semaine où l'activité était prévue. */
function joursPrevus(a: ActiviteAvecJournaux, jours: string[]): string[] {
  if (a.frequence === "QUOTIDIEN") return jours;
  const choisis = new Set((a.jours ?? "").split(",").map((s) => s.trim()));
  return jours.filter((d) => choisis.has(String(jourIso(d))));
}

/**
 * Bilan d'une semaine (lundi→dimanche) : temps réalisé par activité comparé à
 * la cible, répartition par catégorie, et ce qu'il faut optimiser (les plus
 * gros dépassements, ou les cibles jamais tenues).
 */
export function rapportHebdomadaire(
  activites: ActiviteAvecJournaux[],
  lundi: string,
): {
  lignes: LigneRapport[];
  totalRealiseSecondes: number;
  parCategorie: { categorie: string; realiseSecondes: number; part: number }[];
  aOptimiser: LigneRapport[];
} {
  const jours = semaine(lundi);
  const dansSemaine = new Set(jours);

  const lignes: LigneRapport[] = activites.map((a) => {
    const prevus = joursPrevus(a, jours);
    const dansLaSemaine = a.journaux.filter((j) => dansSemaine.has(j.date));
    const realiseSecondes = dansLaSemaine.reduce((s, j) => s + j.realise, 0);
    const cibleSecondes = a.cibleSecondes * prevus.length;
    return {
      activiteId: a.id,
      titre: a.titre,
      categorie: a.categorie,
      cibleSecondes,
      realiseSecondes,
      ecartSecondes: realiseSecondes - cibleSecondes,
      joursPrevus: prevus.length,
      joursTenus: dansLaSemaine.filter((j) => j.realise > 0).length,
    };
  });

  const totalRealiseSecondes = lignes.reduce((s, l) => s + l.realiseSecondes, 0);

  const parCat = new Map<string, number>();
  for (const l of lignes) {
    const cle = l.categorie ?? "Sans catégorie";
    parCat.set(cle, (parCat.get(cle) ?? 0) + l.realiseSecondes);
  }
  const parCategorie = [...parCat.entries()]
    .map(([categorie, realiseSecondes]) => ({
      categorie,
      realiseSecondes,
      part: totalRealiseSecondes > 0 ? realiseSecondes / totalRealiseSecondes : 0,
    }))
    .sort((a, b) => b.realiseSecondes - a.realiseSecondes);

  // À optimiser : dépassements de cible (temps qui fuit) d'abord, puis cibles
  // au minuteur jamais atteintes. On ignore les activités sans cible.
  const aOptimiser = lignes
    .filter((l) => l.cibleSecondes > 0 && l.ecartSecondes !== 0)
    .sort((a, b) => b.ecartSecondes - a.ecartSecondes)
    .slice(0, 8);

  return { lignes, totalRealiseSecondes, parCategorie, aOptimiser };
}

/** « 1 h 30 », « 45 min », « 20 s » — durée lisible à partir de secondes. */
export function formaterSecondes(secondes: number): string {
  if (secondes <= 0) return "0 min";
  const h = Math.floor(secondes / 3600);
  const m = Math.round((secondes % 3600) / 60);
  if (h > 0) return m > 0 ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
  if (m > 0) return `${m} min`;
  return `${secondes} s`;
}
