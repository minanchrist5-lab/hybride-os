import { createHash } from "node:crypto";

/**
 * Rattachement d'une section Loop à une marque de l'application.
 *
 * Les libellés ne coïncident pas toujours : le Loop dit « BEAUFORT LAGER »
 * là où l'application dit « BEAUFORT », et « GREY SEARCH AFRICA » désigne le
 * client dont la marque s'appelle « GSA ». On rapproche donc sur plusieurs
 * critères, du plus sûr au plus lâche, et on s'arrête au premier qui tranche.
 *
 * Ce qui ne se rattache pas reste non rattaché. Une section « KEOLIS » ou
 * « UGECI » qui ne correspond à aucune marque connue ne doit surtout pas
 * être forcée vers la plus ressemblante : mieux vaut une tâche sans marque
 * qu'une tâche sur la mauvaise.
 */

export type Candidat = {
  id: string;
  /** Nom de la marque. */
  nom: string;
  /** Nom du client, quand la section le désigne plutôt que la marque. */
  client?: string | null;
};

function normaliser(valeur: string): string {
  return valeur
    .toUpperCase()
    .normalize("NFD")
    .replace(/[^A-Z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function rattacherMarque(
  section: string,
  candidats: Candidat[],
): string | null {
  const s = normaliser(section);
  if (!s) return null;

  // 1. Égalité stricte sur le nom de marque.
  const exact = candidats.find((c) => normaliser(c.nom) === s);
  if (exact) return exact.id;

  // 2. Égalité sur le nom du client (« GREY SEARCH AFRICA » → GSA).
  const parClient = candidats.find(
    (c) => c.client && normaliser(c.client) === s,
  );
  if (parClient) return parClient.id;

  // 3. La section commence par le nom de la marque, sur un mot entier
  //    (« BEAUFORT LAGER » → BEAUFORT). L'inverse est refusé : « BOCK » ne
  //    doit pas capter une marque nommée « BOCK PREMIUM » qui serait autre.
  const prefixes = candidats.filter((c) => {
    const n = normaliser(c.nom);
    return n.length >= 3 && (s === n || s.startsWith(`${n} `));
  });
  // Ambigu si plusieurs marques conviennent : on ne tranche pas au hasard.
  if (prefixes.length === 1) return prefixes[0].id;

  return null;
}

/**
 * Clé d'origine stable d'une ligne de Loop.
 *
 * Volontairement fondée sur la section et le libellé, jamais sur le numéro
 * de ligne : celui-ci change dès qu'une tâche est cochée en amont, et un
 * réimport recréerait alors tout le tableau au lieu de l'actualiser.
 */
export function clefOrigine(section: string, titre: string): string {
  const empreinte = createHash("sha256")
    .update(`${normaliser(section)}|${normaliser(titre)}`)
    .digest("hex")
    .slice(0, 16);
  return `loop:${empreinte}`;
}
