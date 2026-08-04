"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supprimerBrief } from "../actions";

export function SupprimerBrief({ id }: { id: string }) {
  return (
    <form
      action={supprimerBrief}
      onSubmit={(e) => {
        if (!confirm("Supprimer définitivement ce brief ?")) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variante="danger">
        <Trash2 /> Supprimer
      </Button>
    </form>
  );
}
