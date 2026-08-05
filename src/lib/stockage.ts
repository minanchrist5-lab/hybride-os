import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { AssetStorage } from "@/generated/prisma/enums";

/**
 * Stockage des fichiers.
 *
 * Une seule interface, trois implantations possibles — le reste de
 * l'application ne voit jamais que `Asset` et ne sait pas où le contenu
 * réside :
 *
 *   LOCAL      disque du serveur. Développement uniquement : sur Vercel le
 *              système de fichiers est éphémère et repart à zéro à chaque
 *              déploiement.
 *   BLOB       stockage objet Vercel. Actif dès que BLOB_READ_WRITE_TOKEN
 *              est présent.
 *   SHAREPOINT phase 3, quand l'App Registration Azure AD sera accordée.
 *              C'est la cible : vous payez déjà Microsoft 365, autant ne
 *              pas ajouter un stockage facturé.
 *
 * Le pilote est choisi à l'exécution selon l'environnement, jamais codé en
 * dur dans les appelants.
 */

const RACINE_LOCALE = resolve(process.cwd(), ".stockage");

export type FichierEnregistre = {
  storage: AssetStorage;
  storageKey: string;
  sizeBytes: number;
  checksumSha256: string;
};

/** Pilote effectif, déduit de l'environnement. */
export function piloteActif(): AssetStorage {
  if (process.env.BLOB_READ_WRITE_TOKEN) return "BLOB";
  return "LOCAL";
}

/**
 * Clé de stockage : préfixée par l'organisation pour que rien ne se
 * mélange, suffixée d'un identifiant aléatoire pour que deux fichiers de
 * même nom ne s'écrasent pas.
 */
function construireClef(organizationId: string, nomFichier: string) {
  const propre = nomFichier
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(-80);
  return `${organizationId}/${randomUUID()}-${propre || "fichier"}`;
}

export async function enregistrerFichier(
  organizationId: string,
  fichier: File,
): Promise<FichierEnregistre> {
  const octets = Buffer.from(await fichier.arrayBuffer());
  const checksumSha256 = createHash("sha256").update(octets).digest("hex");
  const storageKey = construireClef(organizationId, fichier.name);
  const pilote = piloteActif();

  if (pilote === "BLOB") {
    const { put } = await import("@vercel/blob");
    const { url } = await put(storageKey, octets, {
      access: "public",
      contentType: fichier.type || "application/octet-stream",
      addRandomSuffix: false,
    });
    // On conserve l'URL renvoyée : c'est elle qui permet la relecture.
    return {
      storage: "BLOB",
      storageKey: url,
      sizeBytes: octets.byteLength,
      checksumSha256,
    };
  }

  const chemin = join(RACINE_LOCALE, storageKey);
  await mkdir(dirname(chemin), { recursive: true });
  await writeFile(chemin, octets);

  return {
    storage: "LOCAL",
    storageKey,
    sizeBytes: octets.byteLength,
    checksumSha256,
  };
}

export async function lireFichier(
  storage: AssetStorage,
  storageKey: string,
): Promise<Buffer> {
  if (storage === "BLOB") {
    const reponse = await fetch(storageKey);
    if (!reponse.ok) throw new Error(`Lecture impossible (${reponse.status}).`);
    return Buffer.from(await reponse.arrayBuffer());
  }

  if (storage === "SHAREPOINT") {
    throw new Error(
      "Lecture SharePoint indisponible : l'intégration Microsoft Graph n'est pas encore activée.",
    );
  }

  // Le chemin est reconstruit depuis la racine ; une clé qui tenterait de
  // remonter l'arborescence sortirait de RACINE_LOCALE et est refusée.
  const chemin = resolve(RACINE_LOCALE, storageKey);
  if (!chemin.startsWith(RACINE_LOCALE)) {
    throw new Error("Chemin de fichier invalide.");
  }
  return readFile(chemin);
}

export async function supprimerFichier(
  storage: AssetStorage,
  storageKey: string,
): Promise<void> {
  try {
    if (storage === "BLOB") {
      const { del } = await import("@vercel/blob");
      await del(storageKey);
      return;
    }
    if (storage === "LOCAL") {
      const chemin = resolve(RACINE_LOCALE, storageKey);
      if (chemin.startsWith(RACINE_LOCALE)) await unlink(chemin);
    }
  } catch {
    // Fichier déjà absent : la suppression est idempotente, l'entrée en
    // base reste la source de vérité.
  }
}

/** Types acceptés à l'import. Liste fermée plutôt qu'un filtre par exclusion. */
export const TYPES_ACCEPTES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/svg+xml",
  "application/pdf",
  "video/mp4",
  "video/quicktime",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/msword",
  "application/vnd.ms-excel",
  "application/vnd.ms-powerpoint",
  "text/plain",
  "text/csv",
];

export const TAILLE_MAX_FICHIER = 25_000_000;
