import { acteurCourant } from "@/lib/auth/session";
import { rechercher } from "@/lib/recherche";

/**
 * Recherche globale, appelée par la palette ⌘K.
 * Les résultats sont bornés par la portée de l'acteur : sans session,
 * la réponse est vide plutôt qu'une erreur, la palette n'ayant rien à
 * afficher de toute façon.
 */
export async function GET(requete: Request) {
  const acteur = await acteurCourant();
  if (!acteur) return Response.json({ resultats: [] });

  const q = new URL(requete.url).searchParams.get("q") ?? "";
  const resultats = await rechercher(acteur, q);

  return Response.json(
    { resultats },
    { headers: { "Cache-Control": "no-store" } },
  );
}
