"use client";

import { useActionState, useState } from "react";
import { Megaphone, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChampTexte, ChampSelect, ChampZone } from "@/components/ui/champ";
import { EtatVide } from "@/components/ui/states";
import {
  OBJECTIF_PUBLICITAIRE,
  PLATEFORME,
} from "@/lib/libelles";
import { formaterMontant } from "@/lib/utils";
import {
  enregistrerPlanMedia,
  supprimerPlanMedia,
  type EtatFormulaire,
} from "../../actions";

export type LignePlanMedia = {
  plateforme: string;
  budgetPrevu: number;
  budgetDepense: number | null;
  dureeJours: number | null;
  audience: string | null;
  objectif: string | null;
  boutonRedirection: string | null;
};

/**
 * Achat média d'une publication, plateforme par plateforme.
 *
 * Reprend la structure des plannings de l'agence, où une même publication
 * porte un budget, une durée et une audience distincts sur chaque réseau.
 */
export function PlanMediaPublication({
  postId,
  lignes,
}: {
  postId: string;
  lignes: LignePlanMedia[];
}) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    enregistrerPlanMedia,
    {},
  );
  const [ouvert, setOuvert] = useState(false);

  const dejaPlanifiees = new Set(lignes.map((l) => l.plateforme));
  const disponibles = Object.entries(PLATEFORME).filter(
    ([valeur]) => !dejaPlanifiees.has(valeur),
  );

  const totalPrevu = lignes.reduce((s, l) => s + l.budgetPrevu, 0);
  const totalDepense = lignes.reduce((s, l) => s + (l.budgetDepense ?? 0), 0);

  return (
    <Card>
      <CardHeader
        titre="Plan média"
        sousTitre="Budget, durée de diffusion et audience, par plateforme"
        action={
          disponibles.length > 0 ? (
            <Button
              variante="contour"
              taille="sm"
              onClick={() => setOuvert((o) => !o)}
            >
              {ouvert ? "Fermer" : "Ajouter une plateforme"}
            </Button>
          ) : undefined
        }
      />
      <CardBody className="space-y-4">
        {lignes.length === 0 && !ouvert ? (
          <EtatVide
            icone={<Megaphone className="size-5" />}
            titre="Publication organique"
            message="Aucun budget de sponsoring n'est prévu sur cette publication."
          />
        ) : (
          lignes.length > 0 && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border-subtle text-left text-xs uppercase tracking-wide text-nuit-500">
                    <tr>
                      <th className="py-2 pr-3">Plateforme</th>
                      <th className="py-2 pr-3">Objectif</th>
                      <th className="py-2 pr-3 text-right">Budget prévu</th>
                      <th className="py-2 pr-3 text-right">Dépensé</th>
                      <th className="py-2 pr-3 text-right">Durée</th>
                      <th className="py-2 pr-3">Audience</th>
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {lignes.map((ligne) => (
                      <tr key={ligne.plateforme} className="align-top">
                        <td className="py-2 pr-3">
                          <Badge ton="info">
                            {PLATEFORME[ligne.plateforme] ?? ligne.plateforme}
                          </Badge>
                          {ligne.boutonRedirection && (
                            <p className="mt-1 text-xs text-nuit-500">
                              {ligne.boutonRedirection}
                            </p>
                          )}
                        </td>
                        <td className="py-2 pr-3 text-nuit-600">
                          {ligne.objectif
                            ? (OBJECTIF_PUBLICITAIRE[ligne.objectif] ??
                              ligne.objectif)
                            : "—"}
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums text-nuit-900">
                          {formaterMontant(ligne.budgetPrevu)}
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums text-nuit-600">
                          {ligne.budgetDepense === null
                            ? "—"
                            : formaterMontant(ligne.budgetDepense)}
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums text-nuit-600">
                          {ligne.dureeJours ? `${ligne.dureeJours} j` : "—"}
                        </td>
                        <td className="py-2 pr-3 text-xs text-nuit-500">
                          {ligne.audience ?? "—"}
                        </td>
                        <td className="py-2 text-right">
                          <form action={supprimerPlanMedia}>
                            <input type="hidden" name="postId" value={postId} />
                            <input
                              type="hidden"
                              name="plateforme"
                              value={ligne.plateforme}
                            />
                            <button
                              type="submit"
                              aria-label={`Retirer ${PLATEFORME[ligne.plateforme] ?? ligne.plateforme} du plan média`}
                              className="rounded p-1.5 text-nuit-400 hover:bg-alerte-50 hover:text-alerte-700"
                            >
                              <Trash2 className="size-4" aria-hidden />
                            </button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-border-strong">
                    <tr className="text-sm font-medium text-nuit-900">
                      <td className="py-2 pr-3" colSpan={2}>
                        Total
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {formaterMontant(totalPrevu)}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {totalDepense > 0 ? formaterMontant(totalDepense) : "—"}
                      </td>
                      <td colSpan={3} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )
        )}

        {ouvert && disponibles.length > 0 && (
          <form
            action={action}
            className="space-y-4 rounded-[--radius-control] border border-border-subtle bg-surface-muted p-4"
          >
            <input type="hidden" name="postId" value={postId} />

            <div className="grid gap-4 sm:grid-cols-2">
              <ChampSelect id="plateforme" label="Plateforme" obligatoire>
                {disponibles.map(([valeur, libelle]) => (
                  <option key={valeur} value={valeur}>
                    {libelle}
                  </option>
                ))}
              </ChampSelect>

              <ChampSelect id="objectif" label="Objectif publicitaire">
                <option value="">— Non défini —</option>
                {Object.entries(OBJECTIF_PUBLICITAIRE).map(
                  ([valeur, libelle]) => (
                    <option key={valeur} value={valeur}>
                      {libelle}
                    </option>
                  ),
                )}
              </ChampSelect>

              <ChampTexte
                id="budgetPrevu"
                label="Budget prévu"
                inputMode="numeric"
                placeholder="20000"
                aide="En francs CFA, sans décimale."
              />
              <ChampTexte
                id="dureeJours"
                label="Durée de diffusion"
                inputMode="numeric"
                placeholder="7"
                aide="En jours."
              />

              <ChampTexte
                id="budgetDepense"
                label="Budget dépensé"
                inputMode="numeric"
                aide="À renseigner après la diffusion."
              />
              <ChampTexte
                id="boutonRedirection"
                label="Bouton de redirection"
                placeholder="FB/IG : En savoir plus"
              />

              <ChampZone
                id="audience"
                label="Audience"
                rows={2}
                placeholder="Similaire 1% interaction à la page"
                className="sm:col-span-2"
              />
            </div>

            {etat.erreur && (
              <p role="alert" className="text-sm text-alerte-500">
                {etat.erreur}
              </p>
            )}

            <div className="flex justify-end">
              <Button type="submit" enCours={enCours}>
                Ajouter au plan média
              </Button>
            </div>
          </form>
        )}
      </CardBody>
    </Card>
  );
}
