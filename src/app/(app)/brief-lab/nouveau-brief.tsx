"use client";

import { useActionState, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ChampTexte, ChampZone, ChampSelect } from "@/components/ui/champ";
import { qualifierBrief, type EtatBrief } from "./actions";

export function NouveauBrief({
  marques,
  iaConfiguree,
}: {
  marques: { id: string; name: string }[];
  iaConfiguree: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [nomFichier, setNomFichier] = useState<string | null>(null);
  const [etat, action, enCours] = useActionState<EtatBrief, FormData>(
    qualifierBrief,
    {},
  );

  if (marques.length === 0) return null;

  if (!ouvert) {
    return (
      <Button onClick={() => setOuvert(true)} disabled={!iaConfiguree}>
        <Sparkles /> Nouveau brief
      </Button>
    );
  }

  return (
    <Card className="w-full sm:w-[32rem]">
      <CardHeader
        titre="Qualifier un brief"
        sousTitre="L'assistant en tire objectifs, cible, questions et angles."
        action={
          <button
            type="button"
            onClick={() => setOuvert(false)}
            aria-label="Fermer"
            className="text-nuit-400 hover:text-nuit-900"
          >
            <X className="size-4" />
          </button>
        }
      />
      <CardBody>
        <form action={action} className="space-y-4">
          <ChampSelect id="brandId" label="Marque" obligatoire defaultValue="">
            <option value="" disabled>
              Choisir une marque…
            </option>
            {marques.map((marque) => (
              <option key={marque.id} value={marque.id}>
                {marque.name}
              </option>
            ))}
          </ChampSelect>

          <ChampTexte
            id="titre"
            label="Titre du brief"
            obligatoire
            placeholder="ex. Lancement gamme rentrée"
            maxLength={160}
          />

          <div>
            <label
              htmlFor="fichier"
              className="mb-1.5 block text-sm font-medium text-nuit-800"
            >
              Importer un fichier
            </label>
            <input
              id="fichier"
              name="fichier"
              type="file"
              accept=".pdf,.txt,.md,application/pdf,text/plain"
              onChange={(e) => setNomFichier(e.target.files?.[0]?.name ?? null)}
              className="block w-full text-sm text-nuit-700 file:mr-3 file:rounded-[--radius-control] file:border-0 file:bg-panneau file:px-3 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-panneau-clair"
            />
            <p className="mt-1 text-xs text-nuit-500">
              {nomFichier
                ? `Fichier sélectionné : ${nomFichier}`
                : "PDF ou fichier texte (.txt). Ou collez le brief ci-dessous."}
            </p>
          </div>

          <ChampZone
            id="texteSource"
            label="… ou coller le brief"
            rows={7}
            placeholder="Collez ici le brief tel que reçu du client…"
          />

          {etat.erreur && (
            <p role="alert" className="text-sm text-alerte-500">
              {etat.erreur}
            </p>
          )}

          {enCours && (
            <p className="text-xs text-nuit-500">
              L&apos;assistant analyse le brief — cela prend quelques secondes.
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variante="contour"
              onClick={() => setOuvert(false)}
            >
              Annuler
            </Button>
            <Button type="submit" enCours={enCours}>
              <Sparkles /> Qualifier
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
