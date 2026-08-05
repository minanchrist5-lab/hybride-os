import { prisma } from "@/lib/db";
import { filtreMarquesVisibles, type Acteur } from "@/lib/auth/permissions";

/**
 * Recherche globale.
 *
 * Chaque famille de résultats est filtrée par la portée de l'acteur, avec
 * le même filtre que les écrans correspondants : un chef de publicité ne
 * peut pas découvrir par la recherche une marque qui ne lui est pas
 * affectée.
 *
 * Recherche par `contains` insensible à la casse plutôt qu'en plein texte :
 * à l'échelle d'une agence, la simplicité et le comportement prévisible
 * valent mieux qu'un index à entretenir — et « Nyaf » doit trouver
 * « Nyafé », ce qu'un index de mots entiers ne ferait pas.
 */

export type Resultat = {
  type: string;
  libelle: string;
  titre: string;
  detail?: string;
  href: string;
};

const LIMITE_PAR_FAMILLE = 6;

export async function rechercher(
  acteur: Acteur,
  requete: string,
): Promise<Resultat[]> {
  const q = requete.trim();
  if (q.length < 2) return [];

  const contient = { contains: q, mode: "insensitive" as const };
  const portee = filtreMarquesVisibles(acteur);
  const voitTout = acteur.permissions.has("portefeuille.voir");
  const marquesVisibles = voitTout
    ? { organizationId: acteur.organizationId }
    : { id: { in: [...acteur.brandIds] } };

  const [projets, marques, taches, livrables, publications, personnes] =
    await Promise.all([
      prisma.project.findMany({
        where: {
          ...portee,
          OR: [{ name: contient }, { code: contient }],
        },
        take: LIMITE_PAR_FAMILLE,
        select: {
          id: true,
          name: true,
          code: true,
          brand: { select: { name: true } },
        },
      }),

      prisma.brand.findMany({
        where: {
          ...marquesVisibles,
          OR: [{ name: contient }, { client: { name: contient } }],
        },
        take: LIMITE_PAR_FAMILLE,
        select: {
          id: true,
          name: true,
          slug: true,
          client: { select: { name: true } },
        },
      }),

      prisma.task.findMany({
        where: { ...portee, title: contient },
        take: LIMITE_PAR_FAMILLE,
        select: {
          id: true,
          title: true,
          projectId: true,
          project: { select: { name: true } },
        },
      }),

      prisma.deliverable.findMany({
        where: { ...portee, title: contient },
        take: LIMITE_PAR_FAMILLE,
        select: {
          id: true,
          title: true,
          project: { select: { name: true } },
        },
      }),

      prisma.post.findMany({
        where: {
          ...portee,
          OR: [{ accroche: contient }, { caption: contient }],
        },
        take: LIMITE_PAR_FAMILLE,
        select: {
          id: true,
          accroche: true,
          caption: true,
          calendarId: true,
          brand: { select: { name: true } },
        },
      }),

      prisma.user.findMany({
        where: {
          organizationId: acteur.organizationId,
          status: { not: "SUSPENDU" },
          OR: [{ name: contient }, { email: contient }],
        },
        take: LIMITE_PAR_FAMILLE,
        select: { id: true, name: true, email: true, jobTitle: true },
      }),
    ]);

  return [
    ...projets.map((p) => ({
      type: "projet",
      libelle: "Projet",
      titre: p.name,
      detail: `${p.code} · ${p.brand.name}`,
      href: `/projets/${p.id}`,
    })),
    ...marques.map((m) => ({
      type: "marque",
      libelle: "Marque",
      titre: m.name,
      detail: m.client.name,
      href: `/clients/${m.slug}`,
    })),
    ...livrables.map((l) => ({
      type: "livrable",
      libelle: "Livrable",
      titre: l.title,
      detail: l.project.name,
      href: `/livrables/${l.id}`,
    })),
    ...taches.map((t) => ({
      type: "tache",
      libelle: "Tâche",
      titre: t.title,
      detail: t.project?.name ?? "Sans projet",
      // Une tâche hors projet se retrouve dans Progress, pas dans un dossier.
      href: t.projectId ? `/projets/${t.projectId}` : "/progress",
    })),
    ...publications.map((p) => ({
      type: "publication",
      libelle: "Publication",
      titre: p.accroche ?? p.caption?.slice(0, 80) ?? "Publication",
      detail: p.brand.name,
      href: `/calendriers/${p.calendarId}/publication/${p.id}`,
    })),
    ...personnes.map((u) => ({
      type: "personne",
      libelle: "Personne",
      titre: u.name,
      detail: u.jobTitle ?? u.email,
      href: `/administration`,
    })),
  ];
}
