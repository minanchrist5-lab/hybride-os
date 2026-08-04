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
