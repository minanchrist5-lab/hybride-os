import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * L'orange est réservé à l'action principale d'un écran. S'il y a deux
 * boutons orange visibles en même temps, l'un des deux devrait être
 * `secondaire` : la hiérarchie visuelle est le principal apport de la charte.
 */
const styles = cva(
  "inline-flex items-center justify-center gap-2 rounded-[--radius-control] font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variante: {
        principal:
          "lustre-action text-white hover:brightness-110 active:brightness-95",
        secondaire:
          "verre text-nuit-900 hover:bg-white/10 active:bg-white/[0.14]",
        contour:
          "border border-border-strong bg-transparent text-nuit-900 hover:bg-white/[0.06]",
        discret:
          "text-nuit-600 hover:bg-surface-sunken hover:text-nuit-900",
        danger:
          "bg-alerte-500 text-white hover:bg-alerte-700",
      },
      taille: {
        sm: "h-8 px-3 text-sm",
        md: "h-10 px-4 text-sm",
        lg: "h-11 px-5 text-base",
        icone: "size-10 p-0",
      },
    },
    defaultVariants: { variante: "principal", taille: "md" },
  },
);

type Props = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof styles> & {
    /** Affiche un indicateur et désactive le bouton pendant l'action. */
    enCours?: boolean;
    children?: ReactNode;
  };

export function Button({
  className,
  variante,
  taille,
  enCours = false,
  disabled,
  children,
  ...props
}: Props) {
  return (
    <button
      className={cn(styles({ variante, taille }), className)}
      disabled={disabled || enCours}
      aria-busy={enCours || undefined}
      {...props}
    >
      {enCours && (
        <span
          aria-hidden
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  );
}
