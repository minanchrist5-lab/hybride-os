import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { peut, peutVoirMarque } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import { DeposerVersion } from "./deposer";
import { STATUT_LIVRABLE, tonStatut } from "@/lib/libelles";
import { formaterDate } from "@/lib/utils";
import { CircuitValidation } from "./circuit";
import { Discussion } from "./discussion";
import { PartageClient } from "./partage";

export const metadata = { title: "Livrable — Hybride OS" };

export default async function PageLivrable({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const acteur = await exigerActeur();

  const livrable = await prisma.deliverable.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      id: true,
      title: true,
      kind: true,
      status: true,
      description: true,
      dueDate: true,
      currentVersion: true,
      brandId: true,
      projectId: true,
      project: { select: { id: true, name: true, code: true } },
      versions: {
        orderBy: { version: "desc" },
        select: {
          id: true,
          version: true,
          notes: true,
          createdAt: true,
          assetId: true,
        },
      },
      approvals: {
        orderBy: [{ requestedAt: "desc" }],
        select: {
          id: true,
          level: true,
          status: true,
          round: true,
          requestedAt: true,
          dueAt: true,
          decidedAt: true,
          decisionNote: true,
          approverId: true,
          feedback: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              body: true,
              isResolved: true,
              createdAt: true,
              authorUserId: true,
            },
          },
        },
      },
    },
  });

  if (!livrable || !peutVoirMarque(acteur, livrable.brandId)) notFound();

  const commentaires = await prisma.comment.findMany({
    where: {
      organizationId: acteur.organizationId,
      entityType: "Deliverable",
      entityId: livrable.id,
    },
    orderBy: { createdAt: "asc" },
    select: { id: true, body: true, authorId: true, createdAt: true },
  });

  // Un seul aller-retour pour tous les noms cités sur la page.
  const ids = [
    ...new Set([
      ...livrable.approvals.map((a) => a.approverId),
      ...livrable.approvals.flatMap((a) =>
        a.feedback.map((f) => f.authorUserId),
      ),
      ...commentaires.map((c) => c.authorId),
    ]),
  ].filter((x): x is string => Boolean(x));

  const peutDeposer = peut(acteur, "livrable.soumettre", {
    brandId: livrable.brandId,
  });

  const membres = await prisma.user.findMany({
    where: { organizationId: acteur.organizationId, status: { not: "SUSPENDU" } },
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true },
  });
  const nomParId = new Map(membres.map((m) => [m.id, m.name]));
  void ids;

  const liensPartage = await prisma.shareLink.findMany({
    where: {
      organizationId: acteur.organizationId,
      items: { some: { deliverableId: livrable.id } },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      label: true,
      purpose: true,
      expiresAt: true,
      revokedAt: true,
      passcodeHash: true,
      viewCount: true,
      lastViewedAt: true,
    },
  });

  const enAttente = livrable.approvals.find((a) => a.status === "EN_ATTENTE");
  const approuveInterne = livrable.approvals.some(
    (a) => a.level === "INTERNE" && a.status === "APPROUVE",
  );

  return (
    <Page
      titre={livrable.title}
      sousTitre={`${livrable.project.code} · ${livrable.project.name} · version ${livrable.currentVersion}`}
      action={
        <Badge ton={tonStatut(livrable.status)}>
          {STATUT_LIVRABLE[livrable.status] ?? livrable.status}
        </Badge>
      }
    >
      <Link
        href={`/projets/${livrable.projectId}`}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Retour au projet
      </Link>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <CircuitValidation
            deliverableId={livrable.id}
            enAttente={
              enAttente
                ? {
                    id: enAttente.id,
                    level: enAttente.level,
                    round: enAttente.round,
                    dueAt: enAttente.dueAt?.toISOString() ?? null,
                    feedback: enAttente.feedback.map((f) => ({
                      id: f.id,
                      body: f.body,
                      isResolved: f.isResolved,
                      auteur: f.authorUserId
                        ? (nomParId.get(f.authorUserId) ?? "—")
                        : "Client",
                    })),
                  }
                : null
            }
            approuveInterne={approuveInterne}
            membres={membres.map((m) => ({ id: m.id, name: m.name }))}
            peutSoumettre={peut(acteur, "livrable.soumettre", {
              brandId: livrable.brandId,
            })}
            peutDecider={
              peut(acteur, "livrable.approuver", { brandId: livrable.brandId }) ||
              enAttente?.approverId === acteur.id
            }
            peutPartager={peut(acteur, "livrable.partager", {
              brandId: livrable.brandId,
            })}
          />

          <PartageClient
            deliverableId={livrable.id}
            peutPartager={peut(acteur, "livrable.partager", {
              brandId: livrable.brandId,
            })}
            liens={liensPartage.map((l) => ({
              id: l.id,
              label: l.label,
              purpose: l.purpose,
              expiresAt: formaterDate(l.expiresAt),
              revoke: Boolean(l.revokedAt),
              expire: l.expiresAt < new Date(),
              protege: Boolean(l.passcodeHash),
              vues: l.viewCount,
              derniereVue: l.lastViewedAt ? formaterDate(l.lastViewedAt) : null,
            }))}
          />

          <Card>
            <CardHeader
              titre="Historique des validations"
              sousTitre="Chaque aller-retour est conservé, avec son numéro de tour"
            />
            <CardBody className="p-0">
              {livrable.approvals.length === 0 ? (
                <EtatVide
                  titre="Aucune validation"
                  message="Ce livrable n'a encore jamais été soumis."
                />
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {livrable.approvals.map((demande) => (
                    <li key={demande.id} className="px-5 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          ton={
                            demande.status === "APPROUVE"
                              ? "succes"
                              : demande.status === "EN_ATTENTE"
                                ? "attention"
                                : "alerte"
                          }
                        >
                          {demande.status === "APPROUVE"
                            ? "Approuvé"
                            : demande.status === "EN_ATTENTE"
                              ? "En attente"
                              : demande.status === "CORRECTIONS_DEMANDEES"
                                ? "Corrections demandées"
                                : "Refusé"}
                        </Badge>
                        <span className="text-sm text-nuit-700">
                          Validation{" "}
                          {demande.level === "INTERNE" ? "interne" : "client"} ·
                          tour {demande.round}
                        </span>
                        <span className="ml-auto text-xs text-nuit-500">
                          {formaterDate(demande.decidedAt ?? demande.requestedAt)}
                        </span>
                      </div>
                      {demande.decisionNote && (
                        <p className="mt-1.5 text-sm text-nuit-600">
                          {demande.decisionNote}
                        </p>
                      )}
                      {demande.feedback.length > 0 && (
                        <p className="mt-1 text-xs text-nuit-500">
                          {demande.feedback.length} point
                          {demande.feedback.length > 1 ? "s" : ""} de
                          correction ·{" "}
                          {demande.feedback.filter((f) => f.isResolved).length}{" "}
                          traité
                          {demande.feedback.filter((f) => f.isResolved).length > 1
                            ? "s"
                            : ""}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <Discussion
            deliverableId={livrable.id}
            commentaires={commentaires.map((c) => ({
              id: c.id,
              body: c.body,
              auteur: nomParId.get(c.authorId) ?? "—",
              date: formaterDate(c.createdAt),
            }))}
            membres={membres.map((m) => ({ name: m.name, email: m.email }))}
          />
        </div>

        <Card>
          <CardHeader titre="Versions" />
          <CardBody className="p-0">
            {livrable.versions.length === 0 ? (
              <EtatVide titre="Aucune version déposée" />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {livrable.versions.map((version) => (
                  <li key={version.id} className="px-5 py-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-nuit-900">
                          Version {version.version}
                        </p>
                        <p className="text-xs text-nuit-500">
                          {formaterDate(version.createdAt)}
                        </p>
                      </div>
                      {version.assetId && (
                        <a
                          href={`/api/fichiers/${version.assetId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 text-sm font-medium text-action-600 hover:text-action-700"
                        >
                          Ouvrir
                        </a>
                      )}
                    </div>
                    {version.notes && (
                      <p className="mt-1 text-sm text-nuit-600">
                        {version.notes}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        {peutDeposer && (
          <Card>
            <CardHeader
              titre="Déposer une version"
              sousTitre="Le dépôt n'écrase rien : les versions précédentes restent consultables."
            />
            <CardBody>
              <DeposerVersion livrableId={livrable.id} />
            </CardBody>
          </Card>
        )}
      </div>
    </Page>
  );
}
