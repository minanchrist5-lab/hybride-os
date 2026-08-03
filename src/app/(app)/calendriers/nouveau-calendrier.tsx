"use client";

import { useActionState, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ChampTexte, ChampZone, ChampSelect } from "@/components/ui/champ";
import { creerCalendrier, type EtatFormulaire } from "./actions";

/** Mois par défaut proposé : le mois en cours, au format « YYYY-MM ». */
function moisCourant(): string {
  const maintenant = new Date();
  const mois = String(maintenant.getUTCMonth() + 1).padStart(2, "0");
  return `${maintenant.getUTCFullYear()}-${mois}`;
}

export function NouveauCalendrier({
  marques,
}: {
  marques: { id: string; name: string }[];
}) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    creerCalendrier,
    {},
  );

  if (marques.length === 0) return null;

  if (!ouvert) {
    return (
      <Button onClick={() => setOuvert(true)}>
        <Plus /> Nouveau calendrier
      </Button>
    );
  }

  return (
    <Card className="w-full sm:w-96">
      <CardHeader
        titre="Nouveau calendrier"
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
            id="mois"
            label="Mois"
            type="month"
            obligatoire
            defaultValue={moisCourant()}
          />

          <ChampTexte
            id="name"
            label="Nom du calendrier"
            obligatoire
            placeholder="ex. Éditorial — lancement gamme"
            maxLength={120}
          />

          <ChampZone
            id="objectifMensuel"
            label="Objectif du mois"
            aide="Facultatif — le cap éditorial que ce calendrier doit servir."
            placeholder="ex. Installer la nouvelle signature de marque"
          />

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
              Créer
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
