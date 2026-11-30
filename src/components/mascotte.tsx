"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { Send, X } from "lucide-react";
import { MODULES, type Module } from "@/lib/modules";
import { useEstClient } from "@/lib/client";
import { parlerALaMascotte, type MessageMascotte } from "./mascotte-actions";

/**
 * Mascotte interactive, présente partout dans l'application, à la Duolingo.
 *
 * Trois choses :
 *  - elle donne la directive de l'écran courant, puis des tips (bulle) ;
 *  - on peut la **déplacer** n'importe où (sa place est mémorisée) ;
 *  - on peut **discuter** avec elle : un petit coach qui connaît l'écran où
 *    l'on se trouve et ramène vers une action concrète.
 *
 * Le personnage est un SVG animé en CSS, rendu via un portail sur le body
 * pour rester fixe et au-dessus de tout, où qu'on l'ait posé.
 */

const ENCOURAGEMENTS = [
  "Astuce : ⌘K ouvre la palette pour aller partout en deux touches.",
  "La régularité bat l'intensité. Un petit pas chaque jour.",
  "Besoin d'aide ? Clique-moi pour qu'on en parle. 🦊",
  "Le futur toi te dira merci. 💪",
  "Une chose à la fois — c'est comme ça qu'on avance vite.",
  "Pense à mesurer ton temps dans « Mon temps » pour savoir ce qui prend le plus. ⏱️",
];

const CLE_POSITION = "hybride:mascotte:pos";

type Position = { x: number; y: number };

function moduleCourant(chemin: string): Module | undefined {
  return MODULES.filter(
    (x) => chemin === x.href || chemin.startsWith(`${x.href}/`),
  ).sort((a, b) => b.href.length - a.href.length)[0];
}

function tipsDuModule(m: Module | undefined): string[] {
  if (!m) return [];
  return [`${m.nom} — ${m.premierPas}`, m.role, `Surtout pour : ${m.pour}.`];
}

function lirePosition(): Position | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const v = localStorage.getItem(CLE_POSITION);
    if (!v) return null;
    const p = JSON.parse(v);
    if (typeof p?.x === "number" && typeof p?.y === "number") return p;
  } catch {
    // valeur illisible : on repart de la place par défaut.
  }
  return null;
}

function bornerDansEcran(p: Position, taille = 56, marge = 8): Position {
  const maxX = Math.max(marge, window.innerWidth - taille - marge);
  const maxY = Math.max(marge, window.innerHeight - taille - marge);
  return {
    x: Math.min(Math.max(marge, p.x), maxX),
    y: Math.min(Math.max(marge, p.y), maxY),
  };
}

export function Mascotte() {
  const chemin = usePathname();
  const estClient = useEstClient();
  const m = moduleCourant(chemin);

  const [pos, setPos] = useState<Position | null>(() => lirePosition());
  const [i, setI] = useState(0);
  const [saute, setSaute] = useState(false);
  const [bulleVisible, setBulleVisible] = useState(true);
  const [chatOuvert, setChatOuvert] = useState(false);

  // Conversation avec la mascotte.
  const [messages, setMessages] = useState<MessageMascotte[]>([]);
  const [saisie, setSaisie] = useState("");
  const [enAttente, setEnAttente] = useState(false);

  const conteneurRef = useRef<HTMLDivElement>(null);
  const listeRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    startX: number;
    startY: number;
    baseX: number;
    baseY: number;
    bouge: boolean;
  } | null>(null);

  const pool = [...tipsDuModule(m), ...ENCOURAGEMENTS];
  const message = bulleVisible && pool.length > 0 ? pool[i % pool.length] : null;

  // Rotation douce des tips tant qu'on ne discute pas.
  useEffect(() => {
    if (chatOuvert) return;
    const id = setInterval(() => setI((n) => n + 1), 11000);
    return () => clearInterval(id);
  }, [chatOuvert]);

  // La conversation défile vers le dernier message.
  useEffect(() => {
    listeRef.current?.scrollTo({ top: listeRef.current.scrollHeight });
  }, [messages, enAttente]);

  function onPointerDown(e: React.PointerEvent) {
    const rect = conteneurRef.current?.getBoundingClientRect();
    if (!rect) return;
    drag.current = {
      startX: e.clientX,
      startY: e.clientY,
      baseX: rect.left,
      baseY: rect.top,
      bouge: false,
    };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.bouge && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) d.bouge = true;
    if (d.bouge) setPos({ x: d.baseX + dx, y: d.baseY + dy });
  }

  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.bouge) {
      setPos((p) => {
        if (!p) return p;
        const borne = bornerDansEcran(p);
        try {
          localStorage.setItem(CLE_POSITION, JSON.stringify(borne));
        } catch {
          // pas de stockage : la place ne survivra pas au rechargement.
        }
        return borne;
      });
    } else {
      // Simple tape : on ouvre (ou ferme) la discussion.
      setSaute(true);
      setTimeout(() => setSaute(false), 500);
      setChatOuvert((v) => !v);
      setBulleVisible(false);
    }
  }

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    const texte = saisie.trim();
    if (!texte || enAttente) return;

    const suite: MessageMascotte[] = [...messages, { role: "user", contenu: texte }];
    setMessages(suite);
    setSaisie("");
    setEnAttente(true);
    try {
      const { reponse } = await parlerALaMascotte({
        historique: suite,
        contexte: { module: m?.nom, premierPas: m?.premierPas },
      });
      setMessages((prev) => [...prev, { role: "assistant", contenu: reponse }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          contenu: "Oups, je n'ai pas réussi à répondre. Réessaie dans un instant.",
        },
      ]);
    } finally {
      setEnAttente(false);
    }
  }

  // Rendu seulement après hydratation (le portail n'existe qu'au client),
  // pour ne pas créer d'écart entre le HTML serveur et client.
  if (!estClient) return null;

  const style = pos ? { left: pos.x, top: pos.y } : undefined;
  const classePos = pos
    ? ""
    // Mesuré : à « left-6 », la bulle (200 px de large) franchissait le bord
    // droit du rail (69 px) et recouvrait deux entrées de navigation. Elle
    // démarre maintenant après le rail. Sur mobile le rail est en bas, donc
    // la marge gauche d'origine convient.
    : "bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] left-4 lg:bottom-6 lg:left-[5.5rem]";

  return createPortal(
    <div
      ref={conteneurRef}
      style={style}
      className={`pointer-events-none fixed z-40 flex flex-col items-start gap-2 ${classePos}`}
    >
      <style>{`
        @keyframes mascotte-bob { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-5px)} }
        @keyframes mascotte-saut { 0%{transform:translateY(0)} 30%{transform:translateY(-14px)} 60%{transform:translateY(0)} 80%{transform:translateY(-5px)} 100%{transform:translateY(0)} }
        @keyframes mascotte-cli { 0%,90%,100%{transform:scaleY(1)} 95%{transform:scaleY(0.1)} }
        @media (prefers-reduced-motion: reduce){ .mascotte-anim,.mascotte-oeil{animation:none!important} }
      `}</style>

      {chatOuvert ? (
        <div
          className="pointer-events-auto flex w-[min(20rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-card border border-border-subtle bg-panneau-clair shadow-panneau"
          style={{ maxHeight: "min(26rem, 60vh)" }}
        >
          <div className="flex items-center justify-between border-b border-border-subtle px-3 py-2">
            <span className="flex items-center gap-2 text-sm font-medium text-nuit-900">
              <span aria-hidden>🦊</span> Renard
            </span>
            <button
              type="button"
              onClick={() => setChatOuvert(false)}
              aria-label="Fermer la discussion"
              className="flex size-6 items-center justify-center rounded-full text-nuit-500 hover:bg-surface-sunken hover:text-nuit-900"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>

          <div ref={listeRef} className="flex-1 space-y-2 overflow-y-auto px-3 py-3">
            {messages.length === 0 && (
              <p className="text-sm leading-relaxed text-nuit-600">
                Salut ! Je suis Renard, ton guide dans Hybride OS. Demande-moi
                comment faire quelque chose{m ? ` sur « ${m.nom} »` : ""}, ou par où
                commencer. 🦊
              </p>
            )}
            {messages.map((msg, k) => (
              <div
                key={k}
                className={
                  msg.role === "user" ? "flex justify-end" : "flex justify-start"
                }
              >
                <span
                  className={`max-w-[85%] whitespace-pre-wrap rounded-card px-3 py-2 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-action-plein text-white"
                      : "bg-panneau text-nuit-900"
                  }`}
                >
                  {msg.contenu}
                </span>
              </div>
            ))}
            {enAttente && (
              <div className="flex justify-start">
                <span className="rounded-card bg-panneau px-3 py-2 text-sm text-nuit-500">
                  Renard réfléchit…
                </span>
              </div>
            )}
          </div>

          <form
            onSubmit={envoyer}
            className="flex items-center gap-2 border-t border-border-subtle px-2 py-2"
          >
            <input
              value={saisie}
              onChange={(e) => setSaisie(e.target.value)}
              placeholder="Écris à Renard…"
              aria-label="Message à la mascotte"
              className="min-w-0 flex-1 rounded-control border border-border-subtle bg-panneau px-3 py-1.5 text-sm text-nuit-900 outline-none focus:border-action-500"
            />
            <button
              type="submit"
              disabled={enAttente || !saisie.trim()}
              aria-label="Envoyer"
              className="flex size-8 shrink-0 items-center justify-center rounded-control bg-action-plein text-white transition-opacity disabled:opacity-40"
            >
              <Send className="size-4" aria-hidden />
            </button>
          </form>
        </div>
      ) : (
        message && (
          <div className="pointer-events-auto relative max-w-[16rem] rounded-card border border-border-subtle bg-panneau-clair px-3 py-2 text-sm text-nuit-900 shadow-panneau">
            {message}
            <button
              type="button"
              onClick={() => setBulleVisible(false)}
              aria-label="Fermer le conseil"
              className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full border border-border-subtle bg-panneau text-xs text-nuit-500 transition-colors hover:text-nuit-900"
            >
              ×
            </button>
          </div>
        )
      )}

      <button
        type="button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        aria-label="Déplacer la mascotte, ou la toucher pour discuter"
        title="Glisse-moi pour me déplacer, touche-moi pour discuter"
        className="pointer-events-auto relative shrink-0 touch-none transition-transform active:scale-95"
        style={{ touchAction: "none", cursor: "grab" }}
      >
        <span
          className="mascotte-anim block drop-shadow-lg"
          style={{
            animation: saute
              ? "mascotte-saut 0.5s ease"
              : "mascotte-bob 3s ease-in-out infinite",
          }}
        >
          <svg width="56" height="56" viewBox="0 0 64 64" aria-hidden xmlns="http://www.w3.org/2000/svg">
            <path d="M14 20 L20 6 L30 16 Z" fill="#e0561d" />
            <path d="M50 20 L44 6 L34 16 Z" fill="#e0561d" />
            <path d="M17 18 L21 10 L27 16 Z" fill="#f8a072" />
            <path d="M47 18 L43 10 L37 16 Z" fill="#f8a072" />
            <circle cx="32" cy="34" r="22" fill="#f26522" />
            <path d="M32 24 C22 24 18 40 22 48 C26 55 38 55 42 48 C46 40 42 24 32 24 Z" fill="#fff3ec" />
            <g
              className="mascotte-oeil"
              style={{
                transformOrigin: "center",
                transformBox: "fill-box",
                animation: "mascotte-cli 4s ease-in-out infinite",
              }}
            >
              <circle cx="24" cy="33" r="4.5" fill="#1a1200" />
              <circle cx="40" cy="33" r="4.5" fill="#1a1200" />
              <circle cx="25.4" cy="31.6" r="1.4" fill="#fff" />
              <circle cx="41.4" cy="31.6" r="1.4" fill="#fff" />
            </g>
            <ellipse cx="32" cy="42" rx="2.6" ry="2" fill="#1a1200" />
            <path d="M27 46 Q32 50 37 46" stroke="#1a1200" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </svg>
        </span>
      </button>
    </div>,
    document.body,
  );
}
