import Anthropic from "@anthropic-ai/sdk";

/**
 * Client Claude partagé — la porte unique vers l'API Anthropic.
 *
 * La clé se lit dans l'environnement (`ANTHROPIC_API_KEY`) : elle ne transite
 * jamais par le navigateur, tous les appels partent du serveur. Le modèle est
 * un réglage unique, surchargé par `CLAUDE_MODELE` sans toucher au code — on
 * peut ainsi basculer vers un modèle plus rapide ou moins cher au besoin.
 */

export const MODELE_CLAUDE = process.env.CLAUDE_MODELE ?? "claude-sonnet-5";

/** Vrai si l'API est configurée. Les écrans IA se désactivent proprement sinon. */
export const IA_CONFIGUREE = Boolean(process.env.ANTHROPIC_API_KEY);

/**
 * Traduit une panne de l'assistant en message actionnable.
 *
 * Un « réessayez » universel est un mauvais service : sur une clé refusée,
 * réessayer ne changera jamais rien, et l'utilisateur perd son temps avant
 * de comprendre que le problème est une configuration à corriger. On sépare
 * donc ce qui est passager de ce qui demande une intervention.
 */
export function messageErreurIA(erreur: unknown): string {
  const statut =
    typeof erreur === "object" && erreur !== null && "status" in erreur
      ? Number((erreur as { status: unknown }).status)
      : undefined;

  switch (statut) {
    case 401:
    case 403:
      return "La clé API de l'assistant est refusée par Anthropic. Réessayer n'y changera rien : un administrateur doit la remplacer dans les variables du projet.";
    case 429:
      return "Le quota de l'assistant est atteint. Réessayez dans quelques minutes, ou vérifiez le crédit du compte Anthropic.";
    case 400:
      return "L'assistant a refusé la demande telle qu'elle est formulée. Vérifiez le contenu envoyé.";
    case 500:
    case 502:
    case 503:
    case 529:
      return "Le service Anthropic est momentanément surchargé. Réessayez dans un instant.";
    default:
      return "L'assistant est momentanément indisponible. Réessayez.";
  }
}

let client: Anthropic | null = null;

/** Renvoie le client, en le créant à la première demande. */
export function claude(): Anthropic {
  if (!IA_CONFIGUREE) {
    throw new Error(
      "ANTHROPIC_API_KEY est absent : l'assistant n'est pas configuré.",
    );
  }
  client ??= new Anthropic();
  return client;
}
