/**
 * Guides de prise en main, un par personne.
 *
 * Un guide n'annonce jamais un mot de passe qui ne serait pas en vigueur.
 * Deux régimes, et le défaut est le prudent :
 *
 *  - **Sans `--reinitialiser`** : les mots de passe existants ne sont pas
 *    touchés. Le guide est régénéré sans bloc d'accès et renvoie vers la
 *    procédure de réinitialisation. C'est ce qu'il faut pour corriger une
 *    coquille ou ajouter une section sans bloquer toute l'équipe.
 *
 *  - **Avec `--reinitialiser`** : de nouveaux mots de passe sont tirés et
 *    écrits en base. Les guides déjà distribués cessent alors de fonctionner.
 *    À réserver à la distribution initiale et aux mots de passe perdus.
 *
 * Un compte sans mot de passe en reçoit un dans les deux cas : il n'y a rien
 * à préserver.
 *
 *   npm run guides                                  (régénère les documents)
 *   npm run guides -- --reinitialiser               (+ nouveaux mots de passe)
 *   npm run guides -- --seulement <email>           (une seule personne)
 *   DATABASE_URL="..." npm run guides         (base de production)
 *
 * L'option `--seulement` existe pour un cas précis : ajouter quelqu'un à
 * l'équipe sans invalider les guides déjà distribués aux autres.
 *
 * Les fichiers produits contiennent des mots de passe : le dossier `guides/`
 * est exclu du dépôt, et ces documents se transmettent par un canal privé.
 */
import { randomInt } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import "dotenv/config";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const URL_APPLICATION = process.env.AUTH_URL ?? "https://hybride-os.vercel.app";

const MOTS = [
  "lagune", "baobab", "harmattan", "abidjan", "cacao", "korhogo",
  "attieke", "sassandra", "bandama", "yamoussa", "tiassale", "adjame",
  "bouake", "comoe", "daloa", "ebrie", "gagnoa", "man",
];

function motDePasseProvisoire(): string {
  const a = MOTS[randomInt(MOTS.length)];
  const b = MOTS[randomInt(MOTS.length)];
  return `${a[0].toUpperCase()}${a.slice(1)}-${b}-${randomInt(1000, 10000)}`;
}

const LIBELLE_METIER: Record<string, string> = {
  DIRECTION: "Direction / BU Manager",
  CHEF_DE_PUBLICITE: "Chef de publicité",
  DIRECTION_ARTISTIQUE: "Direction artistique",
  COMMUNITY_MANAGEMENT: "Community management",
  PRODUCTION: "Production",
  ADMINISTRATION: "Administration",
};

/**
 * Prise en main par métier.
 *
 * Trois premières actions pour démarrer, puis le rythme du poste. La seconde
 * partie est celle qui manquait : savoir par où commencer ne dit pas ce qu'on
 * fera chaque semaine, et un outil dont on ignore la cadence n'entre pas dans
 * les habitudes.
 */
const PREMIERS_PAS: Record<string, string[]> = {
  CHEF_DE_PUBLICITE: [
    "Ouvrir **Clients** et relire le passeport de chacune de vos marques : ce qui y figure alimentera automatiquement vos briefs.",
    "Corriger ou confirmer les points signalés « à confirmer » sur vos marques — ils sont listés plus bas.",
    "Qualifier un brief dans **Brief Lab**, puis le lancer : c'est le seul chemin qui ouvre un projet.",
  ],
  COMMUNITY_MANAGEMENT: [
    "Ouvrir **Calendriers** et repérer les marques dont vous avez la charge.",
    "Vérifier, dans le passeport de chaque marque, les piliers éditoriaux et le ton : ils sont proposés, pas validés.",
    "Ouvrir **Rapports digitaux** et produire le bilan du mois écoulé sur une de vos marques, pour voir ce que l'outil sait déjà faire.",
  ],
  DIRECTION_ARTISTIQUE: [
    "Ouvrir **Création** et parcourir les demandes qui vous sont adressées.",
    "Contrôler, dans le passeport de vos marques, la section visuelle : chartes et formats restent à verser.",
    "Ouvrir **Progress** : les recommandations validées y ouvrent vos tâches automatiquement, par phase.",
  ],
  DIRECTION: [
    "Ouvrir **Aujourd'hui** : la charge de l'équipe et les points bloquants y sont regroupés.",
    "Passer en revue **Administration → Utilisateurs** pour confirmer les identités encore marquées « à confirmer ».",
    "Ouvrir **Automatisations** : les règles livrées sont toutes désactivées, à vous de décider lesquelles activer.",
  ],
};

/** Le rythme du poste : ce qui revient, et à quelle fréquence. */
const RYTHME: Record<string, { quand: string; quoi: string }[]> = {
  CHEF_DE_PUBLICITE: [
    { quand: "À réception d'un brief", quoi: "Le qualifier dans **Brief Lab**, poser au client les questions que l'analyse fait remonter, puis lancer le projet." },
    { quand: "Chaque semaine", quoi: "Réimporter votre Loop dans **Progress** : vos tâches s'actualisent, celles des autres marques vous sont proposées." },
    { quand: "Avant toute présentation", quoi: "Valider la recommandation. Sa validation ouvre d'elle-même les tâches de la création et de la production." },
    { quand: "Chaque mois", quoi: "Valider le **bilan digital** de vos marques avant qu'il parte au client — c'est vous qui en répondez." },
    { quand: "En continu", quoi: "Tenir le passeport de vos marques à jour. Tout ce qui y est faux se propage dans les briefs suivants." },
  ],
  COMMUNITY_MANAGEMENT: [
    { quand: "En début de mois", quoi: "Construire le **calendrier éditorial** : publications, plateformes, formats, et le plan média pour ce qui est sponsorisé." },
    { quand: "Après chaque parution", quoi: "Saisir les chiffres de la publication (portée, impressions, engagements, clics) depuis le calendrier. Sans ce relevé, le bilan du mois sera incomplet — et il le dira." },
    { quand: "En fin de mois", quoi: "Produire le **bilan digital** de chaque marque, réécrire l'analyse proposée, le faire valider par le chef de publicité, puis le marquer comme envoyé." },
    { quand: "Chaque semaine", quoi: "Réimporter votre Loop dans **Progress** pour actualiser vos échéances." },
  ],
  DIRECTION_ARTISTIQUE: [
    { quand: "À l'ouverture d'un projet", quoi: "Écrire la note d'intention, puis la direction artistique dans **Création**." },
    { quand: "Quand une reco est validée", quoi: "Vos tâches s'ouvrent seules dans **Progress**, une par phase du dispositif. Vous n'avez pas à relire la reco pour savoir ce qui vous revient." },
    { quand: "Avant tournage", quoi: "Vérifier le dossier de **Production** : planning, équipe, matériel." },
    { quand: "En continu", quoi: "Verser chartes, formats et packshots dans le passeport des marques : c'est ce qui évite de les redemander à chaque projet." },
  ],
  DIRECTION: [
    { quand: "Chaque matin", quoi: "**Aujourd'hui** : retards, validations en attente, charge de l'équipe." },
    { quand: "Chaque semaine", quoi: "**Rapports** pour la charge par personne et par marque, avant d'arbitrer les affectations." },
    { quand: "Chaque mois", quoi: "Relire les **bilans digitaux** avant envoi client, et vérifier les marges dans **Budgets**." },
    { quand: "Ponctuellement", quoi: "**Automatisations** : n'activer qu'une règle à la fois et observer ce qu'elle produit avant d'en activer une autre." },
  ],
};

async function main() {
  const distante = !process.env.DATABASE_URL?.includes("localhost");
  console.log(
    `\nGénération des guides depuis ${distante ? "la base DISTANTE" : "la base locale"}.\n`,
  );

  // `--seulement <email>` restreint la génération à une personne.
  const drapeau = process.argv.indexOf("--seulement");
  const cible = drapeau > -1 ? process.argv[drapeau + 1]?.toLowerCase() : null;
  const reinitialiser = process.argv.includes("--reinitialiser");

  const utilisateurs = await prisma.user.findMany({
    where: cible
      ? { status: "ACTIF", email: cible }
      : { status: "ACTIF", email: { endsWith: "@lagencex.com" } },
    select: {
      id: true,
      name: true,
      email: true,
      metier: true,
      passwordHash: true,
      roles: { select: { role: { select: { label: true, description: true } } } },
      brandAssignments: {
        select: { metier: true, brand: { select: { id: true, name: true } } },
        orderBy: { brand: { name: "asc" } },
      },
    },
    orderBy: { name: "asc" },
  });

  if (utilisateurs.length === 0) {
    console.log(
      cible
        ? `Aucun compte actif pour ${cible}.\n`
        : "Aucun compte @lagencex.com actif. Lancer d'abord `npm run importer`.\n",
    );
    return;
  }
  if (cible) {
    console.log(
      `Génération restreinte à ${cible} : les guides des autres restent valides.\n`,
    );
  }

  const dossier = join(process.cwd(), "guides");
  mkdirSync(dossier, { recursive: true });

  const recap: string[] = [];

  let reinitialises = 0;
  for (const u of utilisateurs) {
    // Un compte déjà pourvu conserve son mot de passe, sauf demande explicite.
    const doitPoser = reinitialiser || !u.passwordHash;
    const motDePasse = doitPoser ? motDePasseProvisoire() : null;
    if (motDePasse) {
      await prisma.user.update({
        where: { id: u.id },
        data: { passwordHash: await bcrypt.hash(motDePasse, 12) },
      });
      reinitialises += 1;
    }

    // Points à confirmer sur ses propres marques, extraits des passeports.
    const alertes: string[] = [];
    for (const a of u.brandAssignments) {
      const section = await prisma.passportSection.findFirst({
        where: { kind: "IDENTITE", passport: { brandId: a.brand.id } },
        select: { data: true },
      });
      const points =
        (section?.data as { pointsAConfirmer?: string[] })?.pointsAConfirmer ?? [];
      for (const p of points) alertes.push(`- **${a.brand.name}** — ${p}`);
    }

    const marques = u.brandAssignments
      .map((a) => `| ${a.brand.name} | ${LIBELLE_METIER[a.metier] ?? a.metier} |`)
      .join("\n");

    const identiteIncertaine = u.name.includes("à confirmer");
    const estBuManager = u.roles.some((r) =>
      r.role.label.toLowerCase().includes("bu manager"),
    );

    const guide = `# Prise en main — ${u.name}

${LIBELLE_METIER[u.metier] ?? u.metier} · Hybride OS

---

## Vos accès

| | |
|---|---|
| **Adresse** | ${URL_APPLICATION} |
| **Identifiant** | \`${u.email}\` |${
  motDePasse
    ? `\n| **Mot de passe provisoire** | \`${motDePasse}\` |`
    : ""
}

${
  motDePasse
    ? `**Changez ce mot de passe à votre première connexion.** Cliquez sur votre
photo, en haut à droite, puis « Changer mon mot de passe ». Tant que vous ne
l'avez pas fait, ce mot de passe est connu de la personne qui vous a remis ce
document.`
    : `**Conservez le mot de passe qui vous a déjà été remis** — ce document ne
le rappelle pas, et il n'a pas changé. Si vous l'avez perdu, demandez au BU
Manager de vous en attribuer un nouveau.`
}

${
  identiteIncertaine
    ? `> ⚠️ **Votre nom est incomplet dans l'application.** Le dispatching source ne
> donnait qu'un alias. Signalez votre identité complète au BU Manager pour
> qu'elle soit corrigée.\n`
    : ""
}
## Ce que vous voyez

${
  estBuManager
    ? "Votre rôle de **BU Manager** vous donne accès à **toutes les marques** et à l'administration, sans qu'aucune affectation soit nécessaire."
    : u.brandAssignments.length === 0
    ? "Aucune marque ne vous est affectée pour l'instant. Vous verrez l'application, mais aucun portefeuille."
    : `Vous avez accès à **${u.brandAssignments.length} marque(s)**. Toute marque absente de
cette liste n'existe pas pour vous : l'application répond « page introuvable »
plutôt que « accès refusé », y compris si vous en connaissez l'adresse.

| Marque | Votre rôle |
|---|---|
${marques}`
}


## Vos trois premières actions

${(PREMIERS_PAS[u.metier] ?? PREMIERS_PAS.CHEF_DE_PUBLICITE).map((p, i) => `${i + 1}. ${p}`).join("\n")}

${
  alertes.length > 0
    ? `## Points à confirmer sur vos marques

Ces trous viennent du dispatching du 05/08/2026. Ils n'ont **pas** été comblés
par des valeurs plausibles : l'application préfère montrer ce qui manque.

${alertes.join("\n")}
`
    : ""
}
## Votre rythme

${(RYTHME[u.metier] ?? RYTHME.CHEF_DE_PUBLICITE)
  .map((r) => `**${r.quand}** — ${r.quoi}`)
  .join("\n\n")}

## Votre Loop, chaque semaine

Exportez votre planning Microsoft Loop en PDF (**Imprimer → Enregistrer en PDF**)
et déposez-le dans **Progress**. Les tâches de vos marques entrent directement
dans votre espace ; celles des autres marques vous sont proposées, à accepter
ou non. Réimportez la semaine suivante : les échéances s'actualisent, rien ne
se duplique.

## Où trouver le reste

Tous les modules sont ouverts dès votre première connexion — il n'y a rien à
activer. Ce qui change de l'un à l'autre, c'est ce qu'il faut avoir avant d'y
entrer : **${URL_APPLICATION}/guide** liste chaque module, son prérequis et sa
première action.

Le point qui bloque le plus souvent : **un projet ne se crée pas à la main**.
Il naît d'un brief qualifié que l'on lance. Tant qu'aucun brief n'a été lancé,
Création, Budgets et Production restent vides — il leur manque un projet, ce
n'est pas une panne.

## Deux choses à savoir

**Les passeports de marque sont des propositions.** Ton, piliers éditoriaux,
contraintes et KPI viennent du document de cadrage, pas d'une validation
client. Ils portent la mention « Proposé ». Corrigez-les : vos briefs en
hériteront.

**Aucun email ne part tout seul.** L'application prépare des brouillons.
L'envoi réel demande qu'une règle d'automatisation soit activée
délibérément, et cette activation est tracée.

---

*Document confidentiel : il contient un mot de passe. À détruire après
changement de celui-ci.*
`;

    const fichier = `${u.email.split("@")[0]}.md`;
    writeFileSync(join(dossier, fichier), guide, "utf-8");
    recap.push(
      `| ${u.name} | ${LIBELLE_METIER[u.metier] ?? u.metier} | ${u.email} | ${u.brandAssignments.length} | guides/${fichier} |`,
    );
    console.log(`  ✓ guides/${fichier}`);
  }

  if (cible) {
    console.log(`\n1 guide écrit. Le récapitulatif d'ensemble reste inchangé.\n`);
    return;
  }

  writeFileSync(
    join(dossier, "00-recapitulatif.md"),
    `# Distribution des accès — Hybride OS

${utilisateurs.length} guides générés le ${new Date().toLocaleDateString("fr-FR")}.

Chaque guide contient un mot de passe provisoire **en vigueur**. Transmettez-les
individuellement, par un canal privé — jamais dans un groupe.

| Personne | Métier | Identifiant | Marques | Guide |
|---|---|---|---|---|
${recap.join("\n")}

## Rappel

Relancer \`npm run guides\` régénère tous les mots de passe et **invalide** les
guides déjà distribués. À ne faire qu'une fois, au moment de la distribution.
`,
    "utf-8",
  );

  console.log(`  ✓ guides/00-recapitulatif.md\n`);
  console.log(
    reinitialises > 0
      ? `${utilisateurs.length} guide(s) écrit(s). ${reinitialises} mot(s) de passe réinitialisé(s) : les guides distribués auparavant ne fonctionnent plus.\n`
      : `${utilisateurs.length} guide(s) écrit(s). Aucun mot de passe touché — les accès déjà distribués restent valides.\n`,
  );
}

main()
  .catch((erreur) => {
    console.error("\nÉchec :", erreur);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
