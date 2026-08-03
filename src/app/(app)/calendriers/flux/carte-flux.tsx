"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { PLATEFORME, STATUT_PUBLICATION, FLUX_PUBLICATION } from "@/lib/libelles";
import { formaterDate } from "@/lib/utils";
import { formaterHeure } from "@/lib/editorial";
import { changerStatutPublication } from "../actions";

/** Colonnes proposées au déplacement : le flux, plus « Annulé » en sortie. */
const STATUTS_CIBLES = [...FLUX_PUBLICATION, "ANNULE"] as const;

export type PostFlux = {
  id: string;
  calendarId: string;
  brandName: string;
  publishAt: string;
  plateforme: string;
  statut: string;
  apercu: string | null;
};

export function CarteFlux({ post }: { post: PostFlux }) {
  const [enCours, demarrer] = useTransition();
  const router = useRouter();

  function deplacer(statut: string) {
    if (statut === post.statut) return;
    const donnees = new FormData();
    donnees.set("postId", post.id);
    donnees.set("statut", statut);
    demarrer(async () => {
      await changerStatutPublication(donnees);
      router.refresh();
    });
  }

  return (
    <div
      className={`rounded-[--radius-control] border border-border-subtle bg-surface p-3 shadow-[--shadow-carte] ${
        enCours ? "opacity-50" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <Badge ton="neutre">{post.brandName}</Badge>
        <span className="text-xs tabular-nums text-nuit-500">
          {formaterDate(post.publishAt)} · {formaterHeure(post.publishAt)}
        </span>
      </div>

      <Link
        href={`/calendriers/${post.calendarId}/publication/${post.id}`}
        className="mt-2 block"
      >
        <p className="text-xs font-medium text-info-700">
          {PLATEFORME[post.plateforme] ?? post.plateforme}
        </p>
        <p className="mt-0.5 line-clamp-2 text-sm text-nuit-800">
          {post.apercu ?? "Sans texte"}
        </p>
      </Link>

      <label className="mt-3 block">
        <span className="sr-only">Changer le statut</span>
        <select
          value={post.statut}
          disabled={enCours}
          onChange={(e) => deplacer(e.target.value)}
          className="h-8 w-full rounded-[--radius-control] border border-border-strong bg-surface px-2 text-xs text-nuit-900 outline-none focus:border-action-500"
        >
          {STATUTS_CIBLES.map((s) => (
            <option key={s} value={s}>
              {STATUT_PUBLICATION[s] ?? s}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
