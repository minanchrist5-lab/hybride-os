import type { ReactNode } from "react";
import { AlertTriangle, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Les trois états que tout écran doit traiter : chargement, erreur, vide.
 * Regroupés ici pour qu'aucun écran n'ait d'excuse pour les omettre.
 */

/** Bloc gris animé, calqué sur la forme du contenu attendu. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "animate-pulse rounded-[--radius-control] bg-surface-sunken",
        className,
      )}
    />
  );
}

/** Squelette de liste : n lignes de hauteur régulière. */
export function SkeletonListe({ lignes = 5 }: { lignes?: number }) {
  return (
    <div className="space-y-2" role="status" aria-label="Chargement en cours">
      {Array.from({ length: lignes }).map((_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}

/**
 * Absence de données. Distingue « rien à afficher » d'une erreur :
 * l'utilisateur doit savoir s'il doit agir ou signaler un problème.
 */
export function EtatVide({
  titre,
  message,
  action,
  icone,
}: {
  titre: string;
  message?: string;
  action?: ReactNode;
  icone?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-surface-sunken text-nuit-400">
        {icone ?? <Inbox className="size-5" />}
      </div>
      <p className="text-sm font-semibold text-nuit-900">{titre}</p>
      {message && (
        <p className="mt-1 max-w-sm text-sm text-nuit-500">{message}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Erreur. Toujours accompagnée d'une action de reprise. */
export function EtatErreur({
  titre = "Une erreur est survenue",
  message,
  action,
}: {
  titre?: string;
  message?: string;
  action?: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center px-6 py-12 text-center"
    >
      <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-alerte-50 text-alerte-500">
        <AlertTriangle className="size-5" />
      </div>
      <p className="text-sm font-semibold text-nuit-900">{titre}</p>
      {message && (
        <p className="mt-1 max-w-sm text-sm text-nuit-500">{message}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
