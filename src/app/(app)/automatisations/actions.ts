"use server";

import { revalidatePath } from "next/cache";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { traiterEvenements } from "@/lib/automatisation/moteur";
import { comporteEffetExterne } from "@/lib/automatisation/catalogue";
import { REGLES_USINE } from "@/lib/automatisation/regles-usine";

/**
 * Gestion des automatisations.
 *
 * Activer une règle est une décision : elle est tracée au journal d'audit,
 * et une règle à effet externe (email, SharePoint) porte un avertissement
 * explicite avant activation.
 */

export async function installerReglesUsine(): Promise<void> {
  const acteur = await exigerActeur();
  if (!peut(acteur, "automatisation.gerer")) return;

  for (const modele of REGLES_USINE) {
    const existante = await prisma.automationRule.findFirst({
      where: { organizationId: acteur.organizationId, libelle: modele.libelle },
      select: { id: true },
    });
    if (existante) continue;

    await prisma.automationRule.create({
      data: {
        organizationId: acteur.organizationId,
        libelle: modele.libelle,
        description: modele.description,
        declencheur: modele.declencheur ?? null,
        cron: modele.cron ?? null,
        conditions: modele.conditions,
        actions: modele.actions,
        effetExterne: comporteEffetExterne(modele.actions),
        // Toujours inactive à l'installation : c'est l'équipe qui décide.
        active: false,
        isSystem: true,
        createdById: acteur.id,
      },
    });
  }

  revalidatePath("/automatisations");
}

export async function basculerRegle(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  if (!peut(acteur, "automatisation.gerer")) return;

  const id = String(formData.get("id") ?? "");
  const regle = await prisma.automationRule.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: { id: true, libelle: true, active: true },
  });
  if (!regle) return;

  await prisma.automationRule.update({
    where: { id },
    data: { active: !regle.active },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: acteur.organizationId,
      actorType: "USER",
      actorId: acteur.id,
      action: regle.active ? "automatisation.desactivee" : "automatisation.activee",
      entityType: "AutomationRule",
      entityId: id,
      before: { active: regle.active },
      after: { active: !regle.active, libelle: regle.libelle },
    },
  });

  revalidatePath("/automatisations");
}

/** Déclenche un passage du moteur à la demande. */
export async function executerMaintenant(): Promise<void> {
  const acteur = await exigerActeur();
  if (!peut(acteur, "automatisation.gerer")) return;

  await traiterEvenements();
  revalidatePath("/automatisations");
}

export async function changerResponsable(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  if (!peut(acteur, "automatisation.gerer")) return;

  const id = String(formData.get("id") ?? "");
  const responsableId = String(formData.get("responsableId") ?? "") || null;

  await prisma.automationRule.updateMany({
    where: { id, organizationId: acteur.organizationId },
    data: { responsableId },
  });

  revalidatePath("/automatisations");
}

