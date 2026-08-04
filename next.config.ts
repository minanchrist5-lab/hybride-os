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
};

export default nextConfig;
