import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdfkit lit ses métriques de police (.afm) depuis son propre dossier, à
  // l'exécution. Une fois empaqueté par Turbopack, le chemin est réécrit et
  // le fichier devient introuvable. Le laisser en dépendance externe le fait
  // résoudre depuis node_modules, où ses données sont intactes.
  serverExternalPackages: ["pdfkit"],
  experimental: {
    // Brief Lab accepte l'import d'un PDF de brief : la valeur par défaut
    // (1 Mo) pour les server actions est trop juste.
    serverActions: { bodySizeLimit: "12mb" },
  },
  // En-têtes de sécurité appliqués à toutes les réponses. Défense en
  // profondeur : l'autorisation reste faite côté serveur, ceci limite en plus
  // le clickjacking, le sniffing de type MIME, les fuites de referrer et
  // force HTTPS. Pas de CSP stricte ici : mal réglée, elle casserait l'app
  // (styles et scripts inline de Next) — à ajouter plus tard avec un nonce.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
          },
          { key: "X-DNS-Prefetch-Control", value: "off" },
        ],
      },
    ];
  },
};

export default nextConfig;
