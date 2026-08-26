"use server";

import { exigerActeur } from "@/lib/auth/session";
import { autoriserAction } from "@/lib/limite";
import { claude, MODELE_CLAUDE, IA_CONFIGUREE, messageErreurIA } from "@/lib/claude";

/**
 * La mascotte qui parle.
 *
 * Un petit coach d'agence, pas un chatbot générique : il connaît l'écran où
 * l'on se trouve, répond court, en français, et ramène toujours vers une
 * action concrète dans l'outil. L'appel part du serveur — la clé API ne
 * touche jamais le navigateur — et n'est ouvert qu'à une personne connectée.
 */

export type MessageMascotte = { role: "user" | "assistant"; contenu: string };

const PERSONA = `Tu es Renard, la mascotte-coach de Hybride OS, l'outil interne de l'agence de communication L'Agence X.

Ton rôle : aider les collaborateurs à se servir de l'outil et à mieux s'organiser.

Style :
- Français, tutoiement, chaleureux et encourageant, jamais mièvre.
- Très concis : deux ou trois phrases, souvent une seule. Jamais de pavé.
- Concret : tu ramènes vers une action précise dans l'application (un écran, un bouton, un premier pas).
- Tu peux utiliser un emoji de temps en temps, pas à chaque phrase.

Limites :
- Tu ne connais que Hybride OS et le métier d'agence. Pour le reste, tu le dis simplement et tu recentres.
- Tu n'inventes pas de fonctionnalité qui n'existe pas. Si tu n'es pas sûr, tu proposes d'aller voir l'écran « Guide ».
- Tu ne demandes jamais de mot de passe ni de donnée sensible.`;

/** Historique borné : au-delà, le contexte coûte cher pour peu de gain. */
const MAX_HISTORIQUE = 12;

export async function parlerALaMascotte(input: {
  historique: MessageMascotte[];
  contexte?: { module?: string; premierPas?: string };
}): Promise<{ reponse: string }> {
  const acteur = await exigerActeur();

  // Garde-fou de coût : une conversation normale reste bien en deçà, mais une
  // boucle ou un envoi automatisé serait vite coûteux en appels à l'assistant.
  if (!autoriserAction(`mascotte:${acteur.id}`, 20, 5 * 60 * 1000)) {
    return {
      reponse:
        "On a beaucoup échangé d'un coup 🦊 — laisse-moi souffler une minute, puis reviens me parler.",
    };
  }

  const historique = (input.historique ?? [])
    .filter((m) => m.contenu.trim().length > 0)
    .slice(-MAX_HISTORIQUE)
    .map((m) => ({
      role: m.role,
      content: m.contenu.slice(0, 2000),
    }));

  if (historique.length === 0) {
    return { reponse: "Pose-moi ta question, je t'écoute. 🦊" };
  }

  if (!IA_CONFIGUREE) {
    return {
      reponse:
        "Je ne peux pas encore discuter (l'assistant n'est pas branché sur cet environnement), mais l'écran « Guide » répond à la plupart des questions.",
    };
  }

  const contexte = input.contexte?.module
    ? `Écran actuel de l'utilisateur : « ${input.contexte.module} ». Premier pas de cet écran : ${input.contexte.premierPas ?? "—"}.`
    : "L'utilisateur n'est sur aucun écran de module identifié.";

  try {
    const reponse = await claude().messages.create({
      model: MODELE_CLAUDE,
      max_tokens: 400,
      system: `${PERSONA}\n\n${contexte}`,
      messages: historique,
    });

    const texte = reponse.content
      .map((bloc) => (bloc.type === "text" ? bloc.text : ""))
      .join("")
      .trim();

    return {
      reponse: texte || "Hmm, je n'ai rien à ajouter là-dessus. Reformule ?",
    };
  } catch (erreur) {
    return { reponse: messageErreurIA(erreur) };
  }
}
