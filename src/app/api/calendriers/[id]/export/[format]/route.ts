import { acteurCourant } from "@/lib/auth/session";
import {
  chargerPourExport,
  genererPdf,
  genererPptx,
  genererXlsx,
  nomFichier,
} from "@/lib/editorial/export";

/**
 * Téléchargement d'un calendrier éditorial.
 *
 *   /api/calendriers/<id>/export/xlsx
 *   /api/calendriers/<id>/export/pptx
 *   /api/calendriers/<id>/export/pdf
 *
 * Les trois générateurs tournent en Node : pdfkit et pptxgenjs manipulent
 * des flux et des tampons binaires, indisponibles sur le runtime Edge.
 */
export const runtime = "nodejs";

const TYPES = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  pdf: "application/pdf",
} as const;

type Format = keyof typeof TYPES;

export async function GET(
  _requete: Request,
  { params }: { params: Promise<{ id: string; format: string }> },
) {
  const { id, format } = await params;

  if (!(format in TYPES)) {
    return new Response("Introuvable", { status: 404 });
  }

  const acteur = await acteurCourant();
  if (!acteur) return new Response("Introuvable", { status: 404 });

  // `chargerPourExport` renvoie null si le calendrier n'existe pas OU si
  // l'acteur n'a pas le droit de le lire : même réponse dans les deux cas.
  const donnees = await chargerPourExport(acteur, id);
  if (!donnees) return new Response("Introuvable", { status: 404 });

  const extension = format as Format;

  let contenu: Buffer;
  try {
    contenu =
      extension === "xlsx"
        ? await genererXlsx(donnees)
        : extension === "pptx"
          ? await genererPptx(donnees)
          : await genererPdf(donnees);
  } catch (erreur) {
    console.error(`Export ${extension} du calendrier ${id} :`, erreur);
    return new Response("La génération du fichier a échoué.", { status: 500 });
  }

  return new Response(new Uint8Array(contenu), {
    headers: {
      "Content-Type": TYPES[extension],
      "Content-Disposition": `attachment; filename="${nomFichier(donnees, extension)}"`,
      "Content-Length": String(contenu.length),
      "Cache-Control": "no-store",
    },
  });
}
