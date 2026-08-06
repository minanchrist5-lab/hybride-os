/**
 * Remise à zéro du contenu de travail.
 *
 * Efface ce qui a été produit dans l'application — briefs, projets, tâches,
 * calendriers, bilans, journaux — et laisse intact le référentiel qui vient
 * du dispatching de l'agence : organisation, clients, marques, passeports,
 * affectations, rôles.
 *
 * La frontière n'est pas arbitraire. Les marques et leurs passeports ne sont
 * pas du contenu applicatif : ce sont des données métier transcrites d'un
 * document de cadrage. Les effacer imposerait de tout ressaisir, alors que
 * l'intention est de repartir d'une base de travail propre.
 *
 * Deux garde-fous, parce qu'une suppression ne se rattrape pas :
 *   - rien n'est supprimé sans `--confirmer` ;
 *   - le script énumère d'abord, chiffre par chiffre, ce qu'il retirerait.
 *
 *   npm run reinitialiser                (énumère)
 *   npm run reinitialiser -- --confirmer (supprime)
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import "dotenv/config";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/**
 * Ordre de suppression : des feuilles vers les racines.
 *
 * La plupart des relations sont en cascade, mais s'appuyer dessus rendrait le
 * script dépendant du schéma. Supprimer explicitement, dans l'ordre, reste
 * lisible et survit à un changement de contrainte.
 */
const TABLES = [
  "postPerformance",
  "postMedia",
  "postVariant",
  "post",
  "editorialCalendar",
  "keyDate",
  "campaign",
  "contentPillar",
  "rapportDigital",
  "brainstormingContribution",
  "brainstorming",
  "recommandation",
  "productionDossier",
  "intentNote",
  "artDirection",
  "timeEntry",
  "taskChecklistItem",
  "taskDependency",
  "taskContributor",
  "task",
  "taskProposal",
  "progressScan",
  "budgetLine",
  "budget",
  "deliverableVersion",
  "approval",
  "deliverable",
  "shareLink",
  "project",
  "brief",
  "notification",
  "automationRun",
  "automationRule",
  "domainEvent",
  "auditLog",
  "passportChangeProposal",
  "passportEntry",
  "passportVersion",
  "asset",
] as const;

async function main() {
  const confirme = process.argv.includes("--confirmer");
  const distante = !process.env.DATABASE_URL?.includes("localhost");

  console.log(
    `\n${confirme ? "Remise à zéro" : "Simulation"} sur ${distante ? "une base DISTANTE" : "la base locale"}.\n`,
  );

  console.log("À supprimer :");
  let total = 0;
  const compte = new Map<string, number>();
  for (const table of TABLES) {
    let n = 0;
    try {
      // @ts-expect-error accès dynamique au modèle
      n = await prisma[table].count();
    } catch {
      // Table absente du schéma : on l'ignore plutôt que d'échouer.
      continue;
    }
    compte.set(table, n);
    total += n;
    if (n > 0) console.log(`  ${table.padEnd(26)} ${n}`);
  }
  console.log(`  ${"TOTAL".padEnd(26)} ${total}`);

  console.log("\nConservé (référentiel du dispatching) :");
  for (const table of [
    "organization",
    "client",
    "brand",
    "brandPassport",
    "passportSection",
    "brandAssignment",
    "role",
    "user",
  ]) {
    // @ts-expect-error accès dynamique au modèle
    console.log(`  ${table.padEnd(26)} ${await prisma[table].count()}`);
  }

  if (!confirme) {
    console.log("\nSimulation seulement. Relancer avec --confirmer.\n");
    return;
  }

  let supprimes = 0;
  for (const table of TABLES) {
    if (!compte.has(table)) continue;
    try {
      // @ts-expect-error accès dynamique au modèle
      const r = await prisma[table].deleteMany({});
      supprimes += r.count;
    } catch (erreur) {
      console.error(`  échec sur ${table} :`, erreur);
      throw erreur;
    }
  }

  console.log(`\n${supprimes} enregistrement(s) supprimé(s).`);

  const restant = await prisma.brand.count();
  console.log(`${restant} marques et leurs passeports sont intacts.\n`);
}

main()
  .catch((erreur) => {
    console.error("\nÉchec de la remise à zéro :", erreur);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
