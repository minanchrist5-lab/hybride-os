"use client";

import { useEffect } from "react";

/**
 * Dernier filet : une erreur survenue dans la mise en page racine elle-même.
 *
 * À ce niveau, la feuille de styles de l'application n'est pas garantie —
 * on écrit donc des styles en ligne, sobres et lisibles quel que soit le
 * thème du navigateur, et on rend notre propre <html>/<body> comme Next
 * l'exige ici.
 */
export default function ErreurGlobale({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Erreur globale", error);
  }, [error]);

  return (
    <html lang="fr">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily:
            "system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif",
          background: "#0b0f1a",
          color: "#e8ecf4",
          padding: "24px",
        }}
      >
        <div style={{ maxWidth: "28rem", textAlign: "center" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>
            Hybride OS est momentanément indisponible
          </h1>
          <p style={{ marginTop: "0.75rem", lineHeight: 1.6, color: "#aab3c5" }}>
            Une erreur inattendue empêche l&apos;affichage. Réessayez dans un
            instant.
          </p>
          {error.digest && (
            <p style={{ marginTop: "0.5rem", fontSize: "0.8rem", color: "#7c869b" }}>
              Référence : {error.digest}
            </p>
          )}
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: "1.5rem",
              border: "none",
              borderRadius: "0.6rem",
              padding: "0.6rem 1.1rem",
              fontSize: "0.9rem",
              fontWeight: 500,
              color: "#fff",
              background: "#2f7dff",
              cursor: "pointer",
            }}
          >
            Réessayer
          </button>
        </div>
      </body>
    </html>
  );
}
