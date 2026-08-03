"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supprimerPublication } from "../../actions";

/**
 * Suppression d'une publication. La confirmation navigateur évite une
 * suppression accidentelle sur un simple clic ; le serveur revérifie de
 * toute façon les droits.
 */
export function SupprimerPublication({
  postId,
  calendarId,
}: {
  postId: string;
  calendarId: string;
}) {
  return (
    <form
      action={supprimerPublication}
      onSubmit={(e) => {
        if (!confirm("Supprimer définitivement cette publication ?")) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={postId} />
      <input type="hidden" name="calendarId" value={calendarId} />
      <Button type="submit" variante="danger">
        <Trash2 /> Supprimer
      </Button>
    </form>
  );
}
