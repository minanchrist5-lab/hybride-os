/**
 * Notes d'intention et directions artistiques.
 *
 * Les treize rubriques d'une note d'intention sont fixes et ordonnées : de
 * la vision d'ensemble jusqu'à la justification de la piste. Une note
 * incomplète reste une note valide — chaque rubrique porte son propre
 * état de remplissage, et l'écran le montre plutôt que de le cacher.
 */

export const RUBRIQUES_INTENTION = [
  {
    clef: "VISION",
    libelle: "Vision générale",
    aide: "Ce que le dispositif doit provoquer, en trois lignes.",
  },
  {
    clef: "INTENTION_STRATEGIQUE",
    libelle: "Intention stratégique",
    aide: "Le problème business auquel la création répond.",
  },
  {
    clef: "INTENTION_CREATIVE",
    libelle: "Intention créative",
    aide: "L'idée, et pourquoi elle tient debout.",
  },
  {
    clef: "INTENTION_REALISATION",
    libelle: "Intention de réalisation",
    aide: "Comment on la fabrique concrètement.",
  },
  {
    clef: "DIRECTION_PHOTO",
    libelle: "Direction photographique",
    aide: "Cadrage, focale, matière de l'image.",
  },
  {
    clef: "DIRECTION_VIDEO",
    libelle: "Direction vidéo",
    aide: "Rythme, mouvements, découpage.",
  },
  {
    clef: "DIRECTION_CASTING",
    libelle: "Direction de casting",
    aide: "Qui apparaît, et ce que leur présence raconte.",
  },
  {
    clef: "DIRECTION_LUMIERE",
    libelle: "Direction de lumière",
    aide: "Naturelle ou travaillée, douce ou contrastée.",
  },
  {
    clef: "DIRECTION_DECOR",
    libelle: "Direction de décor",
    aide: "Lieux, accessoires, ce qui compose le cadre.",
  },
  {
    clef: "DIRECTION_SON",
    libelle: "Direction sonore",
    aide: "Musique, voix, ambiance.",
  },
  {
    clef: "DIRECTION_MONTAGE",
    libelle: "Direction de montage",
    aide: "Rythme de coupe, transitions, durée.",
  },
  {
    clef: "DIRECTION_COLORIMETRIE",
    libelle: "Direction colorimétrique",
    aide: "Étalonnage, dominantes, contraste.",
  },
  {
    clef: "JUSTIFICATION",
    libelle: "Justification de la piste",
    aide: "Pourquoi cette piste plutôt qu'une autre.",
  },
] as const;

export type ClefRubrique = (typeof RUBRIQUES_INTENTION)[number]["clef"];

/** Part de rubriques réellement remplies, en pourcentage. */
export function tauxCompletion(
  sections: { rubrique: string; contenu: string }[],
): number {
  const remplies = sections.filter(
    (s) => s.contenu.trim().length >= 20,
  ).length;
  return Math.round((remplies / RUBRIQUES_INTENTION.length) * 100);
}

/**
 * Découpe une saisie de couleurs en codes hexadécimaux valides.
 * Tolère « #0B1B33, 0b1b33 ; #F26522 » — la ponctuation varie selon qui saisit.
 */
export function lirePalette(saisie: string): string[] {
  return saisie
    .split(/[\s,;|]+/)
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => (c.startsWith("#") ? c : `#${c}`))
    .filter((c) => /^#[0-9a-fA-F]{6}$/.test(c))
    .map((c) => c.toUpperCase());
}

/** Découpe une liste saisie librement (mots-clés, typographies, règles). */
export function lireListe(saisie: string): string[] {
  return saisie
    .split(/[\n;|]+/)
    .map((v) => v.trim())
    .filter(Boolean);
}
