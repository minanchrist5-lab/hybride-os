/**
 * Point d'amorçage du serveur (Next `instrumentation`).
 *
 * On y valide l'environnement une fois, au démarrage, plutôt que de laisser
 * une variable manquante provoquer des erreurs opaques à la première requête.
 * C'est aussi l'endroit naturel où brancher, plus tard, un traceur d'erreurs
 * (Sentry ou équivalent) — il n'attend qu'un DSN.
 */
export async function register() {
  // La validation touche à `process.env` : réservée au runtime Node.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { verifierEnv } = await import("@/lib/env");
    verifierEnv();
  }
}
