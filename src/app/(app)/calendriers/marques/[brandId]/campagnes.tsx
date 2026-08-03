"use client";

import { useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ChampTexte, ChampZone } from "@/components/ui/champ";
import { formaterDate } from "@/lib/utils";
import { creerCampagne, supprimerCampagne, type EtatReglage } from "./actions";

type Campagne = {
  id: string;
  name: string;
  objectif: string | null;
  startDate: Date | null;
  endDate: Date | null;
  couleur: string;
};

export function Campagnes({
  brandId,
  campagnes,
}: {
  brandId: string;
  campagnes: Campagne[];
}) {
  return (
    <Card>
      <CardHeader
        titre="Campagnes"
        sousTitre="Regrouper des publications sous un même objectif, sur une période."
      />
      <CardBody className="space-y-3">
        {campagnes.length === 0 && (
          <p className="text-sm text-nuit-500">Aucune campagne pour l&apos;instant.</p>
        )}
        {campagnes.map((campagne) => (
          <div
            key={campagne.id}
            className="flex items-center gap-3 rounded-[--radius-control] border border-border-subtle px-3 py-2"
          >
            <span
              aria-hidden
              className="size-3 shrink-0 rounded-full"
              style={{ backgroundColor: campagne.couleur }}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-nuit-900">
                {campagne.name}
              </p>
              <p className="truncate text-xs text-nuit-500">
                {campagne.startDate || campagne.endDate
                  ? `${formaterDate(campagne.startDate)} → ${formaterDate(campagne.endDate)}`
                  : "Sans période définie"}
                {campagne.objectif && ` · ${campagne.objectif}`}
              </p>
            </div>
            <form action={supprimerCampagne} className="shrink-0">
              <input type="hidden" name="id" value={campagne.id} />
              <input type="hidden" name="brandId" value={brandId} />
              <button
                type="submit"
                className="text-nuit-400 hover:text-alerte-500"
                aria-label="Supprimer la campagne"
              >
                <Trash2 className="size-4" />
              </button>
            </form>
          </div>
        ))}

        <AjoutCampagne brandId={brandId} />
      </CardBody>
    </Card>
  );
}

function AjoutCampagne({ brandId }: { brandId: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, action, enCours] = useActionState<EtatReglage, FormData>(
    async (prev, data) => {
      const r = await creerCampagne(prev, data);
      if (!r.erreur) setOuvert(false);
      return r;
    },
    {},
  );

  if (!ouvert) {
    return (
      <Button variante="contour" taille="sm" onClick={() => setOuvert(true)}>
        <Plus /> Ajouter une campagne
      </Button>
    );
  }

  return (
    <form
      action={action}
      className="space-y-3 rounded-[--radius-control] border border-border-strong p-3"
    >
      <input type="hidden" name="brandId" value={brandId} />
      <ChampTexte
        id="nouvelle-campagne-name"
        name="name"
        label="Nom"
        obligatoire
        placeholder="ex. Lancement gamme rentrée"
      />
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <ChampTexte
          id="nouvelle-campagne-debut"
          name="startDate"
          label="Début"
          type="date"
        />
        <ChampTexte
          id="nouvelle-campagne-fin"
          name="endDate"
          label="Fin"
          type="date"
        />
        <div>
          <label
            htmlFor="nouvelle-campagne-couleur"
            className="mb-1.5 block text-sm font-medium text-nuit-800"
          >
            Couleur
          </label>
          <input
            id="nouvelle-campagne-couleur"
            name="couleur"
            type="color"
            defaultValue="#f26522"
            className="h-10 w-14 cursor-pointer rounded-[--radius-control] border border-border-strong bg-surface"
          />
        </div>
      </div>
      <ChampZone
        id="nouvelle-campagne-objectif"
        name="objectif"
        label="Objectif"
        rows={2}
        placeholder="Ce que la campagne doit accomplir"
      />
      {etat.erreur && (
        <p role="alert" className="text-sm text-alerte-500">
          {etat.erreur}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variante="contour" onClick={() => setOuvert(false)}>
          Annuler
        </Button>
        <Button type="submit" enCours={enCours}>
          Ajouter
        </Button>
      </div>
    </form>
  );
}
