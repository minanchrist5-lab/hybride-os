import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { balayerBoiteMail } from "@/lib/progress/email";

/**
 * Balayage quotidien des boîtes mail.
 *
 * Déclenché par le cron Vercel, pas par un navigateur. Deux protections :
 *
 *  - Le secret partagé. Sans lui, n'importe qui connaissant l'URL pourrait
 *    déclencher autant de balayages qu'il veut — donc autant d'appels
 *    facturés à l'assistant. En l'absence de `CRON_SECRET`, la route refuse
 *    tout le monde plutôt que de s'ouvrir : un garde-fou qui se désactive
 *    quand on oublie de le configurer n'est pas un garde-fou.
 *
 *  - Seuls les comptes réellement reliés à Microsoft sont balayés. On lit la
 *    boîte de chacun avec son propre jeton ; il n'existe pas de lecture
 *    globale de la messagerie de l'agence.
 */

export const dynamic = "force-dynamic";
// Le balayage interroge Graph puis l'assistant pour chaque message : il lui
// faut plus que les quelques secondes accordées par défaut.
export const maxDuration = 300;

export async function GET(requete: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { erreur: "CRON_SECRET absent : le balayage automatique reste fermé." },
      { status: 503 },
    );
  }

  const entete = requete.headers.get("authorization");
  if (entete !== `Bearer ${secret}`) {
    return NextResponse.json({ erreur: "Non autorisé." }, { status: 401 });
  }

  // Un compte relié = une ligne dans Account pour le fournisseur Entra.
  const comptes = await prisma.account.findMany({
    where: { provider: "microsoft-entra-id" },
    select: { userId: true, user: { select: { organizationId: true, status: true } } },
  });

  const resultats: {
    userId: string;
    proposes: number;
    examines: number;
    motif?: string;
  }[] = [];

  for (const compte of comptes) {
    if (compte.user.status !== "ACTIF") continue;
    const r = await balayerBoiteMail({
      organizationId: compte.user.organizationId,
      userId: compte.userId,
      lanceParId: null,
    });
    resultats.push({
      userId: compte.userId,
      proposes: r.proposes,
      examines: r.examines,
      motif: r.motif,
    });
  }

  return NextResponse.json({
    boites: resultats.length,
    proposes: resultats.reduce((n, r) => n + r.proposes, 0),
    examines: resultats.reduce((n, r) => n + r.examines, 0),
    detail: resultats,
  });
}
