"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Sparkles, Copy, Check, ArrowRightCircle, Palette, Clapperboard } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { transfererPublication, type EtatTransfert } from "./transfert-actions";

/**
 * Atelier créatif d'une publication.
 *
 * Deux gestes après validation : copier le prompt du visuel de référence, et
 * transférer le post à la fabrication — Création pour une image, Production
 * pour une vidéo. Une fois transféré, on affiche le lien vers le travail
 * ouvert plutôt que de reproposer le bouton.
 */

const FORMATS_VIDEO = ["VIDEO", "REEL", "LIVE"];

export function AtelierCreatif({
  postId,
  calendarId,
  format,
  promptImage,
  artDirectionId,
  productionDossierId,
}: {
  postId: string;
  calendarId: string;
  format: string;
  promptImage: string | null;
  artDirectionId: string | null;
  productionDossierId: string | null;
}) {
  const [copie, setCopie] = useState(false);
  const [etat, action, enCours] = useActionState<EtatTransfert, FormData>(
    transfererPublication,
    {},
  );

  const estVideo = FORMATS_VIDEO.includes(format);
  const dejaTransfere =
    Boolean(artDirectionId || productionDossierId) || Boolean(etat.id);

  const lienHandoff = etat.id
    ? etat.cible === "production"
      ? `/production/${etat.id}`
      : `/creation/directions/${etat.id}`
    : productionDossierId
      ? `/production/${productionDossierId}`
      : artDirectionId
        ? `/creation/directions/${artDirectionId}`
        : null;

  async function copier() {
    if (!promptImage) return;
    try {
      await navigator.clipboard.writeText(promptImage);
      setCopie(true);
      setTimeout(() => setCopie(false), 1500);
    } catch {
      // Presse-papiers indisponible : l'utilisateur sélectionnera à la main.
    }
  }

  return (
    <Card>
      <CardHeader
        titre="Atelier créatif"
        sousTitre="Le visuel de référence et le passage à la fabrication."
      />
      <CardBody className="space-y-4">
        {promptImage ? (
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-nuit-500">
                <Sparkles className="size-3.5" aria-hidden /> Prompt du visuel de référence
              </span>
              <button
                type="button"
                onClick={copier}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-action-600 hover:text-action-700"
              >
                {copie ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                {copie ? "Copié" : "Copier"}
              </button>
            </div>
            <p className="whitespace-pre-wrap rounded-control border border-border-subtle bg-surface-sunken px-3 py-2 text-sm text-nuit-800">
              {promptImage}
            </p>
            <p className="mt-1 text-xs text-nuit-400">
              À coller dans ton générateur d&apos;images pour produire la
              référence, puis à joindre au post.
            </p>
          </div>
        ) : (
          <p className="text-sm text-nuit-500">
            {estVideo
              ? "Post vidéo : pas de prompt d'image. Le transfert ouvrira un dossier de production."
              : "Pas encore de prompt de visuel pour ce post."}
          </p>
        )}

        <div className="border-t border-border-subtle pt-4">
          {dejaTransfere && lienHandoff ? (
            <Link
              href={lienHandoff}
              className="inline-flex items-center gap-2 rounded-control bg-surface-sunken px-3 py-2 text-sm font-medium text-nuit-900 hover:bg-surface-muted"
            >
              {etat.cible === "production" || productionDossierId ? (
                <Clapperboard className="size-4" aria-hidden />
              ) : (
                <Palette className="size-4" aria-hidden />
              )}
              Ouvrir le travail{" "}
              {etat.cible === "production" || productionDossierId
                ? "en Production"
                : "en Création"}
            </Link>
          ) : (
            <form action={action}>
              <input type="hidden" name="postId" value={postId} />
              <input type="hidden" name="calendarId" value={calendarId} />
              <Button type="submit" enCours={enCours}>
                <ArrowRightCircle />
                {estVideo
                  ? "Valider et transférer en Production"
                  : "Valider et transférer en Création"}
              </Button>
              <p className="mt-1.5 text-xs text-nuit-400">
                {estVideo
                  ? "Ouvre un dossier de production pour l'équipe vidéo."
                  : "Ouvre une direction artistique pour la DA, avec le prompt d'image en piste de départ."}
              </p>
            </form>
          )}

          {etat.erreur && (
            <p role="alert" className="mt-2 text-sm text-alerte-500">
              {etat.erreur}
            </p>
          )}
          {etat.succes && (
            <p role="status" className="mt-2 text-sm text-succes-700">
              {etat.succes}
            </p>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
