import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Jetons d'invitation.
 *
 * Trois décisions, chacune pour une raison précise.
 *
 * **Le jeton ne vit qu'une fois en clair**, au moment où on remet le lien.
 * La base n'en garde que le condensat, comme pour un mot de passe : une fuite
 * de la table ne donne aucun lien utilisable.
 *
 * **La comparaison est à temps constant.** Comparer deux chaînes avec `===`
 * s'arrête au premier caractère différent ; mesurer ce temps permet, en
 * théorie, de reconstituer un jeton caractère par caractère. Le coût de s'en
 * prémunir est nul, celui de l'ignorer est difficile à évaluer.
 *
 * **256 bits d'entropie.** Un lien d'invitation ouvre la création d'un compte
 * dans l'outil de l'agence ; il doit être hors de portée d'une énumération,
 * même patiente.
 */

/** Durée de validité. Au-delà, le lien est refusé et doit être réémis. */
export const VALIDITE_JOURS = 14;

export function creerJeton(): { jeton: string; empreinte: string } {
  // base64url : compact, sans caractère qui casse une URL ou qu'un client
  // mail découperait à la copie.
  const jeton = randomBytes(32).toString("base64url");
  return { jeton, empreinte: empreinteDe(jeton) };
}

export function empreinteDe(jeton: string): string {
  return createHash("sha256").update(jeton).digest("hex");
}

/** Comparaison à temps constant de deux condensats hexadécimaux. */
export function empreintesEgales(a: string, b: string): boolean {
  const ta = Buffer.from(a, "hex");
  const tb = Buffer.from(b, "hex");
  // `timingSafeEqual` exige des longueurs identiques ; les tailles diffèrent
  // seulement si l'une des valeurs n'est pas un condensat sha256.
  if (ta.length !== tb.length || ta.length === 0) return false;
  return timingSafeEqual(ta, tb);
}

export function dateExpiration(depuis = new Date()): Date {
  const d = new Date(depuis);
  d.setDate(d.getDate() + VALIDITE_JOURS);
  return d;
}

/** Lien complet à remettre à la personne. */
export function lienInvitation(jeton: string, base?: string): string {
  const racine = (
    base ??
    process.env.AUTH_URL ??
    "https://hybride-os.vercel.app"
  ).replace(/\/+$/, "");
  return `${racine}/invitation/${jeton}`;
}

/**
 * Règles de mot de passe, identiques partout.
 *
 * Les scripts d'administration et l'écran « mon compte » appliquent les
 * mêmes : une invitation qui accepterait un mot de passe plus faible que
 * l'application ouvrirait une porte dérobée.
 */
export function validerMotDePasse(motDePasse: string): string | null {
  if (motDePasse.length < 12) {
    return "Le mot de passe doit faire au moins 12 caractères.";
  }
  if (!/[a-z]/.test(motDePasse) || !/[A-Z]/.test(motDePasse)) {
    return "Le mot de passe doit mêler minuscules et majuscules.";
  }
  if (!/[0-9]/.test(motDePasse)) {
    return "Le mot de passe doit contenir au moins un chiffre.";
  }
  return null;
}
