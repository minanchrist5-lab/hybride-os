import { subDays, parseISO, format } from "date-fns";
import { Flame, Medal, ListChecks } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EtatVide } from "@/components/ui/states";
import {
  dateMetier,
  jourIso,
  lundiDe,
  semaine,
  calculerSeries,
  rapportHebdomadaire,
  formaterSecondes,
  type ActiviteAvecJournaux,
} from "@/lib/routine";
import { ActiviteCarte, type ActiviteAffichee } from "./activite-carte";
import { BandeSemaine, type JourBande } from "./bande-semaine";
import { TacheCarte } from "./tache-carte";
import { Mascotte } from "./mascotte";
import { NouvelleActivite } from "./nouvelle-activite";
import { creerCategorie } from "./actions";

const LABELS_JOUR = ["", "lun", "mar", "mer", "jeu", "ven", "sam", "dim"];
const CADENCE: Record<string, string> = {
  QUOTIDIEN: "Tous les jours",
  JOURS_CHOISIS: "Certains jours",
};

export const metadata = { title: "Mon temps — Hybride OS" };
export const dynamic = "force-dynamic";

export default async function PageMonTemps() {
  const acteur = await exigerActeur();
  const aujourdhui = dateMetier();
  const lundi = lundiDe(aujourdhui);
  const joursSemaine = semaine(lundi);

  const finSemaine = joursSemaine[6];
  // Historique chargé pour calculer les séries et la bande de la semaine.
  const borne = format(subDays(parseISO(aujourdhui), 120), "yyyy-MM-dd");

  const [categories, activites, taches] = await Promise.all([
    prisma.routineCategorie.findMany({
      where: { userId: acteur.id },
      orderBy: { position: "asc" },
      select: { id: true, nom: true, couleur: true },
    }),
    // Activités libres uniquement (les tâches d'agence sont traitées à part).
    prisma.routineActivite.findMany({
      where: { userId: acteur.id, archivee: false, taskId: null },
      orderBy: { position: "asc" },
      select: {
        id: true,
        titre: true,
        type: true,
        cibleSecondes: true,
        frequence: true,
        jours: true,
        categorie: { select: { id: true, nom: true, couleur: true, icone: true } },
        journaux: {
          where: { date: { gte: borne } },
          select: { date: true, realise: true },
        },
      },
    }),
    // Les tâches de la semaine : ce qui m'est affecté et pas encore clos,
    // à échéance d'ici la fin de semaine (ou en retard, ou sans date).
    prisma.task.findMany({
      where: {
        assigneeId: acteur.id,
        status: { notIn: ["APPROUVE", "LIVRE", "ARCHIVE"] },
        OR: [{ dueDate: { lte: new Date(`${finSemaine}T23:59:59`) } }, { dueDate: null }],
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      take: 25,
      select: {
        id: true,
        title: true,
        estimatedMinutes: true,
        projectId: true,
        project: { select: { name: true } },
      },
    }),
  ]);

  // Activités miroir des tâches : le temps déjà mesuré, cette semaine.
  const miroirs = await prisma.routineActivite.findMany({
    where: { userId: acteur.id, taskId: { in: taches.map((t) => t.id) } },
    select: {
      taskId: true,
      journaux: {
        where: { date: { in: joursSemaine } },
        select: { date: true, realise: true },
      },
    },
  });
  const miroirParTache = new Map(miroirs.map((m) => [m.taskId, m.journaux]));

  const jourAujourdhui = jourIso(aujourdhui);
  const prevueAujourdhui = (a: (typeof activites)[number]) =>
    a.frequence === "QUOTIDIEN" ||
    (a.jours ?? "").split(",").map((s) => s.trim()).includes(String(jourAujourdhui));

  // Jauge du jour : activités prévues aujourd'hui, et celles déjà faites.
  const duJour = activites.filter(prevueAujourdhui);
  const faitesDuJour = duJour.filter((a) =>
    a.journaux.some((j) => j.date === aujourdhui && j.realise > 0),
  ).length;
  const tempsAujourdhui = activites.reduce(
    (s, a) =>
      s + (a.journaux.find((j) => j.date === aujourdhui)?.realise ?? 0) *
        (a.type === "MINUTEUR" ? 1 : 0),
    0,
  );
  const jauge = duJour.length ? Math.round((faitesDuJour / duJour.length) * 100) : 0;

  // Regroupement par catégorie, dans l'ordre des catégories puis « sans ».
  const groupes = [
    ...categories.map((c) => ({
      cle: c.id,
      nom: c.nom,
      couleur: c.couleur,
      activites: activites.filter((a) => a.categorie?.id === c.id),
    })),
    {
      cle: "_sans",
      nom: "Sans catégorie",
      couleur: "#8b95a8",
      activites: activites.filter((a) => !a.categorie),
    },
  ].filter((g) => g.activites.length > 0);

  const afficher = (
    a: (typeof activites)[number],
    couleur: string,
  ): ActiviteAffichee => {
    const jourJournal = a.journaux.find((j) => j.date === aujourdhui);
    const serie = calculerSeries(
      a.journaux.filter((j) => j.realise > 0).map((j) => j.date),
    );
    return {
      id: a.id,
      titre: a.titre,
      type: a.type,
      cibleSecondes: a.cibleSecondes,
      couleur: a.categorie?.couleur ?? couleur,
      icone: a.categorie?.icone ?? null,
      cadence: CADENCE[a.frequence] ?? "Tous les jours",
      fait: Boolean(jourJournal && jourJournal.realise > 0),
      realiseSecondes: a.type === "MINUTEUR" ? (jourJournal?.realise ?? 0) : 0,
      serie: serie.actuelle,
    };
  };

  // Bande de la semaine : part d'activités tenues chaque jour.
  const bandeSemaine: JourBande[] = joursSemaine.map((d) => {
    const ji = jourIso(d);
    const prevues = activites.filter(
      (a) =>
        a.frequence === "QUOTIDIEN" ||
        (a.jours ?? "").split(",").map((s) => s.trim()).includes(String(ji)),
    );
    const tenues = prevues.filter((a) =>
      a.journaux.some((j) => j.date === d && j.realise > 0),
    ).length;
    return {
      date: d,
      label: LABELS_JOUR[ji],
      numero: Number(d.slice(8, 10)),
      ratio: prevues.length ? tenues / prevues.length : 0,
      estAujourdhui: d === aujourdhui,
      futur: d > aujourdhui,
    };
  });

  // Records : la meilleure série en cours, la plus longue jamais tenue, et le
  // nombre de validations sur les 30 derniers jours.
  const borne30 = format(subDays(parseISO(aujourdhui), 30), "yyyy-MM-dd");
  let serieEnCours = 0;
  let meilleureSerie = 0;
  let complete30 = 0;
  for (const a of activites) {
    const dates = a.journaux.filter((j) => j.realise > 0).map((j) => j.date);
    const s = calculerSeries(dates);
    serieEnCours = Math.max(serieEnCours, s.actuelle);
    meilleureSerie = Math.max(meilleureSerie, s.record);
    complete30 += dates.filter((d) => d >= borne30).length;
  }
  const records = [
    { valeur: serieEnCours, libelle: "série en cours", icone: <Flame className="size-4 text-domaine-creation" aria-hidden /> },
    { valeur: meilleureSerie, libelle: "meilleure série", icone: <Medal className="size-4 text-domaine-gestion" aria-hidden /> },
    { valeur: complete30, libelle: "validé (30 j)", icone: <ListChecks className="size-4 text-domaine-editorial" aria-hidden /> },
  ];

  // Tâches de la semaine, avec le temps déjà mesuré aujourd'hui.
  const tachesAffichees = taches.map((t) => {
    const j = miroirParTache.get(t.id) ?? [];
    return {
      taskId: t.id,
      titre: t.title,
      projet: t.project?.name ?? null,
      projetId: t.projectId,
      cibleSecondes: (t.estimatedMinutes ?? 0) * 60,
      realiseSecondes: j.find((x) => x.date === aujourdhui)?.realise ?? 0,
    };
  });

  // Bilan de la semaine : activités libres + temps passé sur les tâches.
  // Les miroirs entrent sans cible (0) : leur temps compte dans le total et la
  // répartition, mais ils ne polluent pas la liste « à optimiser » des
  // habitudes (comparée à une cible quotidienne).
  const pourRapport: ActiviteAvecJournaux[] = [
    ...activites.map((a) => ({
      id: a.id,
      titre: a.titre,
      categorie: a.categorie?.nom ?? null,
      cibleSecondes: a.cibleSecondes,
      frequence: a.frequence,
      jours: a.jours,
      journaux: a.journaux,
    })),
    ...miroirs.map((m) => ({
      id: `tache-${m.taskId}`,
      titre: "Tâche",
      categorie: "Tâches",
      cibleSecondes: 0,
      frequence: "JOURS_CHOISIS" as const,
      jours: null,
      journaux: m.journaux,
    })),
  ];
  const rapport = rapportHebdomadaire(pourRapport, lundi);

  // Message contextuel de la mascotte, selon l'état de la journée.
  const restantes = duJour.length - faitesDuJour;
  const messagesMascotte: string[] = [];
  if (activites.length === 0 && tachesAffichees.length === 0) {
    messagesMascotte.push("Ajoute ta première activité — je t'accompagne ! 🦊");
  } else if (duJour.length > 0 && restantes === 0) {
    messagesMascotte.push("Journée bouclée, chapeau ! 🎉 Repose-toi, tu l'as mérité.");
  } else if (serieEnCours >= 3) {
    messagesMascotte.push(`🔥 ${serieEnCours} jours d'affilée — ne casse pas la chaîne !`);
  } else if (restantes > 0) {
    messagesMascotte.push(
      `Il te reste ${restantes} activité${restantes > 1 ? "s" : ""} aujourd'hui. On s'y met ?`,
    );
  } else {
    messagesMascotte.push("Prêt à poser ta journée ? ⏱️");
  }

  return (
    <Page
      titre="Mon temps"
      sousTitre="Vos activités du jour, mesurées, et le bilan de la semaine."
      action={<NouvelleActivite categories={categories} />}
    >
      {/* Bande des jours de la semaine -------------------------------- */}
      <BandeSemaine jours={bandeSemaine} />

      {/* Records ------------------------------------------------------- */}
      <div className="mb-6 grid grid-cols-3 gap-3">
        {records.map((r) => (
          <div
            key={r.libelle}
            className="verre flex items-center gap-2.5 rounded-card px-3 py-2.5"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-white/[0.05]">
              {r.icone}
            </span>
            <span className="min-w-0">
              <span className="block text-lg font-semibold tabular-nums text-nuit-900">
                {r.valeur}
              </span>
              <span className="block truncate text-xs text-nuit-500">
                {r.libelle}
              </span>
            </span>
          </div>
        ))}
      </div>

      {/* Jauge du jour ------------------------------------------------- */}
      <Card className="mb-6">
        <CardBody className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-medium text-nuit-900">
              Aujourd&apos;hui
            </p>
            <p className="text-sm text-nuit-500">
              <span className="tabular-nums text-nuit-900">
                {faitesDuJour}/{duJour.length}
              </span>{" "}
              activités
              {tempsAujourdhui > 0 && (
                <>
                  {" · "}
                  <span className="tabular-nums text-nuit-900">
                    {formaterSecondes(tempsAujourdhui)}
                  </span>{" "}
                  mesurées
                </>
              )}
            </p>
          </div>
          <div className="h-2 overflow-hidden rounded-pilule bg-surface-sunken">
            <div
              className="h-full rounded-pilule bg-action-500 transition-all"
              style={{ width: `${jauge}%` }}
            />
          </div>
        </CardBody>
      </Card>

      {/* Tâches de la semaine : reprises automatiquement de mes affectations. */}
      {tachesAffichees.length > 0 && (
        <section className="mb-6">
          <div className="mb-2 flex items-center gap-2 px-1">
            <span aria-hidden className="size-2.5 rounded-full bg-domaine-suivi" />
            <h2 className="text-xs font-semibold uppercase tracking-wide text-nuit-700">
              Tâches de la semaine
            </h2>
            <span className="rounded-pilule bg-surface-sunken px-1.5 text-xs font-medium text-nuit-500">
              {tachesAffichees.length}
            </span>
          </div>
          <div className="grid gap-2 lg:grid-cols-2">
            {tachesAffichees.map((t) => (
              <TacheCarte key={t.taskId} tache={t} />
            ))}
          </div>
        </section>
      )}

      {activites.length === 0 && tachesAffichees.length === 0 ? (
        <Card className="mb-6">
          <EtatVide
            titre="Aucune activité"
            message="Vos tâches de la semaine apparaîtront ici automatiquement. Ajoutez aussi vos propres activités : elles deviennent vos to-do millimétrés du jour."
          />
        </Card>
      ) : activites.length === 0 ? null : (
        <div className="mb-6 grid gap-5 lg:grid-cols-2">
          {groupes.map((g) => (
            <section key={g.cle}>
              <div className="mb-2 flex items-center gap-2 px-1">
                <span
                  aria-hidden
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: g.couleur }}
                />
                <h2 className="text-xs font-semibold uppercase tracking-wide text-nuit-700">
                  {g.nom}
                </h2>
              </div>
              <div className="flex flex-col gap-2">
                {g.activites.map((a) => (
                  <ActiviteCarte key={a.id} activite={afficher(a, g.couleur)} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Créer une catégorie ------------------------------------------ */}
      <form action={creerCategorie} className="mb-8 flex flex-wrap items-end gap-2">
        <label className="text-xs text-nuit-500">
          <span className="mb-1 block">Nouvelle catégorie</span>
          <input
            name="nom"
            required
            placeholder="Deep work, Sport, Admin…"
            className="h-9 w-56 rounded-control border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
          />
        </label>
        <button
          type="submit"
          className="h-9 rounded-control border border-border-strong px-3 text-sm text-nuit-900 hover:bg-white/[0.06]"
        >
          Ajouter
        </button>
      </form>

      {/* Rapport de la semaine --------------------------------------- */}
      <Card>
        <CardHeader
          titre="Bilan de la semaine"
          sousTitre={`Semaine du ${lundi} · ${formaterSecondes(rapport.totalRealiseSecondes)} mesurées au total`}
        />
        <CardBody className="space-y-5">
          {rapport.totalRealiseSecondes === 0 ? (
            <p className="text-sm text-nuit-500">
              Rien de mesuré cette semaine. Lancez un minuteur sur une activité
              pour commencer à voir où passe votre temps.
            </p>
          ) : (
            <>
              {/* Répartition par catégorie */}
              <div className="space-y-2">
                {rapport.parCategorie.map((c) => (
                  <div key={c.categorie}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-nuit-700">{c.categorie}</span>
                      <span className="tabular-nums text-nuit-500">
                        {formaterSecondes(c.realiseSecondes)} ·{" "}
                        {Math.round(c.part * 100)} %
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-pilule bg-surface-sunken">
                      <div
                        className="h-full rounded-pilule bg-domaine-suivi"
                        style={{ width: `${Math.round(c.part * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* À optimiser */}
              {rapport.aOptimiser.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-nuit-500">
                    À optimiser
                  </p>
                  <ul className="divide-y divide-border-subtle">
                    {rapport.aOptimiser.map((l) => (
                      <li
                        key={l.activiteId}
                        className="flex items-center justify-between gap-3 py-2 text-sm"
                      >
                        <span className="min-w-0 truncate text-nuit-900">
                          {l.titre}
                        </span>
                        <span
                          className={
                            l.ecartSecondes > 0
                              ? "shrink-0 tabular-nums text-alerte-700"
                              : "shrink-0 tabular-nums text-attention-700"
                          }
                        >
                          {l.ecartSecondes > 0 ? "+" : ""}
                          {formaterSecondes(Math.abs(l.ecartSecondes))}
                          <span className="ml-1 text-xs text-nuit-500">
                            {l.ecartSecondes > 0 ? "au-dessus" : "sous la cible"}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </CardBody>
      </Card>

      <Mascotte messages={messagesMascotte} />
    </Page>
  );
}
