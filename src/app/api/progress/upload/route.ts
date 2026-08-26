import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { acteurCourant } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";

/**
 * Jeton de téléversement direct vers le Blob, pour l'import Progress.
 *
 * Le navigateur dépose lui-même le fichier dans le stockage objet, sans
 * traverser une action serveur : c'est le seul moyen de dépasser la limite
 * de ~4,5 Mo qu'impose Vercel au corps d'une action. Ce point de terminaison
 * ne fait que délivrer un jeton court, et seulement à quelqu'un qui a le droit
 * d'affecter des tâches. Le contenu, lui, est lu et supprimé ensuite par
 * l'action `importerDepuisBlob`.
 */
export async function POST(requete: Request): Promise<Response> {
  const corps = (await requete.json()) as HandleUploadBody;

  try {
    const reponse = await handleUpload({
      body: corps,
      request: requete,
      onBeforeGenerateToken: async () => {
        const acteur = await acteurCourant();
        if (!acteur || !peut(acteur, "tache.affecter")) {
          throw new Error("Non autorisé à importer des tâches.");
        }
        return {
          allowedContentTypes: [
            "application/pdf",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "application/vnd.ms-excel",
          ],
          maximumSizeInBytes: 25_000_000,
          addRandomSuffix: true,
          // On lit le fichier tout de suite après ; il n'a pas à survivre.
          validUntil: Date.now() + 5 * 60 * 1000,
          tokenPayload: JSON.stringify({ orgId: acteur.organizationId }),
        };
      },
      // Le fichier est lu à la demande par l'action, pas via un webhook :
      // rien à faire ici (et le webhook ne joindrait pas localhost de toute
      // façon).
      onUploadCompleted: async () => {},
    });

    return Response.json(reponse);
  } catch (erreur) {
    return Response.json(
      { error: erreur instanceof Error ? erreur.message : "Téléversement refusé." },
      { status: 400 },
    );
  }
}
