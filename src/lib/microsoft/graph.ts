import { prisma } from "@/lib/db";
import {
  profilActif,
  sharepointDisponible,
  type ProfilScopes,
} from "./scopes";

/**
 * Client Microsoft Graph.
 *
 * Toute la couche Microsoft passe par ici. Elle est écrite pour être inerte
 * tant que l'App Registration Azure AD n'a pas reçu le consentement
 * administrateur : aucune fonction ne lève d'exception surprise, chacune
 * rend un résultat explicite que l'appelant peut afficher.
 *
 * Les jetons vivent dans la table `Account`, alimentée par la connexion
 * Entra ID d'Auth.js. On agit toujours **au nom de l'utilisateur** : un
 * email envoyé depuis Hybride OS part de sa boîte, pas d'une identité de
 * service. C'est ce qui rend l'action traçable côté Microsoft comme côté
 * client.
 */

const GRAPH = "https://graph.microsoft.com/v1.0";

export type EtatIntegration = {
  configuree: boolean;
  /** Ce qui manque, en clair, pour l'écran d'administration. */
  manquant: string[];
  /** Profil d'autorisations demandé à Microsoft. */
  profil: ProfilScopes;
  /** SharePoint est-il couvert par ce profil ? */
  sharepoint: boolean;
};

export function etatIntegration(): EtatIntegration {
  const manquant: string[] = [];
  if (!process.env.AUTH_MICROSOFT_ENTRA_ID_ID) {
    manquant.push("AUTH_MICROSOFT_ENTRA_ID_ID");
  }
  if (!process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET) {
    manquant.push("AUTH_MICROSOFT_ENTRA_ID_SECRET");
  }
  if (!process.env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID) {
    manquant.push("AUTH_MICROSOFT_ENTRA_ID_TENANT_ID");
  }
  return {
    configuree: manquant.length === 0,
    manquant,
    profil: profilActif(),
    sharepoint: sharepointDisponible(),
  };
}

export type ResultatGraph<T> =
  | { ok: true; donnees: T }
  | { ok: false; motif: string; codeHttp?: number };

/**
 * Jeton d'accès de l'utilisateur, rafraîchi si nécessaire.
 *
 * Le jeton d'accès Entra expire en une heure ; le jeton de rafraîchissement
 * permet d'en obtenir un nouveau sans redemander à l'utilisateur de se
 * connecter. Sans `offline_access` dans les scopes, il n'y a pas de jeton
 * de rafraîchissement et l'intégration cesse de fonctionner au bout d'une
 * heure — c'est le piège classique.
 */
async function jetonUtilisateur(
  userId: string,
): Promise<ResultatGraph<string>> {
  const etat = etatIntegration();
  if (!etat.configuree) {
    return {
      ok: false,
      motif: `Intégration Microsoft non configurée (${etat.manquant.join(", ")}).`,
    };
  }

  const compte = await prisma.account.findFirst({
    where: { userId, provider: "microsoft-entra-id" },
    select: {
      id: true,
      access_token: true,
      refresh_token: true,
      expires_at: true,
    },
  });

  if (!compte?.access_token) {
    return {
      ok: false,
      motif:
        "Ce compte n'est pas relié à Microsoft. L'utilisateur doit se connecter une fois avec « Continuer avec Microsoft ».",
    };
  }

  const encoreValide =
    compte.expires_at && compte.expires_at * 1000 > Date.now() + 60_000;
  if (encoreValide) return { ok: true, donnees: compte.access_token };

  if (!compte.refresh_token) {
    return {
      ok: false,
      motif:
        "Jeton expiré et non renouvelable : le scope offline_access manque. L'utilisateur doit se reconnecter à Microsoft.",
    };
  }

  const reponse = await fetch(
    `https://login.microsoftonline.com/${process.env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.AUTH_MICROSOFT_ENTRA_ID_ID!,
        client_secret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET!,
        grant_type: "refresh_token",
        refresh_token: compte.refresh_token,
      }),
    },
  );

  if (!reponse.ok) {
    return {
      ok: false,
      motif: "Le renouvellement du jeton Microsoft a échoué.",
      codeHttp: reponse.status,
    };
  }

  const jeton = (await reponse.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
  };

  await prisma.account.update({
    where: { id: compte.id },
    data: {
      access_token: jeton.access_token,
      refresh_token: jeton.refresh_token ?? compte.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + jeton.expires_in,
    },
  });

  return { ok: true, donnees: jeton.access_token };
}

/** Appel Graph au nom d'un utilisateur. */
export async function appelerGraph<T>(
  userId: string,
  chemin: string,
  options: { method?: string; corps?: unknown } = {},
): Promise<ResultatGraph<T>> {
  const jeton = await jetonUtilisateur(userId);
  if (!jeton.ok) return jeton;

  const reponse = await fetch(`${GRAPH}${chemin}`, {
    method: options.method ?? "GET",
    headers: {
      Authorization: `Bearer ${jeton.donnees}`,
      "Content-Type": "application/json",
    },
    body: options.corps ? JSON.stringify(options.corps) : undefined,
  });

  if (!reponse.ok) {
    let detail = "";
    try {
      const erreur = (await reponse.json()) as { error?: { message?: string } };
      detail = erreur.error?.message ?? "";
    } catch {
      // Réponse sans corps JSON : le code HTTP suffit.
    }
    return {
      ok: false,
      motif: detail || `Microsoft Graph a répondu ${reponse.status}.`,
      codeHttp: reponse.status,
    };
  }

  if (reponse.status === 204) return { ok: true, donnees: undefined as T };
  return { ok: true, donnees: (await reponse.json()) as T };
}
