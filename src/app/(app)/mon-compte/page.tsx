import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FormulaireMotDePasse } from "./formulaire-mot-de-passe";
import { SelecteurMarques } from "./selecteur-marques";
import { ReglagesPanneau } from "./reglages-panneau";

export const metadata = { title: "Mon compte — Hybride OS" };
export const dynamic = "force-dynamic";

const LIBELLE_METIER: Record<string, string> = {
  DIRECTION: "Direction / BU Manager",
  CHEF_DE_PUBLICITE: "Chef de publicité",
  DIRECTION_ARTISTIQUE: "Direction artistique",
  COMMUNITY_MANAGEMENT: "Community management",
  PRODUCTION: "Production",
  ADMINISTRATION: "Administration",
};

export default async function PageMonCompte() {
  const acteur = await exigerActeur();

  const utilisateur = await prisma.user.findUnique({
    where: { id: acteur.id },
    select: {
      name: true,
      email: true,
      metier: true,
      jobTitle: true,
      passwordHash: true,
      roles: { select: { role: { select: { label: true } } } },
      brandAssignments: {
        select: {
          brandId: true,
          metier: true,
          isLead: true,
          brand: { select: { name: true } },
        },
        orderBy: { brand: { name: "asc" } },
      },
    },
  });

  if (!utilisateur) return null;

  // Toutes les marques actives de l'organisation, pour le libre choix.
  const marques = await prisma.brand.findMany({
    where: { organizationId: acteur.organizationId, isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  const marquesChoisies = utilisateur.brandAssignments.map((a) => a.brandId);

  return (
    <Page titre="Mon compte" sousTitre={utilisateur.email}>
      <Card className="mb-5">
        <CardHeader titre="Qui je suis dans Hybride OS" />
        <CardBody className="space-y-3">
          <div>
            <p className="text-sm text-nuit-500">Nom</p>
            <p className="text-sm font-medium text-nuit-900">{utilisateur.name}</p>
          </div>
          <div>
            <p className="text-sm text-nuit-500">Métier</p>
            <p className="text-sm text-nuit-900">
              {LIBELLE_METIER[utilisateur.metier] ?? utilisateur.metier}
            </p>
          </div>
          <div>
            <p className="text-sm text-nuit-500">Rôles</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {utilisateur.roles.map((r) => (
                <Badge key={r.role.label}>{r.role.label}</Badge>
              ))}
            </div>
          </div>
        </CardBody>
      </Card>

      <Card className="mb-5">
        <CardHeader
          titre="Mes clients"
          sousTitre="Choisissez les marques sur lesquelles vous travaillez : elles alimentent votre espace et vos tableaux."
        />
        <CardBody>
          <SelecteurMarques marques={marques} assignees={marquesChoisies} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          titre="Changer mon mot de passe"
          sousTitre="À faire dès la première connexion : le mot de passe reçu est provisoire et connu de la personne qui vous l'a transmis."
        />
        <CardBody>
          {utilisateur.passwordHash ? (
            <FormulaireMotDePasse />
          ) : (
            <p className="text-sm text-nuit-500">
              Ce compte se connecte via Microsoft. Son mot de passe se gère
              depuis Microsoft 365, pas ici.
            </p>
          )}
        </CardBody>
      </Card>

      <Card className="mt-5">
        <CardHeader
          titre="Confort et animations"
          sousTitre="Réglages personnels, propres à cet appareil."
        />
        <CardBody>
          <ReglagesPanneau />
        </CardBody>
      </Card>
    </Page>
  );
}
