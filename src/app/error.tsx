"use client";

import { useEffect } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";

/**
 * Frontière d'erreur de l'application.
 *
 * Une exception dans un écran ne doit pas afficher l'écran gris de Next ni
 * la trace technique. On montre un message calme, on garde une porte de
 * sortie (réessayer), et on trace l'erreur pour l'équipe. `digest` est
 * l'identifiant que Next associe à l'erreur côté serveur : il permet de la
 * retrouver dans les journaux sans exposer les détails à l'utilisateur.
 */
export default function ErreurApplication({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Erreur non gérée", error);
  }, [error]);

  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
      <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-alerte-500/10 text-alerte-500">
        <TriangleAlert className="size-7" aria-hidden />
      </span>
      <h1 className="text-2xl font-semibold text-nuit-900">
        Quelque chose s&apos;est mal passé
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-nuit-600">
        Une erreur inattendue est survenue sur cet écran. Ce n&apos;est pas de
        votre fait — réessayez, et si cela persiste, prévenez l&apos;équipe.
      </p>
      {error.digest && (
        <p className="mt-2 text-xs text-nuit-400">
          Référence à communiquer : {error.digest}
        </p>
      )}
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex items-center gap-1.5 rounded-control bg-action-plein px-4 py-2 text-sm font-medium text-white hover:bg-action-plein-survol"
      >
        <RotateCcw className="size-4" aria-hidden />
        Réessayer
      </button>
    </main>
  );
}
