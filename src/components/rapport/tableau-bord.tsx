import type { Chiffres, ChiffresPlateforme } from "@/lib/rapport/agregation";
import { PLATEFORME } from "@/lib/libelles";

/**
 * Tableau de bord d'un bilan mensuel.
 *
 * Trois formes, chacune choisie pour le travail qu'elle fait :
 *
 *  - **Chiffres clés** en grand : ce sont des grandeurs uniques, pas des
 *    séries. Un graphique pour une valeur seule n'apporte rien.
 *  - **Barres horizontales** pour la répartition par plateforme : une seule
 *    mesure comparée entre catégories. Toutes les barres portent la même
 *    teinte — la longueur dit déjà la grandeur, colorer chaque plateforme
 *    encoderait deux fois la même chose et rendrait le tout illisible aux
 *    daltoniens sans rien gagner.
 *  - **Tableau** pour les publications : deux mesures et une identité
 *    textuelle se lisent mieux alignées qu'en nuage de points.
 *
 * Les valeurs restent en encre neutre. La couleur d'accent ne sert qu'aux
 * marques de données, jamais au texte qui les nomme.
 */

function fr(n: number): string {
  return n.toLocaleString("fr-FR");
}

function pourcent(centiemes: number): string {
  return `${(centiemes / 100).toFixed(2).replace(".", ",")} %`;
}

function ChiffreCle({
  libelle,
  valeur,
  precision,
}: {
  libelle: string;
  valeur: string;
  precision?: string;
}) {
  return (
    <div className="rounded-[--radius-control] border border-border-subtle bg-surface p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-nuit-500">
        {libelle}
      </p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-nuit-900">
        {valeur}
      </p>
      {precision && <p className="mt-0.5 text-xs text-nuit-400">{precision}</p>}
    </div>
  );
}

function CartePlateforme({ ligne }: { ligne: ChiffresPlateforme }) {
  const incomplet = ligne.mesurees < ligne.publications;
  return (
    <div className="rounded-[--radius-control] border border-border-subtle bg-surface p-3">
      <div className="flex items-center gap-2">
        {/* Pastille d'identité : la couleur nomme la plateforme, le texte
            reste en encre neutre. */}
        <span
          className="size-2 shrink-0 rounded-full bg-action-500"
          aria-hidden
        />
        <p className="truncate text-sm font-medium text-nuit-900">
          {PLATEFORME[ligne.plateforme] ?? ligne.plateforme}
        </p>
      </div>

      <p className="mt-2 text-xl font-semibold tabular-nums text-nuit-900">
        {fr(ligne.portee)}
      </p>
      <p className="text-xs text-nuit-500">de portée</p>

      <dl className="mt-2 space-y-0.5 text-xs text-nuit-600">
        <div className="flex justify-between gap-2">
          <dt>Publications</dt>
          <dd className="tabular-nums">
            {ligne.publications}
            {incomplet && (
              <span className="text-attention-700">
                {" "}
                ({ligne.mesurees} mesurée{ligne.mesurees > 1 ? "s" : ""})
              </span>
            )}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>Engagement</dt>
          <dd className="tabular-nums">{pourcent(ligne.tauxEngagementCentiemes)}</dd>
        </div>
        {ligne.sponsorisees > 0 && (
          <div className="flex justify-between gap-2">
            <dt>Sponsorisées</dt>
            <dd className="tabular-nums">{ligne.sponsorisees}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

/**
 * Barres de répartition.
 *
 * Une seule série, donc pas de légende : le titre suffit à dire ce qu'on
 * lit. Valeurs affichées en bout de barre plutôt que sur un axe — cinq
 * lignes ne justifient pas une grille.
 */
function Repartition({
  titre,
  lignes,
}: {
  titre: string;
  lignes: { libelle: string; valeur: number; detail?: string }[];
}) {
  const max = Math.max(...lignes.map((l) => l.valeur), 1);

  return (
    <div>
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-nuit-500">
        {titre}
      </p>
      <ul className="space-y-2">
        {lignes.map((l) => (
          <li key={l.libelle}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="truncate text-sm text-nuit-800">{l.libelle}</span>
              <span className="shrink-0 text-sm tabular-nums text-nuit-700">
                {fr(l.valeur)}
                {l.detail && (
                  <span className="ml-1.5 text-xs text-nuit-400">{l.detail}</span>
                )}
              </span>
            </div>
            {/* Piste creuse + marque arrondie à l'extrémité libre, ancrée à
                gauche : la barre part toujours de la même ligne de base. */}
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-surface-sunken">
              <div
                className="h-full rounded-r-full bg-action-500"
                style={{ width: `${Math.max((l.valeur / max) * 100, l.valeur > 0 ? 2 : 0)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TableauBord({ chiffres }: { chiffres: Chiffres }) {
  const c = chiffres;

  return (
    <div className="space-y-5">
      {c.lacunes.length > 0 && (
        <div className="rounded-[--radius-control] border border-attention-500/40 bg-attention-50 p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-attention-700">
            Ce que ce bilan ne couvre pas
          </p>
          <ul className="mt-1 space-y-0.5">
            {c.lacunes.map((l) => (
              <li key={l} className="text-sm text-nuit-800">
                {l}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ChiffreCle
          libelle="Portée"
          valeur={fr(c.portee)}
          precision={`sur ${c.mesurees} publication${c.mesurees > 1 ? "s" : ""} mesurée${c.mesurees > 1 ? "s" : ""}`}
        />
        <ChiffreCle libelle="Impressions" valeur={fr(c.impressions)} />
        <ChiffreCle
          libelle="Engagements"
          valeur={fr(c.engagements)}
          precision={`${pourcent(c.tauxEngagementCentiemes)} de la portée`}
        />
        <ChiffreCle
          libelle="Clics"
          valeur={fr(c.clics)}
          precision={
            c.sponsorisees > 0
              ? `${c.sponsorisees} sponsorisée${c.sponsorisees > 1 ? "s" : ""} · ${fr(c.budgetDepense)} XOF`
              : undefined
          }
        />
      </div>

      {c.parPlateforme.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-nuit-500">
            Par plateforme
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {c.parPlateforme.map((l) => (
              <CartePlateforme key={l.plateforme} ligne={l} />
            ))}
          </div>
        </div>
      )}

      {c.parPlateforme.length > 1 && (
        <Repartition
          titre="Répartition de la portée"
          lignes={c.parPlateforme.map((l) => ({
            libelle: PLATEFORME[l.plateforme] ?? l.plateforme,
            valeur: l.portee,
            detail:
              c.portee > 0
                ? `${Math.round((l.portee / c.portee) * 100)} %`
                : undefined,
          }))}
        />
      )}

      {c.meilleures.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-nuit-500">
            Publications les plus engageantes
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border-subtle text-left">
                  <th className="pb-2 pr-3 font-medium text-nuit-500">
                    Publication
                  </th>
                  <th className="pb-2 pr-3 font-medium text-nuit-500">
                    Plateforme
                  </th>
                  <th className="pb-2 pr-3 text-right font-medium text-nuit-500">
                    Portée
                  </th>
                  <th className="pb-2 text-right font-medium text-nuit-500">
                    Engagements
                  </th>
                </tr>
              </thead>
              <tbody>
                {c.meilleures.map((m, i) => (
                  <tr key={i} className="border-b border-border-subtle last:border-0">
                    <td className="py-2 pr-3 text-nuit-900">
                      {m.url ? (
                        <a
                          href={m.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-action-500 hover:underline"
                        >
                          {m.titre}
                        </a>
                      ) : (
                        m.titre
                      )}
                      {m.date && (
                        <span className="ml-1.5 text-xs text-nuit-400">
                          {m.date}
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-nuit-600">
                      {PLATEFORME[m.plateforme] ?? m.plateforme}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums text-nuit-700">
                      {fr(m.portee)}
                    </td>
                    <td className="py-2 text-right tabular-nums text-nuit-900">
                      {fr(m.engagements)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
