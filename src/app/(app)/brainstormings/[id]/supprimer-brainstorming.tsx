"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supprimerBrainstorming } from "../actions";

export function SupprimerBrainstorming({ id }: { id: string }) {
  return (
    <form
      action={supprimerBrainstorming}
      onSubmit={(e) => {
        if (!confirm("Supprimer définitivement cette séance ?")) {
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
