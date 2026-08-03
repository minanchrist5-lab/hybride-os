import { acteurCourant } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { COLONNES_MARQUE, COLONNES_PROJET } from "@/lib/import/modeles";

/**
 * Modèle de fichier à remplir.
 *
 * Renvoie un CSV avec la ligne d'en-têtes attendue et une ligne d'exemple :
 * plus fiable que de décrire les colonnes dans une documentation que
 * personne ne relit au moment de préparer son fichier.
 */
export async function GET(
  _requete: Request,
  { params }: { params: Promise<{ type: string }> },
) {
  const acteur = await acteurCourant();
  if (!acteur || !peut(acteur, "marque.gerer")) {
    return new Response("Introuvable", { status: 404 });
  }

  const { type } = await params;
  const colonnes =
    type === "projets" ? COLONNES_PROJET : type === "marques" ? COLONNES_MARQUE : null;

  if (!colonnes) return new Response("Introuvable", { status: 404 });

  const echapper = (valeur: string) =>
    /[";\n]/.test(valeur) ? `"${valeur.replace(/"/g, '""')}"` : valeur;

  const contenu = [
    colonnes.map((c) => echapper(c.clef)).join(";"),
    colonnes.map((c) => echapper(c.exemple)).join(";"),
  ].join("\r\n");

  // BOM : sans lui, Excel affiche « Nyafé » en « NyafÃ© ».
  const avecBom = "\uFEFF" + contenu;

  return new Response(avecBom, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="modele-${type}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
