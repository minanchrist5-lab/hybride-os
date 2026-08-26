"use client";

import { useEffect, useRef } from "react";
import { lireReglage } from "@/lib/reglages";

/**
 * Confettis discrets à 100 % de la jauge du jour. Auto-contenu (un canvas, pas
 * de librairie externe → compatible avec la politique de sécurité), tiré une
 * seule fois par jour, et seulement si l'utilisateur les a laissés activés et
 * n'a pas demandé moins d'animations.
 */
export function Confettis({ pret, cle }: { pret: boolean; cle: string }) {
  const fait = useRef(false);

  useEffect(() => {
    if (!pret || fait.current) return;
    if (!lireReglage("confettis")) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (localStorage.getItem("hybride:confettis:jour") === cle) return;
      localStorage.setItem("hybride:confettis:jour", cle);
    } catch {
      // Pas de stockage : on tirera peut-être deux fois, sans gravité.
    }
    fait.current = true;
    lancer();
  }, [pret, cle]);

  return null;
}

function lancer() {
  const canvas = document.createElement("canvas");
  canvas.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:100";
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }
  const dpr = window.devicePixelRatio || 1;
  const L = window.innerWidth;
  const H = window.innerHeight;
  canvas.width = L * dpr;
  canvas.height = H * dpr;
  ctx.scale(dpr, dpr);

  const teintes = ["#2f7dff", "#a78bfa", "#f26522", "#2dd4bf", "#fbbf24", "#f472b6"];
  const n = Math.min(160, Math.round(L / 6));
  const parts = Array.from({ length: n }, () => ({
    x: L / 2 + (Math.random() - 0.5) * L * 0.4,
    y: H * 0.28 + (Math.random() - 0.5) * 60,
    vx: (Math.random() - 0.5) * 9,
    vy: Math.random() * -11 - 4,
    r: 4 + Math.random() * 5,
    a: 1,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    c: teintes[Math.floor(Math.random() * teintes.length)],
  }));

  const debut = performance.now();
  function image(t: number) {
    const dt = t - debut;
    ctx!.clearRect(0, 0, L, H);
    for (const p of parts) {
      p.vy += 0.28; // gravité
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.a = Math.max(0, 1 - dt / 1600);
      ctx!.save();
      ctx!.globalAlpha = p.a;
      ctx!.translate(p.x, p.y);
      ctx!.rotate(p.rot);
      ctx!.fillStyle = p.c;
      ctx!.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 0.6);
      ctx!.restore();
    }
    if (dt < 1700) requestAnimationFrame(image);
    else canvas.remove();
  }
  requestAnimationFrame(image);
}
