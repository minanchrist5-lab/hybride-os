"use client";

import { useActionState } from "react";
import { MessagesSquare, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ChampZone } from "@/components/ui/champ";
import { EtatVide } from "@/components/ui/states";
import { ajouterCommentaire, type EtatFormulaire } from "../actions";

/**
 * Discussion interne sur un livrable.
 *
 * Volontairement séparée des points de correction : un commentaire échange
 * un avis, un point de correction demande une action et se coche. Les
 * mélanger fait perdre les seconds dans les premiers.
 */
export function Discussion({
  deliverableId,
  commentaires,
  membres,
}: {
  deliverableId: string;
  commentaires: { id: string; body: string; auteur: string; date: string }[];
  membres: { name: string; email: string }[];
}) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    ajouterCommentaire,
    {},
  );

  return (
    <Card>
      <CardHeader
        titre="Discussion interne"
        sousTitre="Citez quelqu'un avec son adresse précédée d'un @ pour le notifier"
      />
      <CardBody className="space-y-4">
        {commentaires.length === 0 ? (
          <EtatVide
            icone={<MessagesSquare className="size-5" />}
            titre="Aucun commentaire"
            message="Ouvrez la discussion sur ce livrable."
          />
        ) : (
          <ul className="space-y-3">
            {commentaires.map((commentaire) => (
              <li key={commentaire.id}>
                <div className="flex items-baseline gap-2">
                  <p className="text-sm font-medium text-nuit-900">
                    {commentaire.auteur}
                  </p>
                  <p className="text-xs text-nuit-500">{commentaire.date}</p>
                </div>
                <p className="mt-0.5 whitespace-pre-wrap text-sm text-nuit-700">
                  {commentaire.body}
                </p>
              </li>
            ))}
          </ul>
        )}

        <form action={action} className="space-y-3">
          <input type="hidden" name="deliverableId" value={deliverableId} />
          <ChampZone
            id="body"
            label="Votre commentaire"
            rows={3}
            placeholder="Ex. : @presley@lagencex.com peux-tu regarder le cadrage ?"
          />
          {etat.erreur && (
            <p role="alert" className="text-sm text-alerte-500">
              {etat.erreur}
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-nuit-500">
              {membres.length} personne{membres.length > 1 ? "s" : ""} citable
              {membres.length > 1 ? "s" : ""}
            </p>
            <Button type="submit" enCours={enCours}>
              <Send className="size-4" aria-hidden />
              Commenter
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
