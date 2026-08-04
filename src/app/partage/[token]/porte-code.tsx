"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { verifierCode, type EtatPortail } from "./actions";

export function PorteCode({ jeton }: { jeton: string }) {
  const [etat, action, enCours] = useActionState<EtatPortail, FormData>(
    verifierCode,
    {},
  );

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="jeton" value={jeton} />
      <div>
        <label
          htmlFor="code"
          className="mb-1.5 block text-sm font-medium text-nuit-800"
        >
          Code d&apos;accès
        </label>
        <input
          id="code"
          name="code"
          type="password"
          required
          autoComplete="off"
          className="h-10 w-full rounded-[--radius-control] border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
        />
      </div>
      {etat.erreur && (
        <p role="alert" className="text-sm text-alerte-500">
          {etat.erreur}
        </p>
      )}
      <Button type="submit" className="w-full" enCours={enCours}>
        Accéder
      </Button>
    </form>
  );
}
