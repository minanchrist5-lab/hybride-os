"use client";

import { useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChampZone, ChampSelect, ChampTexte } from "@/components/ui/champ";
import { PLATEFORME } from "@/lib/libelles";
import { enregistrerVariante, supprimerVariante, type EtatFormulaire } from "../../actions";

type Variante = {
  id: string;
  plateforme: string;
  caption: string | null;
  hashtags: string[];
};

export function VariantesPublication({
  postId,
  variantes,
}: {
  postId: string;
  variantes: Variante[];
}) {
  return (
    <Card>
      <CardHeader
        titre="Déclinaisons"
        sousTitre="Même idée, adaptée à une autre plateforme."
      />
      <CardBody className="space-y-3">
        {variantes.length === 0 && (
          <p className="text-sm text-nuit-500">
            Aucune déclinaison. La légende principale sert partout par défaut.
          </p>
        )}
        {variantes.map((variante) => (
          <div
            key={variante.id}
            className="rounded-[--radius-control] border border-border-subtle p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <Badge ton="info">
                {PLATEFORME[variante.plateforme] ?? variante.plateforme}
              </Badge>
              <form action={supprimerVariante}>
                <input type="hidden" name="id" value={variante.id} />
                <input type="hidden" name="postId" value={postId} />
                <button
                  type="submit"
                  className="text-nuit-400 hover:text-alerte-500"
                  aria-label="Supprimer la déclinaison"
                >
                  <Trash2 className="size-4" />
                </button>
              </form>
            </div>
            {variante.caption && (
              <p className="mt-2 whitespace-pre-wrap text-sm text-nuit-800">
                {variante.caption}
              </p>
            )}
            {variante.hashtags.length > 0 && (
              <p className="mt-1 text-xs text-info-700">
                {variante.hashtags.map((h) => `#${h}`).join(" ")}
              </p>
            )}
          </div>
        ))}

        <AjoutVariante postId={postId} />
      </CardBody>
    </Card>
  );
}

function AjoutVariante({ postId }: { postId: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    async (prev, data) => {
      const r = await enregistrerVariante(prev, data);
      if (!r.erreur) setOuvert(false);
      return r;
    },
    {},
  );

  if (!ouvert) {
    return (
      <Button variante="contour" taille="sm" onClick={() => setOuvert(true)}>
        <Plus /> Ajouter une déclinaison
      </Button>
    );
  }

  return (
    <form
      action={action}
      className="space-y-3 rounded-[--radius-control] border border-border-strong p-3"
    >
      <input type="hidden" name="postId" value={postId} />
      <ChampSelect id="variante-plateforme" name="plateforme" label="Plateforme" obligatoire defaultValue="">
        <option value="" disabled>
          Choisir…
        </option>
        {Object.entries(PLATEFORME).map(([valeur, libelle]) => (
          <option key={valeur} value={valeur}>
            {libelle}
          </option>
        ))}
      </ChampSelect>
      <ChampZone
        id="variante-caption"
        name="caption"
        label="Légende adaptée"
        rows={4}
        placeholder="La version pour cette plateforme"
      />
      <ChampTexte
        id="variante-hashtags"
        name="hashtags"
        label="Hashtags"
        placeholder="Séparés par des espaces ou des virgules"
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
          Enregistrer
        </Button>
      </div>
    </form>
  );
}
