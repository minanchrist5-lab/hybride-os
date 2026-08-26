import { prisma } from "@/lib/db";
import { peut, type Acteur } from "@/lib/auth/permissions";
import { calculerScenario, numeroDevis } from "@/lib/finance";
import {
  CategorieBudget,
  NiveauScenario,
  StatutDevis,
} from "@/generated/prisma/enums";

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

type LigneDerivee = {
  categorie: CategorieBudget;
  code: string | null;
  description: string;
  quantite: number;
  unite: string;
  prixVente: number;
};

/** Devine la catégorie budgétaire d'un poste d'après son intitulé. */
function categoriser(texte: string): CategorieBudget {
  const t = texte.toLowerCase();
  if (/vid[ée]o|tournage|shoot|film|montage|photo|captation|motion|production/.test(t))
    return "PRODUCTION";
  if (/m[ée]dia|sponsor|publicit|\bads?\b|display|diffusion|espace|boost|influence/.test(t))
    return "ACHAT_MEDIA";
  if (/impress|print|flyer|affich|banderole|kakemono|roll ?up|b[âa]che|plv/.test(t))
    return "IMPRESSION";
  if (/honorair|conseil|strat[ée]gie|consult|accompagnement|pilotage/.test(t))
    return "HONORAIRES";
  if (/d[ée]placement|transport|voyage|logistique|h[ée]bergement/.test(t))
    return "DEPLACEMENT";
  if (/mat[ée]riel|[ée]quipement|location|r[ée]gie|d[ée]cor/.test(t))
    return "MATERIEL";
  if (/prestataire|freelance|agence externe|sous-?traitance|comédien|voix|mannequin/.test(t))
    return "PRESTATAIRE";
  if (/impr[ée]vu|al[ée]a|marge de s[ée]curit/.test(t)) return "IMPREVUS";
  return "AUTRE";
}

/**
 * Extrait un montant estimatif d'un texte libre (« 500 000 à 800 000 FCFA »,
 * « ~1,2M », « à chiffrer »). Une fourchette donne sa moyenne. Sans nombre
 * exploitable, on renvoie 0 : la ligne existe, son montant reste à saisir.
 */
function estimerMontant(texte: string): number {
  const nombres: number[] = [];
  // Repère les groupes de chiffres, séparateurs de milliers tolérés, avec un
  // éventuel suffixe « M » (millions) ou « k » (milliers).
  const motif = /(\d[\d\s.]*)\s*(m|k)?/gi;
  let m: RegExpExecArray | null;
  while ((m = motif.exec(texte)) !== null) {
    const brut = m[1].replace(/[\s.]/g, "");
    if (!brut) continue;
    let valeur = Number(brut);
    if (!Number.isFinite(valeur)) continue;
    const suffixe = m[2]?.toLowerCase();
    if (suffixe === "m") valeur *= 1_000_000;
    else if (suffixe === "k") valeur *= 1_000;
    if (valeur > 0) nombres.push(valeur);
  }
  if (nombres.length === 0) return 0;
  const moyenne = nombres.reduce((a, b) => a + b, 0) / nombres.length;
  // Arrondi au millier : un estimatif n'a pas à afficher de fausse précision.
  return Math.round(moyenne / 1000) * 1000;
}

type ContenuReco = {
  budgetIndicatif?: { poste?: string; montant?: string }[];
  dispositif?: { canal?: string; role?: string; actions?: string[] }[];
};

/**
 * Traduit le contenu d'une reco en lignes budgétaires.
 *
 * On privilégie le « budget indicatif » quand l'IA en a produit un : ce sont
 * les postes déjà pensés en termes de dépense. À défaut, on retombe sur le
 * dispositif — un canal, ce qu'on y fait — qui donne des lignes à chiffrer.
 */
export function lignesDepuisReco(contenu: unknown): LigneDerivee[] {
  const c = (contenu ?? {}) as ContenuReco;
  const lignes: LigneDerivee[] = [];

  for (const poste of c.budgetIndicatif ?? []) {
    const description = (poste.poste ?? "").trim();
    if (description.length < 2) continue;
    lignes.push({
      categorie: categoriser(description),
      code: null,
      description: description.slice(0, 300),
      quantite: 1,
      unite: "forfait",
      prixVente: estimerMontant(poste.montant ?? ""),
    });
  }

  // Sans budget indicatif, le dispositif fournit la matière : un canal par
  // ligne, ses actions en description, montant à saisir.
  if (lignes.length === 0) {
    for (const bloc of c.dispositif ?? []) {
      const canal = (bloc.canal ?? "").trim();
      if (canal.length < 2) continue;
      const actions = (bloc.actions ?? []).filter(Boolean).join(" ; ");
      const description = actions ? `${canal} — ${actions}` : canal;
      lignes.push({
        categorie: categoriser(`${canal} ${actions}`),
        code: null,
        description: description.slice(0, 300),
        quantite: 1,
        unite: "forfait",
        prixVente: 0,
      });
    }
  }

  return lignes.slice(0, 60);
}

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
