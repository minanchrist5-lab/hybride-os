import { useSyncExternalStore } from "react";

/**
 * Petites préférences personnelles côté client : confettis à 100 % et son de
 * validation. Elles n'engagent que le confort d'usage, donc `localStorage`
 * suffit (par personne, par navigateur). Lecture hydratation-safe via
 * useSyncExternalStore, sans `setState` dans un effet.
 */

const DEFAUTS = { confettis: true, sons: true } as const;
export type CleReglage = keyof typeof DEFAUTS;

const prefixe = (cle: CleReglage) => `hybride:reglage:${cle}`;
const EVENEMENT = "hybride:reglages";

export function lireReglage(cle: CleReglage): boolean {
  if (typeof localStorage === "undefined") return DEFAUTS[cle];
  try {
    const v = localStorage.getItem(prefixe(cle));
    return v === null ? DEFAUTS[cle] : v === "1";
  } catch {
    return DEFAUTS[cle];
  }
}

export function ecrireReglage(cle: CleReglage, valeur: boolean) {
  try {
    localStorage.setItem(prefixe(cle), valeur ? "1" : "0");
  } catch {
    // Stockage indisponible : la préférence ne survivra pas, tant pis.
  }
  window.dispatchEvent(new Event(EVENEMENT));
}

export function useReglage(cle: CleReglage): boolean {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENEMENT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(EVENEMENT, cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => lireReglage(cle),
    () => DEFAUTS[cle],
  );
}

/** Un « pop » court et doux à la validation, si le son est activé. */
export function jouerPop() {
  if (typeof window === "undefined" || !lireReglage("sons")) return;
  try {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AC();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.type = "sine";
    o.frequency.setValueAtTime(620, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(930, ctx.currentTime + 0.06);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
    o.start();
    o.stop(ctx.currentTime + 0.2);
    o.onended = () => ctx.close();
  } catch {
    // Audio indisponible : la validation reste silencieuse, sans erreur.
  }
}
