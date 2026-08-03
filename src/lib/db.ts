import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Client Prisma partagé.
 *
 * Prisma 7 exige un adaptateur de pilote : la chaîne de connexion ne vit
 * plus dans le schéma. `PrismaPg` fonctionne aussi bien sur le PostgreSQL
 * portable de développement que sur Neon en production — seul DATABASE_URL
 * change.
 *
 * En développement, Next recharge les modules à chaque modification :
 * sans le cache global, chaque rechargement ouvrirait un nouveau pool de
 * connexions jusqu'à saturer PostgreSQL.
 */

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL est absent. Copier .env.example vers .env, puis lancer « npm run db:start ».",
  );
}

function createPrismaClient() {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    log:
      process.env.NODE_ENV === "development"
        ? ["warn", "error"]
        : ["error"],
  });
}

const globalForPrisma = globalThis as unknown as {
  prisma?: ReturnType<typeof createPrismaClient>;
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
