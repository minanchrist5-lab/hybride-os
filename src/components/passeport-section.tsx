import { Badge } from "@/components/ui/badge";

/**
 * Rendu générique d'une section de passeport.
 *
 * Le contenu est du JSON pour qu'enrichir une section ne demande pas de
 * migration. L'affichage s'adapte donc à la forme : listes en pastilles,
 * textes en paragraphes, objets en sous-blocs.
 */

function libelleChamp(clef: string) {
  // "expressionsInterdites" → "Expressions interdites"
  const espace = clef.replace(/([A-Z])/g, " $1").toLowerCase();
  return espace.charAt(0).toUpperCase() + espace.slice(1);
}

function Valeur({ valeur }: { valeur: unknown }) {
  if (valeur === null || valeur === undefined || valeur === "") {
    return <span className="text-sm text-nuit-400">Non renseigné</span>;
  }

  if (Array.isArray(valeur)) {
    if (valeur.length === 0) {
      return <span className="text-sm text-nuit-400">Non renseigné</span>;
    }
    return (
      <div className="flex flex-wrap gap-1.5">
        {valeur.map((element, index) => (
          <Badge key={index}>{String(element)}</Badge>
        ))}
      </div>
    );
  }

  if (typeof valeur === "object") {
    return (
      <div className="space-y-1">
        {Object.entries(valeur as Record<string, unknown>).map(([k, v]) => (
          <p key={k} className="text-sm text-nuit-700">
            <span className="text-nuit-500">{libelleChamp(k)} : </span>
            {String(v)}
          </p>
        ))}
      </div>
    );
  }

  return <p className="text-sm text-nuit-700">{String(valeur)}</p>;
}

export function SectionPasseport({ data }: { data: unknown }) {
  const entrees = Object.entries((data ?? {}) as Record<string, unknown>);

  if (entrees.length === 0) {
    return (
      <p className="text-sm text-nuit-400">
        Cette section n&apos;est pas encore renseignée. Elle se remplira au fil
        des recommandations validées.
      </p>
    );
  }

  return (
    <dl className="space-y-4">
      {entrees.map(([clef, valeur]) => (
        <div key={clef}>
          <dt className="mb-1 text-xs font-medium uppercase tracking-wide text-nuit-500">
            {libelleChamp(clef)}
          </dt>
          <dd>
            <Valeur valeur={valeur} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
