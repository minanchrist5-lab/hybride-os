import { LIMITE_CAPTION, PLATEFORME } from "@/lib/libelles";

/**
 * Contrôle de conformité d'une publication aux règles de sa marque.
 *
 * Les règles viennent du passeport (sections éditoriale et production).
 * Le contrôle est purement consultatif : il signale, il ne bloque pas.
 * Un CM qui sait ce qu'il fait doit pouvoir passer outre — mais il ne doit
 * pas pouvoir dire qu'il ne savait pas.
 *
 * Fonction pure, sans accès base : elle tourne côté serveur au moment de
 * l'enregistrement comme côté client pendant la frappe.
 */

export type ReglesMarque = {
  expressionsInterdites: string[];
  mentionsObligatoires: string[];
  vocabulaireRecommande: string[];
  hashtags: string[];
  plateformes: string[];
};

export type BrouillonPublication = {
  plateforme: string;
  accroche: string;
  texteVisuel: string;
  caption: string;
  hashtags: string[];
};

export type Constat = {
  gravite: "alerte" | "attention" | "info";
  message: string;
};

/** Minuscules, sans accents : « Miracle » et « miraclé » se valent. */
function normaliser(texte: string): string {
  return texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Vrai si `expression` apparaît dans `texte` comme un mot ou un groupe de
 * mots entier. Sans cette précaution, interdire « cher » signalerait
 * « chercher » et « rechercher ».
 */
function contientExpression(texte: string, expression: string): boolean {
  const cible = normaliser(expression).trim();
  if (!cible) return false;

  const source = normaliser(texte);
  const echappee = cible.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Bornes non alphanumériques plutôt que \b : \b se comporte mal avec les
  // caractères accentués une fois la chaîne normalisée.
  const motif = new RegExp(`(^|[^a-z0-9])${echappee}([^a-z0-9]|$)`, "i");
  return motif.test(source);
}

/** Interprète une valeur de passeport, qui peut être absente ou scalaire. */
export function listeDepuisPasseport(valeur: unknown): string[] {
  if (Array.isArray(valeur)) return valeur.map(String).filter(Boolean);
  if (typeof valeur === "string" && valeur.trim()) return [valeur.trim()];
  return [];
}

export function controlerConformite(
  brouillon: BrouillonPublication,
  regles: ReglesMarque,
): Constat[] {
  const constats: Constat[] = [];
  const redaction = [
    brouillon.accroche,
    brouillon.texteVisuel,
    brouillon.caption,
  ]
    .filter(Boolean)
    .join("\n");

  // 1. Expressions interdites — le motif le plus grave : c'est une règle
  //    que le client a explicitement posée.
  const fautives = regles.expressionsInterdites.filter((expression) =>
    contientExpression(redaction, expression),
  );
  for (const expression of fautives) {
    constats.push({
      gravite: "alerte",
      message: `« ${expression} » fait partie des expressions interdites de la marque.`,
    });
  }

  // 2. Mentions obligatoires absentes.
  const manquantes = regles.mentionsObligatoires.filter(
    (mention) => !contientExpression(redaction, mention),
  );
  for (const mention of manquantes) {
    constats.push({
      gravite: "attention",
      message: `Mention obligatoire absente : « ${mention} ».`,
    });
  }

  // 3. Longueur de légende par rapport à la plateforme.
  const limite = LIMITE_CAPTION[brouillon.plateforme];
  if (limite && brouillon.caption.length > limite) {
    constats.push({
      gravite: "alerte",
      message: `Légende de ${brouillon.caption.length} caractères : ${PLATEFORME[brouillon.plateforme] ?? brouillon.plateforme} en accepte ${limite}.`,
    });
  }

  // 4. Plateforme hors du dispositif déclaré au passeport.
  if (
    regles.plateformes.length > 0 &&
    !regles.plateformes.some(
      (p) => normaliser(p) === normaliser(PLATEFORME[brouillon.plateforme] ?? ""),
    )
  ) {
    constats.push({
      gravite: "attention",
      message: `Le passeport ne mentionne pas ${PLATEFORME[brouillon.plateforme] ?? brouillon.plateforme} parmi les plateformes de la marque.`,
    });
  }

  // 5. Hashtags de marque non repris — simple rappel.
  if (regles.hashtags.length > 0 && brouillon.hashtags.length === 0) {
    constats.push({
      gravite: "info",
      message: `Hashtags de la marque disponibles : ${regles.hashtags.join(", ")}.`,
    });
  }

  return constats;
}
