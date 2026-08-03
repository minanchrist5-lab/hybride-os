/**
 * Amorçage d'une base vide (production).
 *
 * Crée l'organisation, les rôles système et les comptes de l'équipe.
 * Contrairement à `db:seed`, n'insère aucune donnée de démonstration :
 * ni marque, ni projet, ni tâche fictive.
 *
 * Les mots de passe sont saisis ici, masqués, et ne sont jamais écrits
 * en clair : seul leur condensat bcrypt part en base.
 *
 *   npm run amorcer                    (base locale)
 *   DATABASE_URL="..." npm run amorcer (base de production)
 *
 * Le script est idempotent : relancé, il complète sans dupliquer.
 */
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import type { Metier } from "../src/generated/prisma/enums";
import { ROLES_SYSTEME } from "../src/lib/auth/permissions";
import {
  demander,
  demanderMotDePasse,
  fermerInvite,
  validerMotDePasse,
} from "./lib/invite";
import "dotenv/config";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const METIERS: { valeur: Metier; libelle: string; role: string }[] = [
  { valeur: "DIRECTION", libelle: "BU Manager / Direction", role: "bu_manager" },
  {
    valeur: "CHEF_DE_PUBLICITE",
    libelle: "Chef de publicité",
    role: "chef_de_publicite",
  },
  {
    valeur: "DIRECTION_ARTISTIQUE",
    libelle: "Direction artistique",
    role: "direction_artistique",
  },
  {
    valeur: "COMMUNITY_MANAGEMENT",
    libelle: "Community Manager",
    role: "community_manager",
  },
  {
    valeur: "PRODUCTION",
    libelle: "Production photo et vidéo",
    role: "production",
  },
  { valeur: "ADMINISTRATION", libelle: "Administrateur", role: "administrateur" },
];

async function main() {
  const distante = !process.env.DATABASE_URL?.includes("localhost");
  console.log(
    `\nAmorçage de ${distante ? "une base DISTANTE" : "la base locale"}.\n`,
  );

  // -- Organisation ---------------------------------------------------------
  let org = await prisma.organization.findFirst();
  if (org) {
    console.log(`Organisation existante : ${org.name}.\n`);
  } else {
    const nom = await demander("Nom de l'agence", "Agence X");
    org = await prisma.organization.create({
      data: {
        name: nom,
        slug: nom
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, ""),
        currency: "XOF",
        timezone: "Africa/Abidjan",
        locale: "fr-CI",
      },
    });
    console.log(`Organisation « ${org.name} » créée.\n`);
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
  console.log("Création des comptes. Laisser l'email vide pour terminer.\n");

  let crees = 0;
  for (;;) {
    const email = (await demander("Email du collaborateur")).toLowerCase();
    if (!email) break;

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      console.log("  Adresse invalide.\n");
      continue;
    }

    const existant = await prisma.user.findUnique({ where: { email } });
    if (existant) {
      console.log("  Ce compte existe déjà, passage au suivant.\n");
      continue;
    }

    const nom = await demander("  Nom et prénom");
    if (!nom) {
      console.log("  Nom obligatoire.\n");
      continue;
    }

    console.log("  Fonction :");
    METIERS.forEach((m, i) => console.log(`    ${i + 1}. ${m.libelle}`));
    const metier = METIERS[Number(await demander("  Numéro", "2")) - 1];
    if (!metier) {
      console.log("  Choix invalide.\n");
      continue;
    }

    let motDePasse = "";
    for (;;) {
      motDePasse = await demanderMotDePasse("  Mot de passe (masqué)");
      const erreur = validerMotDePasse(motDePasse);
      if (erreur) {
        console.log(`  ${erreur}`);
        continue;
      }
      if ((await demanderMotDePasse("  Confirmer")) !== motDePasse) {
        console.log("  Les deux saisies diffèrent.");
        continue;
      }
      break;
    }

    const role = await prisma.role.findUnique({
      where: {
        organizationId_key: { organizationId: org.id, key: metier.role },
      },
    });

    await prisma.user.create({
      data: {
        organizationId: org.id,
        email,
        name: nom,
        metier: metier.valeur,
        jobTitle: metier.libelle,
        status: "ACTIF",
        emailVerified: new Date(),
        passwordHash: await bcrypt.hash(motDePasse, 12),
        roles: { create: { roleId: role!.id } },
      },
    });

    crees += 1;
    console.log(`  ✓ ${nom} — ${metier.libelle}\n`);
  }

  const total = await prisma.user.count({ where: { organizationId: org.id } });
  console.log(
    `\nTerminé. ${crees} compte(s) créé(s), ${total} au total dans l'organisation.`,
  );
  console.log(
    "Les marques, clients et affectations se créeront depuis l'application.\n",
  );
}

main()
  .catch((erreur) => {
    console.error("\nÉchec de l'amorçage :", erreur);
    process.exit(1);
  })
  .finally(async () => {
    fermerInvite();
    await prisma.$disconnect();
  });
