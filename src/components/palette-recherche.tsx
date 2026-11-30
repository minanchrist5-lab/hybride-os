"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search } from "lucide-react";
import * as Icones from "lucide-react";
import type { Resultat } from "@/lib/recherche";

/**
 * Palette de commande globale (⌘K ou Ctrl-K).
 *
 * Deux registres cohabitent dans une seule liste :
 *   — les *commandes* (aller à un module, lancer une création), connues du
 *     client et affichées immédiatement, même palette vide ;
 *   — les *résultats* de recherche (projet, marque, tâche…), demandés au
 *     serveur, qui applique la portée de l'acteur.
 *
 * Ce mélange évite l'écran d'accueil vide « Saisissez deux caractères » :
 * ouvrir la palette, c'est déjà pouvoir naviguer. La navigation clavier
 * parcourt la liste aplatie, commandes puis résultats, sans distinction.
 */

type EntreeNav = {
  libelle: string;
  href: string;
  icone: string;
  externe?: boolean;
};

type Commande = {
  groupe: "Actions rapides" | "Aller à";
  libelle: string;
  detail?: string;
  href: string;
  icone: string;
  externe?: boolean;
};

/**
 * Actions de création, rattachées à leur module. Chacune n'apparaît que si
 * le module correspondant est visible pour l'acteur : la palette ne propose
 * jamais une action que la personne n'a pas le droit de faire.
 */
const ACTIONS_RAPIDES: (Omit<Commande, "groupe"> & { module: string })[] = [
  { libelle: "Nouveau brief", module: "/brief-lab", href: "/brief-lab", icone: "FileSearch" },
  { libelle: "Nouvelle recommandation", module: "/recommandations", href: "/recommandations", icone: "Presentation" },
  { libelle: "Nouveau brainstorming", module: "/brainstormings", href: "/brainstormings", icone: "Lightbulb" },
  { libelle: "Nouveau calendrier", module: "/calendriers", href: "/calendriers", icone: "CalendarDays" },
  { libelle: "Nouveau rapport digital", module: "/calendriers", href: "/rapports/digital", icone: "BarChart3" },
  { libelle: "Inviter un membre", module: "/administration", href: "/administration/invitations", icone: "UserPlus" },
];

/** Retire les accents pour une recherche tolérante : « reco » trouve « Recommandation ». */
function normaliser(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function Icone({ nom, className }: { nom: string; className?: string }) {
  const Composant = (Icones as unknown as Record<string, Icones.LucideIcon>)[nom];
  if (!Composant) return null;
  return <Composant className={className} aria-hidden />;
}

export function PaletteRecherche({ entrees }: { entrees: EntreeNav[] }) {
  const router = useRouter();
  const [ouverte, setOuverte] = useState(false);
  const [requete, setRequete] = useState("");
  const [resultats, setResultats] = useState<Resultat[]>([]);
  const [charge, setCharge] = useState(false);
  const [indice, setIndice] = useState(0);
  const champ = useRef<HTMLInputElement>(null);
  const liste = useRef<HTMLDivElement>(null);

  // Catalogue des commandes, dérivé une fois des entrées visibles.
  const commandes = useMemo<Commande[]>(() => {
    const modules = new Set(entrees.map((e) => e.href));
    const actions: Commande[] = ACTIONS_RAPIDES.filter((a) =>
      modules.has(a.module),
    ).map((a) => ({
      groupe: "Actions rapides",
      libelle: a.libelle,
      href: a.href,
      icone: a.icone,
    }));
    const navigation: Commande[] = entrees.map((e) => ({
      groupe: "Aller à",
      libelle: e.libelle,
      href: e.href,
      icone: e.icone,
      externe: e.externe,
    }));
    return [...actions, ...navigation];
  }, [entrees]);

  // Fermeture : un seul point de réinitialisation, appelé par toutes les
  // sorties (échap, clic sur le voile, ouverture d'un résultat). Réinitialiser
  // ici plutôt que dans un effet évite un rendu en cascade au changement
  // d'état.
  function fermer() {
    setOuverte(false);
    setRequete("");
    setResultats([]);
    setIndice(0);
  }

  // Raccourci clavier global.
  useEffect(() => {
    function surTouche(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOuverte((o) => !o);
      }
      if (e.key === "Escape") fermer();
    }
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, []);

  // À l'ouverture, donner le focus au champ. Effet purement DOM.
  useEffect(() => {
    if (ouverte) champ.current?.focus();
  }, [ouverte]);

  // Recherche serveur différée : on ne part pas au serveur à chaque frappe,
  // ni pour une seule lettre — les commandes locales suffisent alors. Les
  // anciens résultats ne sont pas effacés ici (ce serait un setState d'effet) :
  // ils sont masqués à l'affichage tant que la requête fait moins de deux
  // caractères, puis remplacés dès que la nouvelle recherche répond.
  useEffect(() => {
    if (requete.trim().length < 2) return;
    const annule = new AbortController();
    const minuteur = setTimeout(async () => {
      setCharge(true);
      try {
        const reponse = await fetch(
          `/api/recherche?q=${encodeURIComponent(requete)}`,
          { signal: annule.signal },
        );
        const donnees = await reponse.json();
        setResultats(donnees.resultats ?? []);
      } catch {
        // Requête annulée par une frappe suivante : rien à signaler.
      } finally {
        setCharge(false);
      }
    }, 220);

    return () => {
      clearTimeout(minuteur);
      annule.abort();
    };
  }, [requete]);

  // Commandes filtrées localement par la requête (accent-insensible).
  const commandesFiltrees = useMemo(() => {
    const q = normaliser(requete.trim());
    if (!q) return commandes;
    return commandes.filter((c) => normaliser(c.libelle).includes(q));
  }, [commandes, requete]);

  // Liste aplatie : c'est elle que parcourt le clavier et que valide Entrée.
  // Les résultats serveur ne comptent qu'à partir de deux caractères ; en
  // deçà, on les masque sans toucher à l'état, le temps que la recherche
  // suivante réponde.
  const elements = useMemo(() => {
    const visibles = requete.trim().length >= 2 ? resultats : [];
    return [
      ...commandesFiltrees.map((c) => ({ genre: "commande" as const, c })),
      ...visibles.map((r) => ({ genre: "resultat" as const, r })),
    ];
  }, [commandesFiltrees, resultats, requete]);

  // L'indice brut peut dépasser la liste après un filtrage ; on le borne à la
  // lecture plutôt que par un effet, ce qui évite un rendu supplémentaire.
  const indiceActif = Math.min(indice, Math.max(0, elements.length - 1));

  // Suivre l'élément actif quand on descend au clavier sous le pli.
  useEffect(() => {
    const boutons = liste.current?.querySelectorAll("button");
    boutons?.[indiceActif]?.scrollIntoView({ block: "nearest" });
  }, [indiceActif]);

  function activer(index: number) {
    const cible = elements[index];
    if (!cible) return;
    const href = cible.genre === "commande" ? cible.c.href : cible.r.href;
    const externe = cible.genre === "commande" && cible.c.externe;
    fermer();
    if (externe) window.open(href, "_blank", "noopener,noreferrer");
    else router.push(href);
  }

  if (!ouverte) {
    return (
      <button
        onClick={() => setOuverte(true)}
        className="flex h-9 w-full items-center gap-2 rounded-control border border-border-subtle bg-white/[0.04] px-3 text-sm text-nuit-500 transition-colors hover:border-border-strong hover:bg-white/[0.07] hover:text-nuit-800"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        {/* Sur un téléphone, le libellé passait sur deux lignes et étirait la
            barre. Il se coupe plutôt qu'il ne replie. */}
        <span className="truncate">Rechercher ou naviguer</span>
        <kbd className="ml-auto rounded border border-white/10 px-1.5 py-0.5 font-sans text-[10px] text-nuit-500">
          ⌘K
        </kbd>
      </button>
    );
  }

  // Titre de section d'un élément : le groupe pour une commande, la famille
  // (« Projet », « Marque »…) pour un résultat.
  const titreDe = (el: (typeof elements)[number]) =>
    el.genre === "commande" ? el.c.groupe : el.r.libelle;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Palette de commande"
      className="fixed inset-0 z-50 flex items-start justify-center bg-voile p-4 pt-[10vh] backdrop-blur-sm"
      onClick={fermer}
    >
      <div
        className="verre w-full max-w-lg overflow-hidden rounded-card shadow-panneau"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-border-subtle px-4">
          <Search className="size-4 shrink-0 text-nuit-400" aria-hidden />
          <input
            ref={champ}
            value={requete}
            onChange={(e) => setRequete(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIndice((i) => Math.min(i + 1, elements.length - 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setIndice((i) => Math.max(i - 1, 0));
              }
              if (e.key === "Enter") {
                e.preventDefault();
                activer(indiceActif);
              }
            }}
            placeholder="Aller à un module, lancer une action, ou chercher…"
            className="h-12 flex-1 bg-transparent text-sm text-nuit-900 outline-none placeholder:text-nuit-400"
          />
        </div>

        <div
          ref={liste}
          className="max-h-[22rem] overflow-y-auto defilement-discret py-1"
        >
          {elements.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-nuit-500">
              {charge ? "Recherche…" : `Aucun résultat pour « ${requete} ».`}
            </p>
          ) : (
            <ul>
              {elements.map((el, i) => {
                const actif = i === indiceActif;
                // En-tête inséré au premier élément d'une nouvelle section :
                // un seul parcours, index continu, aucune duplication.
                const nouvelleSection =
                  i === 0 || titreDe(elements[i - 1]) !== titreDe(el);
                return (
                  <li key={i}>
                    {nouvelleSection && (
                      <p className="px-4 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-nuit-400">
                        {titreDe(el)}
                      </p>
                    )}
                    <button
                      onMouseEnter={() => setIndice(i)}
                      onClick={() => activer(i)}
                      className={
                        actif
                          ? "flex w-full items-center gap-3 bg-surface-muted px-4 py-2.5 text-left"
                          : "flex w-full items-center gap-3 px-4 py-2.5 text-left"
                      }
                    >
                      {el.genre === "commande" ? (
                        <>
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-control border border-border-subtle bg-white/[0.04] text-nuit-500">
                            <Icone nom={el.c.icone} className="size-4" />
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm text-nuit-900">
                            {el.c.libelle}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="w-20 shrink-0 text-xs uppercase tracking-wide text-nuit-400">
                            {el.r.libelle}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm text-nuit-900">
                              {el.r.titre}
                            </span>
                            {el.r.detail && (
                              <span className="block truncate text-xs text-nuit-500">
                                {el.r.detail}
                              </span>
                            )}
                          </span>
                        </>
                      )}
                      {actif && (
                        <CornerDownLeft
                          className="size-3.5 shrink-0 text-nuit-400"
                          aria-hidden
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center gap-4 border-t border-border-subtle px-4 py-2 text-[11px] text-nuit-500">
          <span className="flex items-center gap-1">
            <kbd className="rounded border border-white/10 px-1 py-0.5 font-sans">↑</kbd>
            <kbd className="rounded border border-white/10 px-1 py-0.5 font-sans">↓</kbd>
            se déplacer
          </span>
          <span className="flex items-center gap-1">
            <kbd className="rounded border border-white/10 px-1 py-0.5 font-sans">↵</kbd>
            ouvrir
          </span>
          <span className="ml-auto flex items-center gap-1">
            <kbd className="rounded border border-white/10 px-1 py-0.5 font-sans">échap</kbd>
            fermer
          </span>
        </div>
      </div>
    </div>
  );
}
