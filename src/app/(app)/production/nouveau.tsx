"use client";

import { useActionState, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { ChampSelect, ChampTexte, ChampZone } from "@/components/ui/champ";
import { TYPES_PRODUCTION } from "@/lib/production";
import { creerDossier, type EtatFormulaire } from "./actions";

export function NouveauDossier({
  projets,
}: {
  projets: { id: string; name: string; code: string }[];
}) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    creerDossier,
    {},
  );
  const [ouvert, setOuvert] = useState(false);

  if (projets.length === 0) {
    return (
      <p className="text-sm text-nuit-500">
        Aucun projet actif sur vos marques : un dossier de production se
        rattache toujours à un projet.
      </p>
    );
  }

  if (!ouvert) {
    return (
      <Button onClick={() => setOuvert(true)}>
        <Plus className="size-4" aria-hidden />
        Nouveau dossier
      </Button>
    );
  }

  return (
    <Card>
      <CardBody>
        <form action={action} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <ChampSelect id="projectId" label="Projet" obligatoire>
              {projets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </ChampSelect>
            <ChampSelect
              id="type"
              label="Type de production"
              obligatoire
              aide="Il détermine la checklist de préparation."
            >
              {Object.entries(TYPES_PRODUCTION).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </ChampSelect>
          </div>

          <ChampTexte
            id="titre"
            label="Titre du dossier"
            obligatoire
            placeholder="Tournage film de marque — septembre"
          />
          <ChampZone id="resume" label="Résumé" rows={2} />

          {etat.erreur && (
            <p role="alert" className="text-sm text-alerte-500">
              {etat.erreur}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button variante="contour" onClick={() => setOuvert(false)}>
              Annuler
            </Button>
            <Button type="submit" enCours={enCours}>
              Créer le dossier
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
