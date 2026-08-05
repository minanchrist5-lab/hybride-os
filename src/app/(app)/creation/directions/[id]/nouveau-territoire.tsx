"use client";

import { useActionState, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ChampTexte, ChampZone } from "@/components/ui/champ";
import { enregistrerTerritoire, type EtatFormulaire } from "../../actions";

export function NouveauTerritoire({
  artDirectionId,
}: {
  artDirectionId: string;
}) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    enregistrerTerritoire,
    {},
  );
  const [ouvert, setOuvert] = useState(false);

  if (!ouvert) {
    return (
      <Button variante="contour" onClick={() => setOuvert(true)}>
        <Plus className="size-4" aria-hidden />
        Ajouter un territoire
      </Button>
    );
  }

  return (
    <Card>
      <CardHeader
        titre="Nouveau territoire visuel"
        action={
          <Button variante="discret" taille="sm" onClick={() => setOuvert(false)}>
            Fermer
          </Button>
        }
      />
      <CardBody>
        <form action={action} className="space-y-4">
          <input type="hidden" name="artDirectionId" value={artDirectionId} />

          <div className="grid gap-4 sm:grid-cols-2">
            <ChampTexte
              id="nom"
              label="Nom du territoire"
              obligatoire
              placeholder="Lumière du matin"
            />
            <ChampTexte
              id="palette"
              label="Palette"
              placeholder="#0B1B33, #F26522, #F7F8FA"
              aide="Codes hexadécimaux, séparés comme vous voulez."
            />
          </div>

          <ChampZone
            id="intention"
            label="Intention"
            rows={2}
            placeholder="Ce que ce territoire raconte, et à qui il parle."
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <ChampZone
              id="motsCles"
              label="Mots-clés visuels"
              rows={3}
              aide="Un par ligne."
            />
            <ChampZone
              id="typographies"
              label="Typographies"
              rows={3}
              aide="Un par ligne."
            />
          </div>

          <ChampZone
            id="principesComposition"
            label="Principes de composition"
            rows={3}
          />
          <ChampZone
            id="reglesDeclinaison"
            label="Règles de déclinaison"
            rows={3}
            aide="Ce qui doit tenir quand on passe du 1:1 au 9:16."
          />
          <ChampZone
            id="checklistCoherence"
            label="Checklist de cohérence de marque"
            rows={3}
            aide="Un point par ligne : ce qu'on vérifie avant de sortir une déclinaison."
          />

          {etat.erreur && (
            <p role="alert" className="text-sm text-alerte-500">
              {etat.erreur}
            </p>
          )}

          <div className="flex justify-end">
            <Button type="submit" enCours={enCours}>
              Ajouter le territoire
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
