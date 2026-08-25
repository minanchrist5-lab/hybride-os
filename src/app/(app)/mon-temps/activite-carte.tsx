"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Pause, Play } from "lucide-react";
import { formaterSecondes } from "@/lib/routine";
import { basculerCoche, enregistrerTemps } from "./actions";

export type ActiviteAffichee = {
  id: string;
  titre: string;
  type: "COCHE" | "MINUTEUR";
  cibleSecondes: number;
  couleur: string;
  /** Réalisé aujourd'hui : coché (COCHE) ou secondes (MINUTEUR). */
  fait: boolean;
  realiseSecondes: number;
};

function contraste(hex: string): string {
  const c = hex.replace("#", "");
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  // Luminance perçue : texte noir sur couleur claire, blanc sinon.
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#0b0c0e" : "#ffffff";
}

export function ActiviteCarte({ activite }: { activite: ActiviteAffichee }) {
  const [enAttente, demarrer] = useTransition();

  // --- Type COCHE : une bascule qui remplit la carte une fois validée. ---
  if (activite.type === "COCHE") {
    const style = activite.fait
      ? { backgroundColor: activite.couleur, color: contraste(activite.couleur) }
      : undefined;
    return (
      <button
        type="button"
        disabled={enAttente}
        onClick={() => {
          const data = new FormData();
          data.set("activiteId", activite.id);
          demarrer(() => basculerCoche(data));
        }}
        style={style}
        className={`verre verre-survol group relative flex w-full items-center gap-3 rounded-card border-l-2 p-3.5 text-left transition-colors ${
          enAttente ? "opacity-60" : ""
        }`}
      >
        {!activite.fait && (
          <span
            aria-hidden
            className="absolute inset-y-0 left-0 w-0.5 rounded-full"
            style={{ backgroundColor: activite.couleur }}
          />
        )}
        <span
          className={`flex size-6 shrink-0 items-center justify-center rounded-full border ${
            activite.fait ? "border-current" : "border-border-strong"
          }`}
        >
          {activite.fait && <Check className="size-4" aria-hidden />}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {activite.titre}
        </span>
      </button>
    );
  }

  return <CarteMinuteur activite={activite} />;
}

/** Carte au minuteur : Démarrer / Arrêter, mesure le temps réel du bloc. */
function CarteMinuteur({ activite }: { activite: ActiviteAffichee }) {
  const [, demarrerTransition] = useTransition();
  const [base] = useState(activite.realiseSecondes);
  const [enCours, setEnCours] = useState(false);
  const [ecoule, setEcoule] = useState(0); // secondes de la session en cours
  const depuis = useRef<number | null>(null);
  const minuteur = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (minuteur.current) clearInterval(minuteur.current);
    };
  }, []);

  const total = base + ecoule;
  const cible = activite.cibleSecondes;
  const atteint = cible > 0 && total >= cible;

  function demarrer() {
    depuis.current = Date.now();
    setEnCours(true);
    minuteur.current = setInterval(() => {
      if (depuis.current) {
        setEcoule(Math.floor((Date.now() - depuis.current) / 1000));
      }
    }, 1000);
  }

  function arreter() {
    if (minuteur.current) clearInterval(minuteur.current);
    const delta = depuis.current
      ? Math.round((Date.now() - depuis.current) / 1000)
      : 0;
    setEnCours(false);
    depuis.current = null;
    if (delta > 0) {
      const data = new FormData();
      data.set("activiteId", activite.id);
      data.set("secondes", String(delta));
      demarrerTransition(() => enregistrerTemps(data));
    }
  }

  return (
    <div
      className="verre relative flex w-full items-center gap-3 rounded-card border-l-2 p-3.5"
      style={{ borderLeftColor: activite.couleur }}
    >
      <button
        type="button"
        onClick={enCours ? arreter : demarrer}
        aria-label={enCours ? "Arrêter le minuteur" : "Démarrer le minuteur"}
        className="flex size-9 shrink-0 items-center justify-center rounded-full text-white transition-transform hover:scale-105 active:scale-95"
        style={{ backgroundColor: activite.couleur }}
      >
        {enCours ? (
          <Pause className="size-4" aria-hidden />
        ) : (
          <Play className="size-4" aria-hidden />
        )}
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-nuit-900">
          {activite.titre}
        </p>
        <p className="text-xs text-nuit-500">
          <span className={atteint ? "text-succes-700" : "tabular-nums text-nuit-700"}>
            {formaterSecondes(total)}
          </span>
          {cible > 0 && ` / ${formaterSecondes(cible)}`}
          {enCours && " · en cours"}
        </p>
      </div>
      {cible > 0 && (
        <div className="hidden h-1.5 w-24 overflow-hidden rounded-pilule bg-surface-sunken sm:block">
          <div
            className="h-full rounded-pilule transition-all"
            style={{
              width: `${Math.min(100, Math.round((total / cible) * 100))}%`,
              backgroundColor: atteint ? "var(--color-succes-500)" : activite.couleur,
            }}
          />
        </div>
      )}
    </div>
  );
}
