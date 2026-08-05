import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MODULES, ENCHAINEMENT } from "@/lib/modules";

export const metadata = { title: "Guide des modules — Hybride OS" };

export default async function PageGuide() {
  // Aucune permission particulière : savoir comment l'outil s'utilise ne se
  // restreint pas. Ce que chacun peut faire reste filtré écran par écran.
  await exigerActeur();

  return (
    <Page
      titre="Guide des modules"
      sousTitre="Tous les modules sont ouverts. Ce qui change d'un module à l'autre, c'est ce qu'il faut avoir avant d'y entrer."
    >
      <Card className="mb-5">
        <CardHeader
          titre="L'enchaînement"
          sousTitre="Du brief reçu au livrable programmé. Chaque étape ouvre la suivante."
        />
        <CardBody>
          <ol className="space-y-2">
            {ENCHAINEMENT.map((e, i) => (
              <li key={e.module} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-[11px] font-medium text-nuit-600">
                  {i + 1}
                </span>
                <span className="text-nuit-700">{e.etape}</span>
                <ArrowRight className="size-3.5 text-nuit-400" aria-hidden />
                <Link
                  href={e.href}
                  className="font-medium text-action-500 hover:underline"
                >
                  {e.module}
                </Link>
              </li>
            ))}
          </ol>

          <p className="mt-4 rounded bg-surface-sunken px-3 py-2 text-sm text-nuit-600">
            <strong>Le point qui bloque le plus souvent :</strong> un projet ne
            se crée pas à la main. Il naît d&apos;un brief qualifié que
            l&apos;on lance. Tant qu&apos;aucun brief n&apos;a été lancé,
            Création, Budgets et Production restent vides — ce n&apos;est pas
            une panne, il leur manque un projet.
          </p>
        </CardBody>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {MODULES.map((m) => (
          <Card key={m.href} className="h-full">
            <CardBody className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={m.href}
                  className="text-sm font-semibold text-nuit-900 hover:text-action-500"
                >
                  {m.nom}
                </Link>
                <Badge>{m.pour}</Badge>
              </div>

              <p className="text-sm leading-relaxed text-nuit-700">{m.role}</p>

              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-nuit-500">
                  Ce qu&apos;il faut avant
                </p>
                <p className="mt-0.5 text-sm text-nuit-700">
                  {m.prerequis ?? "Rien — le module s'ouvre directement."}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-nuit-500">
                  Par où commencer
                </p>
                <p className="mt-0.5 text-sm text-nuit-700">{m.premierPas}</p>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>
    </Page>
  );
}
