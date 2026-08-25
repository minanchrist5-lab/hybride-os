"use client";

import { useEffect, useState, useTransition } from "react";
import { Square } from "lucide-react";
import { useMinuteur } from "@/lib/minuteur";
import { formaterSecondes } from "@/lib/routine";
import { stopperEtEnregistrer } from "./timer-actions";

/**
 * Mini-lecteur flottant du minuteur.
 *
 * Monté pour toute l'application : dès qu'un minuteur tourne, il apparaît en
 * haut de l'écran et continue de compter pendant qu'on travaille ailleurs,
 * avec le temps qui défile et un bouton pour arrêter (et enregistrer). Le
 * temps se calcule à partir de l'horodatage de départ, pas d'un décompte
 * fragile.
 */
export function MiniLecteur() {
  const actif = useMinuteur();
  const [ecoule, setEcoule] = useState(0);
  const [enAttente, demarrer] = useTransition();

  // Le temps écoulé est mis à jour dans l'intervalle, pas dans le rendu.
  useEffect(() => {
    if (!actif) return;
    const t = setInterval(
      () => setEcoule(Math.floor((Date.now() - actif.depuis) / 1000)),
      500,
    );
    return () => clearInterval(t);
  }, [actif]);

  if (!actif) return null;
  const total = actif.base + ecoule;
  const pct =
    actif.cibleSecondes > 0
      ? Math.min(100, Math.round((total / actif.cibleSecondes) * 100))
      : 0;

  return (
    <div className="fixed left-1/2 top-[4.75rem] z-30 flex -translate-x-1/2 items-center gap-3 rounded-pilule border border-border-subtle bg-panneau-clair/95 py-1.5 pl-2 pr-1.5 shadow-panneau backdrop-blur">
      <span
        className="relative flex size-8 shrink-0 items-center justify-center rounded-full"
        style={{
          background:
            actif.cibleSecondes > 0
              ? `conic-gradient(${actif.couleur} ${pct * 3.6}deg, var(--color-surface-sunken) 0deg)`
              : actif.couleur,
        }}
      >
        <span
          className="size-4 rounded-full"
          style={{ backgroundColor: actif.couleur }}
        />
        <span className="absolute inset-0 animate-ping rounded-full opacity-30" style={{ backgroundColor: actif.couleur }} />
      </span>
      <span className="min-w-0">
        <span className="block max-w-[10rem] truncate text-xs text-nuit-500">
          {actif.titre}
        </span>
        <span className="block text-sm font-semibold tabular-nums text-nuit-900">
          {formaterSecondes(total)}
          {actif.cibleSecondes > 0 && (
            <span className="ml-1 text-xs font-normal text-nuit-500">
              / {formaterSecondes(actif.cibleSecondes)}
            </span>
          )}
        </span>
      </span>
      <button
        type="button"
        disabled={enAttente}
        onClick={() => demarrer(() => stopperEtEnregistrer())}
        aria-label="Arrêter le minuteur"
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-alerte-500 text-white transition-transform hover:scale-105 active:scale-95"
      >
        <Square className="size-3.5 fill-current" aria-hidden />
      </button>
    </div>
  );
}
