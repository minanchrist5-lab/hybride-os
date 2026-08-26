"use client";

import { useEffect, useState, useTransition } from "react";
import * as Icones from "lucide-react";
import { Check, Flame, Pause, Play, Plus } from "lucide-react";
import { formaterSecondes } from "@/lib/routine";
import { courant, demarrer, useMinuteur } from "@/lib/minuteur";
import { jouerPop } from "@/lib/reglages";
import { basculerCoche } from "./actions";
import { stopperEtEnregistrer } from "./timer-actions";

export type ActiviteAffichee = {
  id: string;
  titre: string;
  type: "COCHE" | "MINUTEUR";
  cibleSecondes: number;
  couleur: string;
  icone: string | null;
  cadence: string;
  fait: boolean;
  realiseSecondes: number;
  serie: number;
};

/** Texte lisible (noir/blanc) selon la luminosité de la couleur de fond. */
function contraste(hex: string): string {
  const c = hex.replace("#", "");
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#0b0c0e" : "#ffffff";
}

function Icone({ nom, className }: { nom: string; className?: string }) {
  const C = (Icones as unknown as Record<string, Icones.LucideIcon>)[nom];
  return C ? <C className={className} aria-hidden /> : null;
}

/**
 * Carte d'activité colorée, dans l'esprit du tracker de référence : fond de la
 * couleur de l'activité, icône, titre et cadence, compteur de série, et un
 * contrôle à droite — coche pour valider, ou minuteur pour mesurer le temps.
 */
export function ActiviteCarte({ activite }: { activite: ActiviteAffichee }) {
  const encre = contraste(activite.couleur);
  if (activite.type === "COCHE") {
    return <CarteCoche activite={activite} encre={encre} />;
  }
  return <CarteMinuteur activite={activite} encre={encre} />;
}

function Enrobage({
  activite,
  encre,
  children,
  onClick,
  enAttente,
}: {
  activite: ActiviteAffichee;
  encre: string;
  children: React.ReactNode;
  onClick?: () => void;
  enAttente?: boolean;
}) {
  const Balise = onClick ? "button" : "div";
  return (
    <Balise
      {...(onClick ? { type: "button", onClick, disabled: enAttente } : {})}
      style={{ backgroundColor: activite.couleur, color: encre }}
      className={`flex w-full items-center gap-3 rounded-card p-3.5 text-left shadow-carte transition-transform ${
        onClick ? "hover:brightness-105 active:scale-[0.99]" : ""
      } ${enAttente ? "opacity-70" : ""}`}
    >
      <span
        className="flex size-9 shrink-0 items-center justify-center rounded-control"
        style={{ backgroundColor: "rgb(255 255 255 / 0.18)" }}
      >
        <Icone
          nom={activite.icone ?? (activite.type === "MINUTEUR" ? "Timer" : "Check")}
          className="size-5"
        />
      </span>
      {children}
    </Balise>
  );
}

function Serie({ n, encre }: { n: number; encre: string }) {
  if (n <= 0) return null;
  return (
    <span
      className="flex items-center gap-0.5 text-xs font-semibold"
      style={{ color: encre, opacity: 0.85 }}
    >
      <Flame className="size-3.5" aria-hidden />
      {n}
    </span>
  );
}

function CarteCoche({
  activite,
  encre,
}: {
  activite: ActiviteAffichee;
  encre: string;
}) {
  const [enAttente, demarrer] = useTransition();
  return (
    <Enrobage
      activite={activite}
      encre={encre}
      enAttente={enAttente}
      onClick={() => {
        // Un petit « pop » à la validation seulement (pas au décochage),
        // si l'utilisateur a laissé le son actif dans ses réglages.
        if (!activite.fait) jouerPop();
        const d = new FormData();
        d.set("activiteId", activite.id);
        demarrer(() => basculerCoche(d));
      }}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{activite.titre}</span>
        <span className="block truncate text-xs" style={{ opacity: 0.8 }}>
          {activite.cadence}
        </span>
      </span>
      <Serie n={activite.serie} encre={encre} />
      <span
        className="flex size-8 shrink-0 items-center justify-center rounded-full border-2"
        style={{
          borderColor: encre,
          backgroundColor: activite.fait ? encre : "transparent",
          color: activite.fait ? activite.couleur : encre,
        }}
      >
        {activite.fait ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
      </span>
    </Enrobage>
  );
}

function CarteMinuteur({
  activite,
  encre,
}: {
  activite: ActiviteAffichee;
  encre: string;
}) {
  const [enAttente, demarrerTransition] = useTransition();
  const actif = useMinuteur();
  const [ecoule, setEcoule] = useState(0);
  const enCours = actif?.genre === "activite" && actif.id === activite.id;

  // Le temps écoulé se calcule dans l'intervalle (pas dans le rendu, qui doit
  // rester pur) à partir de l'horodatage de départ.
  useEffect(() => {
    if (!enCours || !actif) return;
    const t = setInterval(
      () => setEcoule(Math.floor((Date.now() - actif.depuis) / 1000)),
      500,
    );
    return () => clearInterval(t);
  }, [enCours, actif]);

  const total =
    enCours && actif ? actif.base + ecoule : activite.realiseSecondes;
  const cible = activite.cibleSecondes;
  const pct = cible > 0 ? Math.min(100, Math.round((total / cible) * 100)) : 0;

  function basculer() {
    if (enCours) {
      demarrerTransition(() => stopperEtEnregistrer());
    } else {
      demarrerTransition(async () => {
        // Un seul minuteur à la fois : on enregistre l'éventuel précédent.
        if (courant()) await stopperEtEnregistrer();
        demarrer({
          genre: "activite",
          id: activite.id,
          titre: activite.titre,
          couleur: activite.couleur,
          cibleSecondes: activite.cibleSecondes,
          base: activite.realiseSecondes,
        });
      });
    }
  }

  return (
    <Enrobage activite={activite} encre={encre}>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{activite.titre}</span>
        <span className="block truncate text-xs" style={{ opacity: 0.8 }}>
          {activite.cadence}
          {cible > 0 && ` · ${formaterSecondes(total)}/${formaterSecondes(cible)}`}
          {enCours && " · en cours"}
        </span>
      </span>
      <Serie n={activite.serie} encre={encre} />
      {/* Anneau de progression + bouton lecture/pause. */}
      <button
        type="button"
        onClick={basculer}
        disabled={enAttente}
        aria-label={enCours ? "Arrêter le minuteur" : "Démarrer le minuteur"}
        className="relative flex size-8 shrink-0 items-center justify-center rounded-full"
        style={{
          background: cible > 0
            ? `conic-gradient(${encre} ${pct * 3.6}deg, rgb(255 255 255 / 0.25) 0deg)`
            : "rgb(255 255 255 / 0.25)",
        }}
      >
        <span
          className="flex size-6 items-center justify-center rounded-full"
          style={{ backgroundColor: activite.couleur, color: encre }}
        >
          {enCours ? <Pause className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
        </span>
      </button>
    </Enrobage>
  );
}
