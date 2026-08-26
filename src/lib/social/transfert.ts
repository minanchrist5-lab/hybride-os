import { prisma } from "@/lib/db";
import { peut, type Acteur } from "@/lib/auth/permissions";
import {
  FormatPublication,
  TypeProduction,
} from "@/generated/prisma/enums";

/**
 * Passage d'un post validé à la fabrication.
 *
 * Une fois qu'un post est validé et que son visuel de référence est posé, il
 * change de main : un post image ouvre une **direction artistique** (module
 * Création) pour que la DA le réalise ; un post vidéo ouvre un **dossier de
 * production**. Le prompt d'image, s'il existe, est semé dans la direction
 * artistique — la DA part d'une piste, pas d'une page blanche.
 *
 * Le post garde le lien vers ce qu'il a engendré et passe en « à créer ».
 */

const FORMATS_VIDEO: FormatPublication[] = ["VIDEO", "REEL", "LIVE"];

function typeProductionDepuisFormat(format: FormatPublication): TypeProduction {
  switch (format) {
    case "REEL":
      return "VIDEO_VERTICALE";
    case "LIVE":
      return "EVENEMENT";
    default:
      return "FILM_PUBLICITAIRE";
  }
}

export type ResultatTransfert =
  | { ok: true; cible: "creation" | "production"; id: string; projectId: string }
  | { ok: false; erreur: string };

/** Projet « atelier » de la marque où atterrit le travail social. */
async function projetSocial(
  organizationId: string,
  brandId: string,
  nomMarque: string,
  acteurId: string,
): Promise<string> {
  const existant = await prisma.project.findFirst({
    where: { organizationId, brandId, name: { startsWith: "Contenu social" } },
    select: { id: true },
    orderBy: { createdAt: "desc" },
  });
  if (existant) return existant.id;

  const annee = new Date().getFullYear();
  const prefixe =
    nomMarque
      .toUpperCase()
      .normalize("NFD")
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 6) || "SOCIAL";
  let code = `${prefixe}-SOCIAL`;
  for (let i = 0; i < 100; i += 1) {
    const candidat = i === 0 ? code : `${prefixe}-SOCIAL-${i + 1}`;
    const pris = await prisma.project.findFirst({
      where: { organizationId, code: candidat },
      select: { id: true },
    });
    if (!pris) {
      code = candidat;
      break;
    }
  }

  const projet = await prisma.project.create({
    data: {
      organizationId,
      brandId,
      code,
      name: `Contenu social — ${nomMarque} ${annee}`,
      status: "EN_PRODUCTION",
      ownerId: acteurId,
      createdById: acteurId,
    },
    select: { id: true },
  });
  return projet.id;
}

export async function transfererPost(
  acteur: Acteur,
  postId: string,
): Promise<ResultatTransfert> {
  const post = await prisma.post.findFirst({
    where: { id: postId, organizationId: acteur.organizationId },
    select: {
      id: true,
      brandId: true,
      format: true,
      accroche: true,
      thematique: true,
      angle: true,
      objectif: true,
      cible: true,
      texteVisuel: true,
      promptImage: true,
      caption: true,
      artDirectionId: true,
      productionDossierId: true,
      brand: { select: { name: true } },
    },
  });
  if (!post) return { ok: false, erreur: "Publication introuvable." };
  if (!peut(acteur, "editorial.produire", { brandId: post.brandId })) {
    return { ok: false, erreur: "Vous n'avez pas la main sur cette marque." };
  }
  if (post.artDirectionId || post.productionDossierId) {
    return { ok: false, erreur: "Cette publication a déjà été transférée." };
  }

  const projectId = await projetSocial(
    acteur.organizationId,
    post.brandId,
    post.brand.name,
    acteur.id,
  );
  const titre =
    (post.accroche || post.thematique || post.caption || "Publication").slice(0, 160);

  // ----- Vidéo → Production ------------------------------------------------
  if (FORMATS_VIDEO.includes(post.format)) {
    const dossier = await prisma.productionDossier.create({
      data: {
        organizationId: acteur.organizationId,
        projectId,
        brandId: post.brandId,
        titre,
        type: typeProductionDepuisFormat(post.format),
        statut: "PREPARATION",
        resume: post.objectif || null,
        concept: post.angle || null,
        createdById: acteur.id,
      },
      select: { id: true },
    });
    await prisma.post.update({
      where: { id: post.id },
      data: { productionDossierId: dossier.id, statut: "A_CREER" },
    });
    return { ok: true, cible: "production", id: dossier.id, projectId };
  }

  // ----- Image → Création (direction artistique) ---------------------------
  const ad = await prisma.artDirection.create({
    data: {
      organizationId: acteur.organizationId,
      projectId,
      brandId: post.brandId,
      titre,
      statut: "BROUILLON",
      auteurId: acteur.id,
    },
    select: { id: true },
  });

  // Un territoire de départ, et le prompt d'image s'il a été produit : la DA
  // ouvre la direction et trouve déjà une piste concrète.
  const territoire = await prisma.visualTerritory.create({
    data: {
      artDirectionId: ad.id,
      nom: post.thematique || "Piste 1",
      intention: post.angle || post.objectif || null,
      motsCles: [],
      palette: [],
      typographies: [],
      checklistCoherence: [],
    },
    select: { id: true },
  });
  if (post.promptImage?.trim()) {
    await prisma.imagePrompt.create({
      data: {
        territoryId: territoire.id,
        outil: "Générique",
        prompt: post.promptImage.trim(),
        note: post.texteVisuel ? `Texte à incruster : ${post.texteVisuel}` : null,
        createdById: acteur.id,
      },
    });
  }

  await prisma.post.update({
    where: { id: post.id },
    data: { artDirectionId: ad.id, statut: "A_CREER" },
  });
  return { ok: true, cible: "creation", id: ad.id, projectId };
}
