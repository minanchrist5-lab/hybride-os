"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ChampTexte, ChampZone, ChampSelect } from "@/components/ui/champ";
import {
  PLATEFORME,
  FORMAT_PUBLICATION,
  STATUT_PUBLICATION,
  LIMITE_CAPTION,
} from "@/lib/libelles";
import {
  controlerConformite,
  type ReglesMarque,
} from "@/lib/editorial/conformite";
import { enregistrerPublication, type EtatFormulaire } from "../../actions";

export type ValeursPublication = {
  id?: string;
  date: string;
  heure: string;
  plateforme: string;
  format: string;
  statut: string;
  campaignId: string;
  pillarId: string;
  thematique: string;
  panier: string;
  cible: string;
  objectif: string;
  angle: string;
  accroche: string;
  texteVisuel: string;
  caption: string;
  appelAction: string;
  hashtags: string;
  responsableTexteId: string;
  responsableVisuelId: string;
  urlPublication: string;
};

export function EditeurPublication({
  calendarId,
  retourHref,
  valeurs,
  piliers,
  campagnes,
  membres,
  regles,
}: {
  calendarId: string;
  retourHref: string;
  valeurs: ValeursPublication;
  piliers: { id: string; label: string }[];
  campagnes: { id: string; name: string }[];
  membres: { id: string; name: string }[];
  regles: ReglesMarque;
}) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    enregistrerPublication,
    {},
  );

  // Plateforme et légende sont contrôlées : le compteur de caractères doit
  // réagir à la limite propre à la plateforme choisie.
  const [plateforme, setPlateforme] = useState(valeurs.plateforme);
  const [caption, setCaption] = useState(valeurs.caption);
  const limite = LIMITE_CAPTION[plateforme];
  const tropLongue = limite !== undefined && caption.length > limite;

  // Contrôlés eux aussi : le contrôle de conformité doit réagir à la frappe,
  // pas seulement à l'enregistrement.
  const [accroche, setAccroche] = useState(valeurs.accroche);
  const [texteVisuel, setTexteVisuel] = useState(valeurs.texteVisuel);
  const [hashtags, setHashtags] = useState(valeurs.hashtags);

  const constats = controlerConformite(
    {
      plateforme,
      accroche,
      texteVisuel,
      caption,
      hashtags: hashtags
        .split(/[\s,]+/)
        .map((h) => h.trim())
        .filter(Boolean),
    },
    regles,
  );

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="calendarId" value={calendarId} />
      {valeurs.id && <input type="hidden" name="id" value={valeurs.id} />}

      <Card>
        <CardHeader titre="Planification" />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <ChampSelect
            id="plateforme"
            label="Plateforme"
            obligatoire
            value={plateforme}
            onChange={(e) => setPlateforme(e.target.value)}
          >
            {Object.entries(PLATEFORME).map(([valeur, libelle]) => (
              <option key={valeur} value={valeur}>
                {libelle}
              </option>
            ))}
          </ChampSelect>

          <ChampSelect
            id="format"
            label="Format"
            obligatoire
            defaultValue={valeurs.format}
          >
            {Object.entries(FORMAT_PUBLICATION).map(([valeur, libelle]) => (
              <option key={valeur} value={valeur}>
                {libelle}
              </option>
            ))}
          </ChampSelect>

          <ChampTexte
            id="date"
            label="Date de publication"
            type="date"
            obligatoire
            defaultValue={valeurs.date}
          />
          <ChampTexte
            id="heure"
            label="Heure"
            type="time"
            obligatoire
            defaultValue={valeurs.heure}
          />

          <ChampSelect
            id="statut"
            label="Statut"
            obligatoire
            defaultValue={valeurs.statut}
          >
            {Object.entries(STATUT_PUBLICATION).map(([valeur, libelle]) => (
              <option key={valeur} value={valeur}>
                {libelle}
              </option>
            ))}
          </ChampSelect>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          titre="Rattachement"
          sousTitre="Relier la publication à une campagne et à un pilier de contenu."
        />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <ChampSelect
            id="campaignId"
            label="Campagne"
            defaultValue={valeurs.campaignId}
          >
            <option value="">— Aucune —</option>
            {campagnes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </ChampSelect>

          <ChampSelect
            id="pillarId"
            label="Pilier de contenu"
            defaultValue={valeurs.pillarId}
          >
            <option value="">— Aucun —</option>
            {piliers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </ChampSelect>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          titre="Contenu"
          sousTitre="Thématique, panier et cible reprennent les colonnes des calendriers de l'agence."
        />
        <CardBody className="space-y-4">
          {/* Ces trois champs viennent du format réel des calendriers
              clients. La thématique est le sujet du mois, distincte du
              pilier éditorial qui est une catégorie durable de la marque. */}
          <div className="grid gap-4 sm:grid-cols-2">
            <ChampTexte
              id="thematique"
              label="Thématique"
              defaultValue={valeurs.thematique}
              placeholder="Ex. Octobre rose, Interbancarité"
            />
            <ChampTexte
              id="panier"
              label="Panier"
              defaultValue={valeurs.panier}
              placeholder="Ex. Campagne calendaire, Annonce"
              aide="D'où vient la publication. Une campagne calendaire revient chaque année, pas une ponctuelle."
            />
          </div>

          <ChampZone
            id="cible"
            label="Cible de cette publication"
            rows={2}
            defaultValue={valeurs.cible}
            placeholder="Ex. Porteurs de carte Verve, voyageurs de la zone UEMOA"
            aide="Le passeport porte l'audience générale de la marque ; ici on descend au niveau du post."
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <ChampZone
              id="objectif"
              label="Objectif"
              rows={2}
              defaultValue={valeurs.objectif}
              placeholder="Ce que la publication doit obtenir"
            />
            <ChampZone
              id="angle"
              label="Angle"
              rows={2}
              defaultValue={valeurs.angle}
              placeholder="Le parti pris, la manière de traiter le sujet"
            />
          </div>

          <ChampZone
            id="accroche"
            label="Accroche"
            rows={2}
            value={accroche}
            onChange={(e) => setAccroche(e.target.value)}
            placeholder="La première phrase qui arrête le défilement"
          />

          <ChampZone
            id="texteVisuel"
            label="Texte du visuel"
            rows={2}
            value={texteVisuel}
            onChange={(e) => setTexteVisuel(e.target.value)}
            aide="Le texte incrusté dans l'image ou la vidéo, distinct de la légende."
          />

          <div>
            <ChampZone
              id="caption"
              label="Légende"
              rows={5}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Le texte publié sous la publication"
            />
            <p
              className={
                tropLongue
                  ? "mt-1 text-xs font-medium text-alerte-500"
                  : "mt-1 text-xs text-nuit-500"
              }
            >
              {caption.length}
              {limite !== undefined && ` / ${limite}`} caractère
              {caption.length > 1 ? "s" : ""}
              {tropLongue &&
                ` — au-delà de la limite ${PLATEFORME[plateforme] ?? plateforme}`}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <ChampTexte
              id="appelAction"
              label="Appel à l'action"
              defaultValue={valeurs.appelAction}
              placeholder="ex. Réservez dès maintenant"
              maxLength={200}
            />
            <ChampTexte
              id="hashtags"
              label="Hashtags"
              value={hashtags}
              onChange={(e) => setHashtags(e.target.value)}
              placeholder="lancement gamme abidjan"
              aide="Séparés par des espaces ou des virgules ; le « # » est facultatif."
            />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader titre="Responsables et parution" />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <ChampSelect
            id="responsableTexteId"
            label="Responsable du texte"
            defaultValue={valeurs.responsableTexteId}
          >
            <option value="">— Non attribué —</option>
            {membres.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </ChampSelect>

          <ChampSelect
            id="responsableVisuelId"
            label="Responsable du visuel"
            defaultValue={valeurs.responsableVisuelId}
          >
            <option value="">— Non attribué —</option>
            {membres.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </ChampSelect>

          <ChampTexte
            id="urlPublication"
            label="URL de la publication en ligne"
            type="url"
            defaultValue={valeurs.urlPublication}
            placeholder="https://…"
            aide="À renseigner après la parution."
            className="sm:col-span-2"
          />
        </CardBody>
      </Card>

      {/* Conformité aux règles du passeport de la marque. Consultatif :
          il signale, il ne bloque pas l'enregistrement. */}
      {constats.length > 0 && (
        <Card>
          <CardHeader
            titre="Conformité à la marque"
            sousTitre="D'après le passeport. À vous de juger : rien n'est bloqué."
          />
          <CardBody>
            <ul className="space-y-2">
              {constats.map((constat, index) => (
                <li
                  key={index}
                  className={
                    constat.gravite === "alerte"
                      ? "flex gap-2 rounded bg-alerte-50 px-3 py-2 text-sm text-alerte-700"
                      : constat.gravite === "attention"
                        ? "flex gap-2 rounded bg-attention-50 px-3 py-2 text-sm text-attention-700"
                        : "flex gap-2 rounded bg-surface-sunken px-3 py-2 text-sm text-nuit-600"
                  }
                >
                  <span aria-hidden>
                    {constat.gravite === "alerte"
                      ? "●"
                      : constat.gravite === "attention"
                        ? "▲"
                        : "○"}
                  </span>
                  {constat.message}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {etat.erreur && (
        <p role="alert" className="text-sm text-alerte-500">
          {etat.erreur}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Link
          href={retourHref}
          className="inline-flex h-10 items-center rounded-control border border-border-strong bg-surface px-4 text-sm font-medium text-nuit-900 hover:bg-surface-muted"
        >
          Annuler
        </Link>
        <Button type="submit" enCours={enCours}>
          {valeurs.id ? "Enregistrer" : "Créer la publication"}
        </Button>
      </div>
    </form>
  );
}
