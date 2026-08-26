"use client";

import { useActionState, useState } from "react";
import { Sparkles, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { genererProgrammeSocial, type EtatAgent } from "./agent-actions";

/**
 * Agent social : un brief court, et l'IA remplit le calendrier.
 *
 * On demande le minimum qui change le résultat — la marque, les réseaux, le
 * sujet, le rythme — et l'agent produit un programme décliné par réseau, posé
 * en « à rédiger ». Replié par défaut pour ne pas alourdir la page.
 */

const RESEAUX: { valeur: string; label: string }[] = [
  { valeur: "LINKEDIN", label: "LinkedIn" },
  { valeur: "INSTAGRAM", label: "Instagram" },
  { valeur: "FACEBOOK", label: "Facebook" },
  { valeur: "TIKTOK", label: "TikTok" },
];

export function AgentSocial({ marques }: { marques: { id: string; name: string }[] }) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, action, enCours] = useActionState<EtatAgent, FormData>(
    genererProgrammeSocial,
    {},
  );

  if (marques.length === 0) return null;

  const aujourdhui = new Date().toISOString().slice(0, 10);

  return (
    <div className="mb-5 overflow-hidden rounded-card border border-action-500/30 bg-action-500/5">
      <button
        type="button"
        onClick={() => setOuvert((v) => !v)}
        className="flex w-full items-center gap-3 px-5 py-4 text-left"
        aria-expanded={ouvert}
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-action-500/15 text-action-600">
          <Sparkles className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-nuit-900">
            Agent social — générer un programme
          </span>
          <span className="block text-xs text-nuit-500">
            L&apos;IA rédige un lot de posts déclinés par réseau, à partir du
            passeport de la marque.
          </span>
        </span>
        <ChevronDown
          className={`size-5 shrink-0 text-nuit-400 transition-transform ${ouvert ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {ouvert && (
        <form action={action} className="space-y-4 border-t border-action-500/20 px-5 py-4">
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
              <span className="mb-1 block font-medium text-nuit-800">Thématique</span>
              <input
                name="thematique"
                placeholder="Ex. Rentrée, Octobre rose, lancement…"
                className="h-10 w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
              />
            </label>
          </div>

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-nuit-800">Objectif</span>
            <input
              name="objectif"
              placeholder="Ex. faire connaître l'offre, générer des messages…"
              className="h-10 w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
            />
          </label>

          <fieldset className="text-sm">
            <legend className="mb-1.5 font-medium text-nuit-800">Réseaux</legend>
            <div className="flex flex-wrap gap-2">
              {RESEAUX.map((r, i) => (
                <label
                  key={r.valeur}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 py-1.5 text-sm text-nuit-800 has-[:checked]:border-action-500 has-[:checked]:bg-action-500/10"
                >
                  <input
                    type="checkbox"
                    name="plateformes"
                    value={r.valeur}
                    defaultChecked={i < 3}
                    className="accent-action-500"
                  />
                  {r.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-nuit-800">Nombre de posts</span>
              <input
                name="nombre"
                type="number"
                min={1}
                max={30}
                defaultValue={6}
                className="h-10 w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-nuit-800">Un post tous les… (jours)</span>
              <input
                name="cadence"
                type="number"
                min={1}
                max={14}
                defaultValue={2}
                className="h-10 w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-nuit-800">À partir du</span>
              <input
                name="debut"
                type="date"
                defaultValue={aujourdhui}
                className="h-10 w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
              />
            </label>
          </div>

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-nuit-800">
              Consignes (facultatif)
            </span>
            <textarea
              name="consignes"
              rows={2}
              placeholder="Ton, angles à éviter, offre à mettre en avant…"
              className="w-full rounded-control border border-border-strong bg-surface px-3 py-2 text-sm text-nuit-900 outline-none focus:border-action-500"
            />
          </label>

          {etat.erreur && (
            <p role="alert" className="text-sm text-alerte-500">
              {etat.erreur}
            </p>
          )}
          {etat.succes && (
            <p role="status" className="text-sm text-succes-700">
              {etat.succes}
            </p>
          )}

          <div className="flex items-center gap-3">
            <Button type="submit" enCours={enCours}>
              <Sparkles /> Générer le programme
            </Button>
            <span className="text-xs text-nuit-400">
              Les posts arrivent en « à rédiger », rien n&apos;est publié.
            </span>
          </div>
        </form>
      )}
    </div>
  );
}
