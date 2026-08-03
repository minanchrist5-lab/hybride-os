import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";

/**
 * Authentification.
 *
 * Deux fournisseurs :
 *  - Microsoft Entra ID : c'est le chemin normal. Même identité que
 *    Outlook et SharePoint, et c'est lui qui portera les jetons Graph
 *    en phase 3.
 *  - Email / mot de passe : filet de sécurité tant que l'App Registration
 *    Azure AD n'a pas reçu le consentement administrateur, et pour les
 *    profils sans compte Microsoft.
 *
 * Stratégie JWT : imposée dès lors qu'un fournisseur « credentials » est
 * présent. L'adaptateur Prisma reste branché pour lier les comptes Entra.
 */

const identifiants = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const entraConfigure = Boolean(
  process.env.AUTH_MICROSOFT_ENTRA_ID_ID &&
    process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
);

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  pages: {
    signIn: "/connexion",
    error: "/connexion",
  },
  providers: [
    ...(entraConfigure
      ? [
          MicrosoftEntraID({
            clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID!,
            clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET!,
            issuer: `https://login.microsoftonline.com/${process.env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID}/v2.0`,
            authorization: {
              params: {
                // Scopes Graph nécessaires en phase 3. `offline_access`
                // est indispensable pour obtenir un jeton de rafraîchissement.
                scope:
                  "openid profile email offline_access User.Read Mail.ReadWrite Mail.Send Calendars.ReadWrite Sites.ReadWrite.All",
              },
            },
          }),
        ]
      : []),
    Credentials({
      name: "Email et mot de passe",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(brut) {
        const parsed = identifiants.safeParse(brut);
        if (!parsed.success) return null;

        const utilisateur = await prisma.user.findUnique({
          where: { email: parsed.data.email.toLowerCase() },
          select: {
            id: true,
            email: true,
            name: true,
            image: true,
            passwordHash: true,
            status: true,
          },
        });

        // Message d'erreur identique dans tous les cas : ne pas révéler
        // quels emails existent.
        if (!utilisateur?.passwordHash) return null;
        if (utilisateur.status === "SUSPENDU") return null;

        const valide = await bcrypt.compare(
          parsed.data.password,
          utilisateur.passwordHash,
        );
        if (!valide) return null;

        return {
          id: utilisateur.id,
          email: utilisateur.email,
          name: utilisateur.name,
          image: utilisateur.image,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    async session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
  events: {
    async signIn({ user }) {
      if (!user.id) return;
      await prisma.user.update({
        where: { id: user.id },
        data: { lastSeenAt: new Date() },
      });
    },
  },
});
