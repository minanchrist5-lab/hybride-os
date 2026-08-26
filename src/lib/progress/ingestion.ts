import { prisma } from "@/lib/db";
import type { SourceProposition } from "@/generated/prisma/enums";
import type { PropositionExtraite, ResultatExtraction } from "./extraction";
import { rattacherMarque, clefOrigine, type Candidat } from "./rattachement";

/**
 * Enregistrement des propositions issues d'une source.
 *
 * Deux responsabilités, indissociables :
 *
 *  - **Ne pas reproposer.** Un balayage quotidien qui remonterait chaque jour
 *    les mêmes tâches serait abandonné en une semaine. La clé d'origine est
 *    unique par organisation et par source ; un doublon est compté comme
 *    ignoré, pas comme une erreur.
 *
 *  - **Laisser une trace.** Un import qui ne trouve rien et ne dit rien
 *    ressemble à une panne. Chaque passage écrit sa ligne : ce qu'il a
 *    examiné, proposé, ignoré, et pourquoi le cas échéant.
 */

export type ResultatIngestion = {
  proposes: number;
  ignores: number;
  examines: number;
  motif?: string;
};

export async function enregistrerPropositions(options: {
  organizationId: string;
  source: SourceProposition;
  origine: string;
  lanceParId?: string | null;
  extraction: ResultatExtraction;
  /** Rattachement connu d'avance, quand la source le donne. */
  brandId?: string | null;
  debutMs?: number;
}): Promise<ResultatIngestion> {
  const {
    organizationId,
    source,
    origine,
    lanceParId = null,
    extraction,
    brandId = null,
    debutMs,
  } = options;

  let proposes = 0;
  let ignores = 0;

  // Une seule requête pour savoir ce qui a déjà été proposé, plutôt qu'une
  // par ligne : un import de deux cents lignes ne doit pas déclencher deux
  // cents allers-retours en base.
  const refs = extraction.propositions.map((p) => p.origineRef);
  const dejaVus = new Set(
    (
      await prisma.taskProposal.findMany({
        where: { organizationId, source, origineRef: { in: refs } },
        select: { origineRef: true },
      })
    ).map((e) => e.origineRef),
  );

  const aCreer: {
    organizationId: string;
    source: SourceProposition;
    origine: string;
    origineRef: string;
    titre: string;
    description: string | null;
    echeance: Date | null;
    brandId: string | null;
    confiance: PropositionExtraite["confiance"];
  }[] = [];

  for (const p of extraction.propositions) {
    // Le Set écarte aussi les doublons présents dans le fichier lui-même.
    if (dejaVus.has(p.origineRef)) {
      ignores += 1;
      continue;
    }
    dejaVus.add(p.origineRef);
    aCreer.push({
      organizationId,
      source,
      origine: p.origineRef.split("#")[0] ?? "source",
      origineRef: p.origineRef,
      titre: p.titre,
      description: p.description ?? null,
      echeance: p.echeance ?? null,
      brandId,
      confiance: p.confiance,
    });
    proposes += 1;
  }

  if (aCreer.length > 0) {
    // skipDuplicates : filet en cas de course entre deux imports simultanés.
    await prisma.taskProposal.createMany({ data: aCreer, skipDuplicates: true });
  }

  await prisma.progressScan.create({
    data: {
      organizationId,
      source,
      origine,
      lanceParId,
      examines: extraction.examines,
      proposes,
      ignores,
      erreur: extraction.motif ?? null,
      dureeMs: debutMs ? Date.now() - debutMs : null,
    },
  });

  return {
    proposes,
    ignores,
    examines: extraction.examines,
    motif: extraction.motif,
  };
}

// ---------------------------------------------------------------------------
// Export Loop : actualiser ce qui est à moi, proposer le reste
// ---------------------------------------------------------------------------

export type ResultatLoop = {
  actualisees: number;
  ajoutees: number;
  proposees: number;
  ignorees: number;
  /** Sections du Loop qui ne correspondent à aucune marque connue. */
  sectionsInconnues: string[];
};

/**
 * Applique un export Loop.
 *
 * Trois sorts possibles pour une ligne, et un seul principe pour les
 * départager : **ce qui est déjà à moi s'actualise, ce qui ne l'est pas se
 * propose.** Un chef de publicité qui réimporte son Loop chaque lundi ne
 * doit pas avoir à réaccepter quarante tâches qu'il connaît déjà ; mais il
 * ne doit pas non plus voir apparaître sans son accord le travail d'une
 * marque qui n'est pas la sienne.
 *
 *  1. La tâche existe déjà (même clé d'origine) → on met à jour son échéance.
 *     C'est le cas courant d'un réimport hebdomadaire.
 *  2. Elle porte sur une de mes marques → elle entre directement au tableau.
 *  3. Sinon → proposition, à accepter ou écarter.
 */
export async function appliquerExportLoop(options: {
  organizationId: string;
  acteurId: string;
  /** Marques de l'acteur : celles dont les tâches entrent directement. */
  mesMarques: ReadonlySet<string>;
  nomFichier: string;
  lignes: {
    section: string;
    titre: string;
    echeance?: Date;
    statut?: string;
  }[];
  candidats: Candidat[];
  debutMs: number;
}): Promise<ResultatLoop> {
  const {
    organizationId,
    acteurId,
    mesMarques,
    nomFichier,
    lignes,
    candidats,
    debutMs,
  } = options;

  let actualisees = 0;
  let ajoutees = 0;
  let proposees = 0;
  let ignorees = 0;
  const inconnues = new Set<string>();

  // Deux requêtes, une fois pour toutes, au lieu de deux par ligne : sur un
  // export d'agence (plus de cent lignes), cela fait passer l'import de
  // plusieurs centaines d'allers-retours en base à une poignée.
  const clefs = lignes.map((l) => clefOrigine(l.section, l.titre));
  const tachesExistantes = new Map(
    (
      await prisma.task.findMany({
        where: { organizationId, origineRef: { in: clefs } },
        select: { id: true, origineRef: true, dueDate: true },
      })
    ).map((t) => [t.origineRef as string, t]),
  );
  const propositionsVues = new Set(
    (
      await prisma.taskProposal.findMany({
        where: { organizationId, source: "LOOP_PDF", origineRef: { in: clefs } },
        select: { origineRef: true },
      })
    ).map((p) => p.origineRef),
  );

  for (const ligne of lignes) {
    const clef = clefOrigine(ligne.section, ligne.titre);
    const brandId = rattacherMarque(ligne.section, candidats);
    if (!brandId) inconnues.add(ligne.section);

    // 1. Déjà présente : on actualise plutôt que de dupliquer. La carte tient
    //    compte des tâches créées plus haut dans ce même import (doublons de
    //    section+titre dans le fichier).
    const existante = tachesExistantes.get(clef);

    if (existante) {
      const memeDate =
        (existante.dueDate?.getTime() ?? null) === (ligne.echeance?.getTime() ?? null);
      if (!memeDate) {
        await prisma.task.update({
          where: { id: existante.id },
          data: { dueDate: ligne.echeance ?? null },
        });
        actualisees += 1;
      } else {
        ignorees += 1;
      }
      continue;
    }

    // 2. Une de mes marques : elle entre directement dans mon espace.
    if (brandId && mesMarques.has(brandId)) {
      const creee = await prisma.task.create({
        data: {
          organizationId,
          title: ligne.titre.slice(0, 300),
          brandId,
          dueDate: ligne.echeance ?? null,
          status: "A_FAIRE",
          assigneeId: acteurId,
          createdById: acteurId,
          origineRef: clef,
        },
        select: { id: true },
      });
      // Enregistrée dans la carte : un doublon plus loin dans le fichier sera
      // actualisé, pas recréé (ce qui violerait la contrainte d'unicité).
      tachesExistantes.set(clef, {
        id: creee.id,
        origineRef: clef,
        dueDate: ligne.echeance ?? null,
      });
      ajoutees += 1;
      continue;
    }

    // 3. Le reste attend une décision — sauf ce qui a déjà été proposé (y
    //    compris un doublon rencontré plus haut dans ce même fichier).
    if (propositionsVues.has(clef)) {
      ignorees += 1;
      continue;
    }
    propositionsVues.add(clef);

    await prisma.taskProposal.create({
      data: {
        organizationId,
        source: "LOOP_PDF",
        origine: `${nomFichier} — ${ligne.section}`,
        origineRef: clef,
        titre: ligne.titre.slice(0, 300),
        echeance: ligne.echeance ?? null,
        brandId,
        // Lu littéralement dans un tableau structuré : ce n'est pas une
        // interprétation, contrairement à ce que produit l'assistant.
        confiance: "CONFIRME",
      },
    });
    proposees += 1;
  }

  await prisma.progressScan.create({
    data: {
      organizationId,
      source: "LOOP_PDF",
      origine: nomFichier,
      lanceParId: acteurId,
      examines: lignes.length,
      proposes: proposees + ajoutees,
      ignores: ignorees,
      // Une section qui ne correspond à aucune marque n'est pas une erreur :
      // ses tâches partent en proposition sans marque, à arbitrer. Le champ
      // `erreur` reste donc réservé aux vrais échecs, pour ne pas faire passer
      // un import réussi pour une panne (dans les diagnostics comme à l'écran).
      erreur: null,
      dureeMs: Date.now() - debutMs,
    },
  });

  return {
    actualisees,
    ajoutees,
    proposees,
    ignorees,
    sectionsInconnues: [...inconnues],
  };
}
