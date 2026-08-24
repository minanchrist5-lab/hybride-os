import { acteurCourant } from "@/lib/auth/session";
import { chargerDevisPourPdf } from "@/lib/finance/devis-data";
import { genererDevisPdf } from "@/lib/finance/devis-pdf";

/**
 * Téléchargement d'un devis au format PDF.
 *
 *   /api/devis/<id>/pdf
 *
 * Tourne en Node : pdfkit manipule des tampons binaires, indisponibles sur
 * le runtime Edge.
 */
export const runtime = "nodejs";

export async function GET(
  _requete: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const acteur = await acteurCourant();
  if (!acteur) return new Response("Introuvable", { status: 404 });

  // null = devis inexistant OU hors de la portée de l'acteur : même réponse.
  const donnees = await chargerDevisPourPdf(acteur, id);
  if (!donnees) return new Response("Introuvable", { status: 404 });

  let contenu: Buffer;
  try {
    contenu = await genererDevisPdf(donnees);
  } catch (erreur) {
    console.error(`Génération du devis ${id} :`, erreur);
    return new Response("La génération du devis a échoué.", { status: 500 });
  }

  const nom = `Devis ${donnees.numeroAffiche.replace(/\//g, "-")}.pdf`;
  return new Response(new Uint8Array(contenu), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${nom}"`,
      "Content-Length": String(contenu.length),
      "Cache-Control": "no-store",
    },
  });
}
