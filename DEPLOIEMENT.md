# Mise en ligne

Projet Vercel : **kiki-a655/hybride-os**

## État

| Élément | Statut |
|---|---|
| Build de production | ✅ passe (4,8 s) |
| Projet Vercel créé et rattaché | ✅ |
| `AUTH_SECRET` (production, préproduction, développement) | ✅ |
| Migrations automatiques à chaque déploiement | ✅ (`build` = `prisma migrate deploy && next build`) |
| Base de données de production | ❌ **à provisionner** |

## L'étape qui reste — la base de données

Il faut une base PostgreSQL de production. Je ne peux pas la créer :
provisionner une ressource sur la place de marché suppose d'accepter des
conditions d'utilisation et engage éventuellement une facturation. C'est
votre décision, pas la mienne.

**Chemin recommandé (2 minutes, la variable est injectée automatiquement) :**

1. Ouvrir <https://vercel.com/kiki-a655/hybride-os/stores>
2. *Create Database* → **Neon** → offre gratuite
3. Confirmer le rattachement au projet `hybride-os`

Vercel injecte alors `DATABASE_URL` dans le projet. Je n'ai jamais à voir
le mot de passe.

**Chemin alternatif** si vous préférez un compte Neon séparé : créer le
projet sur <https://neon.tech>, puis, sans me communiquer la chaîne de
connexion :

```bash
cd ~/hybride-os && npx vercel env add DATABASE_URL production
```

La commande vous demande la valeur ; elle n'apparaît pas dans notre
conversation.

## Ensuite

```bash
cd ~/hybride-os && npx vercel deploy --prod
```

Le déploiement applique les migrations puis construit l'application.

Pour charger les données de démonstration en ligne (facultatif) :

```bash
npx vercel env pull .env.production.local
DATABASE_URL="$(grep DATABASE_URL .env.production.local | cut -d= -f2- | tr -d '"')" npm run db:seed
```

## ⚠️ Avant d'ouvrir l'adresse à d'autres personnes

Les sept comptes de démonstration partagent le mot de passe
`hybride2026`. Sur une URL publique, toute personne qui la découvre entre
dans l'application.

Deux protections, à choisir :

- **Protection Vercel** (recommandée pour une préproduction) : activer
  *Vercel Authentication* dans Settings → Deployment Protection. Seuls les
  membres de l'équipe Vercel accèdent au site.
- **Ne pas charger le jeu de démonstration en production** et créer les
  vrais comptes avec des mots de passe individuels.

Tant que l'un des deux n'est pas fait, déployer en préproduction
(`npx vercel deploy` sans `--prod`) plutôt qu'en production.

## Variables d'environnement

| Variable | Statut | Quand |
|---|---|---|
| `DATABASE_URL` | à créer | maintenant |
| `AUTH_SECRET` | ✅ | fait |
| `AUTH_URL` | à créer après le premier déploiement (l'URL définitive) | maintenant |
| `AUTH_MICROSOFT_ENTRA_ID_*` | en attente de l'App Registration Azure AD | phase 3 |
| `ANTHROPIC_API_KEY` | Brief Lab, recommandations, assistant | phase 2 |
