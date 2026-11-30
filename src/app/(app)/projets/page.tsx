import Link from "next/link";
import { FolderKanban } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { filtreMarquesVisibles } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import { LienBouton } from "@/components/ui/button";
import { STATUT_PROJET, tonStatut } from "@/lib/libelles";
import { formaterDate, joursRestants } from "@/lib/utils";

export const metadata = { title: "Projets — Hybride OS" };

export default async function PageProjets() {
  const acteur = await exigerActeur();

  // La portée est appliquée dans la requête elle-même : un chef de
  // publicité ne peut pas voir les projets d'une marque qui ne lui est
  // pas affectée, même en devinant une URL.
  const projets = await prisma.project.findMany({
    where: filtreMarquesVisibles(acteur),
    orderBy: [{ dueDate: "asc" }],
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
      dueDate: true,
      brand: { select: { name: true } },
      _count: { select: { tasks: true, deliverables: true } },
    },
  });

  const actifs = projets.filter(
    (p) => !["LIVRE", "ARCHIVE", "ANNULE"].includes(p.status),
  );

  return (
    <Page
      titre="Projets"
      sousTitre={
        acteur.permissions.has("portefeuille.voir")
          ? `${actifs.length} projet${actifs.length > 1 ? "s" : ""} actif${actifs.length > 1 ? "s" : ""} sur l'ensemble du portefeuille`
          : `${actifs.length} projet${actifs.length > 1 ? "s" : ""} actif${actifs.length > 1 ? "s" : ""} sur vos marques`
      }
    >
      {projets.length === 0 ? (
        <Card>
          <EtatVide
            icone={<FolderKanban className="size-5" />}
            titre="Aucun projet"
            message="Les projets apparaîtront ici dès qu'un brief sera qualifié."
            action={
              <LienBouton href="/brief-lab" taille="sm">
                Ouvrir le Brief Lab
              </LienBouton>
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {/* Tableau sur grand écran, cartes empilées sur mobile. */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted text-left">
                <tr className="text-xs font-medium uppercase tracking-wide text-nuit-500">
                  <th className="px-5 py-3">Projet</th>
                  <th className="px-5 py-3">Marque</th>
                  <th className="px-5 py-3">Statut</th>
                  <th className="px-5 py-3">Tâches</th>
                  <th className="px-5 py-3">Échéance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {projets.map((projet) => {
                  const restant = joursRestants(projet.dueDate);
                  const enRetard =
                    restant !== null &&
                    restant < 0 &&
                    !["LIVRE", "ARCHIVE", "ANNULE"].includes(projet.status);
                  return (
                    <tr key={projet.id} className="hover:bg-surface-muted">
                      <td className="px-5 py-3">
                        <Link
                          href={`/projets/${projet.id}`}
                          className="font-medium text-nuit-900 hover:text-action-600"
                        >
                          {projet.name}
                        </Link>
                        <p className="text-xs text-nuit-500">{projet.code}</p>
                      </td>
                      <td className="px-5 py-3 text-nuit-600">
                        {projet.brand.name}
                      </td>
                      <td className="px-5 py-3">
                        <Badge ton={tonStatut(projet.status)}>
                          {STATUT_PROJET[projet.status]}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-nuit-600">
                        {projet._count.tasks}
                      </td>
                      <td className="px-5 py-3">
                        {enRetard ? (
                          <Badge ton="alerte">
                            {Math.abs(restant!)} j de retard
                          </Badge>
                        ) : (
                          <span className="text-nuit-600">
                            {formaterDate(projet.dueDate)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-border-subtle sm:hidden">
            {projets.map((projet) => {
              const restant = joursRestants(projet.dueDate);
              const enRetard =
                restant !== null &&
                restant < 0 &&
                !["LIVRE", "ARCHIVE", "ANNULE"].includes(projet.status);
              return (
                <li key={projet.id} className="px-4 py-3">
                  <Link href={`/projets/${projet.id}`} className="block">
                    <p className="font-medium text-nuit-900">{projet.name}</p>
                    <p className="mt-0.5 text-xs text-nuit-500">
                      {projet.brand.name} · {projet.code}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge ton={tonStatut(projet.status)}>
                        {STATUT_PROJET[projet.status]}
                      </Badge>
                      {enRetard && (
                        <Badge ton="alerte">
                          {Math.abs(restant!)} j de retard
                        </Badge>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </Page>
  );
}
