import { Download, FileText, RefreshCw } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import { Button } from "@/components/ui/button";
import { formaterDate, formaterMontant } from "@/lib/utils";
import { deciderDevis, mettreAJourDevisBrouillon } from "../actions";

const LIBELLE_STATUT: Record<string, string> = {
  BROUILLON: "Brouillon",
  VALIDATION_INTERNE: "Validation interne",
  ENVOYE: "Envoyé au client",
  ACCEPTE: "Accepté",
  REFUSE: "Refusé",
  EXPIRE: "Expiré",
};

function ton(statut: string) {
  if (statut === "ACCEPTE") return "succes" as const;
  if (statut === "REFUSE" || statut === "EXPIRE") return "alerte" as const;
  if (statut === "ENVOYE") return "info" as const;
  return "attention" as const;
}

/**
 * Devis émis.
 *
 * Un devis porte une copie figée des lignes : le retoucher suppose d'en
 * émettre un nouveau, pas de modifier celui qui est parti chez le client.
 */
export function ListeDevis({
  devis,
  peutValider,
  peutModifier,
}: {
  devis: {
    id: string;
    numero: string;
    version: number;
    statut: string;
    objet: string | null;
    totalHT: number;
    totalTaxes: number;
    totalTTC: number;
    createdAt: Date;
  }[];
  peutValider: boolean;
  peutModifier: boolean;
}) {
  return (
    <Card>
      <CardHeader
        titre="Devis"
        sousTitre="Chaque devis fige les lignes du scénario au moment de son émission."
      />
      <CardBody className="p-0">
        {devis.length === 0 ? (
          <EtatVide
            icone={<FileText className="size-5" />}
            titre="Aucun devis"
            message="Émettez un devis depuis l'un des scénarios ci-dessus."
          />
        ) : (
          <ul className="divide-y divide-border-subtle">
            {devis.map((d) => (
              <li key={d.id} className="px-5 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-medium text-nuit-900">{d.numero}</span>
                  {d.version > 1 && (
                    <span className="text-xs text-nuit-500">
                      version {d.version}
                    </span>
                  )}
                  <Badge ton={ton(d.statut)}>
                    {LIBELLE_STATUT[d.statut] ?? d.statut}
                  </Badge>
                  <span className="ml-auto tabular-nums text-nuit-900">
                    {formaterMontant(d.totalTTC)}
                    <span className="ml-1 text-xs font-normal text-nuit-500">
                      TTC
                    </span>
                  </span>
                </div>

                <p className="mt-1 text-sm text-nuit-600">{d.objet}</p>
                <p className="text-xs text-nuit-500">
                  {formaterMontant(d.totalHT)} HT +{" "}
                  {formaterMontant(d.totalTaxes)} de taxes ·{" "}
                  {formaterDate(d.createdAt)}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <a
                    href={`/api/devis/${d.id}/pdf`}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-action-600 hover:text-action-700"
                  >
                    <Download className="size-4" aria-hidden />
                    Télécharger le PDF
                  </a>

                  {peutModifier && d.statut === "BROUILLON" && (
                    <form action={mettreAJourDevisBrouillon}>
                      <input type="hidden" name="id" value={d.id} />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-nuit-500 hover:text-nuit-900"
                        title="Recalcule ce devis brouillon d'après les lignes actuelles du budget"
                      >
                        <RefreshCw className="size-4" aria-hidden />
                        Mettre à jour depuis le budget
                      </button>
                    </form>
                  )}
                </div>

                {peutValider && d.statut === "VALIDATION_INTERNE" && (
                  <div className="mt-2 flex gap-2">
                    <form action={deciderDevis}>
                      <input type="hidden" name="id" value={d.id} />
                      <input type="hidden" name="decision" value="accepter" />
                      <Button type="submit" taille="sm">
                        Valider et marquer envoyé
                      </Button>
                    </form>
                    <form action={deciderDevis}>
                      <input type="hidden" name="id" value={d.id} />
                      <input type="hidden" name="decision" value="refuser" />
                      <Button type="submit" taille="sm" variante="contour">
                        Refuser
                      </Button>
                    </form>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
