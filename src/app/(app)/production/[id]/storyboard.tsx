"use client";

import { useActionState, useState } from "react";
import { Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import { ChampTexte, ChampZone } from "@/components/ui/champ";
import {
  ajouterPlan,
  ajouterScene,
  basculerPlanTourne,
  type EtatFormulaire,
} from "../actions";

type Plan = {
  id: string;
  numero: string;
  valeurPlan: string | null;
  mouvement: string | null;
  duree: string | null;
  description: string | null;
  tourne: boolean;
};

type Scene = {
  id: string;
  numero: number;
  titre: string;
  description: string | null;
  lieu: string | null;
  plans: Plan[];
};

/**
 * Storyboard et shot list.
 * Les plans sont numérotés à partir de leur scène — 2.3 se lit « troisième
 * plan de la deuxième scène », ce qui suffit à s'orienter sur un plateau.
 */
export function Storyboard({
  dossierId,
  scenes,
  modifiable,
}: {
  dossierId: string;
  scenes: Scene[];
  modifiable: boolean;
}) {
  const [etatScene, actionScene, sceneEnCours] = useActionState<
    EtatFormulaire,
    FormData
  >(ajouterScene, {});
  const [nouvelleScene, setNouvelleScene] = useState(false);
  const [sceneOuverte, setSceneOuverte] = useState<string | null>(null);

  const totalPlans = scenes.reduce((n, s) => n + s.plans.length, 0);
  const tournes = scenes.reduce(
    (n, s) => n + s.plans.filter((p) => p.tourne).length,
    0,
  );

  return (
    <Card>
      <CardHeader
        titre="Storyboard et shot list"
        sousTitre={
          totalPlans === 0
            ? "Aucun plan"
            : `${scenes.length} scène${scenes.length > 1 ? "s" : ""} · ${tournes}/${totalPlans} plan${totalPlans > 1 ? "s" : ""} tourné${tournes > 1 ? "s" : ""}`
        }
        action={
          modifiable ? (
            <Button
              variante="contour"
              taille="sm"
              onClick={() => setNouvelleScene((o) => !o)}
            >
              <Plus className="size-4" aria-hidden />
              {nouvelleScene ? "Fermer" : "Scène"}
            </Button>
          ) : undefined
        }
      />
      <CardBody className="space-y-4">
        {scenes.length === 0 && !nouvelleScene ? (
          <EtatVide
            titre="Aucune scène"
            message="Découpez le tournage en scènes, puis chaque scène en plans."
          />
        ) : (
          scenes.map((scene) => (
            <div
              key={scene.id}
              className="rounded-[--radius-control] border border-border-subtle"
            >
              <div className="flex flex-wrap items-center gap-2 border-b border-border-subtle bg-surface-muted px-4 py-2.5">
                <Badge ton="info">Scène {scene.numero}</Badge>
                <span className="font-medium text-nuit-900">{scene.titre}</span>
                {scene.lieu && (
                  <span className="text-xs text-nuit-500">{scene.lieu}</span>
                )}
                {modifiable && (
                  <Button
                    variante="discret"
                    taille="sm"
                    className="ml-auto"
                    onClick={() =>
                      setSceneOuverte(sceneOuverte === scene.id ? null : scene.id)
                    }
                  >
                    <Plus className="size-4" aria-hidden />
                    Plan
                  </Button>
                )}
              </div>

              {scene.description && (
                <p className="px-4 pt-2 text-sm text-nuit-600">
                  {scene.description}
                </p>
              )}

              {scene.plans.length > 0 && (
                <ul className="divide-y divide-border-subtle">
                  {scene.plans.map((plan) => (
                    <li
                      key={plan.id}
                      className="flex items-start gap-3 px-4 py-2.5"
                    >
                      {modifiable ? (
                        <form action={basculerPlanTourne}>
                          <input type="hidden" name="id" value={plan.id} />
                          <button
                            type="submit"
                            aria-label={
                              plan.tourne
                                ? "Marquer le plan comme non tourné"
                                : "Marquer le plan comme tourné"
                            }
                            className={
                              plan.tourne
                                ? "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border border-succes-500 bg-succes-500 text-white"
                                : "mt-0.5 flex size-4 shrink-0 rounded border border-border-strong"
                            }
                          >
                            {plan.tourne && <Check className="size-3" />}
                          </button>
                        </form>
                      ) : (
                        <span
                          aria-hidden
                          className={
                            plan.tourne
                              ? "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border border-succes-500 bg-succes-500 text-white"
                              : "mt-0.5 flex size-4 shrink-0 rounded border border-border-strong"
                          }
                        >
                          {plan.tourne && <Check className="size-3" />}
                        </span>
                      )}

                      <div className="min-w-0 flex-1">
                        <p
                          className={
                            plan.tourne
                              ? "text-sm text-nuit-400"
                              : "text-sm text-nuit-900"
                          }
                        >
                          <span className="font-medium tabular-nums">
                            {plan.numero}
                          </span>
                          {plan.description && ` — ${plan.description}`}
                        </p>
                        <p className="text-xs text-nuit-500">
                          {[plan.valeurPlan, plan.mouvement, plan.duree]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {sceneOuverte === scene.id && modifiable && (
                <FormulairePlan sceneId={scene.id} />
              )}
            </div>
          ))
        )}

        {nouvelleScene && modifiable && (
          <form
            action={actionScene}
            className="space-y-3 rounded-[--radius-control] border border-border-subtle bg-surface-muted p-4"
          >
            <input type="hidden" name="dossierId" value={dossierId} />
            <div className="grid gap-3 sm:grid-cols-2">
              <ChampTexte id="titre" label="Titre de la scène" obligatoire />
              <ChampTexte id="lieu" label="Lieu" />
            </div>
            <ChampZone id="description" label="Description" rows={2} />
            {etatScene.erreur && (
              <p role="alert" className="text-sm text-alerte-500">
                {etatScene.erreur}
              </p>
            )}
            <div className="flex justify-end">
              <Button type="submit" taille="sm" enCours={sceneEnCours}>
                Ajouter la scène
              </Button>
            </div>
          </form>
        )}
      </CardBody>
    </Card>
  );
}

function FormulairePlan({ sceneId }: { sceneId: string }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    ajouterPlan,
    {},
  );

  return (
    <form action={action} className="space-y-3 bg-surface-muted p-4">
      <input type="hidden" name="sceneId" value={sceneId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <ChampTexte
          id={`valeurPlan-${sceneId}`}
          name="valeurPlan"
          label="Valeur de plan"
          placeholder="Plan large"
        />
        <ChampTexte
          id={`mouvement-${sceneId}`}
          name="mouvement"
          label="Mouvement"
          placeholder="Travelling avant"
        />
        <ChampTexte
          id={`duree-${sceneId}`}
          name="duree"
          label="Durée"
          placeholder="4 s"
        />
      </div>
      <ChampZone
        id={`description-${sceneId}`}
        name="description"
        label="Description du plan"
        rows={2}
      />
      {etat.erreur && (
        <p role="alert" className="text-sm text-alerte-500">
          {etat.erreur}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" taille="sm" enCours={enCours}>
          Ajouter le plan
        </Button>
      </div>
    </form>
  );
}
