/**
 * Installation des règles d'usine, et activation choisie.
 *
 * Équivalent en ligne de commande du bouton « Installer les règles d'usine ».
 * Il existe pour un cas précis : ajouter une règle livrée après coup sans
 * demander à quelqu'un d'ouvrir l'écran d'administration.
 *
 * Les règles arrivent **désactivées**, comme depuis l'écran. Seules celles
 * nommées par `--activer` sont mises en marche, et chaque activation est
 * tracée au journal d'audit — une règle qui se met à agir sans que personne
 * l'ait décidé serait pire qu'absente.
 *
 *   DATABASE_URL="..." npx tsx scripts/installer-regles.ts
 *   DATABASE_URL="..." npx tsx scripts/installer-regles.ts --activer <clef>
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { REGLES_USINE } from "../src/lib/automatisation/regles-usine";
import { comporteEffetExterne } from "../src/lib/automatisation/catalogue";
import "dotenv/config";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const aActiver = new Set(
    process.argv
      .filter((a, i) => process.argv[i - 1] === "--activer")
      .flatMap((a) => a.split(",")),
  );

  const org = await prisma.organization.findFirst();
  if (!org) throw new Error("Aucune organisation.");

  // Le BU Manager porte l'action : une règle installée sans auteur ne
  // laisserait pas de trace exploitable au journal.
  const auteur = await prisma.user.findFirst({
    where: { organizationId: org.id, roles: { some: { role: { key: "bu_manager" } } } },
    select: { id: true, name: true },
  });

  let installees = 0;
  let activees = 0;

  for (const modele of REGLES_USINE) {
    const existante = await prisma.automationRule.findFirst({
      where: { organizationId: org.id, libelle: modele.libelle },
      select: { id: true, active: true },
    });

    const id =
      existante?.id ??
      (
        await prisma.automationRule.create({
          data: {
            organizationId: org.id,
            libelle: modele.libelle,
            description: modele.description,
            declencheur: modele.declencheur ?? null,
            cron: modele.cron ?? null,
            conditions: modele.conditions,
            actions: modele.actions,
            effetExterne: comporteEffetExterne(modele.actions),
            active: false,
            isSystem: true,
            createdById: auteur?.id ?? null,
          },
          select: { id: true },
        })
      ).id;

    if (!existante) {
      installees += 1;
      console.log(`  + ${modele.libelle}`);
    }

    if (aActiver.has(modele.key) && !(existante?.active ?? false)) {
      await prisma.automationRule.update({ where: { id }, data: { active: true } });
      await prisma.auditLog.create({
        data: {
          organizationId: org.id,
          actorType: "USER",
          actorId: auteur?.id ?? null,
          action: "automatisation.activee",
          entityType: "AutomationRule",
          entityId: id,
          before: { active: false },
          after: { active: true, libelle: modele.libelle, via: "script" },
        },
      });
      activees += 1;
      console.log(`  ▶ activée : ${modele.libelle}`);
    }
  }

  const total = await prisma.automationRule.count({ where: { organizationId: org.id } });
  const actives = await prisma.automationRule.count({
    where: { organizationId: org.id, active: true },
  });
  console.log(
    `\n${installees} règle(s) installée(s), ${activees} activée(s).` +
      ` ${total} règles au total, dont ${actives} active(s).\n`,
  );
}

main()
  .catch((erreur) => {
    console.error("\nÉchec :", erreur);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
