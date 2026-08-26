"use client";

import { Volume2, PartyPopper } from "lucide-react";
import { useReglage, ecrireReglage, jouerPop, type CleReglage } from "@/lib/reglages";

/**
 * Réglages personnels de confort.
 *
 * Confettis et son de validation : deux préférences par personne, stockées
 * dans le navigateur (elles n'engagent rien côté serveur). Chaque bascule
 * lit et écrit l'état partagé via `useReglage`, si bien que la mascotte, les
 * cartes d'activité et la jauge du jour s'y conforment aussitôt.
 */
export function ReglagesPanneau() {
  return (
    <div className="space-y-1">
      <Bascule
        cle="confettis"
        icone={<PartyPopper className="size-4" aria-hidden />}
        titre="Confettis"
        detail="Une petite fête quand toutes les activités du jour sont tenues."
      />
      <Bascule
        cle="sons"
        icone={<Volume2 className="size-4" aria-hidden />}
        titre="Sons"
        detail="Un « pop » discret à la validation d'une activité."
        apercu
      />
    </div>
  );
}

function Bascule({
  cle,
  icone,
  titre,
  detail,
  apercu = false,
}: {
  cle: CleReglage;
  icone: React.ReactNode;
  titre: string;
  detail: string;
  /** Rejoue le son en l'activant, pour qu'on entende ce qu'on active. */
  apercu?: boolean;
}) {
  const actif = useReglage(cle);

  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-control px-2 py-2 hover:bg-surface-sunken">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-surface-sunken text-nuit-600">
        {icone}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-nuit-900">{titre}</span>
        <span className="block text-xs text-nuit-500">{detail}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={actif}
        aria-label={titre}
        onClick={() => {
          const nouveau = !actif;
          ecrireReglage(cle, nouveau);
          if (apercu && nouveau) jouerPop();
        }}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          actif ? "bg-action-500" : "bg-surface-sunken border border-border-strong"
        }`}
      >
        <span
          className={`inline-block size-4 transform rounded-full bg-white shadow transition-transform ${
            actif ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </label>
  );
}
