import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { etatIntegration } from "@/lib/microsoft/graph";
import { IA_CONFIGUREE } from "@/lib/claude";
import { NouvelleTache } from "./nouvelle-tache";
import { ListeTaches, type TacheAffichee } from "./liste-taches";
import { Propositions, type PropositionAffichee } from "./propositions";
import { ImportTaches } from "./import-taches";

export const metadata = { title: "Progress — Hybride OS" };
export const dynamic = "force-dynamic";

/**
 * Progress : le tableau de suivi de l'équipe.
 *
 * On y voit ce qui nous est affecté et ce qui se passe sur nos marques —
 * pas davantage. Un tableau qui montrerait tout à tout le monde ne serait
 * pas un outil de travail mais une source d'angoisse.
 */
export default async function PageProgress() {
  const acteur = await exigerActeur();
  const toutVoir = peut(acteur, "portefeuille.voir");
  const gereLesTaches = peut(acteur, "tache.affecter");

  const portee = toutVoir
    ? { organizationId: acteur.organizationId }
    : {
        organizationId: acteur.organizationId,
        OR: [
          { assigneeId: acteur.id },
          { brandId: { in: [...acteur.brandIds] } },
          { brandId: null, createdById: acteur.id },
        ],
      };

  const [taches, propositions, marques, equipe, projets, dernierBalayage] =
    await Promise.all([
      prisma.task.findMany({
        where: {
          ...portee,
          // Les tâches classées depuis longtemps encombreraient la vue ;
          // elles restent consultables depuis leur projet.
          NOT: { status: "ARCHIVE" },
        },
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
        take: 300,
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
          dueDate: true,
          assigneeId: true,
          // `brandId` et `projectId` sont dénormalisés sur la tâche, sans
          // relation Prisma : les noms se résolvent par les tables ci-dessous.
          brandId: true,
          projectId: true,
        },
      }),

      prisma.taskProposal.findMany({
        where: { organizationId: acteur.organizationId, statut: "EN_ATTENTE" },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          titre: true,
          description: true,
          echeance: true,
          source: true,
          origine: true,
          confiance: true,
          brandId: true,
        },
      }),

      prisma.brand.findMany({
        where: toutVoir
          ? { organizationId: acteur.organizationId, isActive: true }
          : { id: { in: [...acteur.brandIds] }, isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),

      prisma.user.findMany({
        where: { organizationId: acteur.organizationId, status: "ACTIF" },
        orderBy: { name: "asc" },
        select: { id: true, name: true, image: true },
      }),

      prisma.project.findMany({
        where: { organizationId: acteur.organizationId },
        select: { id: true, code: true },
      }),

      prisma.progressScan.findFirst({
        where: { organizationId: acteur.organizationId },
        orderBy: { createdAt: "desc" },
        select: { source: true, origine: true, proposes: true, erreur: true, createdAt: true },
      }),
    ]);

  // Toutes les marques de l'organisation, pas seulement celles du sélecteur :
  // une tâche peut porter sur une marque désactivée, son nom doit rester lisible.
  const nomMarque = new Map(
    (
      await prisma.brand.findMany({
        where: { organizationId: acteur.organizationId },
        select: { id: true, name: true },
      })
    ).map((b) => [b.id, b.name]),
  );
  const codeProjet = new Map(projets.map((p) => [p.id, p.code]));

  const affichees: TacheAffichee[] = taches.map((t) => ({
    id: t.id,
    titre: t.title,
    statut: t.status,
    priorite: t.priority,
    echeance: t.dueDate ? t.dueDate.toISOString().slice(0, 10) : null,
    assigneeId: t.assigneeId,
    marque: t.brandId ? (nomMarque.get(t.brandId) ?? null) : null,
    projetCode: t.projectId ? (codeProjet.get(t.projectId) ?? null) : null,
    projetId: t.projectId,
  }));

  const propositionsAffichees: PropositionAffichee[] = propositions.map((p) => ({
    id: p.id,
    titre: p.titre,
    description: p.description,
    echeance: p.echeance ? p.echeance.toISOString().slice(0, 10) : null,
    source: p.source,
    origine: p.origine,
    confiance: p.confiance,
    brandId: p.brandId,
  }));

  const microsoft = etatIntegration();

  return (
    <Page
      titre="Progress"
      sousTitre="Le suivi des tâches : les vôtres, et celles de vos marques."
    >
      <Card className="mb-5">
        <CardBody>
          <NouvelleTache marques={marques} />
        </CardBody>
      </Card>

      {propositionsAffichees.length > 0 && (
        <Card className="mb-5 border-action-500/30">
          <CardHeader
            titre={`${propositionsAffichees.length} tâche(s) proposée(s)`}
            sousTitre="Repérées dans un fichier ou un email. Rien n'est ajouté au tableau tant que vous n'avez pas accepté."
          />
          <CardBody>
            <Propositions
              propositions={propositionsAffichees}
              peutDecider={gereLesTaches}
              marques={marques}
            />
          </CardBody>
        </Card>
      )}

      <Card className="mb-5">
        <CardHeader
          titre="Alimenter le tableau"
          sousTitre="Un export PDF de Microsoft Loop, ou un tableur de tâches."
        />
        <CardBody>
          <ImportTaches
            peutImporter={gereLesTaches}
            iaConfiguree={IA_CONFIGUREE}
            microsoftConfigure={microsoft.configuree}
            dernierBalayage={
              dernierBalayage
                ? {
                    origine: dernierBalayage.origine,
                    proposes: dernierBalayage.proposes,
                    erreur: dernierBalayage.erreur,
                    quand: dernierBalayage.createdAt.toISOString().slice(0, 16).replace("T", " à "),
                  }
                : null
            }
          />
        </CardBody>
      </Card>

      <ListeTaches
        taches={affichees}
        equipe={equipe}
        acteurId={acteur.id}
      />
    </Page>
  );
}
