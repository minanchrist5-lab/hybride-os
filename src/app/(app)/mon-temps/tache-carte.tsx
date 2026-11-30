"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { ExternalLink, Pause, Play } from "lucide-react";
import { formaterSecondes } from "@/lib/routine";
import { courant, demarrer, useMinuteur } from "@/lib/minuteur";
import { stopperEtEnregistrer } from "./timer-actions";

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
  const [enAttente, demarrerTransition] = useTransition();
  const actif = useMinuteur();
  const [ecoule, setEcoule] = useState(0);
  const enCours = actif?.genre === "tache" && actif.id === tache.taskId;

  useEffect(() => {
    if (!enCours || !actif) return;
    const t = setInterval(
      () => setEcoule(Math.floor((Date.now() - actif.depuis) / 1000)),
      500,
    );
    return () => clearInterval(t);
  }, [enCours, actif]);

  const total = enCours && actif ? actif.base + ecoule : tache.realiseSecondes;
  const cible = tache.cibleSecondes;
  const depasse = cible > 0 && total > cible;

  function basculer() {
    if (enCours) {
      demarrerTransition(() => stopperEtEnregistrer());
    } else {
      demarrerTransition(async () => {
        if (courant()) await stopperEtEnregistrer();
        demarrer({
          genre: "tache",
          id: tache.taskId,
          titre: tache.titre,
          couleur: "#2f7dff",
          cibleSecondes: tache.cibleSecondes,
          base: tache.realiseSecondes,
        });
      });
    }
  }

  return (
    <div className="verre flex w-full items-center gap-3 rounded-card border-l-2 border-l-domaine-suivi p-3.5">
      <button
        type="button"
        onClick={basculer}
        disabled={enAttente}
        aria-label={enCours ? "Arrêter le minuteur" : "Démarrer le minuteur"}
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-action-plein text-white transition-transform hover:scale-105 active:scale-95"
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
