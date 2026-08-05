import { appelerGraph, type ResultatGraph } from "./graph";
import {
  sharepointDisponible,
  MOTIF_SHAREPOINT_INDISPONIBLE,
} from "./scopes";

/**
 * Opérations Outlook, Calendar et SharePoint.
 *
 * Une règle de conduite traverse tout le fichier : **rien ne part sans
 * qu'un humain l'ait décidé**. Les fonctions d'envoi existent, mais le
 * chemin par défaut est le brouillon — `creerBrouillon` prépare, `envoyer`
 * n'est appelée que depuis une action explicitement activée.
 */

// ---------------------------------------------------------------------------
// Outlook — messages
// ---------------------------------------------------------------------------

export type MessageOutlook = {
  id: string;
  subject: string;
  bodyPreview: string;
  receivedDateTime: string;
  hasAttachments: boolean;
  from?: { emailAddress?: { name?: string; address?: string } };
};

/**
 * Messages récents susceptibles de contenir un brief.
 *
 * Le filtre est volontairement large : mieux vaut proposer un message de
 * trop au chef de publicité que de rater un brief. C'est lui qui tranche.
 */
export async function messagesCandidats(
  userId: string,
  motsClefs = ["brief", "demande", "consultation", "appel d'offre"],
): Promise<ResultatGraph<MessageOutlook[]>> {
  const resultat = await appelerGraph<{ value: MessageOutlook[] }>(
    userId,
    "/me/mailFolders/inbox/messages?$top=50&$select=id,subject,bodyPreview,receivedDateTime,hasAttachments,from&$orderby=receivedDateTime desc",
  );
  if (!resultat.ok) return resultat;

  const normalise = (t: string) =>
    t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  const candidats = resultat.donnees.value.filter((message) => {
    const texte = normalise(`${message.subject} ${message.bodyPreview}`);
    return (
      message.hasAttachments ||
      motsClefs.some((mot) => texte.includes(normalise(mot)))
    );
  });

  return { ok: true, donnees: candidats };
}

export async function piecesJointes(
  userId: string,
  messageId: string,
): Promise<
  ResultatGraph<{ id: string; name: string; contentType: string; size: number }[]>
> {
  const resultat = await appelerGraph<{
    value: { id: string; name: string; contentType: string; size: number }[];
  }>(userId, `/me/messages/${messageId}/attachments?$select=id,name,contentType,size`);
  return resultat.ok ? { ok: true, donnees: resultat.donnees.value } : resultat;
}

/** Prépare un brouillon dans la boîte de l'utilisateur. N'envoie rien. */
export async function creerBrouillon(
  userId: string,
  message: { destinataires: string[]; objet: string; corps: string },
): Promise<ResultatGraph<{ id: string; webLink?: string }>> {
  return appelerGraph(userId, "/me/messages", {
    method: "POST",
    corps: {
      subject: message.objet,
      body: { contentType: "Text", content: message.corps },
      toRecipients: message.destinataires.map((address) => ({
        emailAddress: { address },
      })),
    },
  });
}

/**
 * Envoie réellement un message.
 *
 * Appelée uniquement depuis une action à effet externe, elle-même inactive
 * tant qu'un administrateur ne l'a pas activée. Jamais depuis un écran.
 */
export async function envoyerMessage(
  userId: string,
  message: { destinataires: string[]; objet: string; corps: string },
): Promise<ResultatGraph<void>> {
  return appelerGraph<void>(userId, "/me/sendMail", {
    method: "POST",
    corps: {
      message: {
        subject: message.objet,
        body: { contentType: "Text", content: message.corps },
        toRecipients: message.destinataires.map((address) => ({
          emailAddress: { address },
        })),
      },
      saveToSentItems: true,
    },
  });
}

// ---------------------------------------------------------------------------
// Outlook — calendrier
// ---------------------------------------------------------------------------

export async function creerReunion(
  userId: string,
  reunion: {
    objet: string;
    debut: Date;
    fin: Date;
    participants: string[];
    ordreDuJour?: string;
    enLigne?: boolean;
  },
): Promise<ResultatGraph<{ id: string; webLink?: string }>> {
  return appelerGraph(userId, "/me/events", {
    method: "POST",
    corps: {
      subject: reunion.objet,
      body: { contentType: "Text", content: reunion.ordreDuJour ?? "" },
      // Le fuseau est explicite : une réunion planifiée depuis Abidjan ne
      // doit pas glisser parce que le serveur tourne ailleurs.
      start: { dateTime: reunion.debut.toISOString(), timeZone: "UTC" },
      end: { dateTime: reunion.fin.toISOString(), timeZone: "UTC" },
      attendees: reunion.participants.map((address) => ({
        emailAddress: { address },
        type: "required",
      })),
      isOnlineMeeting: reunion.enLigne ?? true,
    },
  });
}

export async function disponibilites(
  userId: string,
  emails: string[],
  debut: Date,
  fin: Date,
): Promise<ResultatGraph<unknown>> {
  return appelerGraph(userId, "/me/calendar/getSchedule", {
    method: "POST",
    corps: {
      schedules: emails,
      startTime: { dateTime: debut.toISOString(), timeZone: "UTC" },
      endTime: { dateTime: fin.toISOString(), timeZone: "UTC" },
      availabilityViewInterval: 30,
    },
  });
}

// ---------------------------------------------------------------------------
// SharePoint
// ---------------------------------------------------------------------------

/** Arborescence normalisée d'un projet, telle que définie avec l'agence. */
export const DOSSIERS_PROJET = [
  "01_Brief",
  "02_Stratégie",
  "03_Création",
  "04_Budget",
  "05_Production",
  "06_Validations",
  "07_Livrables",
  "08_Archives",
] as const;

export function cheminProjet(
  client: string,
  annee: number,
  projet: string,
): string {
  const propre = (v: string) =>
    v.replace(/[\\/:*?"<>|]/g, "-").trim().slice(0, 80);
  return `${propre(client)}/${annee}/${propre(projet)}`;
}

/**
 * Crée l'arborescence d'un projet dans la bibliothèque du site.
 *
 * Idempotent : un dossier déjà présent renvoie un conflit que l'on
 * considère comme un succès. Relancer la création ne casse rien.
 */
export async function creerArborescence(
  userId: string,
  siteId: string,
  chemin: string,
): Promise<ResultatGraph<{ crees: string[]; existants: string[] }>> {
  if (!sharepointDisponible()) {
    return { ok: false, motif: MOTIF_SHAREPOINT_INDISPONIBLE };
  }

  const crees: string[] = [];
  const existants: string[] = [];

  for (const dossier of DOSSIERS_PROJET) {
    const parent = `/sites/${siteId}/drive/root:/${chemin}:/children`;
    const resultat = await appelerGraph<{ id: string }>(userId, parent, {
      method: "POST",
      corps: {
        name: dossier,
        folder: {},
        "@microsoft.graph.conflictBehavior": "fail",
      },
    });

    if (resultat.ok) crees.push(dossier);
    else if (resultat.codeHttp === 409) existants.push(dossier);
    else return resultat;
  }

  return { ok: true, donnees: { crees, existants } };
}

export async function televerserFichier(
  userId: string,
  siteId: string,
  chemin: string,
  nomFichier: string,
  contenu: Buffer,
): Promise<ResultatGraph<{ id: string; webUrl?: string }>> {
  if (!sharepointDisponible()) {
    return { ok: false, motif: MOTIF_SHAREPOINT_INDISPONIBLE };
  }

  // Le téléversement simple couvre jusqu'à 4 Mo ; au-delà, Graph impose une
  // session de téléversement fractionné, qui n'est pas encore implantée.
  if (contenu.byteLength > 4_000_000) {
    return {
      ok: false,
      motif:
        "Fichier supérieur à 4 Mo : le téléversement fractionné SharePoint n'est pas encore implanté.",
    };
  }

  return appelerGraph(
    userId,
    `/sites/${siteId}/drive/root:/${chemin}/${nomFichier}:/content`,
    { method: "PUT", corps: undefined },
  );
}
