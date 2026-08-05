import { Check } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { TYPES_PRODUCTION } from "@/lib/production";
import { basculerPoint } from "../actions";

/**
 * Checklist de préparation, groupée par rubrique.
 * Elle est instanciée à la création selon le type : les points affichés
 * sont ceux qui concernent réellement ce tournage.
 */
export function Checklist({
  points,
  type,
  modifiable,
}: {
  points: { id: string; rubrique: string; libelle: string; fait: boolean }[];
  type: string;
  modifiable: boolean;
}) {
  const parRubrique = new Map<string, typeof points>();
  for (const point of points) {
    const liste = parRubrique.get(point.rubrique);
    if (liste) liste.push(point);
    else parRubrique.set(point.rubrique, [point]);
  }

  const restants = points.filter((p) => !p.fait).length;

  return (
    <Card>
      <CardHeader
        titre="Checklist de préparation"
        sousTitre={
          restants === 0
            ? "Tout est prêt."
            : `${restants} point${restants > 1 ? "s" : ""} à traiter — adaptée au type « ${TYPES_PRODUCTION[type] ?? type} »`
        }
      />
      <CardBody className="space-y-4">
        {[...parRubrique.entries()].map(([rubrique, liste]) => (
          <div key={rubrique}>
            <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-nuit-500">
              {rubrique}
            </p>
            <ul className="space-y-1">
              {liste.map((point) => (
                <li key={point.id}>
                  {modifiable ? (
                    <form action={basculerPoint}>
                      <input type="hidden" name="id" value={point.id} />
                      <button
                        type="submit"
                        className="flex w-full items-center gap-2.5 rounded-[--radius-control] px-2 py-1.5 text-left text-sm hover:bg-surface-muted"
                      >
                        <span
                          aria-hidden
                          className={
                            point.fait
                              ? "flex size-4 shrink-0 items-center justify-center rounded border border-succes-500 bg-succes-500 text-white"
                              : "flex size-4 shrink-0 items-center justify-center rounded border border-border-strong"
                          }
                        >
                          {point.fait && <Check className="size-3" />}
                        </span>
                        <span
                          className={
                            point.fait
                              ? "text-nuit-400 line-through"
                              : "text-nuit-800"
                          }
                        >
                          {point.libelle}
                        </span>
                      </button>
                    </form>
                  ) : (
                    <span className="flex items-center gap-2.5 px-2 py-1.5 text-sm">
                      <span
                        aria-hidden
                        className={
                          point.fait
                            ? "flex size-4 shrink-0 items-center justify-center rounded border border-succes-500 bg-succes-500 text-white"
                            : "flex size-4 shrink-0 rounded border border-border-strong"
                        }
                      >
                        {point.fait && <Check className="size-3" />}
                      </span>
                      <span
                        className={
                          point.fait ? "text-nuit-400 line-through" : "text-nuit-800"
                        }
                      >
                        {point.libelle}
                      </span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </CardBody>
    </Card>
  );
}
