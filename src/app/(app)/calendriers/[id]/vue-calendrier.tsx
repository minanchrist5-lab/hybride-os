"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import {
  grilleMois,
  semaineDe,
  decalerSemaine,
  JOURS_COURTS,
} from "@/lib/calendrier-grille";

/**
 * Vue calendrier d'un mois éditorial, en grille, avec bascule semaine / mois
 * comme dans les références. Les publications sont des pastilles colorées par
 * statut, cliquables vers la fiche. Aucune horloge lue au rendu : la semaine
 * par défaut est la première du mois, la navigation fait le reste.
 */

export type PostCalendrier = {
  id: string;
  date: string; // AAAA-MM-JJ
  heure: string; // HH:mm
  statut: string;
  plateforme: string;
  titre: string;
};

/** Une couleur de pastille par statut, sur des classes sûres du thème. */
function couleurStatut(statut: string): string {
  switch (statut) {
    case "PUBLIE":
      return "bg-succes-500";
    case "PROGRAMME":
      return "bg-action-500";
    case "A_REDIGER":
    case "A_CREER":
      return "bg-attention-500";
    case "CORRECTIONS":
      return "bg-alerte-500";
    case "ANNULE":
      return "bg-nuit-300";
    default:
      return "bg-nuit-400";
  }
}

export function VueCalendrier({
  calendarId,
  moisIso,
  posts,
  peutProduire,
}: {
  calendarId: string;
  moisIso: string;
  posts: PostCalendrier[];
  peutProduire: boolean;
}) {
  const [vue, setVue] = useState<"mois" | "semaine">("mois");
  const [ancre, setAncre] = useState(moisIso.slice(0, 10));

  const parJour = new Map<string, PostCalendrier[]>();
  for (const p of posts) {
    const l = parJour.get(p.date);
    if (l) l.push(p);
    else parJour.set(p.date, [p]);
  }

  const cellules = vue === "mois" ? grilleMois(moisIso) : semaineDe(ancre);
  const lienNouveau = (date: string) =>
    `/calendriers/${calendarId}/publication/nouveau?date=${date}`;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="inline-flex rounded-control border border-border-strong p-0.5">
          {(["semaine", "mois"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVue(v)}
              className={`rounded-[calc(var(--radius-control)-2px)] px-3 py-1 text-sm capitalize transition-colors ${
                vue === v ? "bg-action-plein text-white" : "text-nuit-600 hover:text-nuit-900"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
        {vue === "semaine" && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setAncre((a) => decalerSemaine(a, -1))}
              aria-label="Semaine précédente"
              className="flex size-8 items-center justify-center rounded-control border border-border-strong text-nuit-600 hover:text-nuit-900"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setAncre((a) => decalerSemaine(a, 1))}
              aria-label="Semaine suivante"
              className="flex size-8 items-center justify-center rounded-control border border-border-strong text-nuit-600 hover:text-nuit-900"
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        )}
      </div>

      <div className="mb-1 grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium uppercase text-nuit-400">
        {JOURS_COURTS.map((j) => (
          <span key={j}>{j}</span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {cellules.map((c) => {
          const duJour = parJour.get(c.date) ?? [];
          return (
            <div
              key={c.date}
              className={`group flex min-h-[${vue === "mois" ? "6.5rem" : "12rem"}] flex-col rounded-control border border-border-subtle p-1.5 ${
                c.dansLeMois ? "bg-panneau-clair" : "bg-surface-sunken/40"
              }`}
              style={{ minHeight: vue === "mois" ? "6.5rem" : "12rem" }}
            >
              <div className="mb-1 flex items-center justify-between">
                <span
                  className={`text-xs tabular-nums ${c.dansLeMois ? "text-nuit-700" : "text-nuit-300"}`}
                >
                  {c.jour}
                </span>
                {peutProduire && (
                  <Link
                    href={lienNouveau(c.date)}
                    aria-label={`Ajouter une publication le ${c.date}`}
                    className="hidden size-5 items-center justify-center rounded-full text-nuit-400 hover:bg-surface-sunken hover:text-action-600 group-hover:flex"
                  >
                    <Plus className="size-3.5" aria-hidden />
                  </Link>
                )}
              </div>
              <div className="space-y-1 overflow-y-auto">
                {duJour.map((p) => (
                  <Link
                    key={p.id}
                    href={`/calendriers/${calendarId}/publication/${p.id}`}
                    title={`${p.heure} · ${p.plateforme} · ${p.titre}`}
                    className="flex items-center gap-1.5 rounded-[6px] bg-surface-sunken px-1.5 py-1 text-[11px] leading-tight text-nuit-800 hover:bg-surface-muted"
                  >
                    <span
                      className={`size-1.5 shrink-0 rounded-full ${couleurStatut(p.statut)}`}
                      aria-hidden
                    />
                    <span className="shrink-0 tabular-nums text-nuit-500">{p.heure}</span>
                    <span className="truncate">{p.titre}</span>
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
