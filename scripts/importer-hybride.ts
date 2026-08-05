/**
 * Import du dispatching réel de la BU Hybride.
 *
 * Source : MAISON_HYBRIDE_OS_Cadrage_et_Passeports_Marques_2026.docx,
 * daté du 05/08/2026, transcrit dans data/hybride-2026.json.
 *
 * Deux principes tenus du document de cadrage :
 *
 *  1. « Les affectations viennent du fichier source. » Rien n'est comblé :
 *     un rôle non renseigné reste non affecté, un doublon reste un doublon,
 *     une cellule douteuse reste douteuse. L'application montre le trou
 *     plutôt que de le masquer par une valeur plausible.
 *
 *  2. « Créer les fiches en statut Brouillon importé. » Les contenus
 *     stratégiques — ton, piliers, contraintes, KPI — sont des propositions
 *     de cadrage, pas des règles validées par le client. Ils portent donc
 *     leur niveau de fiabilité, pour qu'un brief n'en hérite pas comme s'il
 *     s'agissait de vérités contractuelles.
 *
 *   npm run importer                     (base locale)
 *   DATABASE_URL="..." npm run importer  (base de production)
 *
 * Idempotent : relancé, il met à jour sans dupliquer et sans réinitialiser
 * les mots de passe déjà définis.
 */
import { randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import type { Metier } from "../src/generated/prisma/enums";
import { ROLES_SYSTEME } from "../src/lib/auth/permissions";
import "dotenv/config";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

type Personne = {
  alias: string;
  email: string;
  metier: Metier;
  role: string;
  aConfirmer: boolean;
};

type Marque = {
  nom: string;
  slug: string;
  client: string;
  statutCadrage: string;
  observationSource: string;
  identite: Record<string, string>;
  strategie: Record<string, string>;
  editorial: { piliersEditoriaux: string[]; fiabilite: string };
  aCompleter: string;
  equipe: {
    chefDePublicite: string[];
    communityManager: string[];
    directionArtistique: string[];
  };
};

type Anomalie = {
  marque: string;
  role: string;
  constat: string;
  cellule: string;
};

type Donnees = {
  source: string;
  dateReference: string;
  personnes: Personne[];
  clients: { nom: string; secteur: string }[];
  marques: Marque[];
  anomalies: Anomalie[];
};

/**
 * Mot de passe provisoire lisible.
 *
 * Il sera tapé à la main depuis un guide papier ou un message : une suite
 * aléatoire de symboles serait recopiée de travers. Deux mots, un tiret et
 * quatre chiffres satisfont la règle de l'application (12 caractères,
 * majuscule, minuscule, chiffre) tout en restant dictables au téléphone.
 * Il est provisoire par destination : le guide demande d'en changer.
 */
const MOTS = [
  "lagune", "baobab", "harmattan", "abidjan", "cacao", "korhogo",
  "attieke", "sassandra", "bandama", "yamoussa", "tiassale", "adjame",
  "bouake", "comoe", "daloa", "ebrie", "gagnoa", "man",
];

function motDePasseProvisoire(): string {
  const a = MOTS[randomInt(MOTS.length)];
  const b = MOTS[randomInt(MOTS.length)];
  const n = String(randomInt(1000, 10000));
  return `${a[0].toUpperCase()}${a.slice(1)}-${b}-${n}`;
}

async function main() {
  const distante = !process.env.DATABASE_URL?.includes("localhost");
  const donnees: Donnees = JSON.parse(
    readFileSync(join(process.cwd(), "data/hybride-2026.json"), "utf-8"),
  );

  console.log(
    `\nImport du dispatching du ${donnees.dateReference} vers ${distante ? "une base DISTANTE" : "la base locale"}.\n`,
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
    console.log(`Organisation « ${org.name} » créée.`);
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
  console.log(`${ROLES_SYSTEME.length} rôles système à jour.`);

  // -- Personnes ------------------------------------------------------------
  const identifiants: { alias: string; email: string; motDePasse: string }[] = [];
  const idParAlias = new Map<string, string>();

  for (const personne of donnees.personnes) {
    const role = await prisma.role.findUnique({
      where: { organizationId_key: { organizationId: org.id, key: personne.role } },
    });
    if (!role) throw new Error(`Rôle introuvable : ${personne.role}`);

    const existant = await prisma.user.findUnique({
      where: { email: personne.email },
      select: { id: true, passwordHash: true },
    });

    // Le nom porte l'incertitude quand la source ne donne qu'un alias : le
    // document classe leur résolution en P0, autant que ce soit visible
    // dans chaque écran plutôt que dans une annexe.
    const nom = personne.aConfirmer
      ? `${personne.alias} — identité à confirmer`
      : personne.alias;

    if (existant) {
      await prisma.user.update({
        where: { id: existant.id },
        data: { name: nom, metier: personne.metier, status: "ACTIF" },
      });
      idParAlias.set(personne.alias, existant.id);
      continue;
    }

    const motDePasse = motDePasseProvisoire();
    const cree = await prisma.user.create({
      data: {
        organizationId: org.id,
        email: personne.email,
        name: nom,
        metier: personne.metier,
        jobTitle: ROLES_SYSTEME.find((r) => r.key === personne.role)?.label,
        status: "ACTIF",
        emailVerified: new Date(),
        passwordHash: await bcrypt.hash(motDePasse, 12),
        roles: { create: { roleId: role.id } },
      },
    });
    idParAlias.set(personne.alias, cree.id);
    identifiants.push({ alias: personne.alias, email: personne.email, motDePasse });
  }
  console.log(`${donnees.personnes.length} personnes en place.`);

  // -- Clients --------------------------------------------------------------
  const idClient = new Map<string, string>();
  for (const client of donnees.clients) {
    const existant = await prisma.client.findFirst({
      where: { organizationId: org.id, name: client.nom },
      select: { id: true },
    });
    if (existant) {
      await prisma.client.update({
        where: { id: existant.id },
        data: { sector: client.secteur },
      });
      idClient.set(client.nom, existant.id);
    } else {
      const cree = await prisma.client.create({
        data: {
          organizationId: org.id,
          name: client.nom,
          sector: client.secteur,
          country: "Côte d'Ivoire",
        },
      });
      idClient.set(client.nom, cree.id);
    }
  }
  console.log(`${donnees.clients.length} clients en place.`);

  // -- Marques, passeports et affectations ----------------------------------
  const anomaliesParMarque = new Map<string, string[]>();
  for (const a of donnees.anomalies) {
    const liste = anomaliesParMarque.get(a.marque) ?? [];
    liste.push(`${a.role} : « ${a.cellule} » — ${a.constat}`);
    anomaliesParMarque.set(a.marque, liste);
  }

  let affectations = 0;

  for (const marque of donnees.marques) {
    const clientId = idClient.get(marque.client)!;

    const existante = await prisma.brand.findUnique({
      where: { organizationId_slug: { organizationId: org.id, slug: marque.slug } },
      select: { id: true },
    });

    const brandId = existante
      ? (
          await prisma.brand.update({
            where: { id: existante.id },
            data: { name: marque.nom, clientId, isActive: true },
            select: { id: true },
          })
        ).id
      : (
          await prisma.brand.create({
            data: {
              organizationId: org.id,
              clientId,
              name: marque.nom,
              slug: marque.slug,
              isActive: true,
            },
            select: { id: true },
          })
        ).id;

    // -- Passeport ----------------------------------------------------------
    const passeport = await prisma.brandPassport.upsert({
      where: { brandId },
      update: {},
      create: { brandId },
      select: { id: true },
    });

    const pointsAConfirmer = [
      ...(anomaliesParMarque.get(marque.nom) ?? []),
      ...(marque.aCompleter ? [marque.aCompleter] : []),
    ];

    const sections = [
      {
        kind: "IDENTITE" as const,
        data: { ...marque.identite, pointsAConfirmer },
      },
      { kind: "STRATEGIE" as const, data: marque.strategie },
      { kind: "EDITORIAL" as const, data: marque.editorial },
    ];

    for (const section of sections) {
      await prisma.passportSection.upsert({
        where: { passportId_kind: { passportId: passeport.id, kind: section.kind } },
        update: { data: section.data },
        create: { passportId: passeport.id, kind: section.kind, data: section.data },
      });
    }

    // -- Affectations -------------------------------------------------------
    const roles: [string[], Metier][] = [
      [marque.equipe.chefDePublicite, "CHEF_DE_PUBLICITE"],
      [marque.equipe.communityManager, "COMMUNITY_MANAGEMENT"],
      [marque.equipe.directionArtistique, "DIRECTION_ARTISTIQUE"],
    ];

    for (const [alias, metier] of roles) {
      for (const [rang, personne] of alias.entries()) {
        const userId = idParAlias.get(personne);
        if (!userId) continue;
        await prisma.brandAssignment.upsert({
          where: { brandId_userId_metier: { brandId, userId, metier } },
          update: {},
          // Sur le doublon DA d'EBAN, aucun des deux n'est décrété
          // responsable principal : c'est précisément ce qu'il faut trancher.
          create: { brandId, userId, metier, isLead: alias.length === 1 && rang === 0 },
        });
        affectations += 1;
      }
    }
  }

  console.log(
    `${donnees.marques.length} marques, leurs passeports et ${affectations} affectations en place.`,
  );

  // -- Restitution ----------------------------------------------------------
  if (identifiants.length > 0) {
    console.log("\n--- MOTS DE PASSE PROVISOIRES (affichés une seule fois) ---");
    for (const i of identifiants) {
      console.log(`  ${i.alias.padEnd(12)} ${i.email.padEnd(28)} ${i.motDePasse}`);
    }
    console.log("--- fin ---");
  } else {
    console.log(
      "\nAucun compte créé : tous existaient déjà, leurs mots de passe sont inchangés.",
    );
  }

  const restants = donnees.anomalies.length;
  console.log(
    `\n${restants} anomalies du dispatching reportées dans les passeports, non comblées.`,
  );
}

main()
  .catch((erreur) => {
    console.error("\nÉchec de l'import :", erreur);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
