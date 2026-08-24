import { cn } from "@/lib/utils";

/**
 * Marque Hybride : trois barres. Dessinée en SVG plutôt qu'importée en image
 * — elle reste nette à toute taille et hérite de la couleur du texte
 * (`currentColor`), ce qui la rend juste sur n'importe quel fond.
 */
export function MarqueHybride({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <rect x="9" y="10" width="22" height="4" rx="2" fill="currentColor" />
      <rect x="9" y="18" width="22" height="4" rx="2" fill="currentColor" />
      <rect x="9" y="26" width="22" height="4" rx="2" fill="currentColor" />
    </svg>
  );
}

/**
 * Le logo dans sa tuile : les barres blanches sur le dégradé bleu-violet de
 * la marque. C'est la forme reconnaissable, réservée aux moments d'identité
 * (écran de connexion, icône). Ailleurs, la marque seule suffit.
 */
export function LogoTuile({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex items-center justify-center overflow-hidden rounded-2xl text-white shadow-panneau",
        className,
      )}
      style={{
        backgroundImage:
          "radial-gradient(120% 120% at 25% 15%, #4f46e5 0%, #2563eb 45%, #1e2a9c 78%, #6d28d9 100%)",
      }}
    >
      {/* Voile clair sur l'arête haute : donne du relief à la tuile. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-2xl"
        style={{
          backgroundImage:
            "linear-gradient(180deg, rgb(255 255 255 / 0.18), transparent 55%)",
        }}
      />
      <MarqueHybride className="relative size-3/5" />
    </span>
  );
}
