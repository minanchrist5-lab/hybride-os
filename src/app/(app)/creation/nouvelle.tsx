"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { ChampSelect, ChampTexte } from "@/components/ui/champ";
import { creerDirectionArtistique, creerNoteIntention } from "./actions";

/** Création d'une note d'intention ou d'une direction artistique. */
export function NouvelleCreation({
  projets,
}: {
  projets: { id: string; name: string; code: string }[];
}) {
  const [ouvert, setOuvert] = useState<"note" | "direction" | null>(null);

  if (projets.length === 0) {
    return (
      <p className="text-sm text-nuit-500">
        Aucun projet actif sur vos marques : une création se rattache toujours
        à un projet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button
          variante={ouvert === "note" ? "secondaire" : "contour"}
          onClick={() => setOuvert(ouvert === "note" ? null : "note")}
        >
          <Plus className="size-4" aria-hidden />
          Note d&apos;intention
        </Button>
        <Button
          variante={ouvert === "direction" ? "secondaire" : "contour"}
          onClick={() => setOuvert(ouvert === "direction" ? null : "direction")}
        >
          <Plus className="size-4" aria-hidden />
          Direction artistique
        </Button>
      </div>

      {ouvert && (
        <Card>
          <CardBody>
            <form
              action={
                ouvert === "note" ? creerNoteIntention : creerDirectionArtistique
              }
              className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
            >
              <ChampSelect id="projectId" label="Projet" obligatoire>
                {projets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </ChampSelect>
              <ChampTexte
                id="titre"
                label="Titre"
                obligatoire
                placeholder={
                  ouvert === "note"
                    ? "Note d'intention — film de marque"
                    : "Direction artistique — campagne rentrée"
                }
              />
              <Button type="submit">Créer</Button>
            </form>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
