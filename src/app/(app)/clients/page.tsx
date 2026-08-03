import Link from "next/link";
import { Building2 } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody } from "@/components/ui/card";
import { EtatVide } from "@/components/ui/states";

export const metadata = { title: "Clients — Hybride OS" };

export default async function PageClients() {
  const acteur = await exigerActeur();
  const voitTout = acteur.permissions.has("portefeuille.voir");

  const marques = await prisma.brand.findMany({
    where: {
      organizationId: acteur.organizationId,
      isActive: true,
      ...(voitTout ? {} : { id: { in: [...acteur.brandIds] } }),
    },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      client: { select: { name: true, sector: true } },
      _count: { select: { projects: true, assignments: true } },
    },
  });

  return (
    <Page
      titre="Clients"
      sousTitre={
        voitTout
          ? `${marques.length} marque${marques.length > 1 ? "s" : ""} au portefeuille`
          : `${marques.length} marque${marques.length > 1 ? "s" : ""} qui vous ${marques.length > 1 ? "sont affectées" : "est affectée"}`
      }
    >
      {marques.length === 0 ? (
        <Card>
          <EtatVide
            icone={<Building2 className="size-5" />}
            titre="Aucune marque"
            message={
              voitTout
                ? "Créez une première marque pour démarrer."
                : "Aucune marque ne vous est affectée pour le moment."
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {marques.map((marque) => (
            <Link key={marque.id} href={`/clients/${marque.slug}`}>
              <Card className="h-full transition-shadow hover:shadow-[--shadow-carte-active]">
                <CardBody>
                  <p className="text-sm font-semibold text-nuit-900">
                    {marque.name}
                  </p>
                  <p className="mt-0.5 text-xs text-nuit-500">
                    {marque.client.name}
                    {marque.client.sector && ` · ${marque.client.sector}`}
                  </p>
                  <p className="mt-4 text-xs text-nuit-500">
                    {marque._count.projects} projet
                    {marque._count.projects > 1 ? "s" : ""} ·{" "}
                    {marque._count.assignments} collaborateur
                    {marque._count.assignments > 1 ? "s" : ""}
                  </p>
                </CardBody>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </Page>
  );
}
