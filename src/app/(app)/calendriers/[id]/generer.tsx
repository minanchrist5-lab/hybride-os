"use client";

import { useActionState, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ChampTexte } from "@/components/ui/champ";
import { PLATEFORME } from "@/lib/libelles";
import { genererCalendrier, type EtatGeneration } from "../actions";

/** Plateformes proposées à la génération, dans un ordre courant. */
const PLATEFORMES_PROPOSEES = [
  "INSTAGRAM",
  "FACEBOOK",
  "TIKTOK",
  "LINKEDIN",
  "X",
] as const;

const DEFAUT_COCHEES = new Set(["INSTAGRAM", "FACEBOOK"]);

export function GenererCalendrier({ calendarId }: { calendarId: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, action, enCours] = useActionState<EtatGeneration, FormData>(
    async (prev, data) => {
      const r = await genererCalendrier(prev, data);
      if (r.cree) setOuvert(false);
      return r;
    },
    {},
  );

  if (!ouvert) {
    return (
      <Button variante="secondaire" onClick={() => setOuvert(true)}>
        <Sparkles /> Générer
      </Button>
    );
  }

  return (
    <Card className="w-full sm:w-[28rem]">
      <CardHeader
        titre="Générer des publications"
        sousTitre="Des brouillons répartis sur le mois selon vos piliers."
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
          <input type="hidden" name="calendarId" value={calendarId} />

          <ChampTexte
            id="postsParSemaine"
            label="Publications par semaine"
            type="number"
            min={1}
            max={14}
            defaultValue={3}
            className="w-28"
          />

          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-nuit-800">
              Plateformes
            </legend>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {PLATEFORMES_PROPOSEES.map((p) => (
                <label
                  key={p}
                  className="flex items-center gap-2 text-sm text-nuit-800"
                >
                  <input
                    type="checkbox"
                    name="plateformes"
                    value={p}
                    defaultChecked={DEFAUT_COCHEES.has(p)}
                    className="size-4 rounded border-border-strong"
                  />
                  {PLATEFORME[p] ?? p}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="flex items-center gap-2 text-sm text-nuit-800">
            <input
              type="checkbox"
              name="inclureMarronniers"
              defaultChecked
              className="size-4 rounded border-border-strong"
            />
            Semer les marronniers du mois
          </label>

          {etat.erreur && (
            <p role="alert" className="text-sm text-alerte-500">
              {etat.erreur}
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
              Générer les brouillons
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
