import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Hybride OS — Agence X",
  description:
    "Le système d'exploitation de l'agence : du brief reçu au livrable archivé.",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Le thème est lu côté serveur depuis le cookie : la bonne palette est
  // rendue dès le premier octet, sans clignotement au chargement.
  const theme = (await cookies()).get("theme")?.value === "light"
    ? "light"
    : "dark";

  return (
    <html
      lang="fr"
      data-theme={theme}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
