"use client";

/* Vignettes de visuels : petites images internes servies par /api/fichiers ;
   next/image n'apporte rien ici. */
/* eslint-disable @next/next/no-img-element */
import { useActionState, useState } from "react";
import {
  Check,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Plus,
  Sparkles,
  Trash2,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChampTexte, ChampZone } from "@/components/ui/champ";
import {
  enregistrerPrompt,
  enregistrerReference,
  retenirTerritoire,
  supprimerReference,
  supprimerTerritoire,
  televerserVisuel,
  type EtatFormulaire,
} from "../../actions";

/** Nom lisible et icône d'une source de référence, déduits de l'URL. */
function source(url: string): { label: string; genre: "image" | "video" | "lien" } {
  let hote = "";
  try {
    hote = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return { label: "Lien", genre: "lien" };
  }
  if (hote.includes("pinterest")) return { label: "Pinterest", genre: "image" };
  if (hote.includes("behance")) return { label: "Behance", genre: "image" };
  if (hote.includes("dribbble")) return { label: "Dribbble", genre: "image" };
  if (hote.includes("instagram")) return { label: "Instagram", genre: "image" };
  if (
    /youtube|youtu\.be|vimeo|tiktok|dailymotion/.test(hote)
  )
    return { label: hote.includes("vimeo") ? "Vimeo" : "Vidéo", genre: "video" };
  return { label: hote, genre: "lien" };
}

export type TerritoireAffiche = {
  id: string;
  nom: string;
  intention: string | null;
  motsCles: string[];
  palette: string[];
  typographies: string[];
  principesComposition: string | null;
  reglesDeclinaison: string | null;
  checklistCoherence: string[];
  prompts: {
    id: string;
    outil: string;
    prompt: string;
    promptNegatif: string | null;
    ratio: string | null;
    note: string | null;
  }[];
  references: {
    id: string;
    url: string | null;
    assetId: string | null;
    legende: string | null;
  }[];
};

export function Territoire({
  territoire,
  retenu,
  modifiable,
}: {
  territoire: TerritoireAffiche;
  retenu: boolean;
  modifiable: boolean;
}) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    enregistrerPrompt,
    {},
  );
  const [etatRef, actionRef, enCoursRef] = useActionState<
    EtatFormulaire,
    FormData
  >(enregistrerReference, {});
  const [etatVisuel, actionVisuel, enCoursVisuel] = useActionState<
    EtatFormulaire,
    FormData
  >(televerserVisuel, {});
  const [ouvert, setOuvert] = useState(false);
  const [ouvertRef, setOuvertRef] = useState(false);

  return (
    <Card className={retenu ? "border-succes-500/40" : undefined}>
      <CardHeader
        titre={territoire.nom}
        sousTitre={territoire.intention ?? undefined}
        action={
          <div className="flex items-center gap-2">
            {retenu ? (
              <Badge ton="succes">
                <Check className="size-3" aria-hidden />
                Retenu
              </Badge>
            ) : (
              modifiable && (
                <form action={retenirTerritoire}>
                  <input type="hidden" name="id" value={territoire.id} />
                  <Button type="submit" taille="sm" variante="contour">
                    Retenir
                  </Button>
                </form>
              )
            )}
            {modifiable && !retenu && (
              <form
                action={supprimerTerritoire}
                onSubmit={(e) => {
                  if (
                    !window.confirm(
                      `Supprimer le territoire « ${territoire.nom} » ? Cette action est définitive.`,
                    )
                  )
                    e.preventDefault();
                }}
              >
                <input type="hidden" name="id" value={territoire.id} />
                <button
                  type="submit"
                  aria-label="Supprimer le territoire"
                  className="rounded p-1.5 text-nuit-300 hover:bg-alerte-50 hover:text-alerte-700"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </form>
            )}
          </div>
        }
      />
      <CardBody className="space-y-4">
        {territoire.palette.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-nuit-500">
              Palette
            </p>
            <div className="flex flex-wrap gap-2">
              {territoire.palette.map((couleur) => (
                <span
                  key={couleur}
                  className="inline-flex items-center gap-2 rounded-control border border-border-subtle px-2 py-1"
                >
                  <span
                    aria-hidden
                    className="size-4 rounded border border-border-strong"
                    style={{ backgroundColor: couleur }}
                  />
                  <code className="text-xs text-nuit-700">{couleur}</code>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {territoire.motsCles.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-nuit-500">
                Mots-clés visuels
              </p>
              <div className="flex flex-wrap gap-1.5">
                {territoire.motsCles.map((m) => (
                  <Badge key={m}>{m}</Badge>
                ))}
              </div>
            </div>
          )}
          {territoire.typographies.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-nuit-500">
                Typographies
              </p>
              <div className="flex flex-wrap gap-1.5">
                {territoire.typographies.map((t) => (
                  <Badge key={t}>{t}</Badge>
                ))}
              </div>
            </div>
          )}
        </div>

        {territoire.principesComposition && (
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-nuit-500">
              Principes de composition
            </p>
            <p className="whitespace-pre-wrap text-sm text-nuit-700">
              {territoire.principesComposition}
            </p>
          </div>
        )}

        {territoire.reglesDeclinaison && (
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-nuit-500">
              Règles de déclinaison
            </p>
            <p className="whitespace-pre-wrap text-sm text-nuit-700">
              {territoire.reglesDeclinaison}
            </p>
          </div>
        )}

        {territoire.checklistCoherence.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-nuit-500">
              Checklist de cohérence de marque
            </p>
            <ul className="space-y-1">
              {territoire.checklistCoherence.map((point) => (
                <li key={point} className="flex gap-2 text-sm text-nuit-700">
                  <span aria-hidden className="text-nuit-400">
                    ○
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Références visuelles -------------------------------------- */}
        <div className="rounded-control border border-border-subtle bg-surface-muted p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-nuit-900">
              Références visuelles
              <span className="ml-2 text-xs font-normal text-nuit-500">
                {territoire.references.length}
              </span>
            </p>
            {modifiable && (
              <Button
                variante="contour"
                taille="sm"
                onClick={() => setOuvertRef((o) => !o)}
              >
                <Plus className="size-4" aria-hidden />
                {ouvertRef ? "Fermer" : "Ajouter"}
              </Button>
            )}
          </div>

          {territoire.references.length === 0 ? (
            <p className="text-sm text-nuit-500">
              Des liens d&apos;inspiration en appui de la reco : un tableau
              Pinterest, une vidéo de référence, une page à montrer au client.
            </p>
          ) : (
            <ul className="mb-3 grid gap-2 sm:grid-cols-2">
              {territoire.references.map((ref) => {
                // Visuel réalisé, déposé par le DA : vignette cliquable.
                if (ref.assetId) {
                  return (
                    <li
                      key={ref.id}
                      className="group relative overflow-hidden rounded-control border border-border-subtle bg-surface"
                    >
                      <a
                        href={`/api/fichiers/${ref.assetId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block"
                      >
                        <img
                          src={`/api/fichiers/${ref.assetId}`}
                          alt={ref.legende ?? "Visuel réalisé"}
                          className="h-28 w-full object-cover"
                        />
                        {ref.legende && (
                          <span className="block truncate px-2.5 py-1.5 text-xs text-nuit-700">
                            {ref.legende}
                          </span>
                        )}
                      </a>
                      {modifiable && (
                        <form
                          action={supprimerReference}
                          onSubmit={(e) => {
                            if (!window.confirm("Retirer ce visuel ?"))
                              e.preventDefault();
                          }}
                          className="absolute right-1 top-1"
                        >
                          <input type="hidden" name="id" value={ref.id} />
                          <button
                            type="submit"
                            aria-label="Retirer le visuel"
                            className="rounded bg-fond/70 p-1 text-nuit-300 backdrop-blur hover:text-alerte-500"
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        </form>
                      )}
                    </li>
                  );
                }
                if (!ref.url) return null;
                const s = source(ref.url);
                const Icone =
                  s.genre === "video"
                    ? Video
                    : s.genre === "image"
                      ? ImageIcon
                      : Link2;
                return (
                  <li
                    key={ref.id}
                    className="group flex items-center gap-3 rounded-control border border-border-subtle bg-surface p-3"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-control border border-border-subtle text-nuit-500">
                      <Icone className="size-4" aria-hidden />
                    </span>
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-w-0 flex-1"
                    >
                      <span className="flex items-center gap-1 truncate text-sm font-medium text-nuit-900 group-hover:text-action-600">
                        {ref.legende || s.label}
                        <ExternalLink className="size-3 shrink-0 text-nuit-400" aria-hidden />
                      </span>
                      <span className="block truncate text-xs text-nuit-500">
                        {s.label}
                      </span>
                    </a>
                    {modifiable && (
                      <form
                        action={supprimerReference}
                        onSubmit={(e) => {
                          if (!window.confirm("Retirer cette référence ?"))
                            e.preventDefault();
                        }}
                      >
                        <input type="hidden" name="id" value={ref.id} />
                        <button
                          type="submit"
                          aria-label="Retirer la référence"
                          className="rounded p-1 text-nuit-300 hover:bg-alerte-50 hover:text-alerte-700"
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {ouvertRef && (
            <form action={actionRef} className="mt-3 space-y-3">
              <input type="hidden" name="territoryId" value={territoire.id} />
              <ChampTexte
                id={`ref-url-${territoire.id}`}
                name="url"
                label="Lien"
                obligatoire
                placeholder="https://pinterest.com/… , une vidéo, un site de référence"
              />
              <ChampTexte
                id={`ref-legende-${territoire.id}`}
                name="legende"
                label="Légende"
                placeholder="Ce que cette référence illustre"
              />
              {etatRef.erreur && (
                <p role="alert" className="text-sm text-alerte-500">
                  {etatRef.erreur}
                </p>
              )}
              <div className="flex justify-end">
                <Button type="submit" taille="sm" enCours={enCoursRef}>
                  Ajouter la référence
                </Button>
              </div>
            </form>
          )}

          {/* Le DA joint un visuel réalisé (image), déposé et rattaché. */}
          {modifiable && (
            <form
              action={actionVisuel}
              className="mt-3 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3"
            >
              <input type="hidden" name="territoryId" value={territoire.id} />
              <input
                type="file"
                name="fichier"
                accept="image/*"
                required
                aria-label="Visuel réalisé à joindre"
                className="max-w-[16rem] text-xs text-nuit-600 file:mr-2 file:rounded-control file:border-0 file:bg-surface-sunken file:px-2.5 file:py-1.5 file:text-xs file:text-nuit-800 hover:file:bg-white/[0.1]"
              />
              <input
                type="text"
                name="legende"
                placeholder="Légende (facultatif)"
                className="h-8 min-w-0 flex-1 rounded-control border border-border-subtle bg-surface px-2.5 text-xs text-nuit-900 outline-none focus:border-action-500"
              />
              <Button type="submit" taille="sm" variante="contour" enCours={enCoursVisuel}>
                <ImageIcon className="size-4" aria-hidden />
                Joindre un visuel
              </Button>
              {etatVisuel.erreur && (
                <p role="alert" className="w-full text-sm text-alerte-500">
                  {etatVisuel.erreur}
                </p>
              )}
            </form>
          )}
        </div>

        {/* Prompts de génération ------------------------------------- */}
        <div className="rounded-control border border-border-subtle bg-surface-muted p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-nuit-900">
              Prompts de génération
              <span className="ml-2 text-xs font-normal text-nuit-500">
                {territoire.prompts.length}
              </span>
            </p>
            {modifiable && (
              <Button
                variante="contour"
                taille="sm"
                onClick={() => setOuvert((o) => !o)}
              >
                <Sparkles className="size-4" aria-hidden />
                {ouvert ? "Fermer" : "Ajouter"}
              </Button>
            )}
          </div>

          {territoire.prompts.length > 0 && (
            <ul className="mb-3 space-y-2">
              {territoire.prompts.map((p) => (
                <li
                  key={p.id}
                  className="rounded-control border border-border-subtle bg-surface p-3"
                >
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <Badge ton="info">{p.outil}</Badge>
                    {p.ratio && (
                      <span className="text-xs text-nuit-500">{p.ratio}</span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-nuit-800">
                    {p.prompt}
                  </p>
                  {p.promptNegatif && (
                    <p className="mt-1 text-xs text-nuit-500">
                      À éviter : {p.promptNegatif}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}

          {ouvert && (
            <form action={action} className="space-y-3">
              <input type="hidden" name="territoryId" value={territoire.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <ChampTexte
                  id={`outil-${territoire.id}`}
                  name="outil"
                  label="Outil"
                  placeholder="Veo, Runway, Freepik…"
                  aide="Champ libre : le paysage change trop vite pour une liste fermée."
                />
                <ChampTexte
                  id={`ratio-${territoire.id}`}
                  name="ratio"
                  label="Ratio"
                  placeholder="16:9"
                />
              </div>
              <ChampZone
                id={`prompt-${territoire.id}`}
                name="prompt"
                label="Prompt"
                obligatoire
                rows={3}
              />
              <ChampZone
                id={`negatif-${territoire.id}`}
                name="promptNegatif"
                label="Prompt négatif"
                rows={2}
                aide="Ce que le rendu ne doit pas contenir."
              />
              {etat.erreur && (
                <p role="alert" className="text-sm text-alerte-500">
                  {etat.erreur}
                </p>
              )}
              <div className="flex justify-end">
                <Button type="submit" taille="sm" enCours={enCours}>
                  Enregistrer le prompt
                </Button>
              </div>
            </form>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
