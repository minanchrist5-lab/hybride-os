"use client";

import { useActionState, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { enregistrerRubrique, type EtatFormulaire } from "../../actions";

/**
 * Une rubrique de note d'intention.
 *
 * Chaque rubrique s'enregistre seule : une note de treize rubriques ne doit
 * pas obliger à tout resoumettre pour corriger une phrase, et un travail en
 * cours ne doit pas être perdu si l'on quitte l'écran.
 */
export function Rubrique({
  noteId,
  clef,
  libelle,
  aide,
  contenu,
  origine,
  modifiable,
}: {
  noteId: string;
  clef: string;
  libelle: string;
  aide: string;
  contenu: string;
  origine: string;
  modifiable: boolean;
}) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    enregistrerRubrique,
    {},
  );
  const [texte, setTexte] = useState(contenu);
  const modifie = texte !== contenu;
  const remplie = texte.trim().length >= 20;

  return (
    <Card>
      <CardHeader
        titre={libelle}
        sousTitre={aide}
        action={
          <div className="flex items-center gap-2">
            {origine === "IA" && <Badge ton="attention">Proposé par l&apos;IA</Badge>}
            {remplie ? (
              <Badge ton="succes">
                <Check className="size-3" aria-hidden />
                Remplie
              </Badge>
            ) : (
              <Badge>À rédiger</Badge>
            )}
          </div>
        }
      />
      <CardBody>
        {modifiable ? (
          <form action={action} className="space-y-3">
            <input type="hidden" name="noteId" value={noteId} />
            <input type="hidden" name="rubrique" value={clef} />
            <textarea
              name="contenu"
              rows={4}
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
              className="w-full rounded-[--radius-control] border border-border-strong bg-surface px-3 py-2 text-sm text-nuit-900 outline-none placeholder:text-nuit-400 focus:border-action-500"
              placeholder={aide}
            />
            <div className="flex items-center gap-3">
              <Button
                type="submit"
                taille="sm"
                variante={modifie ? "principal" : "contour"}
                enCours={enCours}
                disabled={!modifie}
              >
                {modifie ? "Enregistrer" : "À jour"}
              </Button>
              {etat.erreur && (
                <span role="alert" className="text-sm text-alerte-500">
                  {etat.erreur}
                </span>
              )}
              {etat.message && !modifie && (
                <span className="text-sm text-succes-700">{etat.message}</span>
              )}
            </div>
          </form>
        ) : texte ? (
          <p className="whitespace-pre-wrap text-sm text-nuit-700">{texte}</p>
        ) : (
          <p className="text-sm text-nuit-400">Non renseigné.</p>
        )}
      </CardBody>
    </Card>
  );
}
