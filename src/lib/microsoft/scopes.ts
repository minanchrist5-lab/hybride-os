/**
 * Profils d'autorisations Microsoft Graph.
 *
 * Toutes les organisations n'ont pas un administrateur Microsoft 365
 * disponible le jour où elles veulent brancher Hybride OS. Or une seule
 * autorisation de notre liste exige réellement un consentement
 * administrateur : `Sites.ReadWrite.All`, pour SharePoint. Les autres —
 * courrier, calendrier, profil — sont consentables par l'utilisateur
 * lui-même, pour peu que le tenant n'ait pas désactivé cette possibilité.
 *
 * D'où deux profils. Le profil réduit permet de démarrer avec Outlook et
 * Calendar sans dépendre de personne, et de basculer plus tard vers le
 * profil complet quand le consentement arrive. Le basculement se fait par
 * variable d'environnement, sans changer une ligne de code.
 */

export type ProfilScopes = "COMPLET" | "SANS_SHAREPOINT";

/** Scopes communs aux deux profils, tous consentables par l'utilisateur. */
const SCOPES_BASE = [
  "openid",
  "profile",
  "email",
  // Sans `offline_access`, pas de jeton de rafraîchissement : l'intégration
  // s'arrête au bout d'une heure. C'est le piège classique.
  "offline_access",
  "User.Read",
  "Mail.ReadWrite",
  "Mail.Send",
  "Calendars.ReadWrite",
] as const;

/** La seule autorisation qui impose un consentement administrateur. */
export const SCOPE_SHAREPOINT = "Sites.ReadWrite.All";

/**
 * Profil actif.
 *
 * Défaut volontairement prudent : `SANS_SHAREPOINT`. Un profil qui demande
 * plus que ce que le tenant accorde fait échouer *toute* la connexion, y
 * compris le courrier — l'utilisateur voit une erreur Microsoft opaque et
 * conclut que l'application est cassée. Mieux vaut démarrer sur ce qui
 * marche partout, et élargir une fois le consentement obtenu.
 */
export function profilActif(): ProfilScopes {
  return process.env.AUTH_MICROSOFT_PROFIL === "COMPLET"
    ? "COMPLET"
    : "SANS_SHAREPOINT";
}

export function scopesDemandes(profil = profilActif()): string[] {
  return profil === "COMPLET"
    ? [...SCOPES_BASE, SCOPE_SHAREPOINT]
    : [...SCOPES_BASE];
}

/** Chaîne prête pour le paramètre `scope` d'OAuth. */
export function chaineScopes(profil = profilActif()): string {
  return scopesDemandes(profil).join(" ");
}

/** SharePoint est-il joignable avec le profil courant ? */
export function sharepointDisponible(profil = profilActif()): boolean {
  return profil === "COMPLET";
}

/**
 * Motif rendu aux appels SharePoint quand le profil ne le couvre pas.
 *
 * On préfère ce message à une erreur 403 de Graph : l'utilisateur comprend
 * que rien n'est cassé, et que la marche à suivre relève d'un administrateur.
 */
export const MOTIF_SHAREPOINT_INDISPONIBLE =
  "SharePoint n'est pas activé : l'autorisation Sites.ReadWrite.All exige un consentement administrateur Microsoft 365. Outlook et Calendar restent disponibles.";
