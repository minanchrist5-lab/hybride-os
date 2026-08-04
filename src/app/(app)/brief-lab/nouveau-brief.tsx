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

          <ChampZone
            id="texteSource"
            label="Brief du client"
            obligatoire
            rows={8}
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
