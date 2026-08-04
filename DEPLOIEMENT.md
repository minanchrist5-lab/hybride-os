# Mise en ligne

Projet Vercel : **kiki-a655/hybride-os**

## État

| Élément | Statut |
|---|---|
| Build de production | ✅ passe |
| Projet Vercel créé et rattaché | ✅ |
| `AUTH_SECRET` (production, préproduction, développement) | ✅ |
| Migrations automatiques à chaque déploiement | ✅ (`build` = `prisma migrate deploy && next build`) |
| Base de données de production | ✅ **Neon, provisionnée et rattachée** |
| Déploiement en production | ✅ <https://hybride-os.vercel.app> |

## Déployer une nouvelle version

```bash
cd ~/hybride-os && npx vercel deploy --prod
```

Le déploiement applique les migrations puis construit l'application.

> **Note réseau.** Depuis certains environnements, l'upload direct échoue
> (endpoint injoignable). Le contournement fiable passe par une archive :
>
> ```bash
> npx vercel deploy --prod --archive=tgz
> ```

## La base de production est vide

Les migrations créent le schéma, mais **aucune donnée n'est semée** par le
build : à froid, il n'y a ni organisation, ni rôles, ni comptes — donc
personne ne peut se connecter. Il faut amorcer une fois, au choix :

- **Amorçage minimal** : créer l'organisation et les rôles système, puis
  les vrais comptes via `npm run creer-comptes` (mots de passe forts,
  affichés une seule fois).
- **Jeu de démonstration** (agence fictive + 7 comptes de test) — pratique
  pour montrer l'application, à retirer ensuite.
Pour charger les données de démonstration en ligne :

```bash
npx vercel env pull .env.production.local
DATABASE_URL="$(grep DATABASE_URL .env.production.local | cut -d= -f2- | tr -d '"')" npm run db:seed
```

## ⚠️ Avant d'ouvrir l'adresse à d'autres personnes

Le jeu de démonstration crée sept comptes qui partagent le mot de passe
`hybride2026`. Sur une URL publique, toute personne qui la découvre entre
dans l'application.

Deux protections, à choisir :

- **Protection Vercel** (recommandée pour une préproduction) : activer
  *Vercel Authentication* dans Settings → Deployment Protection. Seuls les
  membres de l'équipe Vercel accèdent au site.
- **Ne pas charger le jeu de démonstration en production** et créer les
  vrais comptes avec des mots de passe individuels.

Le site est en production sur une URL publique : tant que l'une des deux
protections n'est pas en place, **n'y chargez pas le jeu de démonstration**.

## Variables d'environnement

| Variable | Statut | Quand |
|---|---|---|
| `DATABASE_URL` | ✅ (Neon, injectée par l'intégration) | fait |
| `AUTH_SECRET` | ✅ | fait |
| `AUTH_URL` | ✅ | fait |
| `AUTH_MICROSOFT_ENTRA_ID_*` | en attente de l'App Registration Azure AD | phase 3 |
| `ANTHROPIC_API_KEY` | Brief Lab, recommandations, assistant | phase 2 |
