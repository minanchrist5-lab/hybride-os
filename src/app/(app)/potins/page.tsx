import { Coffee, Trash2, VenetianMask } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody } from "@/components/ui/card";
import { EtatVide } from "@/components/ui/states";
import { formaterDate } from "@/lib/utils";
import { formaterHeure } from "@/lib/editorial";
import { NouveauPotin } from "./nouveau-potin";
import { supprimerPotin } from "./actions";

export const metadata = { title: "Gbairai — Hybride OS" };

export default async function PagePotins() {
  const acteur = await exigerActeur();
  const peutModerer = acteur.permissions.has("admin.utilisateurs");

  const potins = await prisma.potin.findMany({
    where: { organizationId: acteur.organizationId },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: { id: true, contenu: true, createdAt: true },
  });

  return (
    <Page
      titre="Gbairai"
      sousTitre="Le gbairai de l'agence : le mur anonyme. Ce qui se dit ici reste entre nous."
    >
      <Card className="mb-6">
        <CardBody className="space-y-3">
          <p className="flex items-center gap-2 text-xs text-nuit-500">
            <VenetianMask className="size-4 text-action-500" />
            Aucun nom n&apos;est enregistré — pas même par l&apos;application.
            Restez corrects : un mur libre n&apos;est pas un mur méchant.
          </p>
          <NouveauPotin />
        </CardBody>
      </Card>

      {potins.length === 0 ? (
        <Card>
          <EtatVide
            icone={<Coffee className="size-5" />}
            titre="Le mur est vide"
            message="Soyez la première personne à lancer un potin."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {potins.map((potin) => (
            <Card key={potin.id}>
              <CardBody className="flex items-start justify-between gap-3 py-4">
                <div className="min-w-0">
                  <p className="whitespace-pre-wrap break-words text-sm text-nuit-800">
                    {potin.contenu}
                  </p>
                  <p className="mt-2 text-xs text-nuit-400">
                    Anonyme · {formaterDate(potin.createdAt)} à{" "}
                    {formaterHeure(potin.createdAt)}
                  </p>
                </div>
                {peutModerer && (
                  <form action={supprimerPotin} className="shrink-0">
                    <input type="hidden" name="id" value={potin.id} />
                    <button
                      type="submit"
                      className="text-nuit-300 hover:text-alerte-500"
                      aria-label="Retirer ce potin (modération)"
                      title="Retirer (modération)"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </form>
                )}
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </Page>
  );
}
