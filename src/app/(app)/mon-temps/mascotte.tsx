"use client";

import { useState } from "react";
import { createPortal } from "react-dom";

/**
 * Mascotte interactive, dans l'esprit de Duolingo : un petit compagnon qui
 * réagit à la journée (série, activités restantes, journée bouclée) et
 * encourage au clic. Purement client, sans dépendance : le personnage est un
 * SVG animé en CSS, et les messages tournent au clic.
 */

const ENCOURAGEMENTS = [
  "Un petit pas aujourd'hui, un grand cap dans un mois. 💪",
  "La régularité bat l'intensité. Coche, mesure, recommence.",
  "Chaque minute mesurée est une minute reprise en main. ⏱️",
  "Tu es le patron de ton temps. Montre-lui qui commande. 😎",
  "Encore une, et la série tient. 🔥",
  "Le futur toi te dit merci.",
];

export function Mascotte({ messages }: { messages: string[] }) {
  // Messages contextuels d'abord, puis les encouragements au clic.
  const pool = messages.length > 0 ? messages : ENCOURAGEMENTS;
  const [i, setI] = useState(0);
  const [saute, setSaute] = useState(false);
  const [ouvert, setOuvert] = useState(true);

  function taper() {
    setSaute(true);
    setTimeout(() => setSaute(false), 500);
    setOuvert(true);
    setI((n) => (n + 1) % Math.max(1, ENCOURAGEMENTS.length));
  }

  const message = ouvert ? (i === 0 ? pool[0] : ENCOURAGEMENTS[i % ENCOURAGEMENTS.length]) : null;

  // Rendu via un portail sur le body : le calque animé du contenu (`.apparition`)
  // crée un bloc contenant qui casserait un `position: fixed` à l'intérieur.
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="pointer-events-none fixed bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] left-4 z-40 flex items-end gap-2 lg:bottom-6 lg:left-6">
      <style>{`
        @keyframes mascotte-bob { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-5px)} }
        @keyframes mascotte-saut { 0%{transform:translateY(0)} 30%{transform:translateY(-14px)} 60%{transform:translateY(0)} 80%{transform:translateY(-5px)} 100%{transform:translateY(0)} }
        @keyframes mascotte-cli { 0%,90%,100%{transform:scaleY(1)} 95%{transform:scaleY(0.1)} }
        @media (prefers-reduced-motion: reduce){ .mascotte-anim,.mascotte-oeil{animation:none!important} }
      `}</style>

      <button
        type="button"
        onClick={taper}
        aria-label="Parler à la mascotte"
        className="pointer-events-auto relative shrink-0 transition-transform active:scale-95"
      >
        <span
          className="mascotte-anim block drop-shadow-lg"
          style={{ animation: saute ? "mascotte-saut 0.5s ease" : "mascotte-bob 3s ease-in-out infinite" }}
        >
          <svg width="60" height="60" viewBox="0 0 64 64" aria-hidden xmlns="http://www.w3.org/2000/svg">
            {/* Oreilles */}
            <path d="M14 20 L20 6 L30 16 Z" fill="#e0561d" />
            <path d="M50 20 L44 6 L34 16 Z" fill="#e0561d" />
            <path d="M17 18 L21 10 L27 16 Z" fill="#f8a072" />
            <path d="M47 18 L43 10 L37 16 Z" fill="#f8a072" />
            {/* Tête */}
            <circle cx="32" cy="34" r="22" fill="#f26522" />
            {/* Museau clair */}
            <path d="M32 24 C22 24 18 40 22 48 C26 55 38 55 42 48 C46 40 42 24 32 24 Z" fill="#fff3ec" />
            {/* Yeux (clignent) */}
            <g className="mascotte-oeil" style={{ transformOrigin: "center", transformBox: "fill-box", animation: "mascotte-cli 4s ease-in-out infinite" }}>
              <circle cx="24" cy="33" r="4.5" fill="#1a1200" />
              <circle cx="40" cy="33" r="4.5" fill="#1a1200" />
              <circle cx="25.4" cy="31.6" r="1.4" fill="#fff" />
              <circle cx="41.4" cy="31.6" r="1.4" fill="#fff" />
            </g>
            {/* Truffe + sourire */}
            <ellipse cx="32" cy="42" rx="2.6" ry="2" fill="#1a1200" />
            <path d="M27 46 Q32 50 37 46" stroke="#1a1200" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </svg>
        </span>
      </button>

      {message && (
        <div className="pointer-events-auto relative mb-3 max-w-[15rem] rounded-card border border-border-subtle bg-panneau-clair px-3 py-2 text-sm text-nuit-900 shadow-panneau">
          {message}
          <button
            type="button"
            onClick={() => setOuvert(false)}
            aria-label="Fermer"
            className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full border border-border-subtle bg-panneau text-xs text-nuit-500 hover:text-nuit-900"
          >
            ×
          </button>
          {/* Petite pointe de bulle vers la mascotte. */}
          <span className="absolute -left-1.5 bottom-3 size-3 rotate-45 border-b border-l border-border-subtle bg-panneau-clair" />
        </div>
      )}
    </div>,
    document.body,
  );
}
