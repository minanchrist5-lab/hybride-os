"use client";

import { useActionState, useState } from "react";
import { Copy, Link2, Share2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChampSelect, ChampTexte } from "@/components/ui/champ";
import {
  creerLienPartage,
  revoquerLienPartage,
  type EtatPartage,
} from "../partage-actions";

export type LienExistant = {
  id: string;
  label: string | null;
  purpose: string;
  expiresAt: string;
  revoke: boolean;
  expire: boolean;
  protege: boolean;
  vues: number;
  derniereVue: string | null;
};

/**
 * Partage d'un livrable au client.
 *
 * L'URL complète n'est affichée qu'une seule fois, à la création : seul son
 * condensat est conservé en base. Un lien perdu se remplace, il ne se
 * retrouve pas.
 */
export function PartageClient({
  deliverableId,
  liens,
  peutPartager,
}: {
  deliverableId: string;
  liens: LienExistant[];
  peutPartager: boolean;
}) {
  const [etat, action, enCours] = useActionState<EtatPartage, FormData>(
    creerLienPartage,
    {},
  );
  const [ouvert, setOuvert] = useState(false);
  const [copie, setCopie] = useState(false);

  if (!peutPartager) return null;

  return (
    <Card>
      <CardHeader
        titre="Partage au client"
        sousTitre="Un lien qui expire, révocable, limité à ce livrable"
        action={
          <Button
            variante="contour"
            taille="sm"
            onClick={() => setOuvert((o) => !o)}
          >
            {ouvert ? "Fermer" : "Créer un lien"}
          </Button>
        }
      />
      <CardBody className="space-y-4">
        {/* Lien fraîchement créé : seule occasion de le lire ------------- */}
        {etat.url && (
          <div className="rounded-[--radius-control] border border-succes-500/30 bg-succes-50 p-3">
            <p className="text-sm font-medium text-succes-700">
              Lien créé. Copiez-le maintenant : il ne sera plus affiché.
            </p>
            <div className="mt-2 flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded bg-surface px-2 py-1.5 font-mono text-xs text-nuit-800">
                {etat.url}
              </code>
              <Button
                variante="contour"
                taille="sm"
                onClick={async () => {
                  await navigator.clipboard.writeText(etat.url!);
                  setCopie(true);
                  setTimeout(() => setCopie(false), 2000);
                }}
              >
                <Copy className="size-4" aria-hidden />
                {copie ? "Copié" : "Copier"}
              </Button>
            </div>
          </div>
        )}

        {liens.length > 0 && (
          <ul className="divide-y divide-border-subtle">
            {liens.map((lien) => (
              <li
                key={lien.id}
                className="flex flex-wrap items-center gap-2 py-2.5"
              >
                <Link2 className="size-4 shrink-0 text-nuit-400" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-nuit-900">
                    {lien.label ?? "Lien de partage"}
                  </p>
                  <p className="text-xs text-nuit-500">
                    {lien.purpose === "VALIDATION"
                      ? "Validation"
                      : "Consultation"}
                    {" · expire le "}
                    {lien.expiresAt}
                    {lien.protege && " · protégé par un code"}
                    {lien.vues > 0
                      ? ` · ${lien.vues} ouverture${lien.vues > 1 ? "s" : ""}`
                      : " · jamais ouvert"}
                  </p>
                </div>
                {lien.revoke ? (
                  <Badge ton="neutre">Révoqué</Badge>
                ) : lien.expire ? (
                  <Badge ton="neutre">Expiré</Badge>
                ) : (
                  <>
                    <Badge ton="succes">Actif</Badge>
                    <form action={revoquerLienPartage}>
                      <input type="hidden" name="shareLinkId" value={lien.id} />
                      <input
                        type="hidden"
                        name="deliverableId"
                        value={deliverableId}
                      />
                      <button
                        type="submit"
                        aria-label="Révoquer ce lien"
                        className="rounded p-1.5 text-nuit-400 hover:bg-alerte-50 hover:text-alerte-700"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </form>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}

        {ouvert && (
          <form
            action={action}
            className="space-y-4 rounded-[--radius-control] border border-border-subtle bg-surface-muted p-4"
          >
            <input
              type="hidden"
              name="deliverableId"
              value={deliverableId}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <ChampSelect id="purpose" label="Usage" obligatoire>
                <option value="VALIDATION">
                  Validation — le client peut approuver
                </option>
                <option value="CONSULTATION">Consultation seule</option>
              </ChampSelect>

              <ChampTexte
                id="joursValidite"
                label="Valable (jours)"
                type="number"
                defaultValue="14"
                obligatoire
              />

              <ChampTexte
                id="label"
                label="Intitulé"
                placeholder="Ce que le client verra en titre"
              />

              <ChampTexte
                id="passcode"
                label="Code d'accès"
                aide="Facultatif. Communiquez-le par un autre canal que le lien."
              />
            </div>

            <label className="flex items-center gap-2 text-sm text-nuit-700">
              <input
                type="checkbox"
                name="allowDownload"
                defaultChecked
                className="size-4 rounded border-border-strong"
              />
              Autoriser le téléchargement
            </label>

            {etat.erreur && (
              <p role="alert" className="text-sm text-alerte-500">
                {etat.erreur}
              </p>
            )}

            <div className="flex justify-end">
              <Button type="submit" enCours={enCours}>
                <Share2 className="size-4" aria-hidden />
                Créer le lien
              </Button>
            </div>
          </form>
        )}
      </CardBody>
    </Card>
  );
}
