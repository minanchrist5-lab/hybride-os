import Link from "next/link";
import { Link2, Upload } from "lucide-react";
import { exiger, exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { METIER } from "@/lib/libelles";
import { formaterDate } from "@/lib/utils";

export const metadata = { title: "Administration — Hybride OS" };

export default async function PageAdministration() {
  const acteur = await exigerActeur();
  exiger(acteur, "admin.utilisateurs");

  const [utilisateurs, roles, organisation] = await Promise.all([
    prisma.user.findMany({
      where: { organizationId: acteur.organizationId },
      orderBy: [{ metier: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        metier: true,
        jobTitle: true,
        status: true,
        lastSeenAt: true,
        capacityHoursPerWeek: true,
        roles: { select: { role: { select: { label: true } } } },
        _count: { select: { brandAssignments: true } },
      },
    }),
    prisma.role.findMany({
      where: { organizationId: acteur.organizationId },
      orderBy: { label: "asc" },
      select: {
        id: true,
        label: true,
        description: true,
        permissions: true,
        isSystem: true,
        _count: { select: { users: true } },
      },
    }),
    prisma.organization.findUnique({
      where: { id: acteur.organizationId },
      select: { name: true, currency: true, timezone: true, locale: true },
    }),
  ]);

  return (
    <Page
      titre="Administration"
      sousTitre={`${organisation?.name} · ${organisation?.currency} · ${organisation?.timezone}`}
      action={
        <div className="flex flex-wrap gap-2">
          <Link
            href="/administration/invitations"
            className="inline-flex items-center gap-1.5 rounded-control border border-border-strong px-4 py-2 text-sm font-medium text-nuit-900 hover:bg-white/[0.06]"
          >
            <Link2 className="size-4" aria-hidden />
            Inviter un membre
          </Link>
          <Link
            href="/administration/import"
            className="inline-flex items-center gap-1.5 rounded-control bg-action-plein px-4 py-2 text-sm font-medium text-white hover:bg-action-plein-survol"
          >
            <Upload className="size-4" aria-hidden />
            Importer des données
          </Link>
        </div>
      }
    >
      <div className="space-y-5">
        <Card>
          <CardHeader
            titre="Utilisateurs"
            sousTitre={`${utilisateurs.length} compte${utilisateurs.length > 1 ? "s" : ""}`}
          />
          <CardBody className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border-subtle bg-surface-muted text-left">
                  <tr className="text-xs font-medium uppercase tracking-wide text-nuit-500">
                    <th className="px-5 py-3">Nom</th>
                    <th className="px-5 py-3">Fonction</th>
                    <th className="px-5 py-3">Rôle</th>
                    <th className="px-5 py-3">Marques</th>
                    <th className="px-5 py-3">Capacité</th>
                    <th className="px-5 py-3">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {utilisateurs.map((utilisateur) => (
                    <tr key={utilisateur.id} className="hover:bg-surface-muted">
                      <td className="px-5 py-3">
                        <p className="font-medium text-nuit-900">
                          {utilisateur.name}
                        </p>
                        <p className="text-xs text-nuit-500">
                          {utilisateur.email}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-nuit-600">
                        {utilisateur.jobTitle ?? METIER[utilisateur.metier]}
                      </td>
                      <td className="px-5 py-3 text-nuit-600">
                        {utilisateur.roles.map((r) => r.role.label).join(", ") ||
                          "—"}
                      </td>
                      <td className="px-5 py-3 text-nuit-600">
                        {utilisateur._count.brandAssignments}
                      </td>
                      <td className="px-5 py-3 text-nuit-600">
                        {utilisateur.capacityHoursPerWeek} h/sem.
                      </td>
                      <td className="px-5 py-3">
                        <Badge
                          ton={
                            utilisateur.status === "ACTIF"
                              ? "succes"
                              : utilisateur.status === "INVITE"
                                ? "attention"
                                : "alerte"
                          }
                        >
                          {utilisateur.status === "ACTIF"
                            ? "Actif"
                            : utilisateur.status === "INVITE"
                              ? "Invité"
                              : "Suspendu"}
                        </Badge>
                        {utilisateur.lastSeenAt && (
                          <p className="mt-1 text-xs text-nuit-500">
                            vu le {formaterDate(utilisateur.lastSeenAt)}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            titre="Rôles et permissions"
            sousTitre={`${Object.keys(PERMISSIONS).length} permissions disponibles`}
          />
          <CardBody className="space-y-4">
            {roles.map((role) => (
              <div
                key={role.id}
                className="rounded-control border border-border-subtle p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-nuit-900">
                    {role.label}
                  </p>
                  {role.isSystem && <Badge>Système</Badge>}
                  <span className="text-xs text-nuit-500">
                    {role._count.users} utilisateur
                    {role._count.users > 1 ? "s" : ""}
                  </span>
                </div>
                {role.description && (
                  <p className="mt-1 text-sm text-nuit-500">
                    {role.description}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {role.permissions.map((clef) => (
                    <Badge key={clef}>
                      {PERMISSIONS[clef as keyof typeof PERMISSIONS] ?? clef}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>
    </Page>
  );
}
