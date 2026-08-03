"use server";

import { revalidatePath } from "next/cache";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { lireFichier } from "@/lib/import/lecture";
import {
  analyserMarques,
  analyserProjets,
  type MarqueImportee,
  type ProjetImporte,
  type Rapport,
} from "@/lib/import/modeles";

/**
 * Import de masse : marques (avec passeport) et historique de projets.
 *
 * Déroulé en deux temps. `analyser` ne touche pas à la base : il rend un
 * rapport que l'utilisateur relit. Rien n'est écrit tant que `importer`
 * n'a pas été appelé explicitement — c'est ce qui rend l'opération sûre
 * sur un fichier de plusieurs dizaines de lignes.
 */

export type TypeImport = "marques" | "projets";

export type ResultatAnalyse =
  | { ok: false; message: string }
  | {
      ok: true;
      type: TypeImport;
      nomFichier: string;
      rapport: Rapport<MarqueImportee> | Rapport<ProjetImporte>;
      /** Éléments déjà en base : ils seront ignorés, pas écrasés. */
      dejaPresents: string[];
      /** Marques citées par des projets mais absentes de la base. */
      marquesIntrouvables: string[];
    };

function creerSlug(nom: string) {
  return nom
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function analyser(
  formData: FormData,
): Promise<ResultatAnalyse> {
  const acteur = await exigerActeur();
  if (!peut(acteur, "marque.gerer")) {
    return { ok: false, message: "Vous n'avez pas le droit d'importer." };
  }

  const fichier = formData.get("fichier");
  const type = String(formData.get("type") ?? "marques") as TypeImport;

  if (!(fichier instanceof File) || fichier.size === 0) {
    return { ok: false, message: "Aucun fichier sélectionné." };
  }
  if (fichier.size > 5_000_000) {
    return {
      ok: false,
      message: "Fichier trop volumineux (5 Mo maximum).",
    };
  }

  let lignes;
  try {
    lignes = await lireFichier(fichier);
  } catch (erreur) {
    return {
      ok: false,
      message:
        erreur instanceof Error ? erreur.message : "Fichier illisible.",
    };
  }

  if (lignes.length === 0) {
    return {
      ok: false,
      message:
        "Le fichier ne contient aucune ligne de données sous les en-têtes.",
    };
  }

  if (type === "marques") {
    const rapport = analyserMarques(lignes);
    const existantes = await prisma.brand.findMany({
      where: { organizationId: acteur.organizationId },
      select: { name: true },
    });
    const noms = new Set(existantes.map((m) => m.name.toLowerCase()));

    return {
      ok: true,
      type,
      nomFichier: fichier.name,
      rapport,
      dejaPresents: rapport.valides
        .filter((m) => noms.has(m.marque.toLowerCase()))
        .map((m) => m.marque),
      marquesIntrouvables: [],
    };
  }

  const rapport = analyserProjets(lignes);
  const [marques, projets] = await Promise.all([
    prisma.brand.findMany({
      where: { organizationId: acteur.organizationId },
      select: { name: true },
    }),
    prisma.project.findMany({
      where: { organizationId: acteur.organizationId },
      select: { code: true },
    }),
  ]);
  const nomsMarques = new Set(marques.map((m) => m.name.toLowerCase()));
  const codes = new Set(projets.map((p) => p.code.toLowerCase()));

  return {
    ok: true,
    type,
    nomFichier: fichier.name,
    rapport,
    dejaPresents: rapport.valides
      .filter((p) => codes.has(p.code.toLowerCase()))
      .map((p) => p.code),
    marquesIntrouvables: [
      ...new Set(
        rapport.valides
          .filter((p) => !nomsMarques.has(p.marque.toLowerCase()))
          .map((p) => p.marque),
      ),
    ],
  };
}

export type ResultatImport = {
  ok: boolean;
  crees: number;
  ignores: number;
  message: string;
};

export async function importerMarques(
  marques: MarqueImportee[],
): Promise<ResultatImport> {
  const acteur = await exigerActeur();
  if (!peut(acteur, "marque.gerer") || !peut(acteur, "client.gerer")) {
    return { ok: false, crees: 0, ignores: 0, message: "Droit insuffisant." };
  }

  let crees = 0;
  let ignores = 0;

  for (const entree of marques) {
    const existante = await prisma.brand.findFirst({
      where: {
        organizationId: acteur.organizationId,
        name: { equals: entree.marque, mode: "insensitive" },
      },
      select: { id: true },
    });

    // Une marque déjà connue n'est jamais écrasée : réimporter un fichier
    // corrigé ne doit pas effacer le travail fait entre-temps.
    if (existante) {
      ignores += 1;
      continue;
    }

    let client = await prisma.client.findFirst({
      where: {
        organizationId: acteur.organizationId,
        name: { equals: entree.client, mode: "insensitive" },
      },
      select: { id: true },
    });

    if (!client) {
      client = await prisma.client.create({
        data: {
          organizationId: acteur.organizationId,
          name: entree.client,
          sector: (entree.sections.IDENTITE?.secteur as string) ?? null,
          country:
            (entree.sections.IDENTITE?.pays as string) ?? "Côte d'Ivoire",
        },
        select: { id: true },
      });
    }

    // Slug unique : suffixe numérique en cas de collision.
    const base = creerSlug(entree.marque) || "marque";
    let slug = base;
    for (let n = 2; ; n++) {
      const pris = await prisma.brand.findFirst({
        where: { organizationId: acteur.organizationId, slug },
        select: { id: true },
      });
      if (!pris) break;
      slug = `${base}-${n}`;
    }

    const marque = await prisma.brand.create({
      data: {
        organizationId: acteur.organizationId,
        clientId: client.id,
        name: entree.marque,
        slug,
      },
      select: { id: true },
    });

    const passeport = await prisma.brandPassport.create({
      data: { brandId: marque.id },
      select: { id: true },
    });

    await prisma.passportSection.createMany({
      data: (
        ["IDENTITE", "STRATEGIE", "EDITORIAL", "VISUEL", "PRODUCTION", "MEMOIRE"] as const
      ).map((kind) => ({
        passportId: passeport.id,
        kind,
        data: entree.sections[kind] ?? {},
      })),
    });

    await prisma.passportVersion.create({
      data: {
        passportId: passeport.id,
        version: 1,
        snapshot: entree.sections,
        reason: "Import de masse",
        createdById: acteur.id,
      },
    });

    if (entree.contact) {
      await prisma.clientContact.create({
        data: {
          clientId: client.id,
          name: entree.contact.nom,
          email: entree.contact.email,
          jobTitle: entree.contact.fonction || null,
          isValidator: true,
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        organizationId: acteur.organizationId,
        actorType: "USER",
        actorId: acteur.id,
        action: "marque.importee",
        entityType: "Brand",
        entityId: marque.id,
        after: { nom: entree.marque, client: entree.client },
      },
    });

    await prisma.domainEvent.create({
      data: {
        organizationId: acteur.organizationId,
        type: "marque.importee",
        entityType: "Brand",
        entityId: marque.id,
        brandId: marque.id,
        actorId: acteur.id,
        payload: { ligne: entree.ligne },
      },
    });

    crees += 1;
  }

  revalidatePath("/clients");
  revalidatePath("/administration");

  return {
    ok: true,
    crees,
    ignores,
    message: `${crees} marque(s) créée(s)${ignores > 0 ? `, ${ignores} déjà présente(s) et laissée(s) intacte(s)` : ""}.`,
  };
}

export async function importerProjets(
  projets: ProjetImporte[],
): Promise<ResultatImport> {
  const acteur = await exigerActeur();
  if (!peut(acteur, "marque.gerer")) {
    return { ok: false, crees: 0, ignores: 0, message: "Droit insuffisant." };
  }

  const marques = await prisma.brand.findMany({
    where: { organizationId: acteur.organizationId },
    select: { id: true, name: true },
  });
  const idParNom = new Map(
    marques.map((m) => [m.name.toLowerCase(), m.id]),
  );

  let crees = 0;
  let ignores = 0;

  for (const entree of projets) {
    const brandId = idParNom.get(entree.marque.toLowerCase());
    if (!brandId) {
      ignores += 1;
      continue;
    }

    const existant = await prisma.project.findFirst({
      where: { organizationId: acteur.organizationId, code: entree.code },
      select: { id: true },
    });
    if (existant) {
      ignores += 1;
      continue;
    }

    const projet = await prisma.project.create({
      data: {
        organizationId: acteur.organizationId,
        brandId,
        code: entree.code,
        name: entree.projet,
        description: entree.description,
        status: entree.statut as never,
        startDate: entree.dateDebut ? new Date(entree.dateDebut) : null,
        dueDate: entree.dateLivraison ? new Date(entree.dateLivraison) : null,
        deliveredAt:
          entree.statut === "LIVRE" || entree.statut === "ARCHIVE"
            ? entree.dateLivraison
              ? new Date(entree.dateLivraison)
              : null
            : null,
        createdById: acteur.id,
      },
      select: { id: true },
    });

    await prisma.auditLog.create({
      data: {
        organizationId: acteur.organizationId,
        actorType: "USER",
        actorId: acteur.id,
        action: "projet.importe",
        entityType: "Project",
        entityId: projet.id,
        after: { code: entree.code, nom: entree.projet },
      },
    });

    await prisma.domainEvent.create({
      data: {
        organizationId: acteur.organizationId,
        type: "projet.importe",
        entityType: "Project",
        entityId: projet.id,
        brandId,
        projectId: projet.id,
        actorId: acteur.id,
        payload: { ligne: entree.ligne, historique: true },
      },
    });

    crees += 1;
  }

  revalidatePath("/projets");

  return {
    ok: true,
    crees,
    ignores,
    message: `${crees} projet(s) importé(s)${ignores > 0 ? `, ${ignores} ignoré(s) (code déjà pris ou marque inconnue)` : ""}.`,
  };
}
