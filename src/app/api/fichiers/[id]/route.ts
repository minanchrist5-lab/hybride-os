import { acteurCourant } from "@/lib/auth/session";
import { peutVoirMarque } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { lireFichier } from "@/lib/stockage";

/**
 * Lecture d'un fichier déposé.
 *
 *   /api/fichiers/<id>            version courante
 *   /api/fichiers/<id>?version=2  version précise
 *
 * Le contrôle d'accès remonte du fichier vers l'entité qui le porte, puis
 * vers la marque : un fichier rattaché à une marque non affectée renvoie
 * 404, comme partout ailleurs.
 */
export const runtime = "nodejs";

/** Marque à laquelle un fichier se rattache, via son entité porteuse. */
async function marqueDuFichier(
  entityType: string | null,
  entityId: string | null,
): Promise<string | null> {
  if (!entityType || !entityId) return null;

  switch (entityType) {
    case "Deliverable": {
      const l = await prisma.deliverable.findUnique({
        where: { id: entityId },
        select: { brandId: true },
      });
      return l?.brandId ?? null;
    }
    case "Post": {
      const p = await prisma.post.findUnique({
        where: { id: entityId },
        select: { brandId: true },
      });
      return p?.brandId ?? null;
    }
    case "Project": {
      const p = await prisma.project.findUnique({
        where: { id: entityId },
        select: { brandId: true },
      });
      return p?.brandId ?? null;
    }
    case "Brand":
      return entityId;
    default:
      return null;
  }
}

export async function GET(
  requete: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const acteur = await acteurCourant();
  if (!acteur) return new Response("Introuvable", { status: 404 });

  const asset = await prisma.asset.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      id: true,
      storage: true,
      storageKey: true,
      filename: true,
      mimeType: true,
      entityType: true,
      entityId: true,
    },
  });
  if (!asset) return new Response("Introuvable", { status: 404 });

  // Un fichier rattaché à une marque suit les droits de cette marque.
  // Un fichier sans rattachement reconnu reste visible dans l'organisation.
  const brandId = await marqueDuFichier(asset.entityType, asset.entityId);
  if (brandId && !peutVoirMarque(acteur, brandId)) {
    return new Response("Introuvable", { status: 404 });
  }

  const versionDemandee = new URL(requete.url).searchParams.get("version");
  let clef = asset.storageKey;
  let stockage = asset.storage;

  if (versionDemandee) {
    const version = await prisma.assetVersion.findFirst({
      where: { assetId: asset.id, version: Number(versionDemandee) },
      select: { storageKey: true },
    });
    if (!version?.storageKey) {
      return new Response("Introuvable", { status: 404 });
    }
    clef = version.storageKey;
    // Les versions antérieures peuvent avoir été écrites par un autre
    // pilote ; l'URL absolue trahit un stockage objet.
    stockage = clef.startsWith("http") ? "BLOB" : "LOCAL";
  }

  if (!clef) return new Response("Introuvable", { status: 404 });

  let contenu: Buffer;
  try {
    contenu = await lireFichier(stockage, clef);
  } catch (erreur) {
    console.error(`Lecture du fichier ${asset.id} :`, erreur);
    return new Response("Fichier indisponible.", { status: 500 });
  }

  return new Response(new Uint8Array(contenu), {
    headers: {
      "Content-Type": asset.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(asset.filename)}"`,
      "Content-Length": String(contenu.length),
      // Contenu potentiellement confidentiel : jamais en cache partagé.
      "Cache-Control": "private, no-store",
    },
  });
}
