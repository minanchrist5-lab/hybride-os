"use client";

import { useActionState, useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { publierPotin, type EtatPotin } from "./actions";

const LIMITE = 1000;

export function NouveauPotin() {
  const [contenu, setContenu] = useState("");
  // On vide le champ dès que le potin est publié — dans le fil de l'action,
  // pas dans un effet, pour ne pas déclencher de rendu en cascade.
  const [etat, action, enCours] = useActionState<EtatPotin, FormData>(
    async (prev, data) => {
      const r = await publierPotin(prev, data);
      if (r.ok) setContenu("");
      return r;
    },
    {},
  );

  const trop = contenu.length > LIMITE;

  return (
    <form action={action} className="space-y-3">
      <textarea
        name="contenu"
        value={contenu}
        onChange={(e) => setContenu(e.target.value)}
        rows={3}
        placeholder="Balance ton potin… personne ne saura que c'est toi."
        className="w-full rounded-[--radius-control] border border-border-strong bg-surface px-3 py-2 text-sm leading-relaxed text-nuit-900 outline-none placeholder:text-nuit-400 focus:border-action-500"
      />
      <div className="flex items-center justify-between gap-3">
        <p className={trop ? "text-xs text-alerte-500" : "text-xs text-nuit-500"}>
          {contenu.length} / {LIMITE} · anonyme
        </p>
        <Button
          type="submit"
          enCours={enCours}
          disabled={contenu.trim().length === 0 || trop}
        >
          <Send /> Publier
        </Button>
      </div>
      {etat.erreur && (
        <p role="alert" className="text-sm text-alerte-500">
          {etat.erreur}
        </p>
      )}
    </form>
  );
}
