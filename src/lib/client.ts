import { useSyncExternalStore } from "react";

/**
 * Vrai une fois côté client, après l'hydratation ; faux au rendu serveur et
 * pendant l'hydratation. Sert à ne monter qu'ensuite ce qui n'existe que dans
 * le navigateur (un portail, par exemple) sans provoquer d'écart d'hydratation
 * — et sans `setState` dans un effet.
 */
const sabonnerVide = () => () => {};

export function useEstClient(): boolean {
  return useSyncExternalStore(
    sabonnerVide,
    () => true,
    () => false,
  );
}
