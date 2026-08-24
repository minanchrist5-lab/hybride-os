/**
 * Génère un lien d'invitation neuf pour chaque membre de l'équipe.
 *
 *   npx vercel env pull .env.production.local   # récupère l'URL de prod
 *   npx tsx scripts/inviter-equipe.ts           # génère les liens
 *
 * Charge en priorité .env.production.local (base de production) puis, à
 * défaut, .env (base locale). Pour chaque utilisateur, révoque ses
 * invitations en attente et en émet une nouvelle. Le lien pointe vers l'app
 * en ligne. Les liens ne sont ni stockés ni journalisés : ce qui s'affiche
 * ici est la seule copie.
 */
import { existsSync } from "node:fs";
import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  creerJeton,
  dateExpiration,
  lienInvitation,
} from "../src/lib/invitations";
import type { Metier } from "../src/generated/prisma/enums";

config({
  path: existsSync(".env.production.local") ? ".env.production.local" : ".env",
});

const BASE = "https://hybride-os.vercel.app";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const distante = !process.env.DATABASE_URL?.includes("localhost");
  console.log(
    `\nGénération des liens sur ${distante ? "la base DISTANTE (production)" : "la base locale"}.\n`,
  );

  const utilisateurs = await prisma.user.findMany({
    where: { status: { not: "SUSPENDU" } },
    orderBy: { name: "asc" },
    select: {
      id: true,
      organizationId: true,
      email: true,
      name: true,
      metier: true,
      roles: { select: { role: { select: { key: true } } } },
    },
  });

  const liens: { nom: string; email: string; lien: string }[] = [];
  const ignores: string[] = [];

  for (const u of utilisateurs) {
    const roleKey = u.roles[0]?.role.key;
    if (!roleKey) {
      ignores.push(`${u.name} (${u.email}) — aucun rôle`);
      continue;
    }

    await prisma.invitation.updateMany({
      where: { organizationId: u.organizationId, email: u.email, statut: "EN_ATTENTE" },
      data: { statut: "REVOQUEE", revoqueeLe: new Date() },
    });

    const { jeton, empreinte } = creerJeton();
    await prisma.invitation.create({
      data: {
        organizationId: u.organizationId,
        email: u.email,
        nom: u.name,
        metier: u.metier as Metier,
        roleKey,
        tokenHash: empreinte,
        expiresAt: dateExpiration(),
      },
    });

    liens.push({ nom: u.name, email: u.email, lien: lienInvitation(jeton, BASE) });
  }

  console.log(`${liens.length} lien(s) généré(s). Valables 14 jours.\n`);
  for (const l of liens) {
    console.log(`— ${l.nom}  <${l.email}>`);
    console.log(`  ${l.lien}\n`);
  }
  if (ignores.length > 0) {
    console.log("Ignorés :");
    for (const i of ignores) console.log(`  · ${i}`);
  }
}

main()
  .catch((e) => {
    console.error("\nÉchec :", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
