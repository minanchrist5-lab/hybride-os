/**
 * Données de démonstration — agence de communication ivoirienne.
 *
 * Objectif : que l'application soit explorable dès le premier lancement,
 * avec des volumes et des situations réalistes (retards, blocages,
 * validations en attente), pas trois lignes vides.
 *
 * Les noms de collaborateurs sont des comptes de démonstration, à
 * remplacer par l'équipe réelle depuis Administration → Utilisateurs.
 *
 *   npm run db:seed
 */
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import type { TaskStatus } from "../src/generated/prisma/enums";
import { ROLES_SYSTEME } from "../src/lib/auth/permissions";
import "dotenv/config";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const MOT_DE_PASSE_DEMO = "hybride2026";

/** Date relative à aujourd'hui, en jours. */
function jours(decalage: number) {
  const d = new Date();
  d.setDate(d.getDate() + decalage);
  d.setHours(9, 0, 0, 0);
  return d;
}

async function main() {
  console.log("Nettoyage des données de démonstration…");
  // Ordre inverse des dépendances. Les cascades font le reste.
  await prisma.domainEvent.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.entityVersion.deleteMany();
  await prisma.asset.deleteMany();
  await prisma.organization.deleteMany();

  const passwordHash = await bcrypt.hash(MOT_DE_PASSE_DEMO, 10);

  // -------------------------------------------------------------------------
  // Organisation et rôles
  // -------------------------------------------------------------------------
  const org = await prisma.organization.create({
    data: {
      name: "Agence X",
      slug: "agence-x",
      currency: "XOF",
      timezone: "Africa/Abidjan",
      locale: "fr-CI",
    },
  });

  const roles = new Map<string, string>();
  for (const definition of ROLES_SYSTEME) {
    const role = await prisma.role.create({
      data: {
        organizationId: org.id,
        key: definition.key,
        label: definition.label,
        description: definition.description,
        permissions: definition.permissions,
        isSystem: true,
      },
    });
    roles.set(definition.key, role.id);
  }
  console.log(`${roles.size} rôles système créés.`);

  // -------------------------------------------------------------------------
  // Équipe
  // -------------------------------------------------------------------------
  const equipe = [
    {
      cle: "admin",
      email: "admin@agencex.ci",
      name: "Compte administrateur",
      metier: "ADMINISTRATION" as const,
      jobTitle: "Administrateur technique",
      role: "administrateur",
      capacite: 35,
    },
    {
      cle: "bu",
      email: "bu.manager@agencex.ci",
      name: "Aïcha Koné",
      metier: "DIRECTION" as const,
      jobTitle: "BU Manager",
      role: "bu_manager",
      capacite: 35,
    },
    {
      cle: "cp1",
      email: "chef1@agencex.ci",
      name: "Yao N'Guessan",
      metier: "CHEF_DE_PUBLICITE" as const,
      jobTitle: "Chef de publicité",
      role: "chef_de_publicite",
      capacite: 35,
    },
    {
      cle: "cp2",
      email: "chef2@agencex.ci",
      name: "Fatoumata Diarra",
      metier: "CHEF_DE_PUBLICITE" as const,
      jobTitle: "Chef de publicité",
      role: "chef_de_publicite",
      capacite: 35,
    },
    {
      cle: "da",
      email: "da@agencex.ci",
      name: "Serge Amani",
      metier: "DIRECTION_ARTISTIQUE" as const,
      jobTitle: "Directeur artistique",
      role: "direction_artistique",
      capacite: 35,
    },
    {
      cle: "cm",
      email: "cm@agencex.ci",
      name: "Mariam Touré",
      metier: "COMMUNITY_MANAGEMENT" as const,
      jobTitle: "Community Manager",
      role: "community_manager",
      capacite: 35,
    },
    {
      cle: "prod",
      email: "production@agencex.ci",
      name: "Kouadio Brou",
      metier: "PRODUCTION" as const,
      jobTitle: "Responsable production",
      role: "production",
      capacite: 35,
    },
  ];

  const users = new Map<string, string>();
  for (const membre of equipe) {
    const user = await prisma.user.create({
      data: {
        organizationId: org.id,
        email: membre.email,
        name: membre.name,
        metier: membre.metier,
        jobTitle: membre.jobTitle,
        status: "ACTIF",
        passwordHash,
        capacityHoursPerWeek: membre.capacite,
        emailVerified: new Date(),
        roles: { create: { roleId: roles.get(membre.role)! } },
      },
    });
    users.set(membre.cle, user.id);
  }
  console.log(`${users.size} comptes de démonstration créés.`);

  // -------------------------------------------------------------------------
  // Clients, marques, affectations
  // -------------------------------------------------------------------------
  const definitionsMarques = [
    {
      client: "Groupe Sifca",
      secteur: "Agro-industrie",
      marque: "Sifca",
      slug: "sifca",
      chef: "cp1",
    },
    {
      client: "Ivoire Mobilité",
      secteur: "Transport urbain",
      marque: "Ivoire Mobilité",
      slug: "ivoire-mobilite",
      chef: "cp1",
    },
    {
      client: "Banque Atlantique CI",
      secteur: "Services financiers",
      marque: "Atlantique Digital",
      slug: "atlantique-digital",
      chef: "cp2",
    },
    {
      client: "Cosmivoire",
      secteur: "Grande consommation",
      marque: "Nyafé",
      slug: "nyafe",
      chef: "cp2",
    },
  ];

  const marques = new Map<string, string>();
  for (const d of definitionsMarques) {
    const client = await prisma.client.create({
      data: {
        organizationId: org.id,
        name: d.client,
        sector: d.secteur,
        country: "Côte d'Ivoire",
        contacts: {
          create: [
            {
              name: "Direction marketing",
              email: `marketing@${d.slug}.ci`,
              jobTitle: "Directrice marketing",
              isValidator: true,
            },
            {
              name: "Chef de produit",
              email: `produit@${d.slug}.ci`,
              jobTitle: "Chef de produit",
              isValidator: false,
            },
          ],
        },
      },
    });

    const brand = await prisma.brand.create({
      data: {
        organizationId: org.id,
        clientId: client.id,
        name: d.marque,
        slug: d.slug,
        assignments: {
          create: [
            {
              userId: users.get(d.chef)!,
              metier: "CHEF_DE_PUBLICITE",
              isLead: true,
            },
            { userId: users.get("da")!, metier: "DIRECTION_ARTISTIQUE" },
            { userId: users.get("cm")!, metier: "COMMUNITY_MANAGEMENT" },
            { userId: users.get("prod")!, metier: "PRODUCTION" },
          ],
        },
      },
    });
    marques.set(d.slug, brand.id);

    // Passeport : les six sections, préremplies pour être immédiatement utiles.
    const passport = await prisma.brandPassport.create({
      data: { brandId: brand.id },
    });

    await prisma.passportSection.createMany({
      data: [
        {
          passportId: passport.id,
          kind: "IDENTITE",
          data: {
            secteur: d.secteur,
            pays: "Côte d'Ivoire",
            presentation: `${d.marque} — données de démonstration à remplacer par la présentation réelle de la marque.`,
            concurrents: [],
          },
        },
        {
          passportId: passport.id,
          kind: "STRATEGIE",
          data: {
            positionnement: "À renseigner lors de la première recommandation.",
            audiences: ["Grand public urbain Abidjan", "18-35 ans"],
            objectifs: [],
          },
        },
        {
          passportId: passport.id,
          kind: "EDITORIAL",
          data: {
            ton: "Proche, direct, optimiste",
            vocabulaireRecommande: ["soin", "quotidien", "proximité"],
            // Renseignées pour que le contrôle de conformité de l'éditeur
            // de publication ait matière à signaler dès la démonstration.
            expressionsInterdites: [
              "miracle",
              "pas cher",
              "garanti",
              "révolutionnaire",
            ],
            plateformes: ["Facebook", "Instagram", "TikTok", "LinkedIn"],
            piliers: ["Marque", "Produit", "Communauté", "Utilité"],
            hashtags: [`#${d.marque.replace(/[^A-Za-zÀ-ÿ0-9]/g, "")}`],
          },
        },
        {
          passportId: passport.id,
          kind: "VISUEL",
          data: {
            couleurs: [],
            typographies: [],
            interditsVisuels: [],
            exemplesValides: [],
            exemplesRefuses: [],
          },
        },
        {
          passportId: passport.id,
          kind: "PRODUCTION",
          data: {
            formats: ["1:1", "4:5", "9:16", "16:9"],
            mentionsObligatoires: ["Voir conditions en magasin"],
            reglesDeNommage: "AAAAMMJJ_Marque_Campagne_Format_Version",
            delaisHabituels: "Validation client sous 48 h ouvrées",
          },
        },
        {
          passportId: passport.id,
          kind: "MEMOIRE",
          data: {},
        },
      ],
    });

    await prisma.passportVersion.create({
      data: {
        passportId: passport.id,
        version: 1,
        snapshot: { initialisation: true },
        reason: "Création du passeport",
      },
    });
  }
  console.log(`${marques.size} marques créées, avec passeport.`);

  // -------------------------------------------------------------------------
  // Projets, tâches, livrables, validations
  // -------------------------------------------------------------------------
  const projets = [
    {
      code: "SIF-2026-014",
      nom: "Campagne institutionnelle fin d'année",
      marque: "sifca",
      chef: "cp1",
      statut: "EN_PRODUCTION" as const,
      echeance: jours(18),
    },
    {
      code: "IVM-2026-007",
      nom: "Lancement application mobile",
      marque: "ivoire-mobilite",
      chef: "cp1",
      statut: "EN_STRATEGIE" as const,
      echeance: jours(-3), // en retard : alimente « projets à risque »
    },
    {
      code: "ATD-2026-021",
      nom: "Refonte du dispositif social media",
      marque: "atlantique-digital",
      chef: "cp2",
      statut: "EN_VALIDATION" as const,
      echeance: jours(6),
    },
    {
      code: "NYA-2026-003",
      nom: "Film publicitaire gamme Nyafé",
      marque: "nyafe",
      chef: "cp2",
      statut: "A_QUALIFIER" as const,
      echeance: jours(32),
    },
  ];

  let compteurTaches = 0;
  for (const p of projets) {
    const brandId = marques.get(p.marque)!;
    const projet = await prisma.project.create({
      data: {
        organizationId: org.id,
        brandId,
        code: p.code,
        name: p.nom,
        status: p.statut,
        ownerId: users.get(p.chef)!,
        startDate: jours(-14),
        dueDate: p.echeance,
        createdById: users.get(p.chef)!,
      },
    });

    const livrable = await prisma.deliverable.create({
      data: {
        organizationId: org.id,
        projectId: projet.id,
        brandId,
        title: `${p.nom} — dispositif créatif`,
        kind: "CREATION",
        status:
          p.statut === "EN_VALIDATION" ? "VALIDATION_INTERNE" : "BROUILLON",
        ownerId: users.get("da")!,
        dueDate: p.echeance,
        currentVersion: 1,
        versions: {
          create: {
            version: 1,
            notes: "Première proposition.",
            createdById: users.get("da")!,
          },
        },
      },
    });

    // Une validation interne réellement en attente sur le projet concerné :
    // elle doit apparaître dans la file d'arbitrage du BU Manager.
    if (p.statut === "EN_VALIDATION") {
      await prisma.approval.create({
        data: {
          organizationId: org.id,
          entityType: "Deliverable",
          entityId: livrable.id,
          deliverableId: livrable.id,
          level: "INTERNE",
          status: "EN_ATTENTE",
          round: 1,
          requestedById: users.get("da")!,
          approverId: users.get("bu")!,
          dueAt: jours(2),
        },
      });
    }

    const taches = [
      {
        titre: "Qualifier le brief et lister les questions client",
        metier: "CHEF_DE_PUBLICITE" as const,
        resp: p.chef,
        statut: "APPROUVE" as const,
        minutes: 120,
        echeance: jours(-10),
      },
      {
        titre: "Rédiger la recommandation stratégique",
        metier: "CHEF_DE_PUBLICITE" as const,
        resp: p.chef,
        statut: (p.statut === "A_QUALIFIER"
          ? "A_FAIRE"
          : "EN_COURS") as TaskStatus,
        minutes: 480,
        echeance: jours(3),
      },
      {
        titre: "Produire les territoires créatifs",
        metier: "DIRECTION_ARTISTIQUE" as const,
        resp: "da",
        statut: (p.statut === "EN_PRODUCTION"
          ? "EN_COURS"
          : "A_PLANIFIER") as TaskStatus,
        minutes: 960,
        echeance: jours(7),
      },
      {
        titre: "Construire le calendrier éditorial du mois",
        metier: "COMMUNITY_MANAGEMENT" as const,
        resp: "cm",
        statut: "A_FAIRE" as const,
        minutes: 360,
        echeance: jours(5),
      },
      {
        titre: "Chiffrer le dispositif de production",
        metier: "PRODUCTION" as const,
        resp: "prod",
        statut: (p.code === "IVM-2026-007"
          ? "BLOQUE"
          : "A_PLANIFIER") as TaskStatus,
        minutes: 240,
        echeance: jours(4),
      },
    ];

    for (const [index, t] of taches.entries()) {
      await prisma.task.create({
        data: {
          organizationId: org.id,
          projectId: projet.id,
          brandId,
          title: t.titre,
          status: t.statut,
          priority: t.echeance < new Date() ? "HAUTE" : "NORMALE",
          metier: t.metier,
          assigneeId: users.get(t.resp)!,
          startDate: jours(-5),
          dueDate: t.echeance,
          estimatedMinutes: t.minutes,
          position: index,
          deliverableId: t.metier === "DIRECTION_ARTISTIQUE" ? livrable.id : null,
          blockedReason:
            t.statut === "BLOQUE"
              ? "En attente du budget média confirmé par le client."
              : null,
          completedAt: t.statut === "APPROUVE" ? jours(-9) : null,
          createdById: users.get(p.chef)!,
        },
      });
      compteurTaches += 1;
    }

    await prisma.domainEvent.create({
      data: {
        organizationId: org.id,
        type: "projet.cree",
        entityType: "Project",
        entityId: projet.id,
        brandId,
        projectId: projet.id,
        actorId: users.get(p.chef)!,
        payload: { code: p.code, nom: p.nom },
      },
    });
  }
  console.log(
    `${projets.length} projets et ${compteurTaches} tâches créés.`,
  );

  // -------------------------------------------------------------------------
  // Notifications d'accueil
  // -------------------------------------------------------------------------
  await prisma.notification.createMany({
    data: [
      {
        userId: users.get("bu")!,
        kind: "VALIDATION_DEMANDEE",
        title: "Un livrable attend votre approbation",
        body: "Refonte du dispositif social media — Atlantique Digital.",
        href: "/projets",
      },
      {
        userId: users.get("cp1")!,
        kind: "ECHEANCE_PROCHE",
        title: "Projet en retard",
        body: "Lancement application mobile — échéance dépassée.",
        href: "/projets",
      },
    ],
  });

  console.log("\nTerminé. Comptes de démonstration :");
  for (const membre of equipe) {
    console.log(`  ${membre.email.padEnd(28)} ${MOT_DE_PASSE_DEMO}  (${membre.jobTitle})`);
  }
}

main()
  .catch((erreur) => {
    console.error(erreur);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
