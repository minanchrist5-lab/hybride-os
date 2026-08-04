"use client";

import { useActionState } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChampTexte, ChampZone } from "@/components/ui/champ";
import { enregistrerPerformance, type EtatFormulaire } from "../../actions";

type Performance = {
  impressions: number | null;
  portee: number | null;
  engagements: number | null;
  clics: number | null;
  note: string | null;
} | null;

export function PerformancePublication({
  postId,
  performance,
}: {
  postId: string;
  performance: Performance;
}) {
  const [etat, action, enCours] = useActionState<
    EtatFormulaire & { ok?: boolean },
    FormData
  >(async (prev, data) => {
    const r = await enregistrerPerformance(prev, data);
    return r.erreur ? r : { ok: true };
  }, {});

  const valeur = (n: number | null | undefined) =>
    n === null || n === undefined ? "" : String(n);

  // Taux d'engagement : la mesure qui compte le plus pour un CM.
  const taux =
    performance?.engagements && performance?.portee
      ? (performance.engagements / performance.portee) * 100
      : null;

  return (
    <Card>
      <CardHeader
        titre="Performance"
        sousTitre="À renseigner après la parution. Alimentera les formats performants de la marque."
        action={
          taux !== null ? (
            <span className="text-sm font-semibold text-succes-700">
              {taux.toFixed(1)} % d&apos;engagement
            </span>
          ) : undefined
        }
      />
      <CardBody>
        <form action={action} className="space-y-4">
          <input type="hidden" name="postId" value={postId} />
          <div className="grid gap-4 sm:grid-cols-4">
            <ChampTexte
              id="perf-impressions"
              name="impressions"
              label="Impressions"
              type="number"
              min={0}
              defaultValue={valeur(performance?.impressions)}
            />
            <ChampTexte
              id="perf-portee"
              name="portee"
              label="Portée"
              type="number"
              min={0}
              defaultValue={valeur(performance?.portee)}
            />
            <ChampTexte
              id="perf-engagements"
              name="engagements"
              label="Engagements"
              type="number"
              min={0}
              defaultValue={valeur(performance?.engagements)}
            />
            <ChampTexte
              id="perf-clics"
              name="clics"
              label="Clics"
              type="number"
              min={0}
              defaultValue={valeur(performance?.clics)}
            />
          </div>
          <ChampZone
            id="perf-note"
            name="note"
            label="Note"
            rows={2}
            defaultValue={performance?.note ?? ""}
            placeholder="Ce qui a marché, ce qu'on retient"
          />
          {etat.erreur && (
            <p role="alert" className="text-sm text-alerte-500">
              {etat.erreur}
            </p>
          )}
          <div className="flex items-center justify-end gap-3">
            {etat.ok && (
              <span className="text-sm text-succes-700">Enregistré.</span>
            )}
            <Button type="submit" enCours={enCours}>
              Enregistrer la performance
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
