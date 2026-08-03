/**
 * Synchronise les rôles système en base avec leur définition dans le code.
 *
 * Les permissions d'un rôle système évoluent avec l'application : ce script
 * applique la définition courante sans toucher aux rôles sur mesure ni aux
 * affectations d'utilisateurs.
 *
 *   npm run sync-roles                      (base locale)
 *   DATABASE_URL="..." npm run sync-roles   (base de production)
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { ROLES_SYSTEME } from "../src/lib/auth/permissions";
import "dotenv/config";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const organisations = await prisma.organization.findMany({
    select: { id: true, name: true },
  });

  for (const org of organisations) {
    console.log(`\n${org.name}`);
    for (const definition of ROLES_SYSTEME) {
      const avant = await prisma.role.findUnique({
        where: {
          organizationId_key: { organizationId: org.id, key: definition.key },
        },
        select: { permissions: true },
      });

      await prisma.role.upsert({
        where: {
          organizationId_key: { organizationId: org.id, key: definition.key },
        },
        update: {
          label: definition.label,
          description: definition.description,
          permissions: definition.permissions,
        },
        create: {
          organizationId: org.id,
          key: definition.key,
          label: definition.label,
          description: definition.description,
          permissions: definition.permissions,
          isSystem: true,
        },
      });

      const ecart = definition.permissions.length - (avant?.permissions.length ?? 0);
      const detail =
        avant === null
          ? "créé"
          : ecart === 0
            ? "inchangé"
            : ecart > 0
              ? `+${ecart} permission(s)`
              : `${ecart} permission(s)`;
      console.log(
        `  ${definition.label.padEnd(28)} ${String(definition.permissions.length).padStart(2)} permissions  (${detail})`,
      );
    }
  }
  console.log();
}

main()
  .catch((erreur) => {
    console.error("\nÉchec :", erreur);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
