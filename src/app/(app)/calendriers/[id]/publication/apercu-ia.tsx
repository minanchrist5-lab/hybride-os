"use client";

import { useState, useTransition } from "react";
import { Sparkles, Wand2, Save, ThumbsUp, MessageCircle, Repeat2, Send, Heart, Bookmark } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { retoucherCaption, enregistrerCaption } from "./ia-actions";

/**
 * Édition de la légende avec aperçu réseau, dans l'esprit des références :
 * à gauche on écrit et on demande des retouches à l'IA, à droite on voit le
 * post tel qu'il paraîtra. L'aperçu se met à jour en direct pendant la frappe.
 */

const RACCOURCIS = ["Plus court", "Ajoute un hook", "Change l'angle", "Plus percutant"];

export function ApercuIA({
  postId,
  calendarId,
  plateforme,
  marque,
  auteur,
  captionInitiale,
  hashtags,
}: {
  postId: string;
  calendarId: string;
  plateforme: string;
  marque: string;
  auteur: string;
  captionInitiale: string;
  hashtags: string[];
}) {
  const [caption, setCaption] = useState(captionInitiale);
  const [instruction, setInstruction] = useState("");
  const [enregistre, setEnregistre] = useState(false);
  const [erreurRetouche, setErreurRetouche] = useState<string | null>(null);
  const [enSauvegarde, sauvegarder] = useTransition();
  const [enRetouche, demarrerRetouche] = useTransition();

  const modifie = caption !== captionInitiale;

  function retoucher() {
    const consigne = instruction.trim();
    if (!consigne) return;
    const data = new FormData();
    data.set("postId", postId);
    data.set("caption", caption);
    data.set("instruction", consigne);
    demarrerRetouche(async () => {
      const r = await retoucherCaption({}, data);
      if (r.erreur) {
        setErreurRetouche(r.erreur);
      } else {
        setErreurRetouche(null);
        if (r.caption) setCaption(r.caption);
      }
    });
  }

  function sauver() {
    const data = new FormData();
    data.set("postId", postId);
    data.set("calendarId", calendarId);
    data.set("caption", caption);
    sauvegarder(async () => {
      await enregistrerCaption(data);
      setEnregistre(true);
      setTimeout(() => setEnregistre(false), 1500);
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Colonne édition + IA */}
      <Card>
        <CardBody className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-nuit-500">
              Légende
            </label>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={10}
              className="w-full rounded-control border border-border-strong bg-surface px-3 py-2 text-sm leading-relaxed text-nuit-900 outline-none focus:border-action-500"
            />
            <div className="mt-2 flex items-center gap-2">
              <Button type="button" onClick={sauver} enCours={enSauvegarde} disabled={!modifie}>
                <Save /> {enregistre ? "Enregistré" : "Enregistrer"}
              </Button>
              {modifie && !enregistre && (
                <span className="text-xs text-attention-700">Modifications non enregistrées</span>
              )}
            </div>
          </div>

          <div className="rounded-card border border-action-500/30 bg-action-500/5 p-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-action-600">
              <Sparkles className="size-3.5" aria-hidden /> Demander une retouche à l&apos;IA
            </p>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {RACCOURCIS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setInstruction(r)}
                  className="rounded-pilule border border-border-strong bg-surface px-2.5 py-1 text-xs text-nuit-700 hover:border-action-500"
                >
                  {r}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                retoucher();
              }}
              className="flex items-end gap-2"
            >
              <input
                name="instruction"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Ex. plus court, ajoute un exemple chiffré…"
                className="min-w-0 flex-1 rounded-control border border-border-strong bg-surface px-3 py-2 text-sm text-nuit-900 outline-none focus:border-action-500"
              />
              <Button type="submit" enCours={enRetouche} disabled={!instruction.trim()}>
                <Wand2 /> Retoucher
              </Button>
            </form>
            {erreurRetouche && (
              <p role="alert" className="mt-2 text-sm text-alerte-500">
                {erreurRetouche}
              </p>
            )}
          </div>
        </CardBody>
      </Card>

      {/* Colonne aperçu */}
      <Card>
        <CardBody>
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-nuit-400">
            Aperçu — {plateforme}
          </p>
          <Apercu
            plateforme={plateforme}
            marque={marque}
            auteur={auteur}
            caption={caption}
            hashtags={hashtags}
          />
        </CardBody>
      </Card>
    </div>
  );
}

function Initiale({ nom }: { nom: string }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-action-500/15 text-sm font-semibold text-action-600">
      {(nom.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

function Apercu({
  plateforme,
  marque,
  auteur,
  caption,
  hashtags,
}: {
  plateforme: string;
  marque: string;
  auteur: string;
  caption: string;
  hashtags: string[];
}) {
  const texte = caption || "Votre légende apparaîtra ici…";
  const tags = hashtags.length > 0 ? hashtags.map((h) => `#${h}`).join(" ") : "";

  if (plateforme === "INSTAGRAM") {
    return (
      <div className="mx-auto max-w-sm overflow-hidden rounded-card border border-border-subtle bg-panneau-clair">
        <div className="flex items-center gap-2 px-3 py-2">
          <Initiale nom={marque} />
          <span className="text-sm font-semibold text-nuit-900">{marque.toLowerCase().replace(/\s+/g, "_")}</span>
        </div>
        <div className="flex aspect-square items-center justify-center bg-surface-sunken text-xs text-nuit-400">
          Visuel de référence
        </div>
        <div className="flex items-center gap-4 px-3 pt-2 text-nuit-800">
          <Heart className="size-5" aria-hidden />
          <MessageCircle className="size-5" aria-hidden />
          <Send className="size-5" aria-hidden />
          <Bookmark className="ml-auto size-5" aria-hidden />
        </div>
        <p className="whitespace-pre-wrap px-3 py-2 text-sm text-nuit-900">
          <span className="font-semibold">{marque.toLowerCase().replace(/\s+/g, "_")}</span>{" "}
          {texte}
          {tags && <span className="mt-1 block text-action-600">{tags}</span>}
        </p>
      </div>
    );
  }

  // LinkedIn / Facebook — carte fil d'actualité.
  return (
    <div className="mx-auto max-w-md overflow-hidden rounded-card border border-border-subtle bg-panneau-clair">
      <div className="flex items-center gap-2 px-4 pt-3">
        <Initiale nom={auteur || marque} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-nuit-900">{auteur || marque}</p>
          <p className="truncate text-xs text-nuit-500">{marque} · maintenant</p>
        </div>
      </div>
      <p className="whitespace-pre-wrap px-4 py-3 text-sm leading-relaxed text-nuit-900">
        {texte}
        {tags && <span className="mt-2 block text-action-600">{tags}</span>}
      </p>
      <div className="flex aspect-video items-center justify-center border-y border-border-subtle bg-surface-sunken text-xs text-nuit-400">
        Visuel de référence
      </div>
      <div className="flex items-center justify-around px-4 py-2 text-xs text-nuit-500">
        <span className="inline-flex items-center gap-1.5"><ThumbsUp className="size-4" aria-hidden /> J&apos;aime</span>
        <span className="inline-flex items-center gap-1.5"><MessageCircle className="size-4" aria-hidden /> Commenter</span>
        <span className="inline-flex items-center gap-1.5"><Repeat2 className="size-4" aria-hidden /> Republier</span>
        <span className="inline-flex items-center gap-1.5"><Send className="size-4" aria-hidden /> Envoyer</span>
      </div>
    </div>
  );
}
