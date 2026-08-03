import type { ReactNode } from "react";

/** Gabarit commun à tous les écrans : même gouttière, même rythme vertical. */
export function Page({
  titre,
  sousTitre,
  action,
  children,
}: {
  titre: string;
  sousTitre?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-nuit-900">{titre}</h1>
          {sousTitre && (
            <p className="mt-1 text-sm text-nuit-500">{sousTitre}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      {children}
    </div>
  );
}
