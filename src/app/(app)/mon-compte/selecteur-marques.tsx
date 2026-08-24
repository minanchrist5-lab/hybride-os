"use client";

import { useState, useTransition } from "react";
import { basculerMarque } from "./actions";

/**
 * Sélection de ses propres clients : chaque bascule s'applique aussitôt.
 * L'état est optimiste — la case suit le clic sans attendre le serveur — et
 * revient en arrière si l'action échoue.
 */
export function SelecteurMarques({
  marques,
  assignees,
}: {
  marques: { id: string; name: string }[];
  assignees: string[];
}) {
  const [actifs, setActifs] = useState<Set<string>>(new Set(assignees));
  const [enCours, demarrer] = useTransition();

  function basculer(brandId: string) {
    const veutActif = !actifs.has(brandId);
    setActifs((prev) => {
      const suivant = new Set(prev);
      if (veutActif) suivant.add(brandId);
      else suivant.delete(brandId);
      return suivant;
    });
    const data = new FormData();
    data.set("brandId", brandId);
    data.set("actif", veutActif ? "on" : "");
    demarrer(async () => {
      try {
        await basculerMarque(data);
      } catch {
        // Échec : on rétablit l'état précédent.
        setActifs((prev) => {
          const suivant = new Set(prev);
          if (veutActif) suivant.delete(brandId);
          else suivant.add(brandId);
          return suivant;
        });
      }
    });
  }

  if (marques.length === 0) {
    return (
      <p className="text-sm text-nuit-500">
        Aucune marque dans l&apos;organisation pour le moment.
      </p>
    );
  }

  return (
    <div className={`grid gap-2 sm:grid-cols-2 ${enCours ? "opacity-90" : ""}`}>
      {marques.map((marque) => {
        const actif = actifs.has(marque.id);
        return (
          <label
            key={marque.id}
            className={`flex cursor-pointer items-center justify-between gap-3 rounded-control border px-3 py-2.5 transition-colors ${
              actif
                ? "border-action-500/40 bg-action-500/10"
                : "border-border-subtle hover:border-border-strong"
            }`}
          >
            <span className="min-w-0 truncate text-sm text-nuit-900">
              {marque.name}
            </span>
            <span className="relative inline-flex shrink-0">
              <input
                type="checkbox"
                checked={actif}
                onChange={() => basculer(marque.id)}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className="h-5 w-9 rounded-pilule bg-surface-sunken transition-colors peer-checked:bg-action-500"
              />
              <span
                aria-hidden
                className="pointer-events-none absolute left-0.5 top-0.5 size-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4"
              />
            </span>
          </label>
        );
      })}
    </div>
  );
}
