"use client";

import { useActionState, useState } from "react";
import { Check, MessageSquarePlus, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ChampSelect, ChampTexte, ChampZone } from "@/components/ui/champ";
import { Badge } from "@/components/ui/badge";
import {
  ajouterRetour,
  basculerRetour,
  deciderValidation,
  soumettreValidation,
  type EtatFormulaire,
} from "../actions";

type Retour = {
  id: string;
  body: string;
  isResolved: boolean;
  auteur: string;
};

type EnAttente = {
  id: string;
  level: string;
  round: number;
  dueAt: string | null;
  feedback: Retour[];
};

/**
 * Circuit de validation d'un livrable.
 *
 * L'écran ne propose que ce qui est réellement possible à cet instant :
 * soumettre au client n'apparaît qu'une fois la validation interne obtenue,
 * et la règle est aussi appliquée côté serveur.
 */
export function CircuitValidation({
  deliverableId,
  enAttente,
  approuveInterne,
  membres,
  peutSoumettre,
  peutDecider,
  peutPartager,
}: {
  deliverableId: string;
  enAttente: EnAttente | null;
  approuveInterne: boolean;
  membres: { id: string; name: string }[];
  peutSoumettre: boolean;
  peutDecider: boolean;
  peutPartager: boolean;
}) {
  const [etatSoumission, actionSoumettre, soumissionEnCours] = useActionState<
    EtatFormulaire,
    FormData
  >(soumettreValidation, {});
  const [etatDecision, actionDecider, decisionEnCours] = useActionState<
    EtatFormulaire,
    FormData
  >(deciderValidation, {});
  const [etatRetour, actionRetour, retourEnCours] = useActionState<
    EtatFormulaire,
    FormData
  >(ajouterRetour, {});

  const [niveau, setNiveau] = useState<"INTERNE" | "CLIENT">(
    approuveInterne ? "CLIENT" : "INTERNE",
  );

  // ------------------------------------------------------------------ attente
  if (enAttente) {
    const nonTraites = enAttente.feedback.filter((f) => !f.isResolved).length;

    return (
      <Card>
        <CardHeader
          titre={`Validation ${enAttente.level === "INTERNE" ? "interne" : "client"} en attente`}
          sousTitre={`Tour ${enAttente.round}${enAttente.dueAt ? ` · attendue pour le ${new Date(enAttente.dueAt).toLocaleDateString("fr-FR")}` : ""}`}
        />
        <CardBody className="space-y-4">
          {/* Retours consolidés ---------------------------------------- */}
          {enAttente.feedback.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-medium text-nuit-900">
                Points de correction
                {nonTraites > 0 && (
                  <Badge ton="attention" className="ml-2">
                    {nonTraites} non traité{nonTraites > 1 ? "s" : ""}
                  </Badge>
                )}
              </p>
              <ul className="space-y-1.5">
                {enAttente.feedback.map((retour) => (
                  <li
                    key={retour.id}
                    className="flex items-start gap-2 rounded bg-surface-muted px-3 py-2"
                  >
                    <form action={basculerRetour} className="pt-0.5">
                      <input
                        type="hidden"
                        name="feedbackId"
                        value={retour.id}
                      />
                      <button
                        type="submit"
                        aria-label={
                          retour.isResolved
                            ? "Rouvrir ce point"
                            : "Marquer ce point comme traité"
                        }
                        className={
                          retour.isResolved
                            ? "flex size-4 items-center justify-center rounded border border-succes-500 bg-succes-500 text-white"
                            : "flex size-4 items-center justify-center rounded border border-border-strong bg-surface hover:border-nuit-500"
                        }
                      >
                        {retour.isResolved && (
                          <Check className="size-3" aria-hidden />
                        )}
                      </button>
                    </form>
                    <div className="min-w-0 flex-1">
                      <p
                        className={
                          retour.isResolved
                            ? "text-sm text-nuit-400 line-through"
                            : "text-sm text-nuit-800"
                        }
                      >
                        {retour.body}
                      </p>
                      <p className="text-xs text-nuit-500">{retour.auteur}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Ajout d'un point de correction ------------------------------ */}
          <form action={actionRetour} className="flex items-end gap-2">
            <input type="hidden" name="approvalId" value={enAttente.id} />
            <ChampTexte
              id="body"
              label="Ajouter un point de correction"
              placeholder="Ce qui doit changer"
              className="flex-1"
            />
            <Button
              type="submit"
              variante="contour"
              enCours={retourEnCours}
              aria-label="Ajouter le point"
            >
              <MessageSquarePlus className="size-4" aria-hidden />
            </Button>
          </form>
          {etatRetour.erreur && (
            <p role="alert" className="text-sm text-alerte-500">
              {etatRetour.erreur}
            </p>
          )}

          {/* Décision ---------------------------------------------------- */}
          {peutDecider ? (
            <form
              action={actionDecider}
              className="space-y-3 rounded-[--radius-control] border border-border-subtle bg-surface-muted p-4"
            >
              <input type="hidden" name="approvalId" value={enAttente.id} />
              <ChampZone
                id="note"
                label="Note de décision"
                rows={2}
                placeholder="Facultatif"
              />
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="submit"
                  name="decision"
                  value="CORRECTIONS_DEMANDEES"
                  variante="contour"
                  enCours={decisionEnCours}
                >
                  Demander des corrections
                </Button>
                <Button
                  type="submit"
                  name="decision"
                  value="REFUSE"
                  variante="danger"
                  enCours={decisionEnCours}
                >
                  <X className="size-4" aria-hidden />
                  Refuser
                </Button>
                <Button
                  type="submit"
                  name="decision"
                  value="APPROUVE"
                  enCours={decisionEnCours}
                >
                  <Check className="size-4" aria-hidden />
                  Approuver
                </Button>
              </div>
              {etatDecision.erreur && (
                <p role="alert" className="text-sm text-alerte-500">
                  {etatDecision.erreur}
                </p>
              )}
            </form>
          ) : (
            <p className="rounded bg-attention-50 px-3 py-2 text-sm text-attention-700">
              La décision revient au valideur désigné.
            </p>
          )}
        </CardBody>
      </Card>
    );
  }

  // --------------------------------------------------------------- soumission
  if (!peutSoumettre) return null;

  const clientPossible = approuveInterne && peutPartager;

  return (
    <Card>
      <CardHeader
        titre="Soumettre à validation"
        sousTitre={
          approuveInterne
            ? "Approuvé en interne — il peut partir chez le client"
            : "La validation interne précède toujours la validation client"
        }
      />
      <CardBody>
        <form action={actionSoumettre} className="space-y-4">
          <input type="hidden" name="deliverableId" value={deliverableId} />

          <div className="grid gap-4 sm:grid-cols-2">
            <ChampSelect
              id="niveau"
              label="Niveau"
              obligatoire
              value={niveau}
              onChange={(e) =>
                setNiveau(e.target.value as "INTERNE" | "CLIENT")
              }
            >
              <option value="INTERNE">Validation interne</option>
              {clientPossible && (
                <option value="CLIENT">Validation client</option>
              )}
            </ChampSelect>

            {niveau === "INTERNE" && (
              <ChampSelect id="approverId" label="Valideur">
                <option value="">— Non désigné —</option>
                {membres.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </ChampSelect>
            )}

            <ChampTexte
              id="dueAt"
              label="Réponse attendue pour le"
              type="date"
              className={niveau === "CLIENT" ? "sm:col-span-2" : undefined}
            />
          </div>

          {etatSoumission.erreur && (
            <p role="alert" className="text-sm text-alerte-500">
              {etatSoumission.erreur}
            </p>
          )}

          <div className="flex justify-end">
            <Button type="submit" enCours={soumissionEnCours}>
              <Send className="size-4" aria-hidden />
              Soumettre
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
