import { prisma } from "@/lib/db";
import type { Acteur } from "@/lib/auth/permissions";
import {
  TAILLE_MAX_FICHIER,
  TYPES_ACCEPTES,
  enregistrerFichier,
} from "@/lib/stockage";

/**
 * Dépôt de fichiers et versionnage.
 *
 * Un `Asset` porte l'identité du fichier (nom, type, rattachement) ; ses
 * `AssetVersion` portent les contenus successifs. Déposer une nouvelle
 * version n'écrase jamais la précédente : une création refusée doit rester
 * consultable pour comprendre ce qui a été corrigé.
 */

export type ResultatDepot =
  | { ok: false; message: string }
  | { ok: true; assetId: string; version: number };

function verifier(fichier: unknown): string | null {
  if (!(fichier instanceof File) || fichier.size === 0) {
    return "Aucun fichier sélectionné.";
  }
  if (fichier.size > TAILLE_MAX_FICHIER) {
    return `Fichier trop volumineux (${Math.round(TAILLE_MAX_FICHIER / 1_000_000)} Mo maximum).`;
  }
  // Liste fermée : un type inconnu est refusé plutôt que toléré.
  if (fichier.type && !TYPES_ACCEPTES.includes(fichier.type)) {
    return `Type de fichier non accepté (${fichier.type}).`;
  }
  return null;
}

/** Crée un fichier et sa première version. */
export async function deposerFichier(
  acteur: Acteur,
  fichier: unknown,
  rattachement: { entityType: string; entityId: string },
  note?: string,
): Promise<ResultatDepot> {
  const probleme = verifier(fichier);
  if (probleme) return { ok: false, message: probleme };

  const f = fichier as File;
  const enregistre = await enregistrerFichier(acteur.organizationId, f);

  const asset = await prisma.asset.create({
    data: {
      organizationId: acteur.organizationId,
      storage: enregistre.storage,
      storageKey: enregistre.storageKey,
      filename: f.name,
      mimeType: f.type || "application/octet-stream",
      sizeBytes: enregistre.sizeBytes,
      checksumSha256: enregistre.checksumSha256,
      entityType: rattachement.entityType,
      entityId: rattachement.entityId,
      uploadedById: acteur.id,
      versions: {
        create: {
          version: 1,
          storageKey: enregistre.storageKey,
          sizeBytes: enregistre.sizeBytes,
          checksumSha256: enregistre.checksumSha256,
          note: note || null,
          createdById: acteur.id,
        },
      },
    },
    select: { id: true },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: acteur.organizationId,
      actorType: "USER",
      actorId: acteur.id,
      action: "fichier.depose",
      entityType: rattachement.entityType,
      entityId: rattachement.entityId,
      after: {
        assetId: asset.id,
        nom: f.name,
        octets: enregistre.sizeBytes,
        stockage: enregistre.storage,
      },
    },
  });

  return { ok: true, assetId: asset.id, version: 1 };
}

/** Ajoute une version à un fichier existant, sans toucher aux précédentes. */
export async function deposerVersion(
  acteur: Acteur,
  assetId: string,
  fichier: unknown,
  note?: string,
): Promise<ResultatDepot> {
  const probleme = verifier(fichier);
  if (probleme) return { ok: false, message: probleme };

  const asset = await prisma.asset.findFirst({
    where: { id: assetId, organizationId: acteur.organizationId },
    select: { id: true, entityType: true, entityId: true },
  });
  if (!asset) return { ok: false, message: "Fichier introuvable." };

  const f = fichier as File;
  const enregistre = await enregistrerFichier(acteur.organizationId, f);

  const derniere = await prisma.assetVersion.findFirst({
    where: { assetId },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  const version = (derniere?.version ?? 0) + 1;

  await prisma.assetVersion.create({
    data: {
      assetId,
      version,
      storageKey: enregistre.storageKey,
      sizeBytes: enregistre.sizeBytes,
      checksumSha256: enregistre.checksumSha256,
      note: note || null,
      createdById: acteur.id,
    },
  });

  // L'asset pointe toujours sur la version courante ; les précédentes
  // restent lisibles par leur propre clé.
  await prisma.asset.update({
    where: { id: assetId },
    data: {
      storage: enregistre.storage,
      storageKey: enregistre.storageKey,
      filename: f.name,
      mimeType: f.type || "application/octet-stream",
      sizeBytes: enregistre.sizeBytes,
      checksumSha256: enregistre.checksumSha256,
    },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: acteur.organizationId,
      actorType: "USER",
      actorId: acteur.id,
      action: "fichier.nouvelle_version",
      entityType: asset.entityType ?? "Asset",
      entityId: asset.entityId ?? assetId,
      after: { assetId, version, nom: f.name },
    },
  });

  return { ok: true, assetId, version };
}
