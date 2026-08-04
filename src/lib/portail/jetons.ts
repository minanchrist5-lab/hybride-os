import { createHash, randomBytes } from "node:crypto";

/**
 * Jetons de partage client.
 *
 * Le jeton en clair n'existe qu'une fois, au moment de la création : il part
 * dans l'URL remise au client et n'est jamais réenregistré. La base ne
 * contient que son condensat SHA-256, ce qui permet de retrouver le lien
 * sans pouvoir le reconstituer.
 *
 * SHA-256 et non bcrypt : il faut pouvoir retrouver la ligne par une
 * recherche indexée à chaque ouverture du lien. Un condensat lent n'aurait
 * pas de sens ici — le jeton fait 256 bits d'entropie, il n'est pas
 * attaquable par dictionnaire, contrairement à un mot de passe.
 */

/** Jeton de 32 octets, en base64url : 43 caractères sans caractère à échapper. */
export function creerJeton(): string {
  return randomBytes(32).toString("base64url");
}

export function condenserJeton(jeton: string): string {
  return createHash("sha256").update(jeton).digest("hex");
}

/** URL complète à remettre au client. */
export function urlPartage(jeton: string, base?: string): string {
  const origine =
    base ??
    process.env.AUTH_URL ??
    process.env.NEXT_PUBLIC_URL ??
    "http://localhost:3000";
  return `${origine.replace(/\/$/, "")}/partage/${jeton}`;
}

/** Adresse d'origine, telle que vue derrière le proxy de l'hébergeur. */
export function adresseIp(entetes: Headers): string | null {
  const transmise = entetes.get("x-forwarded-for");
  if (transmise) return transmise.split(",")[0]?.trim() || null;
  return entetes.get("x-real-ip");
}
