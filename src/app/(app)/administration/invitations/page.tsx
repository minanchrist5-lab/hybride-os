import { exiger, exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { METIER } from "@/lib/libelles";
import { formaterDate } from "@/lib/utils";
import { VALIDITE_JOURS } from "@/lib/invitations";
import { Generateur } from "./generateur";
import { revoquerInvitation } from "./actions";

export const metadata = { title: "Invitations — Hybride OS" };

const TON: Record<string, "succes" | "attention" | "alerte" | undefined> = {
  EN_ATTENTE: "attention",
  ACCEPTEE: "succes",
  REVOQUEE: undefined,
  EXPIREE: undefined,
};

const LIBELLE_STATUT: Record<string, string> = {
  EN_ATTENTE: "En attente",
  ACCEPTEE: "Acceptée",
  REVOQUEE: "Révoquée",
  EXPIREE: "Expirée",
};

export default async function PageInvitations() {
  const acteur = await exigerActeur();
  exiger(acteur, "admin.utilisateurs");

  const [invitations, roles, equipe] = await Promise.all([
    prisma.invitation.findMany({
      where: { organizationId: acteur.organizationId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        nom: true,
        email: true,
        metier: true,
        roleKey: true,
        statut: true,
        expiresAt: true,
        createdAt: true,
        accepteeLe: true,
      },
    }),
    prisma.role.findMany({
      where: { organizationId: acteur.organizationId },
      orderBy: { label: "asc" },
      select: { key: true, label: true },
    }),
    prisma.user.findMany({
      where: { organizationId: acteur.organizationId },
      orderBy: { name: "asc" },
      select: {
        name: true,
        email: true,
        metier: true,
        roles: { select: { role: { select: { key: true } } } },
      },
    }),
  ]);

  const suggestions = equipe.map((u) => ({
    nom: u.name ?? u.email,
    email: u.email,
    metier: u.metier,
    roleKey: u.roles[0]?.role.key ?? roles[0]?.key ?? "",
  }));

  const enAttente = invitations.filter((i) => i.statut === "EN_ATTENTE").length;

  return (
    <Page
      titre="Invitations"
      sousTitre="Un lien personnel par membre. Chacun choisit son mot de passe — personne d'autre ne le connaît."
    >
      <div className="space-y-5">
        <Card>
          <CardHeader
            titre="Émettre un lien"
            sousTitre={`Valable ${VALIDITE_JOURS} jours, utilisable une seule fois`}
          />
          <CardBody>
            <Generateur roles={roles} suggestions={suggestions} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            titre="Liens émis"
            sousTitre={
              enAttente > 0
                ? `${enAttente} en attente d'activation`
                : "Aucun lien en attente"
            }
          />
          <CardBody className="p-0">
            {invitations.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-nuit-500">
                Aucune invitation émise pour l&apos;instant.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border-subtle bg-surface-muted text-left">
                    <tr className="text-xs font-medium uppercase tracking-wide text-nuit-500">
                      <th className="px-5 py-3">Personne</th>
                      <th className="px-5 py-3">Métier</th>
                      <th className="px-5 py-3">Rôle</th>
                      <th className="px-5 py-3">Émis le</th>
                      <th className="px-5 py-3">Statut</th>
                      <th className="px-5 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {invitations.map((inv) => {
                      const perime =
                        inv.statut === "EN_ATTENTE" &&
                        inv.expiresAt < new Date();
                      const statut = perime ? "EXPIREE" : inv.statut;

                      return (
                        <tr key={inv.id} className="hover:bg-surface-muted">
                          <td className="px-5 py-3">
                            <p className="font-medium text-nuit-900">
                              {inv.nom}
                            </p>
                            <p className="text-xs text-nuit-500">{inv.email}</p>
                          </td>
                          <td className="px-5 py-3 text-nuit-600">
                            {METIER[inv.metier] ?? inv.metier}
                          </td>
                          <td className="px-5 py-3 text-nuit-600">
                            {roles.find((r) => r.key === inv.roleKey)?.label ??
                              inv.roleKey}
                          </td>
                          <td className="px-5 py-3 text-nuit-600">
                            {formaterDate(inv.createdAt)}
                          </td>
                          <td className="px-5 py-3">
                            <Badge ton={TON[statut]}>
                              {LIBELLE_STATUT[statut]}
                            </Badge>
                            {inv.accepteeLe && (
                              <p className="mt-1 text-xs text-nuit-500">
                                le {formaterDate(inv.accepteeLe)}
                              </p>
                            )}
                            {statut === "EN_ATTENTE" && (
                              <p className="mt-1 text-xs text-nuit-500">
                                expire le {formaterDate(inv.expiresAt)}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-3 text-right">
                            {statut === "EN_ATTENTE" && (
                              <form action={revoquerInvitation}>
                                <input
                                  type="hidden"
                                  name="id"
                                  value={inv.id}
                                />
                                <Button
                                  type="submit"
                                  variante="discret"
                                  taille="sm"
                                >
                                  Révoquer
                                </Button>
                              </form>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </Page>
  );
}
