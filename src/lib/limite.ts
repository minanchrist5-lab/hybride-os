/**
 * Limiteur de débit en mémoire, par clé.
 *
 * Simple et sans dépendance : une fenêtre glissante par clé (souvent un
 * identifiant d'utilisateur). Il protège surtout des boucles accidentelles et
 * du spam d'un même poste — pas d'une attaque distribuée. En environnement
 * serverless, la mémoire est propre à chaque instance : la limite réelle est
 * donc un peu plus lâche que la valeur demandée, ce qui est acceptable pour un
 * garde-fou de coût. Pour une limite dure et partagée, brancher un magasin
 * externe (Redis/Upstash) derrière la même interface.
 */

const journaux = new Map<string, number[]>();

/**
 * Renvoie true si l'action est permise (et la comptabilise), false si la
 * limite est atteinte pour cette clé sur la fenêtre donnée.
 */
export function autoriserAction(
  cle: string,
  max: number,
  fenetreMs: number,
): boolean {
  const maintenant = Date.now();
  const depuis = maintenant - fenetreMs;

  const recents = (journaux.get(cle) ?? []).filter((t) => t > depuis);
  if (recents.length >= max) {
    journaux.set(cle, recents);
    return false;
  }

  recents.push(maintenant);
  journaux.set(cle, recents);

  // Ménage opportuniste : au-delà d'un millier de clés, on purge celles dont
  // toutes les entrées ont expiré, pour que la carte ne gonfle pas sans fin.
  if (journaux.size > 1000) {
    for (const [k, v] of journaux) {
      const vivants = v.filter((t) => t > depuis);
      if (vivants.length === 0) journaux.delete(k);
      else journaux.set(k, vivants);
    }
  }

  return true;
}
