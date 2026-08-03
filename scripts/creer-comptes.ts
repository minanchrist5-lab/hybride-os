/**
 * Création des comptes de l'équipe.
 *
 * Génère un mot de passe aléatoire fort et DIFFÉRENT par compte, l'affiche
 * une seule fois, et n'enregistre que son condensat bcrypt.
 *
 *   DATABASE_URL="..." npx tsx scripts/creer-comptes.ts
 *
 * Idempotent : un compte déjà présent est ignoré, jamais écrasé — relancer
 * le script ne réinitialise donc aucun mot de passe existant.
 *
 * Les noms sont des valeurs de départ : à remplacer par l'équipe réelle.
 * Pour changer un mot de passe : npm run mdp
 */
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import type { Metier } from "../src/generated/prisma/enums";
import { ROLES_SYSTEME } from "../src/lib/auth/permissions";
import "dotenv/config";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/**
 * Mot de passe aléatoire lisible à l'oral : pas de caractères ambigus
 * (0/O, 1/l/I), et garanti conforme à la politique (majuscule, minuscule,
 * chiffre, 16 caractères).
 */
function genererMotDePasse(): string {
  const MINUSCULES = "abcdefghijkmnpqrstuvwxyz";
  const MAJUSCULES = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const CHIFFRES = "23456789";
  const TOUT = MINUSCULES + MAJUSCULES + CHIFFRES;

  const piocher = (alphabet: string) =>
    alphabet[randomBytes(1)[0] % alphabet.length];

  // Une occurrence garantie de chaque classe, puis remplissage aléatoire.
  const caracteres = [
    piocher(MAJUSCULES),
    piocher(MINUSCULES),
    piocher(CHIFFRES),
    ...Array.from({ length: 13 }, () => piocher(TOUT)),
  ];

  // Mélange de Fisher-Yates avec une source cryptographique.
  for (let i = caracteres.length - 1; i > 0; i--) {
    const j = randomBytes(1)[0] % (i + 1);
    [caracteres[i], caracteres[j]] = [caracteres[j], caracteres[i]];
  }

  return caracteres.join("");
}

const EQUIPE: {
  email: string;
  name: string;
  metier: Metier;
  jobTitle: string;
  role: string;
}[] = [
  {
    email: "bu.manager@agencex.ci",
    name: "BU Manager",
    metier: "DIRECTION",
    jobTitle: "BU Manager",
    role: "bu_manager",
  },
  {
    email: "chef1@agencex.ci",
    name: "Chef de publicité 1",
    metier: "CHEF_DE_PUBLICITE",
    jobTitle: "Chef de publicité",
    role: "chef_de_publicite",
  },
  {
    email: "chef2@agencex.ci",
    name: "Chef de publicité 2",
    metier: "CHEF_DE_PUBLICITE",
    jobTitle: "Chef de publicité",
    role: "chef_de_publicite",
  },
  {
    email: "da@agencex.ci",
    name: "Direction artistique",
    metier: "DIRECTION_ARTISTIQUE",
    jobTitle: "Directeur artistique",
    role: "direction_artistique",
  },
  {
    email: "cm@agencex.ci",
    name: "Community Manager",
    metier: "COMMUNITY_MANAGEMENT",
    jobTitle: "Community Manager",
    role: "community_manager",
  },
  {
    email: "production@agencex.ci",
    name: "Production",
    metier: "PRODUCTION",
    jobTitle: "Responsable production",
    role: "production",
  },
  {
    email: "admin@agencex.ci",
    name: "Administrateur",
    metier: "ADMINISTRATION",
    jobTitle: "Administrateur technique",
    role: "administrateur",
  },
];

async function main() {
  const distante = !process.env.DATABASE_URL?.includes("localhost");
  console.log(
    `\nCréation des comptes sur ${distante ? "une base DISTANTE" : "la base locale"}.\n`,
  );

  // -- Organisation ---------------------------------------------------------
  let org = await prisma.organization.findFirst();
  if (!org) {
    org = await prisma.organization.create({
      data: {
        name: "Agence X",
        slug: "agence-x",
        currency: "XOF",
        timezone: "Africa/Abidjan",
        locale: "fr-CI",
      },
    });
    console.log("Organisation « Agence X » créée.");
  }

  // -- Rôles système --------------------------------------------------------
  for (const definition of ROLES_SYSTEME) {
    await prisma.role.upsert({
      where: {
        organizationId_key: { organizationId: org.id, key: definition.key },
      },
      update: { permissions: definition.permissions, label: definition.label },
      create: {
        organizationId: org.id,
        key: definition.key,
        label: definition.label,
        description: definition.description,
        permissions: definition.permissions,
        isSystem: true,
      },
    });
  }
  console.log(`${ROLES_SYSTEME.length} rôles système à jour.\n`);

  // -- Comptes --------------------------------------------------------------
  const identifiants: { email: string; motDePasse: string; role: string }[] = [];
  let ignores = 0;

  for (const membre of EQUIPE) {
    const existant = await prisma.user.findUnique({
      where: { email: membre.email },
    });
    if (existant) {
      ignores += 1;
      continue;
    }

    const role = await prisma.role.findUnique({
      where: { organizationId_key: { organizationId: org.id, key: membre.role } },
    });

    const motDePasse = genererMotDePasse();

    await prisma.user.create({
      data: {
        organizationId: org.id,
        email: membre.email,
        name: membre.name,
        metier: membre.metier,
        jobTitle: membre.jobTitle,
        status: "ACTIF",
        emailVerified: new Date(),
        passwordHash: await bcrypt.hash(motDePasse, 12),
        roles: { create: { roleId: role!.id } },
      },
    });

    identifiants.push({
      email: membre.email,
      motDePasse,
      role: membre.jobTitle,
    });
  }

  if (identifiants.length === 0) {
    console.log(
      `Aucun compte créé : les ${ignores} comptes existent déjà. Aucun mot de passe n'a été réinitialisé.`,
    );
    console.log("Pour changer un mot de passe : npm run mdp\n");
    return;
  }

  console.log("Comptes créés. Ces mots de passe ne seront plus jamais affichés.\n");
  const largeur = Math.max(...identifiants.map((i) => i.email.length));
  for (const id of identifiants) {
    console.log(
      `  ${id.email.padEnd(largeur)}  ${id.motDePasse}   ${id.role}`,
    );
  }
  if (ignores > 0) {
    console.log(`\n  (${ignores} compte(s) déjà existant(s), laissé(s) intact(s))`);
  }
  console.log("\nPour changer un mot de passe : npm run mdp\n");
}

main()
  .catch((erreur) => {
    console.error("\nÉchec :", erreur);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
