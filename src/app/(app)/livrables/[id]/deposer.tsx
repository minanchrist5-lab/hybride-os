"use client";

import { useActionState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deposerVersionLivrable, type EtatDepot } from "../actions";

/**
 * Dépôt d'une version de création.
 *
 * Le fichier n'écrase jamais la version précédente : chaque dépôt crée une
 * version numérotée, et les antérieures restent consultables — une création
 * refusée doit pouvoir être relue pour comprendre ce qui a été corrigé.
 */
export function DeposerVersion({ livrableId }: { livrableId: string }) {
  const [etat, action, enCours] = useActionState<EtatDepot, FormData>(
    deposerVersionLivrable,
    {},
  );

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="livrableId" value={livrableId} />

      <div>
        <label
          htmlFor="fichier"
          className="mb-1.5 block text-sm font-medium text-nuit-800"
        >
          Fichier de la création
        </label>
        <input
          id="fichier"
          name="fichier"
          type="file"
          required
          className="block w-full text-sm text-nuit-700 file:mr-3 file:rounded-[--radius-control] file:border-0 file:bg-panneau file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-panneau-clair"
        />
        <p className="mt-1 text-xs text-nuit-500">
          Image, PDF, vidéo ou document bureautique — 25 Mo maximum.
        </p>
      </div>

      <div>
        <label
          htmlFor="note"
          className="mb-1.5 block text-sm font-medium text-nuit-800"
        >
          Note de version
        </label>
        <input
          id="note"
          name="note"
          type="text"
          placeholder="Ce qui change par rapport à la version précédente"
          className="h-10 w-full rounded-[--radius-control] border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none placeholder:text-nuit-400 focus:border-action-500"
        />
      </div>

      {etat.erreur && (
        <p role="alert" className="text-sm text-alerte-500">
          {etat.erreur}
        </p>
      )}
      {etat.message && (
        <p className="text-sm text-succes-700">{etat.message}</p>
      )}

      <Button type="submit" enCours={enCours}>
        <Upload className="size-4" aria-hidden />
        Déposer la version
      </Button>
    </form>
  );
}
