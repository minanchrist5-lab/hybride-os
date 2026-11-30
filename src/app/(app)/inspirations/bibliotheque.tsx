"use client";

import { useState } from "react";
import { Copy, Check, Search } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  MODELES_POSTS,
  CATEGORIES_MODELES,
  type CategorieModele,
} from "@/lib/social/modeles";

/**
 * Bibliothèque de modèles de posts, filtrable par catégorie et par recherche.
 * « Copier le modèle » met la trame dans le presse-papiers : on la colle dans
 * les consignes de l'agent social pour générer un post dans cet esprit.
 */
export function Bibliotheque() {
  const [categorie, setCategorie] = useState<CategorieModele | "Tous">("Tous");
  const [q, setQ] = useState("");
  const [copie, setCopie] = useState<string | null>(null);

  const terme = q.trim().toLowerCase();
  const modeles = MODELES_POSTS.filter(
    (m) =>
      (categorie === "Tous" || m.categorie === categorie) &&
      (terme === "" ||
        m.titre.toLowerCase().includes(terme) ||
        m.apercu.toLowerCase().includes(terme)),
  );

  async function copier(m: (typeof MODELES_POSTS)[number]) {
    try {
      await navigator.clipboard.writeText(m.gabarit);
      setCopie(m.titre);
      setTimeout(() => setCopie(null), 1500);
    } catch {
      // Presse-papiers indisponible : l'utilisateur sélectionnera à la main.
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-nuit-400" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Chercher un modèle…"
            className="h-10 w-full rounded-control border border-border-strong bg-surface pl-9 pr-3 text-sm text-nuit-900 outline-none focus:border-action-500"
          />
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {(["Tous", ...CATEGORIES_MODELES] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategorie(c)}
            className={`rounded-pilule px-3 py-1 text-sm transition-colors ${
              categorie === c
                ? "bg-action-plein text-white"
                : "border border-border-strong text-nuit-600 hover:text-nuit-900"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {modeles.map((m) => (
          <Card key={m.titre} className="flex h-full flex-col">
            <CardBody className="flex h-full flex-col">
              <Badge ton="info">{m.categorie}</Badge>
              <h3 className="mt-2 text-sm font-semibold text-nuit-900">{m.titre}</h3>
              <p className="mt-1 flex-1 text-sm text-nuit-600">{m.apercu}</p>
              <button
                type="button"
                onClick={() => copier(m)}
                className="mt-3 inline-flex items-center gap-1.5 self-start rounded-control border border-border-strong px-3 py-1.5 text-sm font-medium text-nuit-800 transition-colors hover:border-action-500 hover:text-action-600"
              >
                {copie === m.titre ? (
                  <Check className="size-4" aria-hidden />
                ) : (
                  <Copy className="size-4" aria-hidden />
                )}
                {copie === m.titre ? "Copié" : "Copier le modèle"}
              </button>
            </CardBody>
          </Card>
        ))}
      </div>

      {modeles.length === 0 && (
        <p className="mt-8 text-center text-sm text-nuit-500">Aucun modèle ne correspond.</p>
      )}
    </div>
  );
}
