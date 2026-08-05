import type { Condition } from "./catalogue";

/**
 * Évaluation des conditions d'une règle.
 *
 * Fonction pure : elle ne lit que la charge utile de l'événement, ce qui la
 * rend vérifiable sans base et rejouable à l'identique depuis le journal.
 *
 * Toutes les conditions doivent être remplies — un ET, jamais un OU. Un OU
 * se représente par deux règles, ce qui reste lisible dans le journal
 * d'exécution ; une expression booléenne imbriquée, non.
 */

/** Lit « projet.marque.nom » dans un objet imbriqué. */
function lireChamp(charge: unknown, chemin: string): unknown {
  return chemin
    .split(".")
    .reduce<unknown>((valeur, clef) => {
      if (valeur === null || typeof valeur !== "object") return undefined;
      return (valeur as Record<string, unknown>)[clef];
    }, charge);
}

function enNombre(valeur: unknown): number | null {
  if (typeof valeur === "number") return Number.isFinite(valeur) ? valeur : null;
  if (typeof valeur === "string" && valeur.trim() !== "") {
    const n = Number(valeur.replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function enTexte(valeur: unknown): string {
  if (valeur === null || valeur === undefined) return "";
  if (typeof valeur === "object") return JSON.stringify(valeur);
  return String(valeur);
}

export function evaluerCondition(
  condition: Condition,
  charge: unknown,
): boolean {
  const valeur = lireChamp(charge, condition.champ);

  switch (condition.operateur) {
    case "existe":
      return valeur !== undefined && valeur !== null && valeur !== "";
    case "absent":
      return valeur === undefined || valeur === null || valeur === "";

    case "egal":
      return enTexte(valeur).toLowerCase() === enTexte(condition.valeur).toLowerCase();
    case "different":
      return enTexte(valeur).toLowerCase() !== enTexte(condition.valeur).toLowerCase();

    case "contient":
      return enTexte(valeur)
        .toLowerCase()
        .includes(enTexte(condition.valeur).toLowerCase());

    case "superieur":
    case "inferieur": {
      const gauche = enNombre(valeur);
      const droite = enNombre(condition.valeur);
      // Une comparaison numérique sur une valeur illisible est fausse
      // plutôt que vraie : mieux vaut une règle qui ne se déclenche pas
      // qu'une règle qui se déclenche à tort.
      if (gauche === null || droite === null) return false;
      return condition.operateur === "superieur"
        ? gauche > droite
        : gauche < droite;
    }

    default:
      return false;
  }
}

export type ResultatConditions = {
  remplies: boolean;
  /** Première condition en échec, pour l'expliquer dans le journal. */
  motif?: string;
};

export function evaluerConditions(
  conditions: Condition[],
  charge: unknown,
): ResultatConditions {
  for (const condition of conditions) {
    if (!evaluerCondition(condition, charge)) {
      const attendu =
        condition.valeur === undefined ? "" : ` « ${condition.valeur} »`;
      return {
        remplies: false,
        motif: `Condition non remplie : ${condition.champ} ${condition.operateur}${attendu}.`,
      };
    }
  }
  return { remplies: true };
}
