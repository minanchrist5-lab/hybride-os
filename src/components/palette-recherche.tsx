"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import type { Resultat } from "@/lib/recherche";

/**
 * Palette de recherche globale (⌘K ou Ctrl-K).
 *
 * La recherche part au serveur, qui applique la portée de l'acteur : la
 * palette n'affiche jamais que ce que la personne a déjà le droit de voir.
 */
export function PaletteRecherche() {
  const router = useRouter();
  const [ouverte, setOuverte] = useState(false);
  const [requete, setRequete] = useState("");
  const [resultats, setResultats] = useState<Resultat[]>([]);
  const [charge, setCharge] = useState(false);
  const [indice, setIndice] = useState(0);
  const champ = useRef<HTMLInputElement>(null);

  // Raccourci clavier global.
  useEffect(() => {
    function surTouche(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOuverte((o) => !o);
      }
      if (e.key === "Escape") setOuverte(false);
    }
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, []);

  useEffect(() => {
    if (ouverte) champ.current?.focus();
    else {
      setRequete("");
      setResultats([]);
      setIndice(0);
    }
  }, [ouverte]);

  // Recherche différée : on ne part pas au serveur à chaque frappe.
  useEffect(() => {
    if (requete.trim().length < 2) {
      setResultats([]);
      return;
    }
    const annule = new AbortController();
    const minuteur = setTimeout(async () => {
      setCharge(true);
      try {
        const reponse = await fetch(
          `/api/recherche?q=${encodeURIComponent(requete)}`,
          { signal: annule.signal },
        );
        const donnees = await reponse.json();
        setResultats(donnees.resultats ?? []);
        setIndice(0);
      } catch {
        // Requête annulée par une frappe suivante : rien à signaler.
      } finally {
        setCharge(false);
      }
    }, 220);

    return () => {
      clearTimeout(minuteur);
      annule.abort();
    };
  }, [requete]);

  function ouvrir(resultat: Resultat) {
    setOuverte(false);
    router.push(resultat.href);
  }

  if (!ouverte) {
    return (
      <button
        onClick={() => setOuverte(true)}
        className="flex h-9 w-full items-center gap-2 rounded-control border border-border-subtle bg-white/[0.04] px-3 text-sm text-nuit-400 transition-colors hover:border-border-strong hover:bg-white/[0.07] hover:text-nuit-600"
      >
        <Search className="size-4" aria-hidden />
        Rechercher
        <kbd className="ml-auto rounded border border-white/10 px-1.5 py-0.5 font-sans text-[10px] text-nuit-400">
          ⌘K
        </kbd>
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Recherche globale"
      className="fixed inset-0 z-50 flex items-start justify-center bg-voile p-4 pt-[10vh] backdrop-blur-sm"
      onClick={() => setOuverte(false)}
    >
      <div
        className="verre w-full max-w-lg overflow-hidden rounded-card shadow-panneau"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-border-subtle px-4">
          <Search className="size-4 shrink-0 text-nuit-400" aria-hidden />
          <input
            ref={champ}
            value={requete}
            onChange={(e) => setRequete(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIndice((i) => Math.min(i + 1, resultats.length - 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setIndice((i) => Math.max(i - 1, 0));
              }
              if (e.key === "Enter" && resultats[indice]) {
                e.preventDefault();
                ouvrir(resultats[indice]);
              }
            }}
            placeholder="Projet, marque, tâche, livrable, publication, personne…"
            className="h-12 flex-1 bg-transparent text-sm text-nuit-900 outline-none placeholder:text-nuit-400"
          />
        </div>

        <div className="max-h-80 overflow-y-auto defilement-discret">
          {requete.trim().length < 2 ? (
            <p className="px-4 py-6 text-center text-sm text-nuit-500">
              Saisissez au moins deux caractères.
            </p>
          ) : charge && resultats.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-nuit-500">
              Recherche…
            </p>
          ) : resultats.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-nuit-500">
              Aucun résultat pour « {requete} ».
            </p>
          ) : (
            <ul>
              {resultats.map((resultat, i) => (
                <li key={`${resultat.type}-${resultat.href}-${i}`}>
                  <button
                    onMouseEnter={() => setIndice(i)}
                    onClick={() => ouvrir(resultat)}
                    className={
                      i === indice
                        ? "flex w-full items-center gap-3 bg-surface-muted px-4 py-2.5 text-left"
                        : "flex w-full items-center gap-3 px-4 py-2.5 text-left"
                    }
                  >
                    <span className="w-24 shrink-0 text-xs uppercase tracking-wide text-nuit-400">
                      {resultat.libelle}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-nuit-900">
                        {resultat.titre}
                      </span>
                      {resultat.detail && (
                        <span className="block truncate text-xs text-nuit-500">
                          {resultat.detail}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
