"use client";

import { useActionState, useState } from "react";
import { Radar, ChevronDown, Lightbulb, TriangleAlert, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { lancerVeille, type EtatVeille } from "./agent-actions";

/**
 * Veille & analyse (assistée, sans API réseau).
 *
 * On colle ce qu'on observe — posts d'un concurrent, contenus d'une page,
 * tendances — et l'assistant en tire des angles et des écueils, mémorisés
 * dans le passeport de la marque pour affiner les générations suivantes.
 */
export function VeilleSociale({ marques }: { marques: { id: string; name: string }[] }) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, action, enCours] = useActionState<EtatVeille, FormData>(lancerVeille, {});

  if (marques.length === 0) return null;

  return (
    <div className="mb-5 overflow-hidden rounded-card border border-border-strong bg-panneau-clair">
      <button
        type="button"
        onClick={() => setOuvert((v) => !v)}
        className="flex w-full items-center gap-3 px-5 py-4 text-left"
        aria-expanded={ouvert}
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-surface-sunken text-nuit-700">
          <Radar className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-nuit-900">
            Veille &amp; analyse
          </span>
          <span className="block text-xs text-nuit-500">
            Colle ce que tu observes ; l&apos;IA en tire des angles et nourrit la
            mémoire de la marque.
          </span>
        </span>
        <ChevronDown
          className={`size-5 shrink-0 text-nuit-400 transition-transform ${ouvert ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {ouvert && (
        <form action={action} className="space-y-4 border-t border-border-subtle px-5 py-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-nuit-800">Marque</span>
              <select
                name="brandId"
                required
                className="h-10 w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
              >
                {marques.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-nuit-800">Source (facultatif)</span>
              <input
                name="source"
                placeholder="Ex. @concurrent, page LinkedIn, article…"
                className="h-10 w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
              />
            </label>
          </div>

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-nuit-800">
              Contenu observé à analyser
            </span>
            <textarea
              name="contenu"
              rows={6}
              required
              placeholder="Colle ici des posts, extraits de pages, tendances du secteur…"
              className="w-full rounded-control border border-border-strong bg-surface px-3 py-2 text-sm text-nuit-900 outline-none focus:border-action-500"
            />
          </label>

          {etat.erreur && (
            <p role="alert" className="text-sm text-alerte-500">
              {etat.erreur}
            </p>
          )}

          <div className="flex items-center gap-3">
            <Button type="submit" enCours={enCours}>
              <Radar /> Analyser
            </Button>
            <span className="text-xs text-nuit-400">
              L&apos;automatique (API Meta/LinkedIn) viendra quand les accès seront créés.
            </span>
          </div>

          {etat.synthese && (
            <div className="space-y-3 rounded-card border border-border-subtle bg-surface-sunken/50 p-4">
              <p className="text-sm text-nuit-800">{etat.synthese}</p>
              {etat.tendances && etat.tendances.length > 0 && (
                <Bloc icone={<TrendingUp className="size-4" aria-hidden />} titre="Tendances" items={etat.tendances} />
              )}
              {etat.angles && etat.angles.length > 0 && (
                <Bloc icone={<Lightbulb className="size-4" aria-hidden />} titre="Angles à jouer" items={etat.angles} />
              )}
              {etat.aEviter && etat.aEviter.length > 0 && (
                <Bloc icone={<TriangleAlert className="size-4" aria-hidden />} titre="À éviter" items={etat.aEviter} />
              )}
              {typeof etat.enregistrees === "number" && (
                <p className="text-xs text-succes-700">
                  {etat.enregistrees} apprentissage(s) ajouté(s) à la mémoire de la marque.
                </p>
              )}
            </div>
          )}
        </form>
      )}
    </div>
  );
}

function Bloc({
  icone,
  titre,
  items,
}: {
  icone: React.ReactNode;
  titre: string;
  items: string[];
}) {
  return (
    <div>
      <p className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-nuit-500">
        {icone} {titre}
      </p>
      <ul className="list-disc space-y-0.5 pl-5 text-sm text-nuit-700">
        {items.map((it, i) => (
          <li key={i}>{it}</li>
        ))}
      </ul>
    </div>
  );
}
