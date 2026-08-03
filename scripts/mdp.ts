/**
 * Changement de mot de passe.
 *
 * Tant que l'écran « mon compte » n'existe pas dans l'application, c'est
 * par ici que se change un mot de passe. La saisie est masquée et seul le
 * condensat bcrypt est enregistré.
 *
 *   npm run mdp                              (base locale)
 *   DATABASE_URL="..." npm run mdp           (base de production)
 */
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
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

async function main() {
  const distante = !process.env.DATABASE_URL?.includes("localhost");
  console.log(
    `\nChangement de mot de passe sur ${distante ? "une base DISTANTE" : "la base locale"}.\n`,
  );

  const comptes = await prisma.user.findMany({
    orderBy: { email: "asc" },
    select: { id: true, email: true, name: true, jobTitle: true },
  });

  if (comptes.length === 0) {
    console.log("Aucun compte en base. Créez-les d'abord.\n");
    return;
  }

  comptes.forEach((compte, index) => {
    console.log(
      `  ${index + 1}. ${compte.email}  (${compte.jobTitle ?? compte.name})`,
    );
  });
  console.log();

  const choix = Number(await demander("Numéro du compte"));
  const compte = comptes[choix - 1];
  if (!compte) {
    console.log("Choix invalide.\n");
    return;
  }

  let motDePasse = "";
  for (;;) {
    motDePasse = await demanderMotDePasse(
      `Nouveau mot de passe pour ${compte.email} (masqué)`,
    );
    const erreur = validerMotDePasse(motDePasse);
    if (erreur) {
      console.log(`  ${erreur}`);
      continue;
    }
    if ((await demanderMotDePasse("Confirmer")) !== motDePasse) {
      console.log("  Les deux saisies diffèrent.");
      continue;
    }
    break;
  }

  await prisma.user.update({
    where: { id: compte.id },
    data: { passwordHash: await bcrypt.hash(motDePasse, 12) },
  });

  console.log(`\nMot de passe de ${compte.email} mis à jour.\n`);
}

main()
  .catch((erreur) => {
    console.error("\nÉchec :", erreur);
    process.exit(1);
  })
  .finally(async () => {
    fermerInvite();
    await prisma.$disconnect();
  });
