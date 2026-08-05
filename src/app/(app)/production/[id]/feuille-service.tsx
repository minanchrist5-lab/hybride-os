"use client";

import { useActionState, useState } from "react";
import { CalendarClock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EtatVide } from "@/components/ui/states";
import { ChampTexte, ChampZone } from "@/components/ui/champ";
import { formaterDate } from "@/lib/utils";
import { enregistrerFeuilleService, type EtatFormulaire } from "../actions";

type Feuille = {
  id: string;
  jour: Date;
  lieuPrincipal: string | null;
  heureAppel: string | null;
  heureFin: string | null;
  meteo: string | null;
  transport: string | null;
  restauration: string | null;
  hebergement: string | null;
  contactUrgence: string | null;
  consignes: string | null;
};

/**
 * Feuille de service : le document que chacun reçoit la veille du tournage.
 * Une par jour — un tournage de trois jours en produit trois, avec des
 * horaires et des lieux différents.
 */
export function FeuilleService({
  dossierId,
  feuilles,
  modifiable,
}: {
  dossierId: string;
  feuilles: Feuille[];
  modifiable: boolean;
}) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    enregistrerFeuilleService,
    {},
  );
  const [ouvert, setOuvert] = useState(false);

  return (
    <Card>
      <CardHeader
        titre="Feuilles de service"
        sousTitre="Une par jour de tournage, diffusée la veille"
        action={
          modifiable ? (
            <Button
              variante="contour"
              taille="sm"
              onClick={() => setOuvert((o) => !o)}
            >
              <Plus className="size-4" aria-hidden />
              {ouvert ? "Fermer" : "Ajouter un jour"}
            </Button>
          ) : undefined
        }
      />
      <CardBody className="space-y-4">
        {feuilles.length === 0 && !ouvert ? (
          <EtatVide
            icone={<CalendarClock className="size-5" />}
            titre="Aucune feuille de service"
            message="Elle rassemble horaires, adresse, transport, restauration et contacts d'urgence."
          />
        ) : (
          feuilles.map((f) => (
            <div
              key={f.id}
              className="rounded-[--radius-control] border border-border-subtle"
            >
              <div className="flex flex-wrap items-center gap-3 border-b border-border-subtle bg-surface-muted px-4 py-2.5">
                <span className="font-medium text-nuit-900">
                  {formaterDate(f.jour)}
                </span>
                {f.heureAppel && (
                  <span className="text-sm text-nuit-600">
                    Appel {f.heureAppel}
                    {f.heureFin && ` — fin ${f.heureFin}`}
                  </span>
                )}
                {f.meteo && (
                  <span className="ml-auto text-xs text-nuit-500">{f.meteo}</span>
                )}
              </div>
              <dl className="grid gap-3 p-4 sm:grid-cols-2">
                {(
                  [
                    ["Lieu principal", f.lieuPrincipal],
                    ["Contact d'urgence", f.contactUrgence],
                    ["Transport", f.transport],
                    ["Restauration", f.restauration],
                    ["Hébergement", f.hebergement],
                    ["Consignes", f.consignes],
                  ] as const
                )
                  .filter(([, v]) => v)
                  .map(([libelle, valeur]) => (
                    <div key={libelle}>
                      <dt className="text-xs font-medium uppercase tracking-wide text-nuit-500">
                        {libelle}
                      </dt>
                      <dd className="mt-0.5 whitespace-pre-wrap text-sm text-nuit-700">
                        {valeur}
                      </dd>
                    </div>
                  ))}
              </dl>
            </div>
          ))
        )}

        {ouvert && modifiable && (
          <form
            action={action}
            className="space-y-4 rounded-[--radius-control] border border-border-subtle bg-surface-muted p-4"
          >
            <input type="hidden" name="dossierId" value={dossierId} />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <ChampTexte id="jour" label="Jour" type="date" obligatoire />
              <ChampTexte id="heureAppel" label="Heure d'appel" type="time" />
              <ChampTexte id="heureFin" label="Fin prévue" type="time" />
              <ChampTexte id="meteo" label="Météo attendue" />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <ChampTexte id="lieuPrincipal" label="Lieu principal" />
              <ChampTexte
                id="contactUrgence"
                label="Contact d'urgence"
                placeholder="Nom et numéro"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <ChampZone id="transport" label="Transport" rows={2} />
              <ChampZone id="restauration" label="Restauration" rows={2} />
              <ChampZone id="hebergement" label="Hébergement" rows={2} />
            </div>

            <ChampZone id="consignes" label="Consignes" rows={2} />

            {etat.erreur && (
              <p role="alert" className="text-sm text-alerte-500">
                {etat.erreur}
              </p>
            )}

            <div className="flex justify-end">
              <Button type="submit" enCours={enCours}>
                Enregistrer la feuille
              </Button>
            </div>
          </form>
        )}
      </CardBody>
    </Card>
  );
}
