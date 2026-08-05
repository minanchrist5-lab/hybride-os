import { prisma } from "@/lib/db";
import type { SourceProposition } from "@/generated/prisma/enums";
import type { PropositionExtraite, ResultatExtraction } from "./extraction";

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

  for (const p of extraction.propositions) {
    const cree = await creerSiNouvelle(organizationId, source, brandId, p);
    if (cree) proposes += 1;
    else ignores += 1;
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

/**
 * Crée la proposition si sa clé d'origine n'a pas déjà été vue.
 *
 * On interroge avant d'écrire plutôt que d'attraper la violation de
 * contrainte : c'est le cas courant, pas le cas d'erreur, et un import de
 * deux cents lignes ne doit pas produire deux cents exceptions.
 */
async function creerSiNouvelle(
  organizationId: string,
  source: SourceProposition,
  brandId: string | null,
  p: PropositionExtraite,
): Promise<boolean> {
  const existante = await prisma.taskProposal.findFirst({
    where: { organizationId, source, origineRef: p.origineRef },
    select: { id: true },
  });
  if (existante) return false;

  await prisma.taskProposal.create({
    data: {
      organizationId,
      source,
      origine: p.origineRef.split("#")[0] ?? "source",
      origineRef: p.origineRef,
      titre: p.titre,
      description: p.description ?? null,
      echeance: p.echeance ?? null,
      brandId,
      confiance: p.confiance,
    },
  });
  return true;
}
