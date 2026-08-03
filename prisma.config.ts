import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Les migrations doivent emprunter une connexion DIRECTE, pas le pooler.
 *
 * Neon (via Vercel) expose les deux : `DATABASE_URL` est poolée — bonne
 * pour l'application, mauvaise pour les migrations, car un pooler en mode
 * transaction ne supporte pas les verrous de session dont Prisma a besoin.
 * `DATABASE_URL_UNPOOLED` est la connexion directe.
 *
 * En développement local, seul `DATABASE_URL` existe : le repli s'applique.
 */
const urlMigrations =
  process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;

if (!urlMigrations) {
  throw new Error(
    "DATABASE_URL est absent. En local : « npm run db:start ». En CI : vérifier les variables du projet Vercel.",
  );
}

export default defineConfig({
  // Schéma découpé par domaine métier : un fichier .prisma par domaine.
  schema: "prisma/schema",
  datasource: {
    url: urlMigrations,
  },
  migrations: {
    path: "prisma/migrations",
    seed: "npx tsx prisma/seed.ts",
  },
});
