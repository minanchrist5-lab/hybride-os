import Link from "next/link";
import { ArrowLeft, CheckCircle2, CircleDashed } from "lucide-react";
import { exiger, exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { etatIntegration } from "@/lib/microsoft/graph";
import { DOSSIERS_PROJET } from "@/lib/microsoft/operations";

export const metadata = { title: "Intégration Microsoft — Hybride OS" };
export const dynamic = "force-dynamic";

export default async function PageMicrosoft() {
  const acteur = await exigerActeur();
  exiger(acteur, "admin.parametres");

  const etat = etatIntegration();

  const [comptesRelies, total] = await Promise.all([
    prisma.account.count({ where: { provider: "microsoft-entra-id" } }),
    prisma.user.count({
      where: { organizationId: acteur.organizationId, status: "ACTIF" },
    }),
  ]);

  const capacites = [
    {
      titre: "Outlook — courrier",
      detail:
        "Détecter les emails contenant un brief, importer les pièces jointes, préparer des brouillons de réponse.",
      scope: "Mail.ReadWrite, Mail.Send",
      couverte: true,
    },
    {
      titre: "Outlook — calendrier",
      detail:
        "Créer les réunions de projet, poser les jalons, consulter les disponibilités de l'équipe.",
      scope: "Calendars.ReadWrite",
      couverte: true,
    },
    {
      titre: "SharePoint",
      detail:
        "Créer l'arborescence d'un projet, y archiver les livrables approuvés, y stocker les fichiers.",
      scope: "Sites.ReadWrite.All",
      couverte: etat.sharepoint,
    },
  ];

  /**
   * Trois états, et non deux : une capacité peut être hors profil sans que
   * l'intégration soit en panne. Le dire explicitement évite qu'on cherche
   * une erreur là où il n'y a qu'un choix de configuration.
   */
  function statut(couverte: boolean) {
    if (!couverte) {
      return { ton: "attention" as const, texte: "Consentement admin requis" };
    }
    return etat.configuree
      ? { ton: "succes" as const, texte: "Disponible" }
      : { ton: "neutre" as const, texte: "En attente" };
  }

  return (
    <Page
      titre="Intégration Microsoft"
      sousTitre="Outlook, Calendar et SharePoint via Microsoft Graph"
    >
      <Link
        href="/administration"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Administration
      </Link>

      <Card
        className={
          etat.configuree ? "mb-5 border-succes-500/30" : "mb-5 border-attention-500/40"
        }
      >
        <CardBody>
          <div className="flex items-start gap-3">
            {etat.configuree ? (
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-succes-700" aria-hidden />
            ) : (
              <CircleDashed className="mt-0.5 size-5 shrink-0 text-attention-700" aria-hidden />
            )}
            <div>
              <p className="text-sm font-semibold text-nuit-900">
                {etat.configuree
                  ? "Intégration configurée"
                  : "Intégration en attente"}
              </p>
              <p className="mt-1 text-sm text-nuit-600">
                {etat.configuree
                  ? `${comptesRelies} compte(s) relié(s) à Microsoft sur ${total} collaborateur(s) actif(s). Chaque personne doit s'être connectée une fois avec « Continuer avec Microsoft » pour que l'application agisse en son nom.`
                  : "Les fonctions Outlook, Calendar et SharePoint sont écrites et prêtes. Elles resteront inertes tant que l'App Registration Azure AD n'aura pas été créée et son consentement administrateur accordé."}
              </p>
              {!etat.configuree && (
                <div className="mt-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-nuit-500">
                    Variables manquantes
                  </p>
                  <ul className="mt-1 space-y-0.5">
                    {etat.manquant.map((variable) => (
                      <li key={variable}>
                        <code className="text-xs text-nuit-800">{variable}</code>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </CardBody>
      </Card>

      <Card className="mb-5">
        <CardHeader
          titre="Ce que l'intégration apportera"
          sousTitre="Le code est en place ; seules les autorisations manquent"
        />
        <CardBody className="space-y-4">
          {capacites.map((capacite) => (
            <div key={capacite.titre}>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-nuit-900">
                  {capacite.titre}
                </p>
                <Badge ton={statut(capacite.couverte).ton}>
                  {statut(capacite.couverte).texte}
                </Badge>
              </div>
              <p className="mt-0.5 text-sm text-nuit-500">{capacite.detail}</p>
              <p className="mt-1 text-xs text-nuit-400">
                Scopes : <code>{capacite.scope}</code>
              </p>
            </div>
          ))}
        </CardBody>
      </Card>

      <Card className="mb-5">
        <CardHeader
          titre="Arborescence créée pour chaque projet"
          sousTitre="Client → Année → Projet → dossiers normalisés"
        />
        <CardBody>
          <ul className="grid gap-1 sm:grid-cols-2">
            {DOSSIERS_PROJET.map((dossier) => (
              <li key={dossier} className="text-sm text-nuit-700">
                <code className="text-xs">{dossier}</code>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>

      <Card>
        <CardHeader titre="Ce qu'il reste à faire, côté Microsoft 365" />
        <CardBody>
          <ol className="space-y-2 text-sm text-nuit-700">
            <li>
              1. Créer une <strong>App Registration</strong> dans Azure AD, avec
              l&apos;URI de redirection{" "}
              <code className="text-xs">
                https://hybride-os.vercel.app/api/auth/callback/microsoft-entra-id
              </code>
            </li>
            <li>
              2. Déclarer les autorisations <strong>déléguées</strong> listées
              plus haut, plus <code className="text-xs">offline_access</code> —
              sans lui, l&apos;intégration cesse de fonctionner au bout
              d&apos;une heure.
            </li>
            <li>
              3. Renseigner les trois variables manquantes sur le projet Vercel,
              puis redéployer.
            </li>
            {!etat.sharepoint && (
              <li>
                4. <em>Pour SharePoint seulement :</em> obtenir le{" "}
                <strong>consentement administrateur</strong> du tenant sur{" "}
                <code className="text-xs">Sites.ReadWrite.All</code>, puis
                passer <code className="text-xs">AUTH_MICROSOFT_PROFIL</code> à{" "}
                <code className="text-xs">COMPLET</code>.
              </li>
            )}
          </ol>

          {!etat.sharepoint && (
            <p className="mt-4 rounded border border-attention-500/30 bg-attention-500/5 px-3 py-2 text-sm text-nuit-700">
              <strong>Profil réduit actif.</strong> Outlook et Calendar ne
              demandent aucun droit administrateur : chaque collaborateur
              consent pour lui-même à la première connexion. Seul SharePoint
              attend un administrateur Microsoft 365 — les autres fonctions
              marchent sans lui. Demander{" "}
              <code className="text-xs">Sites.ReadWrite.All</code> sans
              consentement ferait échouer la connexion <em>entière</em>, courrier
              compris : c&apos;est pourquoi le profil réduit est le défaut.
            </p>
          )}
          <p className="mt-4 rounded bg-surface-sunken px-3 py-2 text-sm text-nuit-600">
            Aucun email ne partira jamais sans qu&apos;une règle
            d&apos;automatisation à effet externe ait été activée
            délibérément. Par défaut, l&apos;application prépare des
            brouillons.
          </p>
        </CardBody>
      </Card>
    </Page>
  );
}
