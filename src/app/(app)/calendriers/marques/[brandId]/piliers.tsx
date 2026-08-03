"use client";

import { useActionState, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChampTexte, ChampZone } from "@/components/ui/champ";
import {
  creerPilier,
  modifierPilier,
  supprimerPilier,
  type EtatReglage,
} from "./actions";

type Pilier = {
  id: string;
  label: string;
  description: string | null;
  couleur: string;
  partCible: number;
  isActive: boolean;
};

export function Piliers({
  brandId,
  piliers,
}: {
  brandId: string;
  piliers: Pilier[];
}) {
  const totalParts = piliers
    .filter((p) => p.isActive)
    .reduce((s, p) => s + p.partCible, 0);

  return (
    <Card>
      <CardHeader
        titre="Piliers de contenu"
        sousTitre="La colonne vertébrale de la génération : chaque pilier vise une part du mois."
        action={
          <Badge ton={totalParts === 100 ? "succes" : "attention"}>
            {totalParts}% répartis
          </Badge>
        }
      />
      <CardBody className="space-y-3">
        {piliers.length === 0 && (
          <p className="text-sm text-nuit-500">
            Aucun pilier pour l&apos;instant. Ajoutez-en pour équilibrer le mois.
          </p>
        )}
        {piliers.map((pilier) => (
          <LignePilier key={pilier.id} brandId={brandId} pilier={pilier} />
        ))}

        <AjoutPilier brandId={brandId} />
      </CardBody>
    </Card>
  );
}

function LignePilier({ brandId, pilier }: { brandId: string; pilier: Pilier }) {
  const [edition, setEdition] = useState(false);
  const [etat, action, enCours] = useActionState<EtatReglage, FormData>(
    async (prev, data) => {
      const r = await modifierPilier(prev, data);
      if (!r.erreur) setEdition(false);
      return r;
    },
    {},
  );

  if (!edition) {
    return (
      <div className="flex items-center gap-3 rounded-[--radius-control] border border-border-subtle px-3 py-2">
        <span
          aria-hidden
          className="size-3 shrink-0 rounded-full"
          style={{ backgroundColor: pilier.couleur }}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-nuit-900">
            {pilier.label}
            {!pilier.isActive && (
              <span className="ml-2 text-xs font-normal text-nuit-400">
                (inactif)
              </span>
            )}
          </p>
          {pilier.description && (
            <p className="truncate text-xs text-nuit-500">
              {pilier.description}
            </p>
          )}
        </div>
        <span className="shrink-0 text-sm tabular-nums text-nuit-600">
          {pilier.partCible}%
        </span>
        <button
          type="button"
          onClick={() => setEdition(true)}
          className="shrink-0 text-nuit-400 hover:text-nuit-900"
          aria-label="Modifier le pilier"
        >
          <Pencil className="size-4" />
        </button>
        <form action={supprimerPilier} className="shrink-0">
          <input type="hidden" name="id" value={pilier.id} />
          <input type="hidden" name="brandId" value={brandId} />
          <button
            type="submit"
            className="text-nuit-400 hover:text-alerte-500"
            aria-label="Supprimer le pilier"
          >
            <Trash2 className="size-4" />
          </button>
        </form>
      </div>
    );
  }

  return (
    <form
      action={action}
      className="space-y-3 rounded-[--radius-control] border border-border-strong bg-surface-sunken/40 p-3"
    >
      <input type="hidden" name="id" value={pilier.id} />
      <input type="hidden" name="brandId" value={brandId} />
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <ChampTexte id={`label-${pilier.id}`} name="label" label="Nom" obligatoire defaultValue={pilier.label} />
        <ChampTexte
          id={`part-${pilier.id}`}
          name="partCible"
          label="Part visée (%)"
          type="number"
          min={0}
          max={100}
          defaultValue={pilier.partCible}
          className="w-28"
        />
        <div>
          <label
            htmlFor={`couleur-${pilier.id}`}
            className="mb-1.5 block text-sm font-medium text-nuit-800"
          >
            Couleur
          </label>
          <input
            id={`couleur-${pilier.id}`}
            name="couleur"
            type="color"
            defaultValue={pilier.couleur}
            className="h-10 w-14 cursor-pointer rounded-[--radius-control] border border-border-strong bg-surface"
          />
        </div>
      </div>
      <ChampZone
        id={`desc-${pilier.id}`}
        name="description"
        label="Description"
        rows={2}
        defaultValue={pilier.description ?? ""}
      />
      <label className="flex items-center gap-2 text-sm text-nuit-800">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={pilier.isActive}
          className="size-4 rounded border-border-strong"
        />
        Pilier actif
      </label>
      {etat.erreur && (
        <p role="alert" className="text-sm text-alerte-500">
          {etat.erreur}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variante="contour" onClick={() => setEdition(false)}>
          Annuler
        </Button>
        <Button type="submit" enCours={enCours}>
          Enregistrer
        </Button>
      </div>
    </form>
  );
}

function AjoutPilier({ brandId }: { brandId: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, action, enCours] = useActionState<EtatReglage, FormData>(
    async (prev, data) => {
      const r = await creerPilier(prev, data);
      if (!r.erreur) setOuvert(false);
      return r;
    },
    {},
  );

  if (!ouvert) {
    return (
      <Button variante="contour" taille="sm" onClick={() => setOuvert(true)}>
        <Plus /> Ajouter un pilier
      </Button>
    );
  }

  return (
    <form
      action={action}
      className="space-y-3 rounded-[--radius-control] border border-border-strong p-3"
    >
      <input type="hidden" name="brandId" value={brandId} />
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <ChampTexte id="nouveau-pilier-label" name="label" label="Nom" obligatoire placeholder="ex. Preuve produit" />
        <ChampTexte
          id="nouveau-pilier-part"
          name="partCible"
          label="Part visée (%)"
          type="number"
          min={0}
          max={100}
          defaultValue={25}
          className="w-28"
        />
        <div>
          <label
            htmlFor="nouveau-pilier-couleur"
            className="mb-1.5 block text-sm font-medium text-nuit-800"
          >
            Couleur
          </label>
          <input
            id="nouveau-pilier-couleur"
            name="couleur"
            type="color"
            defaultValue="#3b6fd4"
            className="h-10 w-14 cursor-pointer rounded-[--radius-control] border border-border-strong bg-surface"
          />
        </div>
      </div>
      <ChampZone
        id="nouveau-pilier-desc"
        name="description"
        label="Description"
        rows={2}
        placeholder="À quoi sert ce pilier ?"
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
