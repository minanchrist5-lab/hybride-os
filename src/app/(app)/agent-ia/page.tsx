import Link from "next/link";
import { notFound } from "next/navigation";
import { Bot, Feather, Brain, Radar, CalendarPlus, Sparkles } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import { IA_CONFIGUREE } from "@/lib/claude";
import { formaterDate } from "@/lib/utils";

export const metadata = { title: "Agent IA — Hybride OS" };
export const dynamic = "force-dynamic";

const SOUS_AGENTS = [
  {
    icone: Feather,
    nom: "Agent Éditorial",
    role: "Génère et retouche les posts, déclinés dans le ton de chaque réseau.",
    ou: "Calendriers",
    href: "/calendriers",
  },
  {
    icone: Sparkles,
    nom: "Agent Stratège",
    role: "Bâtit les recommandations et en tire budgets et devis.",
    ou: "Recommandations",
    href: "/recommandations",
  },
  {
    icone: Brain,
    nom: "Agent Mémoire",
    role: "Capte le passeport de la marque et la veille pour des contenus justes.",
    ou: "Veille",
    href: "/calendriers",
  },
];

export default async function PageAgentIA() {
  const acteur = await exigerActeur();
  if (!acteur.permissions.has("editorial.produire")) notFound();

  const org = { organizationId: acteur.organizationId };
  const [posts, recos, calendriers, marques, memoire] = await Promise.all([
    prisma.post.count({ where: org }),
    prisma.recommandation.count({ where: { ...org, statut: "VALIDEE" } }),
    prisma.editorialCalendar.count({ where: org }),
    prisma.brand.count({ where: { ...org, isActive: true } }),
    prisma.passportEntry.findMany({
      where: { passport: { brand: { organizationId: acteur.organizationId } } },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        kind: true,
        title: true,
        createdAt: true,
        passport: { select: { brand: { select: { name: true } } } },
      },
    }),
  ]);

  const stats = [
    { valeur: posts, libelle: "Publications" },
    { valeur: recos, libelle: "Recos validées" },
    { valeur: calendriers, libelle: "Calendriers" },
    { valeur: marques, libelle: "Marques actives" },
  ];

  return (
    <Page
      titre="Agent IA"
      sousTitre="Ce que l'assistant fait pour l'agence, et la mémoire dont il se sert."
    >
      {/* Bandeau agent */}
      <Card className="mb-5">
        <CardBody className="flex flex-wrap items-center gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-action-500/15 text-action-600">
            <Bot className="size-7" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-nuit-900">
              Ton agent, nourri par tes marques
            </p>
            <p className="text-sm text-nuit-600">
              Plus tu documentes tes marques (passeport, veille), plus les
              contenus générés sont justes. L&apos;agent orchestre trois
              spécialités : éditorial, stratégie, mémoire.
            </p>
          </div>
          <Badge ton={IA_CONFIGUREE ? "succes" : "attention"}>
            {IA_CONFIGUREE ? "Assistant connecté" : "Assistant non configuré"}
          </Badge>
        </CardBody>
      </Card>

      {/* Stats */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.libelle}>
            <CardBody className="py-5 text-center">
              <p className="text-2xl font-semibold tabular-nums text-nuit-900">{s.valeur}</p>
              <p className="text-xs text-nuit-500">{s.libelle}</p>
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Sous-agents */}
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        {SOUS_AGENTS.map((a) => (
          <Card key={a.nom}>
            <CardBody>
              <span className="flex size-9 items-center justify-center rounded-control bg-surface-sunken text-nuit-700">
                <a.icone className="size-5" aria-hidden />
              </span>
              <p className="mt-2 text-sm font-semibold text-nuit-900">{a.nom}</p>
              <p className="mt-1 text-sm text-nuit-600">{a.role}</p>
              <Link
                href={a.href}
                className="mt-2 inline-block text-sm font-medium text-action-600 hover:text-action-700"
              >
                {a.ou} →
              </Link>
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Raccourcis */}
      <div className="mb-5 flex flex-wrap gap-2">
        <Link
          href="/calendriers"
          className="inline-flex items-center gap-2 rounded-control bg-action-plein px-4 py-2 text-sm font-medium text-white hover:bg-action-plein-survol"
        >
          <CalendarPlus className="size-4" aria-hidden /> Générer un programme social
        </Link>
        <Link
          href="/calendriers"
          className="inline-flex items-center gap-2 rounded-control border border-border-strong px-4 py-2 text-sm font-medium text-nuit-900 hover:bg-surface-muted"
        >
          <Radar className="size-4" aria-hidden /> Lancer une veille
        </Link>
      </div>

      {/* Mémoire de marque */}
      <Card>
        <CardHeader
          titre="Mémoire des marques"
          sousTitre="Les derniers apprentissages qui affinent les générations."
        />
        <CardBody className="p-0">
          {memoire.length === 0 ? (
            <EtatVide
              icone={<Brain className="size-5" />}
              titre="Mémoire encore vide"
              message="La veille et les décisions sur les marques viendront la nourrir."
            />
          ) : (
            <ul className="divide-y divide-border-subtle">
              {memoire.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-2 px-5 py-3">
                  <Badge ton="neutre">{e.passport.brand.name}</Badge>
                  <span className="min-w-0 flex-1 truncate text-sm text-nuit-800">
                    {e.title}
                  </span>
                  <span className="text-xs text-nuit-400">{formaterDate(e.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </Page>
  );
}
