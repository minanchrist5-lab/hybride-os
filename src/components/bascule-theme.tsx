"use client";

import { useState } from "react";
import { Moon, Sun } from "lucide-react";

/**
 * Bascule entre le thème sombre et le thème clair.
 *
 * L'état initial vient du serveur (le cookie), ce qui évite tout
 * clignotement et tout écart d'hydratation. Le choix repose ensuite l'attribut
 * `data-theme` du document et réécrit le cookie pour les visites suivantes.
 */
export function BasculeTheme({ initial }: { initial: "light" | "dark" }) {
  const [clair, setClair] = useState(initial === "light");

  function basculer() {
    const suivant = clair ? "dark" : "light";
    document.documentElement.dataset.theme = suivant;
    // Cookie d'un an, à la racine, pour le rendu serveur des visites suivantes.
    document.cookie = `theme=${suivant}; path=/; max-age=31536000; samesite=lax`;
    setClair(suivant === "light");
  }

  return (
    <button
      type="button"
      onClick={basculer}
      aria-label={clair ? "Passer au thème sombre" : "Passer au thème clair"}
      title={clair ? "Thème sombre" : "Thème clair"}
      className="flex size-9 shrink-0 items-center justify-center rounded-control text-nuit-500 transition-colors hover:bg-white/[0.06] hover:text-nuit-900"
    >
      {clair ? (
        <Moon className="size-[18px]" aria-hidden />
      ) : (
        <Sun className="size-[18px]" aria-hidden />
      )}
    </button>
  );
}
