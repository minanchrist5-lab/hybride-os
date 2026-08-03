#!/usr/bin/env node
/**
 * Base de développement locale.
 *
 * PostgreSQL portable, embarqué dans le projet : aucune installation
 * système, aucun mot de passe administrateur. Les données vivent dans
 * `.postgres/` (ignoré par git) — supprimer ce dossier remet la base à zéro.
 *
 * En production, ce script n'est pas utilisé : DATABASE_URL pointe sur Neon.
 *
 *   node scripts/db.mjs start    démarre (initialise au premier lancement)
 *   node scripts/db.mjs stop     arrête
 *   node scripts/db.mjs reset    supprime les données et réinitialise
 */
import EmbeddedPostgres from "embedded-postgres";
import { existsSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const DATA_DIR = resolve(process.cwd(), ".postgres");
const DB_NAME = "hybride_os";
const OPTIONS = {
  databaseDir: DATA_DIR,
  user: "hybride",
  password: "hybride",
  port: 54329,
  persistent: true,
};

const pg = new EmbeddedPostgres(OPTIONS);
const command = process.argv[2] ?? "start";

async function start({ fresh = false } = {}) {
  const needsInit = fresh || !existsSync(DATA_DIR);
  if (needsInit) {
    console.log("Initialisation du cluster PostgreSQL…");
    await pg.initialise();
  }

  await pg.start();
  console.log(`PostgreSQL démarré sur le port ${OPTIONS.port}.`);

  try {
    await pg.createDatabase(DB_NAME);
    console.log(`Base « ${DB_NAME} » créée.`);
  } catch {
    // La base existe déjà : c'est le cas normal après le premier lancement.
  }

  console.log(
    `\nDATABASE_URL="postgresql://${OPTIONS.user}:${OPTIONS.password}@localhost:${OPTIONS.port}/${DB_NAME}?schema=public"\n`,
  );
}

switch (command) {
  case "start":
    await start();
    break;

  case "stop":
    await pg.stop();
    console.log("PostgreSQL arrêté.");
    break;

  case "reset":
    try {
      await pg.stop();
    } catch {
      // Déjà arrêté.
    }
    rmSync(DATA_DIR, { recursive: true, force: true });
    console.log("Données supprimées.");
    await start({ fresh: true });
    break;

  default:
    console.error(`Commande inconnue : ${command}. Utiliser start, stop ou reset.`);
    process.exit(1);
}
