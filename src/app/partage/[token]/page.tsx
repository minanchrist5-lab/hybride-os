import { STATUT_LIVRABLE } from "@/lib/libelles";
import { formaterDate } from "@/lib/utils";
import {
  codeValide,
  resoudreLien,
  tracerConsultation,
} from "./actions";
import { PorteCode } from "./porte-code";
import { DecisionClient } from "./decision";

export const metadata = {
  title: "Espace client — Agence X",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * Portail client.
 *
 * Surface publique, hors du groupe (app) : aucune session interne n'y est
 * requise ni disponible. Elle ne montre que les livrables explicitement
 * inclus dans le lien, et jamais les coûts, les marges ni le passeport.
 */
export default async function PagePartage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const lien = await resoudreLien(token);

  // Lien inconnu, expiré ou révoqué : même message dans les trois cas.
  if (!lien) {
    return (
      <Cadre>
        <h1 className="text-lg font-semibold text-nuit-900">
          Ce lien n&apos;est plus valide
        </h1>
        <p className="mt-2 text-sm text-nuit-600">
          Il a peut-être expiré ou été retiré. Rapprochez-vous de votre
          interlocuteur à l&apos;agence pour en obtenir un nouveau.
        </p>
      </Cadre>
    );
  }

  if (lien.passcodeHash && !(await codeValide(lien.id))) {
    return (
      <Cadre>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-action-500">
          Agence X
        </p>
        <h1 className="mt-2 text-lg font-semibold text-nuit-900">
          {lien.project.brand.name}
        </h1>
        <p className="mt-1 text-sm text-nuit-600">
          Cet espace est protégé par un code d&apos;accès.
        </p>
        <div className="mt-5">
          <PorteCode jeton={token} />
        </div>
      </Cadre>
    );
  }

  await tracerConsultation(lien.id);

  const validation = lien.purpose === "VALIDATION";

  return (
    <main className="min-h-dvh bg-surface-muted">
      <header className="bg-nuit-900 px-4 py-8 sm:px-6">
        <div className="mx-auto w-full max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-action-500">
            Agence X
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-white">
            {lien.project.brand.name}
          </h1>
          <p className="mt-1 text-sm text-nuit-300">
            {lien.project.name}
            {lien.label && lien.label !== lien.project.name
              ? ` · ${lien.label}`
              : ""}
          </p>
          <p className="mt-3 text-xs text-nuit-400">
            {validation
              ? "Vous pouvez approuver ou demander des corrections."
              : "Consultation seule."}
            {` Accès valable jusqu'au ${formaterDate(lien.expiresAt)}.`}
          </p>
        </div>
      </header>

      <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6 sm:px-6">
        {lien.items.length === 0 ? (
          <p className="rounded-[--radius-card] border border-border-subtle bg-surface p-6 text-sm text-nuit-600">
            Aucun élément n&apos;est partagé pour le moment.
          </p>
        ) : (
          lien.items.map(({ deliverable }) => (
            <section
              key={deliverable.id}
              className="rounded-[--radius-card] border border-border-subtle bg-surface shadow-[--shadow-carte]"
            >
              <div className="border-b border-border-subtle px-5 py-4">
                <h2 className="text-base font-semibold text-nuit-900">
                  {deliverable.title}
                </h2>
                <p className="mt-1 text-xs text-nuit-500">
                  Version {deliverable.currentVersion}
                  {deliverable.versions[0]
                    ? ` · déposée le ${formaterDate(deliverable.versions[0].createdAt)}`
                    : ""}
                  {" · "}
                  {STATUT_LIVRABLE[deliverable.status] ?? deliverable.status}
                </p>
              </div>

              <div className="px-5 py-4">
                {deliverable.description && (
                  <p className="mb-4 whitespace-pre-wrap text-sm text-nuit-700">
                    {deliverable.description}
                  </p>
                )}
                {deliverable.versions[0]?.notes && (
                  <p className="mb-4 rounded bg-surface-muted px-3 py-2 text-sm text-nuit-600">
                    {deliverable.versions[0].notes}
                  </p>
                )}

                {/* Emplacement du visuel : le fichier sera servi ici quand
                    le stockage sera en place. */}
                <div className="flex h-48 items-center justify-center rounded-[--radius-control] border border-dashed border-border-strong bg-surface-muted text-xs uppercase tracking-widest text-nuit-400">
                  Visuel
                </div>

                {validation && (
                  <div className="mt-5 border-t border-border-subtle pt-5">
                    <DecisionClient
                      jeton={token}
                      deliverableId={deliverable.id}
                    />
                  </div>
                )}
              </div>
            </section>
          ))
        )}

        <p className="pb-8 text-center text-xs text-nuit-400">
          Espace privé — merci de ne pas rediffuser ce lien.
        </p>
      </div>
    </main>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-nuit-900 px-4">
      <div className="w-full max-w-sm rounded-[--radius-card] bg-surface p-6 shadow-[--shadow-panneau]">
        {children}
      </div>
    </main>
  );
}
