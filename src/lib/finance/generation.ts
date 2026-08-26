import { prisma } from "@/lib/db";
import { peut, type Acteur } from "@/lib/auth/permissions";
import { calculerScenario, numeroDevis } from "@/lib/finance";
import { NiveauScenario, StatutDevis } from "@/generated/prisma/enums";
import { lignesDepuisReco } from "./derivation";

export { lignesDepuisReco } from "./derivation";

/**
 * Génération d'un budget et d'un devis à partir d'une recommandation validée.
 *
 * Le principe : une reco validée engage l'agence. Plutôt que de repartir d'une
 * page blanche, on transforme son dispositif en lignes budgétaires — chaque
 * poste chiffré devient une ligne, chaque canal du dispositif une piste — puis
 * l'équipe ajuste, ajoute, retire et fixe les montants. Rien n'est figé : les
 * lignes restent éditables, et le devis brouillon se régénère depuis le budget
 * tant qu'il n'a pas été émis.
 */

/** Code projet lisible : préfixe marque, année, rang dans l'année. */
async function genererCodeProjet(
  organizationId: string,
  nomMarque: string,
): Promise<string> {
  const annee = new Date().getFullYear();
  const prefixe =
    nomMarque
      .toUpperCase()
      .normalize("NFD")
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 6) || "PROJ";
  const deja = await prisma.project.count({
    where: { organizationId, code: { startsWith: `${prefixe}-${annee}-` } },
  });
  for (let essai = deja + 1; essai < deja + 200; essai += 1) {
    const candidat = `${prefixe}-${annee}-${String(essai).padStart(3, "0")}`;
    const pris = await prisma.project.findFirst({
      where: { organizationId, code: candidat },
      select: { id: true },
    });
    if (!pris) return candidat;
  }
  return `${prefixe}-${annee}-${Date.now()}`;
}

export type ResultatGeneration = {
  projectId: string;
  budgetId: string;
  dejaGenere: boolean;
};

/**
 * Ouvre (ou retrouve) le projet de la reco, y crée un budget à trois niveaux,
 * remplit le scénario « Recommandé » depuis le dispositif, et pose un devis
 * brouillon. Idempotent : rappelée sur une reco déjà traitée, elle ne double
 * rien et signale `dejaGenere`.
 *
 * Renvoie null si l'acteur n'a pas le droit de chiffrer cette marque, ou si la
 * reco est introuvable : la validation, elle, a déjà eu lieu — la génération
 * est un plus, pas une condition.
 */
export async function genererBudgetEtDevisDepuisReco(
  acteur: Acteur,
  recoId: string,
): Promise<ResultatGeneration | null> {
  const reco = await prisma.recommandation.findFirst({
    where: { id: recoId, organizationId: acteur.organizationId },
    select: {
      id: true,
      brandId: true,
      briefId: true,
      titre: true,
      synthese: true,
      contenu: true,
      projectId: true,
      brand: { select: { name: true } },
    },
  });
  if (!reco) return null;
  if (!peut(acteur, "budget.creer", { brandId: reco.brandId })) return null;

  // 1. Le projet : celui du brief s'il existe, sinon celui déjà lié à la reco,
  //    sinon un nouveau. Le briefId n'est repris que s'il est encore libre
  //    (contrainte d'unicité côté projet).
  let projectId = reco.projectId ?? null;

  if (!projectId && reco.briefId) {
    const parBrief = await prisma.project.findFirst({
      where: { organizationId: acteur.organizationId, briefId: reco.briefId },
      select: { id: true },
    });
    if (parBrief) projectId = parBrief.id;
  }

  if (!projectId) {
    const briefLibre =
      reco.briefId &&
      !(await prisma.project.findFirst({
        where: { briefId: reco.briefId },
        select: { id: true },
      }));
    const projet = await prisma.project.create({
      data: {
        organizationId: acteur.organizationId,
        brandId: reco.brandId,
        briefId: briefLibre ? reco.briefId : null,
        code: await genererCodeProjet(acteur.organizationId, reco.brand.name),
        name: reco.titre,
        description: reco.synthese,
        status: "A_QUALIFIER",
        ownerId: acteur.id,
        createdById: acteur.id,
      },
      select: { id: true },
    });
    projectId = projet.id;
  }

  // Mémorise le lien reco → projet (navigation + idempotence).
  if (reco.projectId !== projectId) {
    await prisma.recommandation.update({
      where: { id: reco.id },
      data: { projectId },
    });
  }

  // 2. Le budget et ses trois scénarios. S'il existe déjà, on ne le touche pas
  //    — quelqu'un l'a peut-être déjà travaillé.
  const budgetExistant = await prisma.budget.findUnique({
    where: { projectId },
    select: { id: true },
  });
  if (budgetExistant) {
    return { projectId, budgetId: budgetExistant.id, dejaGenere: true };
  }

  const budget = await prisma.budget.create({
    data: {
      organizationId: acteur.organizationId,
      projectId,
      brandId: reco.brandId,
      note: `Généré depuis la recommandation « ${reco.titre} ».`,
      createdById: acteur.id,
      scenarios: {
        create: (
          [
            ["ESSENTIEL", "Essentiel"],
            ["RECOMMANDE", "Recommandé"],
            ["PREMIUM", "Premium"],
          ] as const
        ).map(([niveau, name]) => ({ niveau: niveau as NiveauScenario, name })),
      },
    },
    select: {
      id: true,
      scenarios: { select: { id: true, niveau: true } },
    },
  });

  const recommande = budget.scenarios.find((s) => s.niveau === "RECOMMANDE");
  if (!recommande) {
    return { projectId, budgetId: budget.id, dejaGenere: false };
  }

  // 3. Les lignes, tirées du dispositif, dans le scénario « Recommandé ».
  const lignes = lignesDepuisReco(reco.contenu);
  if (lignes.length > 0) {
    await prisma.budgetLine.createMany({
      data: lignes.map((l, i) => ({
        scenarioId: recommande.id,
        categorie: l.categorie,
        code: l.code,
        description: l.description,
        quantite: l.quantite,
        unite: l.unite,
        coutUnitaire: 0,
        prixVente: l.prixVente,
        position: i + 1,
      })),
    });
  }

  // 4. Le devis brouillon, figé sur ces lignes de départ (régénérable ensuite
  //    depuis le budget tant qu'il reste au brouillon).
  await creerDevisBrouillon({
    acteur,
    budgetId: budget.id,
    scenarioId: recommande.id,
    objet: `Offre — ${reco.titre}`,
  });

  return { projectId, budgetId: budget.id, dejaGenere: false };
}

/** Honoraires d'agence par défaut, comme sur les devis L'Agence X. */
const HONORAIRES_DEFAUT = 1500;
const TVA_CENTIEMES = 1800;

/**
 * Crée un devis au brouillon à partir des lignes actuelles d'un scénario.
 * Partagé par la génération et par la régénération manuelle.
 */
export async function creerDevisBrouillon(options: {
  acteur: Acteur;
  budgetId: string;
  scenarioId: string;
  objet: string;
}): Promise<{ id: string; numero: string } | null> {
  const { acteur, budgetId, scenarioId, objet } = options;

  const scenario = await prisma.budgetScenario.findFirst({
    where: { id: scenarioId },
    select: {
      name: true,
      lignes: {
        orderBy: { position: "asc" },
        select: {
          categorie: true,
          code: true,
          description: true,
          quantite: true,
          unite: true,
          coutUnitaire: true,
          prixVente: true,
          remiseCentiemes: true,
          taxRate: { select: { label: true, tauxCentiemes: true } },
        },
      },
    },
  });
  if (!scenario || scenario.lignes.length === 0) return null;

  const totaux = calculerScenario(
    scenario.lignes.map((l) => ({
      quantite: l.quantite,
      coutUnitaire: l.coutUnitaire,
      prixVente: l.prixVente,
      remiseCentiemes: l.remiseCentiemes,
      tauxTaxeCentiemes: l.taxRate?.tauxCentiemes ?? null,
    })),
  );

  const sousTotalHT = totaux.venteNette;
  const honoraires = Math.round((sousTotalHT * HONORAIRES_DEFAUT) / 10_000);
  const totalHT = sousTotalHT + honoraires;
  const tva = Math.round((totalHT * TVA_CENTIEMES) / 10_000);
  const totalTTC = totalHT + tva;

  const annee = new Date().getFullYear();
  const rang = await prisma.quote.count({
    where: {
      organizationId: acteur.organizationId,
      createdAt: { gte: new Date(annee, 0, 1) },
    },
  });

  const devis = await prisma.quote.create({
    data: {
      organizationId: acteur.organizationId,
      budgetId,
      scenarioId,
      numero: numeroDevis(annee, rang + 1),
      version: 1,
      statut: "BROUILLON" as StatutDevis,
      objet,
      lignesFigees: scenario.lignes.map((l) => ({
        categorie: l.categorie,
        code: l.code,
        description: l.description,
        quantite: l.quantite,
        unite: l.unite,
        prixVente: l.prixVente,
        remiseCentiemes: l.remiseCentiemes,
        taxe: l.taxRate?.label ?? null,
      })),
      honorairesCentiemes: HONORAIRES_DEFAUT,
      tvaCentiemes: TVA_CENTIEMES,
      sousTotalHT,
      totalHT,
      totalTaxes: tva,
      totalTTC,
      createdById: acteur.id,
    },
    select: { id: true, numero: true },
  });

  return devis;
}
