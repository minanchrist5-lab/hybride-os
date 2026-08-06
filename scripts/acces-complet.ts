/**
 * Ouvre l'accès complet à toute l'équipe.
 *
 * Attribue le rôle BU Manager — qui porte toutes les permissions — à chaque
 * compte de l'agence, et retire les comptes de recette.
 *
 * À utiliser pour une phase de test où chacun doit pouvoir atteindre tous les
 * écrans. En exploitation normale, le cloisonnement par marque est ce qui
 * évite qu'un chef de publicité voie le portefeuille d'un autre : `npm run
 * sync-roles` rend à chacun le rôle de son métier.
 *
 *   DATABASE_URL="..." npx tsx scripts/acces-complet.ts --confirmer
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import "dotenv/config";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/** Domaine des comptes de recette, à retirer. */
const DOMAINE_RECETTE = "@agencex.ci";

async function main() {
  const confirme = process.argv.includes("--confirmer");
  const distante = !process.env.DATABASE_URL?.includes("localhost");
  console.log(
    `\n${confirme ? "Application" : "Simulation"} sur ${distante ? "une base DISTANTE" : "la base locale"}.\n`,
  );

  const org = await prisma.organization.findFirst({ select: { id: true } });
  if (!org) throw new Error("Aucune organisation.");

  const buManager = await prisma.role.findUnique({
    where: { organizationId_key: { organizationId: org.id, key: "bu_manager" } },
    select: { id: true, label: true },
  });
  if (!buManager) throw new Error("Rôle bu_manager introuvable.");

  const recette = await prisma.user.findMany({
    where: { email: { endsWith: DOMAINE_RECETTE } },
    select: { id: true, email: true },
  });

  const equipe = await prisma.user.findMany({
    where: { email: { not: { endsWith: DOMAINE_RECETTE } } },
    orderBy: { email: "asc" },
    select: {
      id: true,
      email: true,
      name: true,
      roles: { select: { role: { select: { key: true } } } },
    },
  });

  console.log(`Comptes de recette à retirer : ${recette.length}`);
  for (const r of recette) console.log(`  − ${r.email}`);

  console.log(`\nComptes à passer en accès complet : ${equipe.length}`);
  for (const u of equipe) {
    const actuel = u.roles[0]?.role.key ?? "aucun";
    console.log(
      `  ${u.email.padEnd(28)} ${actuel === "bu_manager" ? "déjà complet" : `${actuel} → bu_manager`}`,
    );
  }

  if (!confirme) {
    console.log("\nSimulation seulement. Relancer avec --confirmer.\n");
    return;
  }

  await prisma.user.deleteMany({
    where: { email: { endsWith: DOMAINE_RECETTE } },
  });

  let modifies = 0;
  for (const u of equipe) {
    // On remplace le rôle plutôt que d'en ajouter un : cumuler deux rôles
    // rendrait le retour en arrière ambigu.
    await prisma.userRole.deleteMany({ where: { userId: u.id } });
    await prisma.userRole.create({
      data: { userId: u.id, roleId: buManager.id },
    });
    modifies += 1;
  }

  await prisma.auditLog.create({
    data: {
      organizationId: org.id,
      actorType: "USER",
      actorId: equipe[0]?.id ?? null,
      action: "acces.ouverture_complete",
      entityType: "Organization",
      entityId: org.id,
      after: {
        comptes: modifies,
        recetteSupprimes: recette.length,
        motif: "Phase de test : chacun doit atteindre tous les écrans.",
      },
    },
  });

  const total = await prisma.user.count();
  console.log(
    `\n${modifies} compte(s) en accès complet, ${recette.length} compte(s) de recette retiré(s).`,
  );
  console.log(`${total} comptes au total.\n`);
}

main()
  .catch((erreur) => {
    console.error("\nÉchec :", erreur);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
