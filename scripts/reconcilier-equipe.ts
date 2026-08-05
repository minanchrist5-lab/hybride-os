/**
 * Réconciliation d'identités après résolution des alias.
 *
 * Le dispatching initial ne donnait que des alias : « DA », « MC ». Une fois
 * les personnes nommées, il faut rapprocher la base de la réalité — et deux
 * cas se présentent, qui ne se traitent pas pareil :
 *
 *  - **Renommer** : l'alias désignait bien une personne distincte, on lui
 *    donne son nom et son identifiant.
 *  - **Fusionner** : l'alias désignait quelqu'un qui a déjà un compte. Ses
 *    affectations et ses tâches doivent rejoindre le compte réel *avant* que
 *    le compte fantôme disparaisse, sinon on perd du travail au passage.
 *
 * Idempotent : relancé, il constate que tout est déjà en place.
 *
 *   DATABASE_URL="..." npx tsx scripts/reconcilier-equipe.ts
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import "dotenv/config";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/** Alias à renommer : l'ancien identifiant, le nom et l'identifiant réels. */
const RENOMMAGES = [
  { ancien: "mc@lagencex.com", nom: "ORIANE ARIKOOA", nouveau: "oriane@lagencex.com" },
];

/** Alias à absorber dans un compte existant. */
const FUSIONS = [{ absorbe: "da@lagencex.com", vers: "presley@lagencex.com" }];

async function main() {
  const distante = !process.env.DATABASE_URL?.includes("localhost");
  console.log(`\nRéconciliation sur ${distante ? "une base DISTANTE" : "la base locale"}.\n`);

  for (const r of RENOMMAGES) {
    const compte = await prisma.user.findUnique({
      where: { email: r.ancien },
      select: { id: true, name: true },
    });
    if (!compte) {
      console.log(`  ${r.ancien} : déjà renommé ou absent.`);
      continue;
    }
    // L'identifiant ne peut changer que s'il est libre.
    const occupe = await prisma.user.findUnique({ where: { email: r.nouveau } });
    if (occupe) {
      console.log(`  ${r.nouveau} est déjà pris : renommage abandonné.`);
      continue;
    }
    await prisma.user.update({
      where: { id: compte.id },
      data: { name: r.nom, email: r.nouveau },
    });
    console.log(`  ${r.ancien} → ${r.nom} <${r.nouveau}>`);
  }

  for (const f of FUSIONS) {
    const absorbe = await prisma.user.findUnique({
      where: { email: f.absorbe },
      select: { id: true, name: true },
    });
    if (!absorbe) {
      console.log(`  ${f.absorbe} : déjà fusionné ou absent.`);
      continue;
    }
    const cible = await prisma.user.findUnique({
      where: { email: f.vers },
      select: { id: true, name: true },
    });
    if (!cible) {
      console.log(`  ${f.vers} introuvable : fusion abandonnée.`);
      continue;
    }

    // 1. Les affectations de marque. Celles que la cible possède déjà sont
    //    des doublons du dispatching : les écarter est précisément ce qu'on
    //    cherchait à faire.
    const affectations = await prisma.brandAssignment.findMany({
      where: { userId: absorbe.id },
      select: { id: true, brandId: true, metier: true, isLead: true },
    });
    let deplacees = 0;
    let doublons = 0;
    for (const a of affectations) {
      const existe = await prisma.brandAssignment.findFirst({
        where: { brandId: a.brandId, userId: cible.id, metier: a.metier },
        select: { id: true },
      });
      if (existe) {
        await prisma.brandAssignment.delete({ where: { id: a.id } });
        doublons += 1;
        continue;
      }
      await prisma.brandAssignment.update({
        where: { id: a.id },
        data: { userId: cible.id },
      });
      deplacees += 1;
    }

    // 2. Le travail déjà attribué, qui ne doit pas disparaître avec le compte.
    const taches = await prisma.task.updateMany({
      where: { assigneeId: absorbe.id },
      data: { assigneeId: cible.id },
    });
    const contributions = await prisma.brainstormingContribution.updateMany({
      where: { authorId: absorbe.id },
      data: { authorId: cible.id },
    });
    const projets = await prisma.project.updateMany({
      where: { ownerId: absorbe.id },
      data: { ownerId: cible.id },
    });

    await prisma.user.delete({ where: { id: absorbe.id } });

    console.log(
      `  ${absorbe.name} fusionné dans ${cible.name} : ` +
        `${deplacees} affectation(s) déplacée(s), ${doublons} doublon(s) résolu(s), ` +
        `${taches.count} tâche(s), ${contributions.count} contribution(s), ${projets.count} projet(s).`,
    );
  }

  const restants = await prisma.user.count({ where: { status: "ACTIF" } });
  const aConfirmer = await prisma.user.count({
    where: { name: { contains: "à confirmer" } },
  });
  console.log(
    `\n${restants} comptes actifs · ${aConfirmer} identité(s) encore à confirmer.\n`,
  );
}

main()
  .catch((erreur) => {
    console.error("\nÉchec de la réconciliation :", erreur);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
