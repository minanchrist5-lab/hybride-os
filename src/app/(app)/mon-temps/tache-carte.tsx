"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ExternalLink, Pause, Play } from "lucide-react";
import { formaterSecondes } from "@/lib/routine";
import { enregistrerTempsTache } from "./actions";

export type TacheAffichee = {
  taskId: string;
  titre: string;
  projet: string | null;
  projetId: string | null;
  cibleSecondes: number; // estimation
  realiseSecondes: number; // mesuré aujourd'hui
};

/**
 * Tâche de la semaine, chronométrable. Le temps mesuré alimente le bilan et
 * se compare à l'estimation : c'est la mesure du temps réel d'une tâche.
 */
export function TacheCarte({ tache }: { tache: TacheAffichee }) {
  const [, demarrerTransition] = useTransition();
  const [base] = useState(tache.realiseSecondes);
  const [enCours, setEnCours] = useState(false);
  const [ecoule, setEcoule] = useState(0);
  const depuis = useRef<number | null>(null);
  const minuteur = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (minuteur.current) clearInterval(minuteur.current);
  }, []);

  const total = base + ecoule;
  const cible = tache.cibleSecondes;
  const depasse = cible > 0 && total > cible;

  function demarrer() {
    depuis.current = Date.now();
    setEnCours(true);
    minuteur.current = setInterval(() => {
      if (depuis.current) setEcoule(Math.floor((Date.now() - depuis.current) / 1000));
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
      data.set("taskId", tache.taskId);
      data.set("secondes", String(delta));
      demarrerTransition(() => enregistrerTempsTache(data));
    }
  }

  return (
    <div className="verre flex w-full items-center gap-3 rounded-card border-l-2 border-l-domaine-suivi p-3.5">
      <button
        type="button"
        onClick={enCours ? arreter : demarrer}
        aria-label={enCours ? "Arrêter le minuteur" : "Démarrer le minuteur"}
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-action-500 text-white transition-transform hover:scale-105 active:scale-95"
      >
        {enCours ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-nuit-900">{tache.titre}</p>
        <p className="truncate text-xs text-nuit-500">
          {tache.projet && (
            <>
              {tache.projetId ? (
                <Link
                  href={`/projets/${tache.projetId}`}
                  className="text-action-500 hover:underline"
                >
                  {tache.projet}
                </Link>
              ) : (
                tache.projet
              )}
              {" · "}
            </>
          )}
          <span className={depasse ? "text-alerte-700" : "tabular-nums text-nuit-700"}>
            {formaterSecondes(total)}
          </span>
          {cible > 0 && ` / ${formaterSecondes(cible)} estimé`}
          {enCours && " · en cours"}
        </p>
      </div>
      {tache.projetId && (
        <Link
          href={`/projets/${tache.projetId}`}
          aria-label="Ouvrir la tâche"
          className="shrink-0 text-nuit-400 hover:text-nuit-900"
        >
          <ExternalLink className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}
