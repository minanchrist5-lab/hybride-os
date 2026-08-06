"use client";

import { useState, useTransition } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Colonne, MarqueImportee, ProjetImporte } from "@/lib/import/modeles";
import {
  analyser,
  importerMarques,
  importerProjets,
  type ResultatAnalyse,
  type ResultatImport,
  type TypeImport,
} from "./actions";

export function FormulaireImport({
  colonnesMarque,
  colonnesProjet,
}: {
  colonnesMarque: Colonne[];
  colonnesProjet: Colonne[];
}) {
  const [type, setType] = useState<TypeImport>("marques");
  const [analyse, setAnalyse] = useState<ResultatAnalyse | null>(null);
  const [resultat, setResultat] = useState<ResultatImport | null>(null);
  const [enCours, demarrer] = useTransition();
  const [importEnCours, demarrerImport] = useTransition();

  const colonnes = type === "marques" ? colonnesMarque : colonnesProjet;

  function soumettre(formData: FormData) {
    setResultat(null);
    formData.set("type", type);
    demarrer(async () => setAnalyse(await analyser(formData)));
  }

  function confirmer() {
    if (!analyse?.ok) return;
    demarrerImport(async () => {
      const issue =
        analyse.type === "marques"
          ? await importerMarques(
              analyse.rapport.valides as MarqueImportee[],
            )
          : await importerProjets(analyse.rapport.valides as ProjetImporte[]);
      setResultat(issue);
      setAnalyse(null);
    });
  }

  const aImporter =
    analyse?.ok && analyse.rapport.valides.length - analyse.dejaPresents.length;

  return (
    <div className="space-y-5">
      {/* Choix du type ------------------------------------------------- */}
      <Card>
        <CardHeader titre="Que voulez-vous importer ?" />
        <CardBody className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                {
                  valeur: "marques" as const,
                  titre: "Marques et passeports",
                  detail:
                    "Crée les clients, les marques et remplit les six sections du passeport.",
                },
                {
                  valeur: "projets" as const,
                  titre: "Historique des projets",
                  detail:
                    "Reprend vos anciens projets et les rattache à leur marque.",
                },
              ]
            ).map((option) => (
              <button
                key={option.valeur}
                type="button"
                onClick={() => {
                  setType(option.valeur);
                  setAnalyse(null);
                  setResultat(null);
                }}
                className={
                  type === option.valeur
                    ? "rounded-[--radius-control] border-2 border-action-500 bg-action-50 p-4 text-left"
                    : "rounded-[--radius-control] border border-border-strong bg-surface p-4 text-left hover:bg-surface-muted"
                }
              >
                <p className="text-sm font-medium text-nuit-900">
                  {option.titre}
                </p>
                <p className="mt-1 text-xs text-nuit-500">{option.detail}</p>
              </button>
            ))}
          </div>

          <a
            href={`/api/modeles/${type}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-action-600 hover:text-action-700"
          >
            <Download className="size-4" aria-hidden />
            Télécharger le modèle de fichier ({colonnes.length} colonnes)
          </a>
        </CardBody>
      </Card>

      {/* Dépôt du fichier ---------------------------------------------- */}
      <Card>
        <CardHeader
          titre="Votre fichier"
          sousTitre="Excel (.xlsx, .xls) ou CSV — 5 Mo maximum"
        />
        <CardBody>
          <form action={soumettre} className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              name="fichier"
              accept=".csv,.xlsx,.xls,.txt"
              required
              className="block w-full max-w-sm text-sm text-nuit-700 file:mr-3 file:rounded-[--radius-control] file:border-0 file:bg-panneau file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-panneau-clair"
            />
            <Button type="submit" enCours={enCours}>
              <Upload className="size-4" aria-hidden />
              Analyser
            </Button>
          </form>
          <p className="mt-3 text-xs text-nuit-500">
            L&apos;analyse ne modifie rien. Vous verrez ce qui sera créé avant
            de confirmer.
          </p>
        </CardBody>
      </Card>

      {/* Erreur de lecture --------------------------------------------- */}
      {analyse && !analyse.ok && (
        <Card className="border-alerte-500/30">
          <CardBody>
            <p className="flex items-center gap-2 text-sm text-alerte-700">
              <AlertTriangle className="size-4 shrink-0" aria-hidden />
              {analyse.message}
            </p>
          </CardBody>
        </Card>
      )}

      {/* Récapitulatif avant écriture ---------------------------------- */}
      {analyse?.ok && (
        <Card>
          <CardHeader
            titre="Récapitulatif"
            sousTitre={analyse.nomFichier}
            action={
              <Button
                onClick={confirmer}
                enCours={importEnCours}
                disabled={!aImporter}
              >
                {aImporter
                  ? `Importer ${aImporter} élément${aImporter > 1 ? "s" : ""}`
                  : "Rien à importer"}
              </Button>
            }
          />
          <CardBody className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge ton="succes">
                {analyse.rapport.valides.length} ligne(s) lue(s)
              </Badge>
              {analyse.dejaPresents.length > 0 && (
                <Badge ton="info">
                  {analyse.dejaPresents.length} déjà en base
                </Badge>
              )}
              {analyse.rapport.anomalies.length > 0 && (
                <Badge ton="alerte">
                  {analyse.rapport.anomalies.length} anomalie(s)
                </Badge>
              )}
            </div>

            {analyse.rapport.anomalies.length > 0 && (
              <div>
                <p className="mb-1.5 text-sm font-medium text-nuit-900">
                  Lignes écartées
                </p>
                <ul className="space-y-1">
                  {analyse.rapport.anomalies.map((anomalie, i) => (
                    <li key={i} className="text-sm text-alerte-700">
                      Ligne {anomalie.ligne} — {anomalie.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {analyse.dejaPresents.length > 0 && (
              <p className="text-sm text-nuit-600">
                Déjà en base, laissé intact :{" "}
                {analyse.dejaPresents.join(", ")}
              </p>
            )}

            {analyse.marquesIntrouvables.length > 0 && (
              <p className="rounded bg-attention-50 px-3 py-2 text-sm text-attention-700">
                Marques citées mais absentes de la base —{" "}
                {analyse.marquesIntrouvables.join(", ")}. Importez d&apos;abord
                les marques, sinon ces projets seront ignorés.
              </p>
            )}

            {analyse.rapport.colonnesInconnues.length > 0 && (
              <p className="text-sm text-nuit-500">
                Colonnes ignorées car non reconnues :{" "}
                {analyse.rapport.colonnesInconnues.join(", ")}
              </p>
            )}

            {analyse.rapport.valides.length > 0 && (
              <div className="overflow-x-auto rounded-[--radius-control] border border-border-subtle">
                <table className="w-full text-sm">
                  <thead className="bg-surface-muted text-left text-xs uppercase tracking-wide text-nuit-500">
                    <tr>
                      <th className="px-3 py-2">Ligne</th>
                      <th className="px-3 py-2">
                        {analyse.type === "marques" ? "Marque" : "Projet"}
                      </th>
                      <th className="px-3 py-2">
                        {analyse.type === "marques" ? "Client" : "Marque"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {analyse.rapport.valides.slice(0, 25).map((entree) => (
                      <tr key={entree.ligne}>
                        <td className="px-3 py-2 text-nuit-500">
                          {entree.ligne}
                        </td>
                        <td className="px-3 py-2 font-medium text-nuit-900">
                          {"marque" in entree && analyse.type === "marques"
                            ? entree.marque
                            : (entree as ProjetImporte).projet}
                        </td>
                        <td className="px-3 py-2 text-nuit-600">
                          {analyse.type === "marques"
                            ? (entree as MarqueImportee).client
                            : (entree as ProjetImporte).marque}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {analyse.rapport.valides.length > 25 && (
                  <p className="px-3 py-2 text-xs text-nuit-500">
                    … et {analyse.rapport.valides.length - 25} autre(s).
                  </p>
                )}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {/* Résultat ------------------------------------------------------- */}
      {resultat && (
        <Card
          className={resultat.ok ? "border-succes-500/30" : "border-alerte-500/30"}
        >
          <CardBody>
            <p
              className={
                resultat.ok
                  ? "flex items-center gap-2 text-sm text-succes-700"
                  : "flex items-center gap-2 text-sm text-alerte-700"
              }
            >
              {resultat.ok ? (
                <CheckCircle2 className="size-4 shrink-0" aria-hidden />
              ) : (
                <AlertTriangle className="size-4 shrink-0" aria-hidden />
              )}
              {resultat.message}
            </p>
          </CardBody>
        </Card>
      )}

      {/* Référence des colonnes ---------------------------------------- */}
      <Card>
        <CardHeader
          titre="Colonnes attendues"
          sousTitre="L'ordre n'a pas d'importance ; les colonnes absentes sont simplement vides"
        />
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted text-left text-xs uppercase tracking-wide text-nuit-500">
                <tr>
                  <th className="px-5 py-2">Colonne</th>
                  <th className="px-5 py-2">Contenu</th>
                  <th className="px-5 py-2">Exemple</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {colonnes.map((colonne) => (
                  <tr key={colonne.clef}>
                    <td className="px-5 py-2">
                      <code className="text-xs text-nuit-900">
                        {colonne.clef}
                      </code>
                      {colonne.requis && (
                        <Badge ton="alerte" className="ml-2">
                          obligatoire
                        </Badge>
                      )}
                    </td>
                    <td className="px-5 py-2 text-nuit-600">
                      {colonne.libelle}
                      {colonne.multivaleur && (
                        <span className="ml-1 text-xs text-nuit-400">
                          (séparer par « | »)
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-2 text-xs text-nuit-500">
                      {colonne.exemple}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>

      <p className="flex items-center gap-2 text-xs text-nuit-500">
        <FileSpreadsheet className="size-4 shrink-0" aria-hidden />
        Une marque ou un projet déjà présent n&apos;est jamais écrasé :
        réimporter un fichier corrigé n&apos;efface pas le travail fait
        entre-temps.
      </p>
    </div>
  );
}
