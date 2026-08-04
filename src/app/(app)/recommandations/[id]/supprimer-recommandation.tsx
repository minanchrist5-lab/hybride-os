"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supprimerRecommandation } from "../actions";

export function SupprimerRecommandation({ id }: { id: string }) {
  return (
    <form
      action={supprimerRecommandation}
      onSubmit={(e) => {
        if (!confirm("Supprimer définitivement cette recommandation ?")) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variante="danger">
        <Trash2 /> Supprimer
      </Button>
    </form>
  );
}
