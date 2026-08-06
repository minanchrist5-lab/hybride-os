"use client";

import { Check } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { STATUTS_CASTING } from "@/lib/production";
import {
  ajouterCasting,
  ajouterLieu,
  ajouterMateriel,
  ajouterMembreEquipe,
  ajouterAutorisation,
  basculerAutorisationLieu,
  basculerAutorisationSignee,
  basculerMaterielConfirme,
  changerStatutCasting,
} from "../actions";

/**
 * Logistique de tournage : casting, lieux, équipe, matériel, autorisations.
 *
 * Les autorisations sont volontairement mises au même niveau que le reste :
 * un tournage sans droit à l'image signé est un tournage inutilisable, et
 * cela ne doit pas se découvrir au montage.
 */
export function Logistique({
  dossierId,
  castings,
  lieux,
  equipe,
  materiel,
  releases,
  modifiable,
}: {
  dossierId: string;
  castings: { id: string; nom: string; role: string | null; statut: string; contact: string | null }[];
  lieux: { id: string; nom: string; adresse: string | null; autorisationRequise: boolean; autorisationObtenue: boolean }[];
  equipe: { id: string; nom: string; poste: string; contact: string | null }[];
  materiel: { id: string; libelle: string; quantite: number; fournisseur: string | null; confirme: boolean }[];
  releases: { id: string; sujet: string; type: string; signe: boolean }[];
  modifiable: boolean;
}) {
  const champ =
    "h-9 rounded-[--radius-control] border border-border-strong bg-surface px-2.5 text-sm text-nuit-900 outline-none placeholder:text-nuit-400 focus:border-action-500";
  const bouton =
    "h-9 rounded-[--radius-control] bg-panneau px-3 text-sm font-medium text-white hover:bg-panneau-clair";

  const autorisationsManquantes =
    lieux.filter((l) => l.autorisationRequise && !l.autorisationObtenue).length +
    releases.filter((r) => !r.signe).length;

  return (
    <Card>
      <CardHeader
        titre="Logistique"
        sousTitre={
          autorisationsManquantes > 0
            ? `${autorisationsManquantes} autorisation${autorisationsManquantes > 1 ? "s" : ""} manquante${autorisationsManquantes > 1 ? "s" : ""}`
            : "Casting, lieux, équipe, matériel et autorisations"
        }
      />
      <CardBody className="grid gap-6 lg:grid-cols-2">
        {/* Casting ------------------------------------------------------ */}
        <section>
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-nuit-500">
            Casting
          </h3>
          <ul className="mb-2 space-y-1">
            {castings.length === 0 && (
              <li className="text-sm text-nuit-400">Aucun candidat.</li>
            )}
            {castings.map((c) => (
              <li key={c.id} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate text-nuit-800">
                  {c.nom}
                  {c.role && (
                    <span className="ml-1 text-xs text-nuit-500">{c.role}</span>
                  )}
                </span>
                {modifiable ? (
                  <form action={changerStatutCasting}>
                    <input type="hidden" name="id" value={c.id} />
                    <select
                      name="statut"
                      defaultValue={c.statut}
                      onChange={(e) => e.currentTarget.form?.requestSubmit()}
                      className="rounded border border-border-subtle bg-surface px-1.5 py-1 text-xs text-nuit-700"
                    >
                      {Object.entries(STATUTS_CASTING).map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </form>
                ) : (
                  <Badge>{STATUTS_CASTING[c.statut] ?? c.statut}</Badge>
                )}
              </li>
            ))}
          </ul>
          {modifiable && (
            <form action={ajouterCasting} className="flex flex-wrap gap-2">
              <input type="hidden" name="dossierId" value={dossierId} />
              <input name="nom" placeholder="Nom" required className={`${champ} min-w-0 flex-1`} />
              <input name="role" placeholder="Rôle" className={`${champ} w-24`} />
              <button type="submit" className={bouton}>Ajouter</button>
            </form>
          )}
        </section>

        {/* Lieux -------------------------------------------------------- */}
        <section>
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-nuit-500">
            Lieux
          </h3>
          <ul className="mb-2 space-y-1">
            {lieux.length === 0 && (
              <li className="text-sm text-nuit-400">Aucun lieu.</li>
            )}
            {lieux.map((l) => (
              <li key={l.id} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate text-nuit-800">
                  {l.nom}
                  {l.adresse && (
                    <span className="ml-1 text-xs text-nuit-500">{l.adresse}</span>
                  )}
                </span>
                {l.autorisationRequise &&
                  (modifiable ? (
                    <form action={basculerAutorisationLieu}>
                      <input type="hidden" name="id" value={l.id} />
                      <button
                        type="submit"
                        className={
                          l.autorisationObtenue
                            ? "rounded bg-succes-50 px-2 py-0.5 text-xs font-medium text-succes-700"
                            : "rounded bg-alerte-50 px-2 py-0.5 text-xs font-medium text-alerte-700"
                        }
                      >
                        {l.autorisationObtenue ? "Autorisé" : "À autoriser"}
                      </button>
                    </form>
                  ) : (
                    <Badge ton={l.autorisationObtenue ? "succes" : "alerte"}>
                      {l.autorisationObtenue ? "Autorisé" : "À autoriser"}
                    </Badge>
                  ))}
              </li>
            ))}
          </ul>
          {modifiable && (
            <form action={ajouterLieu} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="dossierId" value={dossierId} />
              <input name="nom" placeholder="Lieu" required className={`${champ} min-w-0 flex-1`} />
              <label className="flex items-center gap-1.5 text-xs text-nuit-600">
                <input type="checkbox" name="autorisationRequise" />
                Autorisation
              </label>
              <button type="submit" className={bouton}>Ajouter</button>
            </form>
          )}
        </section>

        {/* Équipe ------------------------------------------------------- */}
        <section>
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-nuit-500">
            Équipe technique
          </h3>
          <ul className="mb-2 space-y-1">
            {equipe.length === 0 && (
              <li className="text-sm text-nuit-400">Aucun membre.</li>
            )}
            {equipe.map((m) => (
              <li key={m.id} className="text-sm text-nuit-800">
                <span className="text-xs uppercase tracking-wide text-nuit-500">
                  {m.poste}
                </span>{" "}
                — {m.nom}
              </li>
            ))}
          </ul>
          {modifiable && (
            <form action={ajouterMembreEquipe} className="flex flex-wrap gap-2">
              <input type="hidden" name="dossierId" value={dossierId} />
              <input name="poste" placeholder="Poste" required className={`${champ} w-28`} />
              <input name="nom" placeholder="Nom" required className={`${champ} min-w-0 flex-1`} />
              <button type="submit" className={bouton}>Ajouter</button>
            </form>
          )}
        </section>

        {/* Matériel ----------------------------------------------------- */}
        <section>
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-nuit-500">
            Matériel
          </h3>
          <ul className="mb-2 space-y-1">
            {materiel.length === 0 && (
              <li className="text-sm text-nuit-400">Aucun matériel.</li>
            )}
            {materiel.map((m) => (
              <li key={m.id} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate text-nuit-800">
                  {m.quantite} × {m.libelle}
                </span>
                {modifiable ? (
                  <form action={basculerMaterielConfirme}>
                    <input type="hidden" name="id" value={m.id} />
                    <button
                      type="submit"
                      className={
                        m.confirme
                          ? "rounded bg-succes-50 px-2 py-0.5 text-xs font-medium text-succes-700"
                          : "rounded bg-surface-sunken px-2 py-0.5 text-xs text-nuit-600"
                      }
                    >
                      {m.confirme ? "Confirmé" : "À confirmer"}
                    </button>
                  </form>
                ) : (
                  <Badge ton={m.confirme ? "succes" : "neutre"}>
                    {m.confirme ? "Confirmé" : "À confirmer"}
                  </Badge>
                )}
              </li>
            ))}
          </ul>
          {modifiable && (
            <form action={ajouterMateriel} className="flex flex-wrap gap-2">
              <input type="hidden" name="dossierId" value={dossierId} />
              <input name="quantite" type="number" min="1" defaultValue="1" className={`${champ} w-16`} />
              <input name="libelle" placeholder="Matériel" required className={`${champ} min-w-0 flex-1`} />
              <button type="submit" className={bouton}>Ajouter</button>
            </form>
          )}
        </section>

        {/* Droits à l'image --------------------------------------------- */}
        <section className="lg:col-span-2">
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-nuit-500">
            Autorisations et droits à l&apos;image
          </h3>
          <ul className="mb-2 space-y-1">
            {releases.length === 0 && (
              <li className="text-sm text-nuit-400">
                Aucune autorisation enregistrée.
              </li>
            )}
            {releases.map((r) => (
              <li key={r.id} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate text-nuit-800">
                  {r.sujet}
                  <span className="ml-1 text-xs text-nuit-500">{r.type}</span>
                </span>
                {modifiable ? (
                  <form action={basculerAutorisationSignee}>
                    <input type="hidden" name="id" value={r.id} />
                    <button
                      type="submit"
                      className={
                        r.signe
                          ? "inline-flex items-center gap-1 rounded bg-succes-50 px-2 py-0.5 text-xs font-medium text-succes-700"
                          : "rounded bg-alerte-50 px-2 py-0.5 text-xs font-medium text-alerte-700"
                      }
                    >
                      {r.signe && <Check className="size-3" aria-hidden />}
                      {r.signe ? "Signée" : "Non signée"}
                    </button>
                  </form>
                ) : (
                  <Badge ton={r.signe ? "succes" : "alerte"}>
                    {r.signe ? "Signée" : "Non signée"}
                  </Badge>
                )}
              </li>
            ))}
          </ul>
          {modifiable && (
            <form action={ajouterAutorisation} className="flex flex-wrap gap-2">
              <input type="hidden" name="dossierId" value={dossierId} />
              <input name="sujet" placeholder="Personne ou lieu concerné" required className={`${champ} min-w-0 flex-1`} />
              <select name="type" className={`${champ} w-32`}>
                <option value="PERSONNE">Personne</option>
                <option value="LIEU">Lieu</option>
                <option value="MARQUE">Marque tierce</option>
              </select>
              <button type="submit" className={bouton}>Ajouter</button>
            </form>
          )}
        </section>
      </CardBody>
    </Card>
  );
}
