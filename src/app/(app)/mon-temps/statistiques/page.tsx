import Link from "next/link";
import { ArrowLeft, Flame, Medal, ListChecks, Target } from "lucide-react";
import { subDays, parseISO, format } from "date-fns";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EtatVide } from "@/components/ui/states";
import { dateMetier, jourIso, calculerSeries } from "@/lib/routine";

export const metadata = { title: "Statistiques — Hybride OS" };
export const dynamic = "force-dynamic";

const MOIS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];
const JOURS = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];

/** Paliers de série (jours), façon réalisations du tracker de référence. */
const PALIERS = [2, 5, 7, 14, 30, 60, 90, 180, 365];

export default async function PageStatistiques() {
  const acteur = await exigerActeur();
  const aujourdhui = dateMetier();
  const borne365 = format(subDays(parseISO(aujourdhui), 365), "yyyy-MM-dd");
  const borne30 = format(subDays(parseISO(aujourdhui), 29), "yyyy-MM-dd");

  const activites = await prisma.routineActivite.findMany({
    where: { userId: acteur.id, archivee: false },
    select: {
      id: true,
      frequence: true,
      jours: true,
      journaux: {
        where: { date: { gte: borne365 } },
        select: { date: true, realise: true },
      },
    },
  });

  const prevue = (a: (typeof activites)[number], dateStr: string) =>
    a.frequence === "QUOTIDIEN" ||
    (a.jours ?? "").split(",").map((s) => s.trim()).includes(String(jourIso(dateStr)));

  // Records.
  let serieEnCours = 0;
  let meilleureSerie = 0;
  let complete30 = 0;
  let prevues30 = 0;
  let tenues30 = 0;
  for (const a of activites) {
    const dates = a.journaux.filter((j) => j.realise > 0).map((j) => j.date);
    const s = calculerSeries(dates);
    serieEnCours = Math.max(serieEnCours, s.actuelle);
    meilleureSerie = Math.max(meilleureSerie, s.record);
    for (const d of dates) if (d >= borne30) complete30 += 1;
  }
  // Taux de réussite sur 30 jours : jours tenus / jours prévus.
  for (let i = 0; i < 30; i++) {
    const d = format(subDays(parseISO(aujourdhui), i), "yyyy-MM-dd");
    for (const a of activites) {
      if (!prevue(a, d)) continue;
      prevues30 += 1;
      if (a.journaux.some((j) => j.date === d && j.realise > 0)) tenues30 += 1;
    }
  }
  const taux = prevues30 ? Math.round((tenues30 / prevues30) * 100) : 0;

  const records = [
    { valeur: String(serieEnCours), libelle: "série en cours", icone: <Flame className="size-5 text-domaine-creation" aria-hidden /> },
    { valeur: String(meilleureSerie), libelle: "meilleure série", icone: <Medal className="size-5 text-domaine-gestion" aria-hidden /> },
    { valeur: String(complete30), libelle: "validé (30 j)", icone: <ListChecks className="size-5 text-domaine-editorial" aria-hidden /> },
    { valeur: `${taux} %`, libelle: "taux de réussite", icone: <Target className="size-5 text-domaine-suivi" aria-hidden /> },
  ];

  // Calendrier du mois courant : ratio d'activités tenues par jour.
  const maintenant = parseISO(aujourdhui);
  const annee = maintenant.getFullYear();
  const mois = maintenant.getMonth();
  const premier = new Date(annee, mois, 1);
  const nbJours = new Date(annee, mois + 1, 0).getDate();
  const decalage = (premier.getDay() + 6) % 7; // lundi = 0
  const cellules: ({ jour: number; date: string; ratio: number; futur: boolean } | null)[] = [];
  for (let i = 0; i < decalage; i++) cellules.push(null);
  for (let j = 1; j <= nbJours; j++) {
    const date = `${annee}-${String(mois + 1).padStart(2, "0")}-${String(j).padStart(2, "0")}`;
    const prevuesJour = activites.filter((a) => prevue(a, date));
    const tenues = prevuesJour.filter((a) =>
      a.journaux.some((x) => x.date === date && x.realise > 0),
    ).length;
    cellules.push({
      jour: j,
      date,
      ratio: prevuesJour.length ? tenues / prevuesJour.length : 0,
      futur: date > aujourdhui,
    });
  }

  return (
    <Page titre="Statistiques" sousTitre="Votre progression, vos records et vos réalisations.">
      <Link
        href="/mon-temps"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Retour à Mon temps
      </Link>

      {activites.length === 0 ? (
        <Card>
          <EtatVide
            titre="Rien à mesurer encore"
            message="Créez des activités et validez-les : vos statistiques se rempliront ici."
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Records */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {records.map((r) => (
              <Card key={r.libelle}>
                <CardBody className="flex flex-col items-center gap-1 py-5 text-center">
                  {r.icone}
                  <span className="text-2xl font-semibold tabular-nums text-nuit-900">
                    {r.valeur}
                  </span>
                  <span className="text-xs text-nuit-500">{r.libelle}</span>
                </CardBody>
              </Card>
            ))}
          </div>

          {/* Calendrier du mois */}
          <Card>
            <CardHeader titre={`${MOIS[mois]} ${annee}`} sousTitre="Jours tenus, en intensité de couleur" />
            <CardBody>
              <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[11px] uppercase text-nuit-400">
                {JOURS.map((j) => (
                  <span key={j}>{j}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {cellules.map((c, i) =>
                  c === null ? (
                    <span key={`v${i}`} />
                  ) : (
                    <span
                      key={c.date}
                      title={`${c.jour} : ${Math.round(c.ratio * 100)} %`}
                      className={`flex aspect-square items-center justify-center rounded-control text-xs tabular-nums ${
                        c.date === aujourdhui ? "ring-2 ring-action-500" : ""
                      } ${c.futur ? "text-nuit-300" : "text-nuit-800"}`}
                      style={{
                        backgroundColor:
                          c.ratio > 0
                            ? `color-mix(in srgb, var(--color-action-500) ${Math.round(20 + c.ratio * 80)}%, var(--color-surface-sunken))`
                            : "var(--color-surface-muted)",
                      }}
                    >
                      {c.jour}
                    </span>
                  ),
                )}
              </div>
            </CardBody>
          </Card>

          {/* Réalisations */}
          <Card>
            <CardHeader titre="Réalisations" sousTitre="La plus longue série atteinte" />
            <CardBody>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                {PALIERS.map((p) => {
                  const acquis = meilleureSerie >= p;
                  return (
                    <div key={p} className="flex flex-col items-center gap-1.5">
                      <span
                        className={`flex size-14 items-center justify-center rounded-2xl ${
                          acquis ? "text-white" : "text-nuit-400"
                        }`}
                        style={{
                          backgroundColor: acquis
                            ? "var(--color-domaine-creation)"
                            : "var(--color-surface-sunken)",
                        }}
                      >
                        <Flame className="size-6" aria-hidden />
                      </span>
                      <span
                        className={`text-xs ${acquis ? "font-medium text-nuit-900" : "text-nuit-400"}`}
                      >
                        {p} jours
                      </span>
                    </div>
                  );
                })}
              </div>
            </CardBody>
          </Card>
        </div>
      )}
    </Page>
  );
}
