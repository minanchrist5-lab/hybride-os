import { useSyncExternalStore } from "react";

/**
 * Minuteur global.
 *
 * Un seul minuteur tourne à la fois, pour toute l'application. Son état vit
 * dans un petit magasin externe (pas dans un composant) et se persiste dans
 * `localStorage` : changer d'écran, ou recharger, ne l'arrête pas — c'est ce
 * qui permet au mini-lecteur flottant de continuer à compter pendant qu'on
 * travaille ailleurs. Le temps se déduit d'un horodatage de départ, jamais
 * d'un `setInterval` fragile.
 */

export type MinuteurActif = {
  genre: "activite" | "tache";
  id: string;
  titre: string;
  couleur: string;
  cibleSecondes: number;
  /** Secondes déjà enregistrées aujourd'hui, au moment du démarrage. */
  base: number;
  /** Horodatage (ms) du début de la course en cours. */
  depuis: number;
};

const CLE = "hybride:minuteur";
let actif: MinuteurActif | null = null;
let charge = false;
const abonnes = new Set<() => void>();

function lire(): MinuteurActif | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const brut = localStorage.getItem(CLE);
    return brut ? (JSON.parse(brut) as MinuteurActif) : null;
  } catch {
    return null;
  }
}

function persister() {
  if (typeof localStorage === "undefined") return;
  try {
    if (actif) localStorage.setItem(CLE, JSON.stringify(actif));
    else localStorage.removeItem(CLE);
  } catch {
    // Stockage indisponible : le minuteur reste en mémoire pour la session.
  }
}

function init() {
  if (!charge) {
    charge = true;
    actif = lire();
  }
}

function emettre() {
  persister();
  abonnes.forEach((f) => f());
}

/** Démarre un minuteur. Le précédent, s'il existe, doit être arrêté avant. */
export function demarrer(a: Omit<MinuteurActif, "depuis">) {
  init();
  actif = { ...a, depuis: Date.now() };
  emettre();
}

/** Arrête le minuteur et renvoie les secondes mesurées, ou null si rien. */
export function arreter(): {
  genre: "activite" | "tache";
  id: string;
  secondes: number;
} | null {
  init();
  if (!actif) return null;
  const secondes = Math.max(0, Math.round((Date.now() - actif.depuis) / 1000));
  const resultat = { genre: actif.genre, id: actif.id, secondes };
  actif = null;
  emettre();
  return resultat;
}

export function courant(): MinuteurActif | null {
  init();
  return actif;
}

function sabonner(f: () => void) {
  init();
  abonnes.add(f);
  return () => {
    abonnes.delete(f);
  };
}

/** Hook : renvoie le minuteur actif (ou null) et se met à jour au changement. */
export function useMinuteur(): MinuteurActif | null {
  return useSyncExternalStore(
    sabonner,
    () => {
      init();
      return actif;
    },
    () => null,
  );
}
