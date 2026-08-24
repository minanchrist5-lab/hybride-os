import Link from "next/link";
import { prisma } from "@/lib/db";
import { empreinteDe } from "@/lib/invitations";
import { METIER } from "@/lib/libelles";
import { FormulaireInvitation } from "./formulaire";

export const metadata = { title: "Invitation — Hybride OS" };

/**
 * Page publique d'activation de compte.
 *
 * Elle n'est pas derrière l'authentification, par construction : la personne
 * qui l'ouvre n'a pas encore de compte. La seule chose qui l'autorise est le
 * jeton dans l'URL, et c'est l'action serveur — pas cette page — qui décide
 * de créer le compte. Ici on se contente d'afficher ce que l'invitation
 * annonce, pour que la personne reconnaisse la sienne avant de saisir quoi
 * que ce soit.
 */
export default async function PageInvitation({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: empreinteDe(token) },
    select: {
      email: true,
      nom: true,
      metier: true,
      roleKey: true,
      statut: true,
      expiresAt: true,
    },
  });

  const valide =
    invitation &&
    invitation.statut === "EN_ATTENTE" &&
    invitation.expiresAt > new Date();

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-action-500">
            Agence X · BU Hybride
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-white">Hybride OS</h1>
        </div>

        <div className="verre rounded-card p-6">
          {valide ? (
            <>
              <div className="mb-5 border-b border-border-subtle pb-5">
                <p className="text-sm text-nuit-500">Bienvenue</p>
                <p className="mt-0.5 text-lg font-semibold text-nuit-900">
                  {invitation.nom}
                </p>
                <p className="mt-1 text-sm text-nuit-600">
                  {METIER[invitation.metier] ?? invitation.metier}
                </p>
                <p className="mt-0.5 text-xs text-nuit-400">
                  {invitation.email}
                </p>
              </div>
              <FormulaireInvitation jeton={token} />
            </>
          ) : (
            /* Un lien périmé, révoqué ou déjà utilisé donne le même écran :
               inutile d'expliquer à un visiteur non identifié dans quel état
               se trouve un jeton qu'il ne détient peut-être pas légitimement. */
            <div className="space-y-3 text-center">
              <p className="text-sm text-nuit-800">
                Ce lien n&apos;est plus valable.
              </p>
              <p className="text-sm text-nuit-500">
                Demandez-en un nouveau à votre BU Manager — il s&apos;en génère
                un en quelques secondes.
              </p>
              <Link
                href="/connexion"
                className="inline-block text-sm text-action-500 hover:underline"
              >
                Retour à la connexion
              </Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
