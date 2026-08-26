import { z } from "zod";

/**
 * Validation de l'environnement, au démarrage du serveur.
 *
 * On sépare deux niveaux :
 *  - **requis** : sans eux l'application ne peut pas fonctionner. Leur absence
 *    arrête le serveur avec un message clair, plutôt que de laisser tomber une
 *    erreur obscure à la première requête.
 *  - **recommandés** : une fonctionnalité se désactive proprement s'ils
 *    manquent (l'assistant, le stockage objet, le cron). On se contente d'un
 *    avertissement, pour que ce soit visible dans les journaux de déploiement.
 */

const Requis = z.object({
  DATABASE_URL: z.string().url("DATABASE_URL doit être une URL Postgres valide."),
  AUTH_SECRET: z.string().min(1, "AUTH_SECRET est obligatoire (secret de session)."),
});

const RECOMMANDES: { cle: string; aQuoi: string }[] = [
  { cle: "ANTHROPIC_API_KEY", aQuoi: "l'assistant (génération de recos, briefs, import PDF)" },
  { cle: "BLOB_READ_WRITE_TOKEN", aQuoi: "le stockage des fichiers et l'import des gros exports" },
  { cle: "CRON_SECRET", aQuoi: "la protection des tâches planifiées (to-do du matin)" },
];

let dejaVerifie = false;

/** Vérifie l'environnement une seule fois. Sûr à rappeler. */
export function verifierEnv(): void {
  if (dejaVerifie) return;
  dejaVerifie = true;

  const resultat = Requis.safeParse(process.env);
  if (!resultat.success) {
    const details = resultat.error.issues
      .map((i) => `  - ${i.path.join(".")} : ${i.message}`)
      .join("\n");
    // Échec net au démarrage : mieux vaut ne pas démarrer qu'accepter des
    // requêtes qui échoueront toutes de façon incompréhensible.
    throw new Error(
      `Configuration invalide — variables d'environnement requises manquantes :\n${details}`,
    );
  }

  for (const { cle, aQuoi } of RECOMMANDES) {
    if (!process.env[cle]) {
      console.warn(
        `[env] ${cle} absent : ${aQuoi} sera indisponible tant qu'il n'est pas défini.`,
      );
    }
  }
}
