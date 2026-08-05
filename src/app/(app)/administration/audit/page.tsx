import Link from "next/link";
import { ArrowLeft, ScrollText } from "lucide-react";
import { exiger, exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";

export const metadata = { title: "Journal d'audit — Hybride OS" };
export const dynamic = "force-dynamic";

const FORMAT = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Africa/Abidjan",
});

const LIBELLE_ACTEUR: Record<string, string> = {
  USER: "Collaborateur",
  CONTACT_CLIENT: "Client",
  AUTOMATISATION: "Automatisation",
  SYSTEME: "Système",
};

export default async function PageAudit({
  searchParams,
}: {
  searchParams: Promise<{ acteur?: string; action?: string }>;
}) {
  const acteur = await exigerActeur();
  exiger(acteur, "audit.voir");

  const filtres = await searchParams;

  const lignes = await prisma.auditLog.findMany({
    where: {
      organizationId: acteur.organizationId,
      ...(filtres.acteur ? { actorType: filtres.acteur } : {}),
      ...(filtres.action
        ? { action: { contains: filtres.action, mode: "insensitive" } }
        : {}),
    },
    orderBy: { occurredAt: "desc" },
    take: 200,
    select: {
      id: true,
      actorType: true,
      actorId: true,
      actorLabel: true,
      action: true,
      entityType: true,
      entityId: true,
      ip: true,
      occurredAt: true,
    },
  });

  const idsInternes = [
    ...new Set(
      lignes
        .filter((l) => l.actorType === "USER" && l.actorId)
        .map((l) => l.actorId!),
    ),
  ];
  const utilisateurs = await prisma.user.findMany({
    where: { id: { in: idsInternes } },
    select: { id: true, name: true },
  });
  const nomParId = new Map(utilisateurs.map((u) => [u.id, u.name]));

  const typesActeur = ["USER", "CONTACT_CLIENT", "AUTOMATISATION", "SYSTEME"];

  return (
    <Page
      titre="Journal d'audit"
      sousTitre="Insertion seule : aucune ligne ne peut être modifiée ni supprimée depuis l'application"
    >
      <Link
        href="/administration"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Administration
      </Link>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link
          href="/administration/audit"
          className={
            !filtres.acteur
              ? "rounded-[--radius-control] bg-nuit-900 px-3 py-1.5 text-sm font-medium text-white"
              : "rounded-[--radius-control] border border-border-strong bg-surface px-3 py-1.5 text-sm text-nuit-700 hover:bg-surface-muted"
          }
        >
          Tous
        </Link>
        {typesActeur.map((type) => (
          <Link
            key={type}
            href={`/administration/audit?acteur=${type}`}
            className={
              filtres.acteur === type
                ? "rounded-[--radius-control] bg-nuit-900 px-3 py-1.5 text-sm font-medium text-white"
                : "rounded-[--radius-control] border border-border-strong bg-surface px-3 py-1.5 text-sm text-nuit-700 hover:bg-surface-muted"
            }
          >
            {LIBELLE_ACTEUR[type]}
          </Link>
        ))}
      </div>

      {lignes.length === 0 ? (
        <Card>
          <EtatVide
            icone={<ScrollText className="size-5" />}
            titre="Aucune entrée"
            message="Le journal se remplit dès qu'une action importante est réalisée."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted text-left text-xs uppercase tracking-wide text-nuit-500">
                <tr>
                  <th className="px-5 py-2.5">Horodatage</th>
                  <th className="px-5 py-2.5">Acteur</th>
                  <th className="px-5 py-2.5">Action</th>
                  <th className="px-5 py-2.5">Entité</th>
                  <th className="px-5 py-2.5">Origine</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {lignes.map((ligne) => (
                  <tr key={ligne.id} className="hover:bg-surface-muted">
                    <td className="whitespace-nowrap px-5 py-2 tabular-nums text-nuit-600">
                      {FORMAT.format(ligne.occurredAt)}
                    </td>
                    <td className="px-5 py-2">
                      <Badge
                        ton={
                          ligne.actorType === "CONTACT_CLIENT"
                            ? "info"
                            : ligne.actorType === "AUTOMATISATION"
                              ? "attention"
                              : "neutre"
                        }
                      >
                        {LIBELLE_ACTEUR[ligne.actorType] ?? ligne.actorType}
                      </Badge>
                      <span className="ml-2 text-nuit-700">
                        {ligne.actorLabel ??
                          (ligne.actorId
                            ? (nomParId.get(ligne.actorId) ?? "—")
                            : "—")}
                      </span>
                    </td>
                    <td className="px-5 py-2">
                      <code className="text-xs text-nuit-900">
                        {ligne.action}
                      </code>
                    </td>
                    <td className="px-5 py-2 text-nuit-600">
                      {ligne.entityType}
                    </td>
                    <td className="px-5 py-2 text-xs text-nuit-500">
                      {ligne.ip ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <p className="mt-4 text-xs text-nuit-500">
        200 entrées les plus récentes.
      </p>
    </Page>
  );
}
