/**
 * Retrait des données de démonstration.
 *
 * Supprime les marques, clients et comptes fictifs créés pour la recette,
 * une fois le dispatching réel importé. Deux garde-fous, parce qu'une
 * suppression ne se rattrape pas :
 *
 *  1. Rien n'est supprimé sans `--confirmer`. Sans ce drapeau, le script
 *     se contente d'énumérer ce qu'il retirerait.
 *
 *  2. Une marque fictive qui porterait un vrai projet, un vrai brief ou un
 *     vrai calendrier n'est pas supprimée. Si quelqu'un a commencé à
 *     travailler dessus, ce n'est plus une donnée de démonstration : le
 *     script s'arrête et le dit, plutôt que d'emporter le travail avec.
 *
 *   npm run purger-demo               (énumère)
 *   npm run purger-demo -- --confirmer (supprime)
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import "dotenv/config";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/** Marques du jeu de recette, nommées explicitement. */
const MARQUES_DEMO = ["Sifca", "Nyafé", "Ivoire Mobilité", "Atlantique Digital"];

/** Comptes de recette : le domaine agencex.ci n'est pas celui de l'agence. */
const DOMAINE_DEMO = "@agencex.ci";

async function main() {
  const confirme = process.argv.includes("--confirmer");
  // Retirer les comptes de recette avant qu'un compte réel ait fait ses
  // preuves, c'est risquer de n'avoir plus aucune porte d'entrée. On peut
  // donc nettoyer les marques d'abord et les comptes ensuite.
  const garderComptes = process.argv.includes("--garder-comptes");
  const distante = !process.env.DATABASE_URL?.includes("localhost");

  console.log(
    `\n${confirme ? "Purge" : "Simulation"} sur ${distante ? "une base DISTANTE" : "la base locale"}.\n`,
  );

  const marques = await prisma.brand.findMany({
    where: { name: { in: MARQUES_DEMO } },
    select: {
      id: true,
      name: true,
      clientId: true,
      _count: { select: { projects: true, briefs: true, posts: true, calendars: true, campaigns: true } },
    },
  });

  const utilisateurs = garderComptes
    ? []
    : await prisma.user.findMany({
        where: { email: { endsWith: DOMAINE_DEMO } },
        select: { id: true, name: true, email: true },
      });

  if (marques.length === 0 && utilisateurs.length === 0) {
    console.log("Aucune donnée de démonstration : rien à faire.\n");
    return;
  }

  // -- Garde-fou : du vrai travail sur une marque fictive ? -----------------
  const occupees = marques.filter(
    (m) =>
      m._count.projects + m._count.briefs + m._count.posts +
      m._count.calendars + m._count.campaigns > 0,
  );

  if (occupees.length > 0) {
    console.error("Arrêt : ces marques de démonstration portent du travail réel.\n");
    for (const m of occupees) {
      const c = m._count;
      console.error(
        `  ${m.name} — ${c.projects} projet(s), ${c.briefs} brief(s), ${c.posts} publication(s), ${c.calendars} calendrier(s), ${c.campaigns} campagne(s)`,
      );
    }
    console.error(
      "\nLes déplacer vers une marque réelle avant de relancer, ou les supprimer depuis l'application.\n",
    );
    process.exit(1);
  }

  console.log(`Marques à supprimer (${marques.length}) :`);
  for (const m of marques) console.log(`  ${m.name}`);

  if (garderComptes) {
    console.log(
      "\nComptes de recette conservés (--garder-comptes) : ils resteront une porte d'entrée tant qu'un compte réel n'aura pas fait ses preuves.",
    );
  } else {
    console.log(`\nComptes à supprimer (${utilisateurs.length}) :`);
    for (const u of utilisateurs) console.log(`  ${u.name} <${u.email}>`);
  }

  // Les clients ne sont retirés que s'ils perdent leur dernière marque.
  const clientsCandidats = [...new Set(marques.map((m) => m.clientId))];
  const clientsVides: { id: string; name: string }[] = [];
  for (const id of clientsCandidats) {
    const client = await prisma.client.findUnique({
      where: { id },
      select: { id: true, name: true, _count: { select: { brands: true } } },
    });
    if (client && client._count.brands === marques.filter((m) => m.clientId === id).length) {
      clientsVides.push({ id: client.id, name: client.name });
    }
  }
  console.log(`\nClients devenus vides (${clientsVides.length}) :`);
  for (const c of clientsVides) console.log(`  ${c.name}`);

  if (!confirme) {
    console.log("\nSimulation seulement. Relancer avec --confirmer pour supprimer.\n");
    return;
  }

  // La cascade Prisma emporte passeports, sections et affectations.
  const m = await prisma.brand.deleteMany({ where: { id: { in: marques.map((x) => x.id) } } });
  const c = await prisma.client.deleteMany({ where: { id: { in: clientsVides.map((x) => x.id) } } });
  const u = await prisma.user.deleteMany({ where: { id: { in: utilisateurs.map((x) => x.id) } } });

  console.log(
    `\nSupprimé : ${m.count} marque(s), ${c.count} client(s), ${u.count} compte(s).`,
  );

  const restantes = await prisma.brand.count();
  const restants = await prisma.user.count();
  console.log(`Restent ${restantes} marques et ${restants} comptes.\n`);
}

main()
  .catch((erreur) => {
    console.error("\nÉchec de la purge :", erreur);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
