import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

/** Invites de terminal partagées par les scripts d'administration. */

const rl = createInterface({ input: stdin, output: stdout });

export function fermerInvite() {
  rl.close();
}

export async function demander(
  question: string,
  defaut?: string,
): Promise<string> {
  const suffixe = defaut ? ` [${defaut}]` : "";
  try {
    const reponse = (await rl.question(`${question}${suffixe} : `)).trim();
    return reponse || defaut || "";
  } catch {
    // Entrée fermée (fin de fichier, entrée redirigée) : équivaut à une
    // réponse vide, ce qui termine proprement les boucles de saisie.
    return "";
  }
}

/**
 * Saisie masquée : rien ne s'affiche, rien n'entre dans l'historique du
 * terminal. Les touches sont comparées par code d'octet — les caractères
 * de contrôle littéraux ne survivent pas à un copier-coller du fichier.
 */
export async function demanderMotDePasse(question: string): Promise<string> {
  stdout.write(`${question} : `);

  const ENTREE = 0x0d;
  const SAUT_LIGNE = 0x0a;
  const FIN_FICHIER = 0x04; // Ctrl-D
  const INTERRUPTION = 0x03; // Ctrl-C
  const RETOUR_ARRIERE = 0x7f;
  const RETOUR_ARRIERE_ALT = 0x08;
  const ECHAPPEMENT = 0x1b;

  const etaitBrut = stdin.isRaw ?? false;
  stdin.setRawMode?.(true);
  stdin.resume();

  return new Promise((resoudre) => {
    let saisie = "";

    const surTouche = (donnee: Buffer) => {
      const code = donnee[0];

      if (code === ENTREE || code === SAUT_LIGNE || code === FIN_FICHIER) {
        stdin.setRawMode?.(etaitBrut);
        stdin.pause();
        stdin.removeListener("data", surTouche);
        stdout.write("\n");
        resoudre(saisie);
        return;
      }

      if (code === INTERRUPTION) {
        stdin.setRawMode?.(etaitBrut);
        stdout.write("\nAnnulé.\n");
        process.exit(1);
      }

      if (code === RETOUR_ARRIERE || code === RETOUR_ARRIERE_ALT) {
        saisie = saisie.slice(0, -1);
        return;
      }

      // Séquences d'échappement : flèches, touches de fonction.
      if (code === ECHAPPEMENT) return;

      const touche = donnee.toString("utf8");
      if (!/\p{Cc}/u.test(touche)) saisie += touche;
    };

    stdin.on("data", surTouche);
  });
}

/** Politique de mot de passe. Renvoie le motif du refus, ou null. */
export function validerMotDePasse(motDePasse: string): string | null {
  if (motDePasse.length < 12) {
    return "Le mot de passe doit faire au moins 12 caractères.";
  }
  if (!/[a-z]/.test(motDePasse) || !/[A-Z]/.test(motDePasse)) {
    return "Le mot de passe doit mêler minuscules et majuscules.";
  }
  if (!/[0-9]/.test(motDePasse)) {
    return "Le mot de passe doit contenir au moins un chiffre.";
  }
  return null;
}
