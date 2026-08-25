"use client";

import { useActionState } from "react";
import { ExternalLink, FileVideo, Link2, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  joindreVideoLien,
  supprimerPieceProduction,
  televerserVideo,
  type EtatFormulaire,
} from "../actions";

export type PieceVideo = {
  id: string;
  url: string | null;
  assetId: string | null;
  legende: string | null;
};

function hote(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Lien";
  }
}

/**
 * Vidéos du dossier : les masters. Deux voies, parce qu'un master pèse
 * souvent trop pour un téléversement — un lien externe (Drive, Vimeo,
 * WeTransfer) pour les gros fichiers, ou un dépôt direct pour les rushes et
 * clips légers.
 */
export function PiecesVideo({
  dossierId,
  pieces,
  modifiable,
}: {
  dossierId: string;
  pieces: PieceVideo[];
  modifiable: boolean;
}) {
  const [etatLien, actionLien, enCoursLien] = useActionState<
    EtatFormulaire,
    FormData
  >(joindreVideoLien, {});
  const [etatFichier, actionFichier, enCoursFichier] = useActionState<
    EtatFormulaire,
    FormData
  >(televerserVideo, {});

  return (
    <div className="rounded-card border border-border-subtle bg-surface-muted p-5">
      <div className="mb-3 flex items-center gap-2">
        <Video className="size-4 text-domaine-creation" aria-hidden />
        <h2 className="text-sm font-semibold text-nuit-900">
          Vidéos et masters
          <span className="ml-2 text-xs font-normal text-nuit-500">
            {pieces.length}
          </span>
        </h2>
      </div>

      {pieces.length === 0 ? (
        <p className="text-sm text-nuit-500">
          Joignez la vidéo tournée ou montée : un lien vers le master, ou un
          fichier pour les rushes légers.
        </p>
      ) : (
        <ul className="mb-4 grid gap-2 sm:grid-cols-2">
          {pieces.map((p) => {
            const lien = p.url ?? (p.assetId ? `/api/fichiers/${p.assetId}` : "#");
            const label = p.url ? hote(p.url) : "Fichier déposé";
            return (
              <li
                key={p.id}
                className="group flex items-center gap-3 rounded-control border border-border-subtle bg-surface p-3"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-control border border-border-subtle text-nuit-500">
                  {p.url ? (
                    <Link2 className="size-4" aria-hidden />
                  ) : (
                    <FileVideo className="size-4" aria-hidden />
                  )}
                </span>
                <a
                  href={lien}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 flex-1"
                >
                  <span className="flex items-center gap-1 truncate text-sm font-medium text-nuit-900 group-hover:text-action-600">
                    {p.legende || label}
                    <ExternalLink className="size-3 shrink-0 text-nuit-400" aria-hidden />
                  </span>
                  <span className="block truncate text-xs text-nuit-500">
                    {label}
                  </span>
                </a>
                {modifiable && (
                  <form
                    action={supprimerPieceProduction}
                    onSubmit={(e) => {
                      if (
                        !window.confirm(
                          "Retirer cette vidéo ? Cette action est définitive.",
                        )
                      )
                        e.preventDefault();
                    }}
                  >
                    <input type="hidden" name="id" value={p.id} />
                    <button
                      type="submit"
                      aria-label="Retirer la vidéo"
                      className="rounded p-1 text-nuit-300 hover:bg-alerte-50 hover:text-alerte-700"
                    >
                      ✕
                    </button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {modifiable && (
        <div className="grid gap-3 border-t border-border-subtle pt-4 sm:grid-cols-2">
          {/* Lien vers le master, pour les gros fichiers. */}
          <form action={actionLien} className="space-y-2">
            <input type="hidden" name="dossierId" value={dossierId} />
            <p className="text-xs font-medium text-nuit-700">Par lien (master lourd)</p>
            <input
              type="text"
              name="url"
              required
              placeholder="https://vimeo.com/… , Drive, WeTransfer"
              className="h-8 w-full rounded-control border border-border-subtle bg-surface px-2.5 text-xs text-nuit-900 outline-none focus:border-action-500"
            />
            <input
              type="text"
              name="legende"
              placeholder="Légende (facultatif)"
              className="h-8 w-full rounded-control border border-border-subtle bg-surface px-2.5 text-xs text-nuit-900 outline-none focus:border-action-500"
            />
            <Button type="submit" taille="sm" variante="contour" enCours={enCoursLien}>
              <Link2 className="size-4" aria-hidden />
              Joindre le lien
            </Button>
            {etatLien.erreur && (
              <p role="alert" className="text-xs text-alerte-500">
                {etatLien.erreur}
              </p>
            )}
          </form>

          {/* Dépôt direct, pour les rushes et clips légers. */}
          <form action={actionFichier} className="space-y-2">
            <input type="hidden" name="dossierId" value={dossierId} />
            <p className="text-xs font-medium text-nuit-700">Par fichier (clip léger)</p>
            <input
              type="file"
              name="fichier"
              accept="video/*,image/*"
              required
              aria-label="Vidéo à déposer"
              className="w-full text-xs text-nuit-600 file:mr-2 file:rounded-control file:border-0 file:bg-surface-sunken file:px-2.5 file:py-1.5 file:text-xs file:text-nuit-800 hover:file:bg-white/[0.1]"
            />
            <input
              type="text"
              name="legende"
              placeholder="Légende (facultatif)"
              className="h-8 w-full rounded-control border border-border-subtle bg-surface px-2.5 text-xs text-nuit-900 outline-none focus:border-action-500"
            />
            <Button type="submit" taille="sm" variante="contour" enCours={enCoursFichier}>
              <FileVideo className="size-4" aria-hidden />
              Déposer le fichier
            </Button>
            {etatFichier.erreur && (
              <p role="alert" className="text-xs text-alerte-500">
                {etatFichier.erreur}
              </p>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
