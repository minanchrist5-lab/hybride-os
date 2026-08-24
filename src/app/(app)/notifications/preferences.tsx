"use client";

import { useRef } from "react";
import { enregistrerPreferencesNotification } from "./actions";

/**
 * Réglage des canaux de notification.
 *
 * Chaque bascule enregistre aussitôt : on soumet le formulaire entier au
 * changement, si bien que l'état de tous les canaux part ensemble et qu'un
 * canal décoché est bien retenu comme éteint.
 */
export function PreferencesNotification({
  canaux,
  etat,
}: {
  canaux: { cle: string; label: string; description: string }[];
  etat: Record<string, boolean>;
}) {
  const form = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={form}
      action={enregistrerPreferencesNotification}
      className="divide-y divide-border-subtle"
    >
      {canaux.map((canal) => (
        <label
          key={canal.cle}
          className="flex cursor-pointer items-start justify-between gap-4 px-5 py-3.5"
        >
          <span className="min-w-0">
            <span className="block text-sm font-medium text-nuit-900">
              {canal.label}
            </span>
            <span className="block text-sm text-nuit-500">
              {canal.description}
            </span>
          </span>
          {/* Interrupteur : une case cochée stylée, pas de dépendance externe. */}
          <span className="relative mt-0.5 inline-flex shrink-0">
            <input
              type="checkbox"
              name={canal.cle}
              defaultChecked={etat[canal.cle]}
              onChange={() => form.current?.requestSubmit()}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className="h-6 w-11 rounded-pilule bg-surface-sunken transition-colors peer-checked:bg-action-500 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-action-500"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5"
            />
          </span>
        </label>
      ))}
    </form>
  );
}
