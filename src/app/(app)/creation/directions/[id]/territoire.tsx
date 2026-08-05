"use client";

import { useActionState, useState } from "react";
import { Check, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChampTexte, ChampZone } from "@/components/ui/champ";
import {
  enregistrerPrompt,
  retenirTerritoire,
  supprimerTerritoire,
  type EtatFormulaire,
} from "../../actions";

export type TerritoireAffiche = {
  id: string;
  nom: string;
  intention: string | null;
  motsCles: string[];
  palette: string[];
  typographies: string[];
  principesComposition: string | null;
  reglesDeclinaison: string | null;
  checklistCoherence: string[];
  prompts: {
    id: string;
    outil: string;
    prompt: string;
    promptNegatif: string | null;
    ratio: string | null;
    note: string | null;
  }[];
};

export function Territoire({
  territoire,
  retenu,
  modifiable,
}: {
  territoire: TerritoireAffiche;
  retenu: boolean;
  modifiable: boolean;
}) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    enregistrerPrompt,
    {},
  );
  const [ouvert, setOuvert] = useState(false);

  return (
    <Card className={retenu ? "border-succes-500/40" : undefined}>
      <CardHeader
        titre={territoire.nom}
        sousTitre={territoire.intention ?? undefined}
        action={
          <div className="flex items-center gap-2">
            {retenu ? (
              <Badge ton="succes">
                <Check className="size-3" aria-hidden />
                Retenu
              </Badge>
            ) : (
              modifiable && (
                <form action={retenirTerritoire}>
                  <input type="hidden" name="id" value={territoire.id} />
                  <Button type="submit" taille="sm" variante="contour">
                    Retenir
                  </Button>
                </form>
              )
            )}
            {modifiable && !retenu && (
              <form action={supprimerTerritoire}>
                <input type="hidden" name="id" value={territoire.id} />
                <button
                  type="submit"
                  aria-label="Supprimer le territoire"
                  className="rounded p-1.5 text-nuit-300 hover:bg-alerte-50 hover:text-alerte-700"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </form>
            )}
          </div>
        }
      />
      <CardBody className="space-y-4">
        {territoire.palette.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-nuit-500">
              Palette
            </p>
            <div className="flex flex-wrap gap-2">
              {territoire.palette.map((couleur) => (
                <span
                  key={couleur}
                  className="inline-flex items-center gap-2 rounded-[--radius-control] border border-border-subtle px-2 py-1"
                >
                  <span
                    aria-hidden
                    className="size-4 rounded border border-border-strong"
                    style={{ backgroundColor: couleur }}
                  />
                  <code className="text-xs text-nuit-700">{couleur}</code>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {territoire.motsCles.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-nuit-500">
                Mots-clés visuels
              </p>
              <div className="flex flex-wrap gap-1.5">
                {territoire.motsCles.map((m) => (
                  <Badge key={m}>{m}</Badge>
                ))}
              </div>
            </div>
          )}
          {territoire.typographies.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-nuit-500">
                Typographies
              </p>
              <div className="flex flex-wrap gap-1.5">
                {territoire.typographies.map((t) => (
                  <Badge key={t}>{t}</Badge>
                ))}
              </div>
            </div>
          )}
        </div>

        {territoire.principesComposition && (
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-nuit-500">
              Principes de composition
            </p>
            <p className="whitespace-pre-wrap text-sm text-nuit-700">
              {territoire.principesComposition}
            </p>
          </div>
        )}

        {territoire.reglesDeclinaison && (
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-nuit-500">
              Règles de déclinaison
            </p>
            <p className="whitespace-pre-wrap text-sm text-nuit-700">
              {territoire.reglesDeclinaison}
            </p>
          </div>
        )}

        {territoire.checklistCoherence.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-nuit-500">
              Checklist de cohérence de marque
            </p>
            <ul className="space-y-1">
              {territoire.checklistCoherence.map((point) => (
                <li key={point} className="flex gap-2 text-sm text-nuit-700">
                  <span aria-hidden className="text-nuit-400">
                    ○
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Prompts de génération ------------------------------------- */}
        <div className="rounded-[--radius-control] border border-border-subtle bg-surface-muted p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-nuit-900">
              Prompts de génération
              <span className="ml-2 text-xs font-normal text-nuit-500">
                {territoire.prompts.length}
              </span>
            </p>
            {modifiable && (
              <Button
                variante="contour"
                taille="sm"
                onClick={() => setOuvert((o) => !o)}
              >
                <Sparkles className="size-4" aria-hidden />
                {ouvert ? "Fermer" : "Ajouter"}
              </Button>
            )}
          </div>

          {territoire.prompts.length > 0 && (
            <ul className="mb-3 space-y-2">
              {territoire.prompts.map((p) => (
                <li
                  key={p.id}
                  className="rounded-[--radius-control] border border-border-subtle bg-surface p-3"
                >
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <Badge ton="info">{p.outil}</Badge>
                    {p.ratio && (
                      <span className="text-xs text-nuit-500">{p.ratio}</span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-nuit-800">
                    {p.prompt}
                  </p>
                  {p.promptNegatif && (
                    <p className="mt-1 text-xs text-nuit-500">
                      À éviter : {p.promptNegatif}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}

          {ouvert && (
            <form action={action} className="space-y-3">
              <input type="hidden" name="territoryId" value={territoire.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <ChampTexte
                  id={`outil-${territoire.id}`}
                  name="outil"
                  label="Outil"
                  placeholder="Veo, Runway, Freepik…"
                  aide="Champ libre : le paysage change trop vite pour une liste fermée."
                />
                <ChampTexte
                  id={`ratio-${territoire.id}`}
                  name="ratio"
                  label="Ratio"
                  placeholder="16:9"
                />
              </div>
              <ChampZone
                id={`prompt-${territoire.id}`}
                name="prompt"
                label="Prompt"
                obligatoire
                rows={3}
              />
              <ChampZone
                id={`negatif-${territoire.id}`}
                name="promptNegatif"
                label="Prompt négatif"
                rows={2}
                aide="Ce que le rendu ne doit pas contenir."
              />
              {etat.erreur && (
                <p role="alert" className="text-sm text-alerte-500">
                  {etat.erreur}
                </p>
              )}
              <div className="flex justify-end">
                <Button type="submit" taille="sm" enCours={enCours}>
                  Enregistrer le prompt
                </Button>
              </div>
            </form>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
