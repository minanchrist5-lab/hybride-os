import type { ReactNode } from "react";
import { AideModule } from "@/components/aide-module";

/**
 * Gabarit commun à tous les écrans : même gouttière, même rythme vertical,
 * et la même aide contextuelle.
 *
 * L'aide est posée ici plutôt que sur chaque page : au niveau du gabarit,
 * aucun écran ne peut l'oublier, et un module ajouté demain en dispose sans
 * qu'on y pense. Elle ne s'affiche que si le module est documenté — un bouton
 * d'aide qui ne dirait rien serait pire que pas de bouton.
 *
 * Le bouton et son panneau sont placés sous la rangée du titre, et non
 * dedans : le panneau doit occuper toute la largeur, ce qu'une cellule de
 * ligne horizontale lui interdirait.
 */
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
    <div className="mx-auto w-full max-w-6xl py-4 lg:py-6">
      <header className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-nuit-900">
              {titre}
            </h1>
            {sousTitre && (
              <p className="mt-1 text-sm text-nuit-500">{sousTitre}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>

        <div className="mt-3">
          <AideModule />
        </div>
      </header>
      {children}
    </div>
  );
}
