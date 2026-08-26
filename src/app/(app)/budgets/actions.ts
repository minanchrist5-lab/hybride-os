"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { calculerScenario, lireMontant, lirePourcentage, numeroDevis } from "@/lib/finance";
import {
  CategorieBudget,
  NiveauScenario,
  StatutDevis,
  StatutLigne,
} from "@/generated/prisma/enums";

export type EtatFormulaire = { erreur?: string; message?: string };

/**
 * Budgets et devis.
 *
 * Deux permissions distinctes : « budget.creer » pour bâtir, « devis.valider »
 * pour émettre au client. Un chef de publicité chiffre ; il ne s'auto-valide
 * pas son propre devis.
 */

async function budgetAutorise(
  acteur: Awaited<ReturnType<typeof exigerActeur>>,
  budgetId: string,
) {
  const budget = await prisma.budget.findFirst({
    where: { id: budgetId, organizationId: acteur.organizationId },
    select: { id: true, projectId: true, brandId: true },
  });
  if (!budget) return null;
  return peut(acteur, "budget.creer", { brandId: budget.brandId })
    ? budget
    : null;
}

/** Crée le budget d'un projet et ses trois scénarios. */
export async function creerBudget(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const projectId = String(formData.get("projectId") ?? "");

  const projet = await prisma.project.findFirst({
    where: { id: projectId, organizationId: acteur.organizationId },
    select: { id: true, brandId: true },
  });
  if (!projet || !peut(acteur, "budget.creer", { brandId: projet.brandId })) {
    return;
  }

  const existant = await prisma.budget.findUnique({
    where: { projectId },
    select: { id: true },
  });
  if (existant) return;

  // Les trois niveaux sont créés d'emblée : le client choisit entre des
  // périmètres, et un scénario vide se remplit plus vite qu'il ne se crée.
  await prisma.budget.create({
    data: {
      organizationId: acteur.organizationId,
      projectId,
      brandId: projet.brandId,
      createdById: acteur.id,
      scenarios: {
        create: (
          [
            ["ESSENTIEL", "Essentiel"],
            ["RECOMMANDE", "Recommandé"],
            ["PREMIUM", "Premium"],
          ] as const
        ).map(([niveau, name]) => ({
          niveau: niveau as NiveauScenario,
          name,
        })),
      },
    },
  });

  revalidatePath(`/budgets/${projectId}`);
  revalidatePath(`/projets/${projectId}`);
}

const SchemaLigne = z.object({
  scenarioId: z.string().min(1),
  categorie: z.nativeEnum(CategorieBudget),
  code: z.string().trim().max(24).optional(),
  description: z.string().trim().min(1, "La description est obligatoire.").max(2000),
  quantite: z.string().trim(),
  unite: z.string().trim().max(40).optional(),
  coutUnitaire: z.string().trim(),
  prixVente: z.string().trim(),
  remise: z.string().trim().optional(),
  taxRateId: z.string().optional(),
  supplierId: z.string().optional(),
});

export async function enregistrerLigne(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const analyse = SchemaLigne.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Saisie invalide." };
  }
  const d = analyse.data;

  const scenario = await prisma.budgetScenario.findFirst({
    where: { id: d.scenarioId },
    select: { id: true, budget: { select: { id: true, projectId: true, brandId: true } } },
  });
  if (!scenario) return { erreur: "Scénario introuvable." };
  if (!(await budgetAutorise(acteur, scenario.budget.id))) {
    return { erreur: "Droit insuffisant." };
  }

  const quantite = lireMontant(d.quantite);
  const coutUnitaire = lireMontant(d.coutUnitaire);
  const prixVente = lireMontant(d.prixVente);
  const remise = lirePourcentage(d.remise ?? "");

  if (quantite === null || coutUnitaire === null || prixVente === null) {
    return { erreur: "Montants illisibles : n'utilisez que des chiffres." };
  }
  if (remise === null) return { erreur: "Remise illisible." };
  if (remise > 10_000) return { erreur: "Une remise ne peut pas dépasser 100 %." };

  const dernier = await prisma.budgetLine.findFirst({
    where: { scenarioId: d.scenarioId },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  await prisma.budgetLine.create({
    data: {
      scenarioId: d.scenarioId,
      categorie: d.categorie,
      code: d.code?.toUpperCase() || null,
      description: d.description,
      quantite: Math.max(1, quantite),
      unite: d.unite || "forfait",
      coutUnitaire,
      prixVente,
      remiseCentiemes: remise,
      taxRateId: d.taxRateId || null,
      supplierId: d.supplierId || null,
      position: (dernier?.position ?? 0) + 1,
    },
  });

  revalidatePath(`/budgets/${scenario.budget.projectId}`);
  return { message: "Ligne ajoutée." };
}

export async function supprimerLigne(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const ligne = await prisma.budgetLine.findFirst({
    where: { id },
    select: {
      id: true,
      scenario: { select: { budget: { select: { id: true, projectId: true } } } },
    },
  });
  if (!ligne) return;
  if (!(await budgetAutorise(acteur, ligne.scenario.budget.id))) return;

  await prisma.budgetLine.delete({ where: { id } });
  revalidatePath(`/budgets/${ligne.scenario.budget.projectId}`);
}

export async function changerStatutLigne(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  const statut = String(formData.get("statut") ?? "");

  const ligne = await prisma.budgetLine.findFirst({
    where: { id },
    select: {
      id: true,
      scenario: { select: { budget: { select: { id: true, projectId: true } } } },
    },
  });
  if (!ligne) return;
  if (!(await budgetAutorise(acteur, ligne.scenario.budget.id))) return;
  if (!(statut in StatutLigne)) return;

  await prisma.budgetLine.update({
    where: { id },
    data: { statut: statut as StatutLigne },
  });
  revalidatePath(`/budgets/${ligne.scenario.budget.projectId}`);
}

/**
 * Fige un scénario en devis.
 *
 * Les lignes sont recopiées dans le devis : un devis envoyé ne doit pas
 * changer parce que quelqu'un a retouché le budget derrière.
 */
export async function emettreDevis(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const scenarioId = String(formData.get("scenarioId") ?? "");
  const objet = String(formData.get("objet") ?? "").trim();
  const conditions = String(formData.get("conditions") ?? "").trim();
  // Taux d'honoraires d'agence saisi à l'émission ; 15 % par défaut, comme
  // sur les devis de référence. Toujours entre 0 et 100 %.
  const honorairesSaisi = lirePourcentage(
    String(formData.get("honoraires") ?? ""),
  );
  const honorairesCentiemes =
    honorairesSaisi === null
      ? 1500
      : Math.min(10_000, Math.max(0, honorairesSaisi));
  const TVA_CENTIEMES = 1800;

  const scenario = await prisma.budgetScenario.findFirst({
    where: { id: scenarioId },
    select: {
      id: true,
      name: true,
      niveau: true,
      budget: { select: { id: true, projectId: true, brandId: true } },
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
  if (!scenario) return { erreur: "Scénario introuvable." };
  if (!peut(acteur, "devis.creer", { brandId: scenario.budget.brandId })) {
    return { erreur: "Droit insuffisant." };
  }
  if (scenario.lignes.length === 0) {
    return { erreur: "Ce scénario ne contient aucune ligne." };
  }

  const totaux = calculerScenario(
    scenario.lignes.map((l) => ({
      quantite: l.quantite,
      coutUnitaire: l.coutUnitaire,
      prixVente: l.prixVente,
      remiseCentiemes: l.remiseCentiemes,
      tauxTaxeCentiemes: l.taxRate?.tauxCentiemes ?? null,
    })),
  );

  const annee = new Date().getFullYear();
  const rang = await prisma.quote.count({
    where: {
      organizationId: acteur.organizationId,
      createdAt: { gte: new Date(annee, 0, 1) },
    },
  });

  // Totaux « à la L'Agence X » : sous-total des lignes, puis honoraires
  // d'agence en %, puis TVA sur le total HT. La marge des lignes reste un
  // indicateur interne ; le client ne voit que cette cascade.
  const sousTotalHT = totaux.venteNette;
  const honoraires = Math.round((sousTotalHT * honorairesCentiemes) / 10_000);
  const totalHT = sousTotalHT + honoraires;
  const tva = Math.round((totalHT * TVA_CENTIEMES) / 10_000);
  const totalTTC = totalHT + tva;

  const devis = await prisma.quote.create({
    data: {
      organizationId: acteur.organizationId,
      budgetId: scenario.budget.id,
      scenarioId: scenario.id,
      numero: numeroDevis(annee, rang + 1),
      version: 1,
      statut: "VALIDATION_INTERNE" as StatutDevis,
      objet: objet || `Offre ${scenario.name}`,
      conditions: conditions || null,
      // Copie figée : la source de vérité du devis est le devis lui-même.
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
      honorairesCentiemes,
      tvaCentiemes: TVA_CENTIEMES,
      sousTotalHT,
      totalHT,
      totalTaxes: tva,
      totalTTC,
      createdById: acteur.id,
    },
    select: { id: true, numero: true },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: acteur.organizationId,
      actorType: "USER",
      actorId: acteur.id,
      action: "devis.emis",
      entityType: "Quote",
      entityId: devis.id,
      after: { numero: devis.numero, totalTTC },
    },
  });

  await prisma.domainEvent.create({
    data: {
      organizationId: acteur.organizationId,
      type: "devis.emis",
      entityType: "Quote",
      entityId: devis.id,
      brandId: scenario.budget.brandId,
      projectId: scenario.budget.projectId,
      actorId: acteur.id,
      payload: { numero: devis.numero, niveau: scenario.niveau },
    },
  });

  revalidatePath(`/budgets/${scenario.budget.projectId}`);
  return { message: `Devis ${devis.numero} créé, en attente de validation.` };
}

/**
 * Régénère un devis resté au brouillon à partir des lignes actuelles du
 * budget. Sert au devis ouvert automatiquement à la validation d'une reco :
 * on ajuste le budget, puis on met le brouillon à jour d'un clic. Un devis
 * déjà émis (validation interne, envoyé…) n'est jamais réécrit — il est figé.
 */
export async function mettreAJourDevisBrouillon(
  formData: FormData,
): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const devis = await prisma.quote.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      id: true,
      statut: true,
      objet: true,
      honorairesCentiemes: true,
      scenarioId: true,
      budget: { select: { projectId: true, brandId: true } },
    },
  });
  if (!devis || !devis.scenarioId) return;
  if (devis.statut !== "BROUILLON") return;
  if (!peut(acteur, "devis.creer", { brandId: devis.budget.brandId })) return;

  const scenario = await prisma.budgetScenario.findFirst({
    where: { id: devis.scenarioId },
    select: {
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
  if (!scenario) return;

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
  const honoraires = Math.round((sousTotalHT * devis.honorairesCentiemes) / 10_000);
  const totalHT = sousTotalHT + honoraires;
  const TVA_CENTIEMES = 1800;
  const tva = Math.round((totalHT * TVA_CENTIEMES) / 10_000);
  const totalTTC = totalHT + tva;

  await prisma.quote.update({
    where: { id: devis.id },
    data: {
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
      tvaCentiemes: TVA_CENTIEMES,
      sousTotalHT,
      totalHT,
      totalTaxes: tva,
      totalTTC,
    },
  });

  revalidatePath(`/budgets/${devis.budget.projectId}`);
}

/** Décision du BU Manager sur un devis. */
export async function deciderDevis(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  const decision = String(formData.get("decision") ?? "");

  const devis = await prisma.quote.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      id: true,
      numero: true,
      budget: { select: { projectId: true, brandId: true } },
    },
  });
  if (!devis) return;
  if (!peut(acteur, "devis.valider", { brandId: devis.budget.brandId })) return;

  const statut: StatutDevis =
    decision === "accepter"
      ? "ENVOYE"
      : decision === "refuser"
        ? "REFUSE"
        : "BROUILLON";

  await prisma.quote.update({
    where: { id },
    data: {
      statut,
      decideLe: new Date(),
      emisLe: statut === "ENVOYE" ? new Date() : null,
    },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: acteur.organizationId,
      actorType: "USER",
      actorId: acteur.id,
      action: `devis.${decision}`,
      entityType: "Quote",
      entityId: id,
      after: { numero: devis.numero, statut },
    },
  });

  revalidatePath(`/budgets/${devis.budget.projectId}`);
}
