import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import "dotenv/config";

/**
 * Diagnostic : affiche les derniers imports Progress et, surtout, l'erreur
 * exacte enregistrée quand l'un d'eux a échoué. À lancer avec la base voulue
 * dans DATABASE_URL (locale par défaut, ou production pour reproduire un cas
 * signalé).
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const scans = await prisma.progressScan.findMany({
    orderBy: { createdAt: "desc" },
    take: 12,
    select: {
      createdAt: true,
      source: true,
      origine: true,
      erreur: true,
      dureeMs: true,
    },
  });

  if (scans.length === 0) {
    console.log("Aucun import enregistré.");
    return;
  }

  for (const s of scans) {
    const quand = s.createdAt.toISOString().slice(0, 16).replace("T", " ");
    const etat = s.erreur ? `❌ ${s.erreur}` : "✅ ok";
    console.log(`${quand}  ${s.source.padEnd(9)}  ${(s.origine ?? "—").slice(0, 32).padEnd(32)}  ${etat}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
