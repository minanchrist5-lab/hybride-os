"use client";

import { useActionState } from "react";
import { FileText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { genererDossier, type EtatFormulaire } from "../actions";

/**
 * Le dossier rédigé.
 *
 * Une seule liste de séquences, présentée comme un tableau : temps, image,
 * voix off, mouvement. C'est la forme sous laquelle un prestataire peut
 * travailler directement, et elle évite qu'un arc narratif, un script et un
 * storyboard tenus séparément finissent par se contredire.
 */

export type ContenuDossier = {
  cadrage?: {
    objectif?: string;
    cible?: string;
    format?: string;
    pointsAValider?: string[];
  };
  vision?: { visionClient?: string; bigIdea?: string; justification?: string };
  messagesCles?: { titre: string; description: string }[];
  rolesAValoriser?: { titre: string; description: string }[];
  sequences?: {
    numero: number;
    temps: string;
    titre: string;
    visuel: string;
    voixOff: string;
    mouvement: string;
  }[];
  logiqueNarrative?: string;
  directionArtistique?: {
    styleGraphique?: string;
    langageAnimation?: string;
    sonRythme?: string;
    palette?: { nom: string; hex: string }[];
  };
  specifications?: {
    duree?: string;
    formatsSortie?: string[];
    langue?: string;
    sousTitres?: string;
    musique?: string;
    livrables?: string[];
  };
  planning?: { periode: string; jalon: string }[];
};

export function Dossier({
  id,
  contenu,
  modele,
  peutEcrire,
}: {
  id: string;
  contenu: ContenuDossier | null;
  modele: string | null;
  peutEcrire: boolean;
}) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    genererDossier,
    {},
  );

  if (!contenu) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-nuit-500">
          Ce dossier n&apos;a pas encore de contenu rédigé. L&apos;assistant
          peut en proposer une première version à partir du projet et de la
          marque — vous la reprenez ensuite.
        </p>
        {peutEcrire && (
          <form action={action} className="space-y-2">
            <input type="hidden" name="id" value={id} />
            <textarea
              name="consignes"
              rows={2}
              placeholder="Consignes : durée visée, ton, contraintes de diffusion…"
              className="w-full rounded-control border border-border-strong bg-surface px-3 py-2 text-sm text-nuit-900 outline-none placeholder:text-nuit-400 focus:border-action-500"
            />
            <Button type="submit" enCours={enCours}>
              <FileText /> Rédiger le dossier
            </Button>
            {etat.erreur && (
              <p role="alert" className="text-sm text-alerte-500">
                {etat.erreur}
              </p>
            )}
          </form>
        )}
      </div>
    );
  }

  const c = contenu;

  return (
    <div className="space-y-6">
      {modele && (
        <p className="inline-flex items-center gap-1 text-xs text-nuit-400">
          <Sparkles className="size-3.5" aria-hidden />
          Première version proposée par {modele} — à reprendre.
        </p>
      )}

      {c.cadrage && (
        <Bloc titre="Cadrage">
          <div className="grid gap-3 sm:grid-cols-3">
            <Champ libelle="Objectif" valeur={c.cadrage.objectif} />
            <Champ libelle="Cible" valeur={c.cadrage.cible} />
            <Champ libelle="Format" valeur={c.cadrage.format} />
          </div>
          {c.cadrage.pointsAValider && c.cadrage.pointsAValider.length > 0 && (
            <div className="mt-3 rounded-control border border-attention-500/30 bg-attention-50 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-attention-700">
                À valider avec le client
              </p>
              <ul className="mt-1 space-y-0.5">
                {c.cadrage.pointsAValider.map((x, i) => (
                  <li key={i} className="text-sm text-nuit-800">
                    — {x}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Bloc>
      )}

      {c.vision?.bigIdea && (
        <Bloc titre="Vision">
          {c.vision.visionClient && (
            <p className="text-sm italic text-nuit-600">
              « {c.vision.visionClient} »
            </p>
          )}
          <p className="mt-2 text-lg font-semibold leading-snug text-nuit-900">
            {c.vision.bigIdea}
          </p>
          {c.vision.justification && (
            <p className="mt-2 text-sm leading-relaxed text-nuit-600">
              {c.vision.justification}
            </p>
          )}
        </Bloc>
      )}

      {c.messagesCles && c.messagesCles.length > 0 && (
        <Bloc titre="Messages clés">
          <div className="grid gap-3 sm:grid-cols-3">
            {c.messagesCles.map((m, i) => (
              <div key={i}>
                <p className="text-sm font-medium text-nuit-900">{m.titre}</p>
                <p className="mt-1 text-sm leading-relaxed text-nuit-600">
                  {m.description}
                </p>
              </div>
            ))}
          </div>
        </Bloc>
      )}

      {c.rolesAValoriser && c.rolesAValoriser.length > 0 && (
        <Bloc titre="Rôles à valoriser">
          <div className="grid gap-3 sm:grid-cols-2">
            {c.rolesAValoriser.map((r, i) => (
              <div key={i}>
                <p className="text-sm font-medium text-nuit-900">{r.titre}</p>
                <p className="mt-1 text-sm leading-relaxed text-nuit-600">
                  {r.description}
                </p>
              </div>
            ))}
          </div>
        </Bloc>
      )}

      {c.sequences && c.sequences.length > 0 && (
        <Bloc titre="Découpage" sousTitre={c.logiqueNarrative}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border-subtle text-left align-bottom">
                  <th className="pb-2 pr-3 text-xs font-medium text-nuit-500">Séq.</th>
                  <th className="pb-2 pr-3 text-xs font-medium text-nuit-500">Temps</th>
                  <th className="pb-2 pr-3 text-xs font-medium text-nuit-500">Visuel</th>
                  <th className="pb-2 pr-3 text-xs font-medium text-nuit-500">Voix off</th>
                  <th className="pb-2 text-xs font-medium text-nuit-500">Mouvement</th>
                </tr>
              </thead>
              <tbody>
                {c.sequences.map((s) => (
                  <tr
                    key={s.numero}
                    className="border-b border-border-subtle align-top last:border-0"
                  >
                    <td className="py-2.5 pr-3 tabular-nums text-nuit-500">
                      {String(s.numero).padStart(2, "0")}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 tabular-nums text-nuit-700">
                      {s.temps}
                    </td>
                    <td className="py-2.5 pr-3 text-nuit-800">
                      <span className="block font-medium text-nuit-900">
                        {s.titre}
                      </span>
                      {s.visuel}
                    </td>
                    <td className="py-2.5 pr-3 leading-relaxed text-nuit-800">
                      {s.voixOff}
                    </td>
                    <td className="py-2.5 text-nuit-500">{s.mouvement}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Bloc>
      )}

      {c.directionArtistique && (
        <Bloc titre="Direction artistique">
          <div className="grid gap-3 sm:grid-cols-3">
            <Champ libelle="Style graphique" valeur={c.directionArtistique.styleGraphique} />
            <Champ libelle="Langage d'animation" valeur={c.directionArtistique.langageAnimation} />
            <Champ libelle="Son et rythme" valeur={c.directionArtistique.sonRythme} />
          </div>
          {c.directionArtistique.palette &&
            c.directionArtistique.palette.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {c.directionArtistique.palette.map((p, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-2 rounded-control border border-border-subtle px-2 py-1 text-xs text-nuit-700"
                  >
                    <span
                      aria-hidden
                      className="size-4 rounded border border-white/20"
                      style={{ backgroundColor: p.hex || "transparent" }}
                    />
                    {p.nom}
                    {p.hex && (
                      <span className="font-mono text-[11px] text-nuit-400">
                        {p.hex}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            )}
        </Bloc>
      )}

      {c.specifications && (
        <Bloc titre="Spécifications">
          <dl className="grid gap-2 sm:grid-cols-2">
            <Ligne libelle="Durée" valeur={c.specifications.duree} />
            <Ligne
              libelle="Formats de sortie"
              valeur={c.specifications.formatsSortie?.join(" · ")}
            />
            <Ligne libelle="Langue" valeur={c.specifications.langue} />
            <Ligne libelle="Sous-titres" valeur={c.specifications.sousTitres} />
            <Ligne libelle="Musique" valeur={c.specifications.musique} />
            <Ligne
              libelle="Livrables"
              valeur={c.specifications.livrables?.join(" · ")}
            />
          </dl>
        </Bloc>
      )}

      {c.planning && c.planning.length > 0 && (
        <Bloc titre="Planning">
          <ol className="space-y-1.5">
            {c.planning.map((p, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-2 text-sm">
                <Badge>{p.periode}</Badge>
                <span className="text-nuit-800">{p.jalon}</span>
              </li>
            ))}
          </ol>
        </Bloc>
      )}

      {peutEcrire && (
        <form action={action} className="border-t border-border-subtle pt-4">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="remplacer" value="1" />
          <Button type="submit" variante="contour" enCours={enCours}>
            <FileText /> Réécrire entièrement le dossier
          </Button>
          <p className="mt-1.5 text-xs text-nuit-400">
            La version actuelle sera perdue.
          </p>
          {etat.erreur && (
            <p role="alert" className="mt-2 text-sm text-alerte-500">
              {etat.erreur}
            </p>
          )}
        </form>
      )}
    </div>
  );
}

function Bloc({
  titre,
  sousTitre,
  children,
}: {
  titre: string;
  sousTitre?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-nuit-500">
        {titre}
      </h3>
      {sousTitre && (
        <p className="mb-2 mt-0.5 text-sm text-nuit-500">{sousTitre}</p>
      )}
      <div className="mt-2">{children}</div>
    </section>
  );
}

function Champ({ libelle, valeur }: { libelle: string; valeur?: string }) {
  if (!valeur) return null;
  return (
    <div>
      <p className="text-xs font-medium text-nuit-500">{libelle}</p>
      <p className="mt-0.5 text-sm leading-relaxed text-nuit-800">{valeur}</p>
    </div>
  );
}

function Ligne({ libelle, valeur }: { libelle: string; valeur?: string }) {
  if (!valeur) return null;
  return (
    <div className="flex flex-wrap items-baseline gap-2 border-b border-border-subtle pb-1.5 last:border-0">
      <dt className="text-xs font-medium text-nuit-500">{libelle}</dt>
      <dd className="text-sm text-nuit-800">{valeur}</dd>
    </div>
  );
}
