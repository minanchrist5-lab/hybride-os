/* Avatars : de petites vignettes, souvent en data-URI ou emoji — `next/image`
   n'apporte rien ici et imposerait une configuration de domaines. */
/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";

/**
 * Avatar d'une personne.
 *
 * Trois cas, dans l'ordre : une image (URL ou data-URI), un emoji choisi à
 * l'inscription, ou à défaut les initiales sur une pastille dont la teinte est
 * dérivée du nom — stable pour une même personne, et assez variée pour
 * distinguer une pile d'avatars d'un coup d'œil.
 */

const TEINTES = [
  "#2f7dff", "#a78bfa", "#f26522", "#2dd4bf", "#fbbf24", "#f472b6",
  "#34d399", "#60a5fa", "#f87171", "#c084fc", "#22d3ee", "#fb923c",
];

/**
 * Les initiales s'écrivent en encre sombre, jamais en blanc.
 *
 * Mesuré : sur ces douze teintes, le blanc plafonne à 3,82:1 et descend à
 * 1,67:1 sur l'ambre — sous le minimum de 4,5:1, donc illisible pour une
 * partie des gens. La même encre sombre donne de 5,03:1 à 11,51:1 partout.
 * Une seule couleur de texte suffit donc, et elle tient sur toute la palette.
 */
const ENCRE_AVATAR = "#0b0f14";

const DIMENSIONS = {
  xs: "size-6 text-[10px]",
  sm: "size-7 text-[11px]",
  md: "size-9 text-sm",
  lg: "size-12 text-base",
} as const;

function initiales(nom: string): string {
  const mots = nom
    .replace(/—.*$/, "")
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean);
  if (mots.length === 0) return "?";
  if (mots.length === 1) return mots[0].slice(0, 2).toUpperCase();
  return (mots[0][0] + mots[mots.length - 1][0]).toUpperCase();
}

function teinte(nom: string): string {
  let somme = 0;
  for (let i = 0; i < nom.length; i++) somme = (somme + nom.charCodeAt(i)) % 997;
  return TEINTES[somme % TEINTES.length];
}

/** Un emoji tient en 1 à 2 « caractères » visibles et n'est pas alphanumérique. */
function estEmoji(valeur: string): boolean {
  return [...valeur].length <= 2 && !/[a-z0-9]/i.test(valeur);
}

export function Avatar({
  nom,
  image,
  taille = "md",
  className,
}: {
  nom: string;
  image?: string | null;
  taille?: keyof typeof DIMENSIONS;
  className?: string;
}) {
  const dims = DIMENSIONS[taille];

  if (image && (image.startsWith("http") || image.startsWith("data:"))) {
    return (
      <img
        src={image}
        alt=""
        className={cn("shrink-0 rounded-full object-cover", dims, className)}
      />
    );
  }

  if (image && estEmoji(image)) {
    return (
      <span
        aria-hidden
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.08]",
          dims,
          className,
        )}
      >
        {image}
      </span>
    );
  }

  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-1 ring-white/15",
        dims,
        className,
      )}
      style={{ backgroundColor: teinte(nom), color: ENCRE_AVATAR }}
    >
      {initiales(nom)}
    </span>
  );
}

/** Pile d'avatars qui se chevauchent, avec un « +N » au-delà de la limite. */
export function PileAvatars({
  membres,
  limite = 4,
  taille = "sm",
}: {
  membres: { nom: string; image?: string | null }[];
  limite?: number;
  taille?: keyof typeof DIMENSIONS;
}) {
  const visibles = membres.slice(0, limite);
  const reste = membres.length - visibles.length;
  return (
    <div className="flex items-center -space-x-2">
      {visibles.map((m, i) => (
        <Avatar
          key={`${m.nom}-${i}`}
          nom={m.nom}
          image={m.image}
          taille={taille}
          className="ring-2 ring-panneau"
        />
      ))}
      {reste > 0 && (
        <span
          className={cn(
            "inline-flex items-center justify-center rounded-full bg-surface-sunken text-[11px] font-medium text-nuit-700 ring-2 ring-panneau",
            DIMENSIONS[taille],
          )}
        >
          +{reste}
        </span>
      )}
    </div>
  );
}
