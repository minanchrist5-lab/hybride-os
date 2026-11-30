import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Clock,
  Compass,
  ListTodo,
  ShieldCheck,
} from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { filtreMarquesVisibles, peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { NAVIGATION } from "@/lib/navigation";
import { ENCHAINEMENT } from "@/lib/modules";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EtatVide } from "@/components/ui/states";
import { formaterDate, formaterDuree, joursRestants } from "@/lib/utils";

export const metadata = { title: "Aujourd'hui — Hybride OS" };

/** Statuts qui ne demandent plus de travail : exclus des files actives. */
const STATUTS_TERMINES = ["APPROUVE", "LIVRE", "ARCHIVE"] as const;

/** Salutation selon l'heure d'Abidjan, pour ancrer l'écran dans la journée. */
function salutation(): string {
  const heure = Number(
    new Intl.DateTimeFormat("fr-FR", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "Africa/Abidjan",
    }).format(new Date()),
  );
  if (heure < 5) return "Bonne nuit";
  if (heure < 18) return "Bonjour";
  return "Bonsoir";
}

/** Le prénom seul suffit à personnaliser sans alourdir l'en-tête. */
function prenom(nom: string): string {
  const premier = nom.replace(/—.*$/, "").trim().split(/\s+/)[0];
  return premier || "";
}

const DATE_LONGUE = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Africa/Abidjan",
});

export default async function PageAujourdhui() {
  const acteur = await exigerActeur();
  const portee = filtreMarquesVisibles(acteur);
  const voitLePortefeuille = acteur.permissions.has("portefeuille.voir");

  const [utilisateur, mesTaches, validations, bloquees, enRetard, projetsEnPortee] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: acteur.id },
        select: { name: true },
      }),
    prisma.task.findMany({
      where: {
        assigneeId: acteur.id,
        status: { notIn: [...STATUTS_TERMINES] },
      },
      orderBy: [{ dueDate: "asc" }, { priority: "desc" }],
      take: 8,
      select: {
        id: true,
        title: true,
        status: true,
        dueDate: true,
        estimatedMinutes: true,
        project: { select: { name: true, code: true } },
      },
    }),

    prisma.approval.findMany({
      where: {
        approverId: acteur.id,
        status: "EN_ATTENTE",
        organizationId: acteur.organizationId,
      },
      orderBy: { dueAt: "asc" },
      take: 6,
      select: {
        id: true,
        level: true,
        round: true,
        dueAt: true,
        deliverableId: true,
        deliverable: {
          select: { title: true, project: { select: { name: true } } },
        },
      },
    }),

    prisma.task.findMany({
      where: { ...portee, status: "BLOQUE" },
      orderBy: { dueDate: "asc" },
      take: 6,
      select: {
        id: true,
        title: true,
        blockedReason: true,
        project: { select: { name: true } },
      },
    }),

    voitLePortefeuille
      ? prisma.project.findMany({
          where: {
            ...portee,
            dueDate: { lt: new Date() },
            status: { notIn: ["LIVRE", "ARCHIVE", "ANNULE"] },
          },
          orderBy: { dueDate: "asc" },
          take: 6,
          select: {
            id: true,
            code: true,
            name: true,
            dueDate: true,
            brand: { select: { name: true } },
          },
        })
      : Promise.resolve([]),

    prisma.project.count({ where: { ...portee } }),
  ]);

  const leMien = prenom(utilisateur?.name ?? "");

  // Portefeuille vide : c'est le premier jour de l'agence dans l'outil, pas
  // une journée sans travail. On remplace alors le silence des files par un
  // point de départ, tiré de l'enchaînement réel et borné aux modules
  // accessibles.
  const debutant = projetsEnPortee === 0;
  const accessibles = new Set(
    NAVIGATION.filter((e) => !e.permission || peut(acteur, e.permission)).map(
      (e) => e.href,
    ),
  );
  const etapes = ENCHAINEMENT.filter((e) => accessibles.has(e.href));

  // Le pouls : une lecture chiffrée des quatre files, avant le détail. Chaque
  // pastille pointe vers la carte ou le module qui la traite.
  const pouls = [
    {
      libelle: "À faire",
      valeur: mesTaches.length,
      href: "/mon-espace",
      icone: <ListTodo className="size-4" aria-hidden />,
      alerte: false,
    },
    {
      libelle: "À valider",
      valeur: validations.length,
      href: "#validations",
      icone: <ShieldCheck className="size-4" aria-hidden />,
      alerte: false,
    },
    {
      libelle: "Blocages",
      valeur: bloquees.length,
      href: "#blocages",
      icone: <Clock className="size-4" aria-hidden />,
      alerte: bloquees.length > 0,
    },
    ...(voitLePortefeuille
      ? [
          {
            libelle: "Projets à risque",
            valeur: enRetard.length,
            href: "/projets",
            icone: <CircleAlert className="size-4" aria-hidden />,
            alerte: enRetard.length > 0,
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
      <header className="mb-6">
        <p className="text-sm capitalize text-nuit-500">
          {DATE_LONGUE.format(new Date())}
        </p>
        <h1 className="mt-1 text-xl font-semibold text-nuit-900">
          {salutation()}
          {leMien ? `, ${leMien}` : ""}
        </h1>
        <p className="mt-1 text-sm text-nuit-500">
          Ce qui vous attend, ce qui attend après vous, et ce qui bloque
          quelqu&apos;un d&apos;autre.
        </p>
      </header>

      {/* Pouls : quatre chiffres cliquables, la teinte ne s'allume qu'en cas
          de file non vide qui appelle une action. */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {pouls.map((stat) => (
          <Link
            key={stat.libelle}
            href={stat.href}
            className="verre verre-survol flex items-center gap-3 rounded-card px-4 py-3"
          >
            <span
              className={
                stat.alerte
                  ? "flex size-9 shrink-0 items-center justify-center rounded-control bg-alerte-50 text-alerte-500"
                  : "flex size-9 shrink-0 items-center justify-center rounded-control bg-white/[0.05] text-nuit-500"
              }
            >
              {stat.icone}
            </span>
            <span className="min-w-0">
              <span
                className={
                  stat.alerte
                    ? "block text-xl font-semibold tabular-nums text-alerte-500"
                    : "block text-xl font-semibold tabular-nums text-nuit-900"
                }
              >
                {stat.valeur}
              </span>
              <span className="block truncate text-xs text-nuit-500">
                {stat.libelle}
              </span>
            </span>
          </Link>
        ))}
      </div>

      {/* Par où commencer : n'apparaît qu'à portefeuille vide, quand les
          files n'ont encore rien à dire. */}
      {debutant && etapes.length > 0 && (
        <Card className="mb-6">
          <CardHeader
            titre={
              <span className="flex items-center gap-2">
                <Compass className="size-4 text-domaine-suivi" aria-hidden />
                Par où commencer
              </span>
            }
            sousTitre="Le chemin du brief reçu au livrable, dans l'ordre où le travail se fait."
          />
          <CardBody className="p-0">
            <ol className="divide-y divide-border-subtle">
              {etapes.map((etape, i) => (
                <li key={etape.href}>
                  <Link
                    href={etape.href}
                    className="group flex items-center gap-4 px-5 py-3 transition-colors hover:bg-white/[0.04]"
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-white/[0.04] text-xs font-semibold tabular-nums text-nuit-500">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-nuit-900">
                        {etape.etape}
                      </span>
                      <span className="block text-xs text-nuit-500">
                        {etape.module}
                      </span>
                    </span>
                    <ArrowRight
                      className="size-4 shrink-0 text-nuit-400 transition-transform group-hover:translate-x-0.5 group-hover:text-nuit-900"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ol>
          </CardBody>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* À faire maintenant ------------------------------------------- */}
        <Card>
          <CardHeader
            titre="À faire maintenant"
            sousTitre={`${mesTaches.length} tâche${mesTaches.length > 1 ? "s" : ""} en cours`}
          />
          <CardBody className="p-0">
            {mesTaches.length === 0 ? (
              <EtatVide
                icone={<CheckCircle2 className="size-5" />}
                titre="Rien en attente de votre part"
                message="Aucune tâche active ne vous est affectée."
              />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {mesTaches.map((tache) => {
                  const restant = joursRestants(tache.dueDate);
                  const enRetardTache = restant !== null && restant < 0;
                  return (
                    <li
                      key={tache.id}
                      className="flex items-start gap-3 px-5 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-nuit-900">
                          {tache.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-nuit-500">
                          {tache.project
                            ? `${tache.project.code} · ${tache.project.name}`
                            : "Sans projet"}
                          {tache.estimatedMinutes
                            ? ` · ${formaterDuree(tache.estimatedMinutes)}`
                            : ""}
                        </p>
                      </div>
                      <span
                        className={
                          enRetardTache
                            ? "shrink-0 rounded bg-alerte-50 px-2 py-0.5 text-xs font-medium text-alerte-700"
                            : "shrink-0 text-xs text-nuit-500"
                        }
                      >
                        {enRetardTache
                          ? `${Math.abs(restant!)} j de retard`
                          : formaterDate(tache.dueDate)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardBody>
        </Card>

        {/* En attente de vous -------------------------------------------- */}
        <Card id="validations" className="scroll-mt-24">
          <CardHeader
            titre="En attente de votre décision"
            sousTitre="Validations que vous seul pouvez débloquer"
          />
          <CardBody className="p-0">
            {validations.length === 0 ? (
              <EtatVide
                icone={<ShieldCheck className="size-5" />}
                titre="Aucune validation en attente"
                message="Rien n'attend votre approbation pour le moment."
              />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {validations.map((validation) => (
                  <li key={validation.id} className="px-5 py-3">
                    <Link
                      href={`/livrables/${validation.deliverableId}`}
                      className="block truncate text-sm font-medium text-nuit-900 hover:text-action-600"
                    >
                      {validation.deliverable?.title ?? "Élément à valider"}
                    </Link>
                    <p className="mt-0.5 text-xs text-nuit-500">
                      {validation.deliverable?.project.name} ·{" "}
                      {validation.level === "INTERNE"
                        ? "validation interne"
                        : "validation client"}
                      {validation.round > 1 ? ` · tour ${validation.round}` : ""}
                      {validation.dueAt
                        ? ` · avant le ${formaterDate(validation.dueAt)}`
                        : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        {/* Blocages ------------------------------------------------------ */}
        <Card id="blocages" className="scroll-mt-24">
          <CardHeader
            titre="Blocages"
            sousTitre="Travail arrêté en attente d'une réponse"
          />
          <CardBody className="p-0">
            {bloquees.length === 0 ? (
              <EtatVide
                icone={<Clock className="size-5" />}
                titre="Aucun blocage"
                message="Aucune tâche n'est en attente d'un déblocage."
              />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {bloquees.map((tache) => (
                  <li key={tache.id} className="px-5 py-3">
                    <p className="truncate text-sm font-medium text-nuit-900">
                      {tache.title}
                    </p>
                    <p className="mt-0.5 text-xs text-nuit-500">
                      {tache.project?.name ?? "Sans projet"}
                    </p>
                    {tache.blockedReason && (
                      <p className="mt-1.5 rounded bg-attention-50 px-2 py-1 text-xs text-attention-700">
                        {tache.blockedReason}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        {/* Projets à risque — BU Manager uniquement ---------------------- */}
        {voitLePortefeuille && (
          <Card>
            <CardHeader
              titre="Projets à risque"
              sousTitre="Échéance dépassée, projet non livré"
              action={
                /* 18 px de haut : sous les 24 px minimum d'une cible
                   pointable. Les marges verticales lui donnent sa hauteur
                   sans changer son allure de lien. */
                <Link
                  href="/projets"
                  className="-my-1 inline-flex min-h-6 items-center rounded-control px-1 py-1 text-sm font-medium text-action-600 hover:text-action-700"
                >
                  Tout voir
                </Link>
              }
            />
            <CardBody className="p-0">
              {enRetard.length === 0 ? (
                <EtatVide
                  icone={<CheckCircle2 className="size-5" />}
                  titre="Aucun projet en retard"
                  message="Toutes les échéances sont tenues."
                />
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {enRetard.map((projet) => (
                    <li
                      key={projet.id}
                      className="flex items-start gap-3 px-5 py-3"
                    >
                      <CircleAlert className="mt-0.5 size-4 shrink-0 text-alerte-500" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-nuit-900">
                          {projet.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-nuit-500">
                          {projet.brand.name} · {projet.code}
                        </p>
                      </div>
                      <span className="shrink-0 rounded bg-alerte-50 px-2 py-0.5 text-xs font-medium text-alerte-700">
                        {Math.abs(joursRestants(projet.dueDate)!)} j
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}
