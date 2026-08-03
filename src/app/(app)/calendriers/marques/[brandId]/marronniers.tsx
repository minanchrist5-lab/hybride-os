"use client";

import { useActionState, useState } from "react";
import { Plus, Trash2, CalendarHeart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChampTexte, ChampZone } from "@/components/ui/champ";
import { formaterDate } from "@/lib/utils";
import { creerMarronnier, supprimerMarronnier, type EtatReglage } from "./actions";

type Marronnier = {
  id: string;
  label: string;
  date: Date;
  recurrentAnnuel: boolean;
  note: string | null;
  brandId: string | null;
};

export function Marronniers({
  brandId,
  marronniers,
}: {
  brandId: string;
  marronniers: Marronnier[];
}) {
  return (
    <Card>
      <CardHeader
        titre="Marronniers"
        sousTitre="Dates-clés à ne pas manquer : fêtes, temps forts, journées mondiales."
      />
      <CardBody className="space-y-3">
        {marronniers.length === 0 && (
          <p className="text-sm text-nuit-500">Aucune date-clé pour l&apos;instant.</p>
        )}
        {marronniers.map((marronnier) => (
          <div
            key={marronnier.id}
            className="flex items-center gap-3 rounded-[--radius-control] border border-border-subtle px-3 py-2"
          >
            <CalendarHeart className="size-4 shrink-0 text-nuit-400" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-nuit-900">
                {marronnier.label}
              </p>
              <p className="truncate text-xs text-nuit-500">
                {formaterDate(marronnier.date)}
                {marronnier.note && ` · ${marronnier.note}`}
              </p>
            </div>
            {marronnier.recurrentAnnuel && <Badge ton="neutre">Annuel</Badge>}
            {marronnier.brandId === null && <Badge ton="info">Agence</Badge>}
            <form action={supprimerMarronnier} className="shrink-0">
              <input type="hidden" name="id" value={marronnier.id} />
              <input type="hidden" name="brandId" value={brandId} />
              <button
                type="submit"
                className="text-nuit-400 hover:text-alerte-500"
                aria-label="Supprimer la date-clé"
              >
                <Trash2 className="size-4" />
              </button>
            </form>
          </div>
        ))}

        <AjoutMarronnier brandId={brandId} />
      </CardBody>
    </Card>
  );
}

function AjoutMarronnier({ brandId }: { brandId: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, action, enCours] = useActionState<EtatReglage, FormData>(
    async (prev, data) => {
      const r = await creerMarronnier(prev, data);
      if (!r.erreur) setOuvert(false);
      return r;
    },
    {},
  );

  if (!ouvert) {
    return (
      <Button variante="contour" taille="sm" onClick={() => setOuvert(true)}>
        <Plus /> Ajouter une date-clé
      </Button>
    );
  }

  return (
    <form
      action={action}
      className="space-y-3 rounded-[--radius-control] border border-border-strong p-3"
    >
      <input type="hidden" name="brandId" value={brandId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <ChampTexte
          id="nouveau-marronnier-label"
          name="label"
          label="Intitulé"
          obligatoire
          placeholder="ex. Journée de l'indépendance"
        />
        <ChampTexte
          id="nouveau-marronnier-date"
          name="date"
          label="Date"
          type="date"
          obligatoire
        />
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <label className="flex items-center gap-2 text-sm text-nuit-800">
          <input
            type="checkbox"
            name="recurrentAnnuel"
            defaultChecked
            className="size-4 rounded border-border-strong"
          />
          Se répète chaque année
        </label>
        <fieldset className="flex items-center gap-4">
          <legend className="sr-only">Portée</legend>
          <label className="flex items-center gap-2 text-sm text-nuit-800">
            <input type="radio" name="portee" value="marque" defaultChecked />
            Cette marque
          </label>
          <label className="flex items-center gap-2 text-sm text-nuit-800">
            <input type="radio" name="portee" value="agence" />
            Toute l&apos;agence
          </label>
        </fieldset>
      </div>
      <ChampZone
        id="nouveau-marronnier-note"
        name="note"
        label="Note"
        rows={2}
        placeholder="Angle éditorial, rappel utile…"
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
