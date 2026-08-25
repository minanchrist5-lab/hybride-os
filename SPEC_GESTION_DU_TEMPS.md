# Cahier des charges — Module « Mon temps » (gestion du temps & routines)

Spécification adaptée à **Hybride OS** (Next.js 16, Prisma 7, verre sombre/clair,
serveur d'actions). Base technique inspirée du tracker *Grit*, retaillée pour
notre plateforme : chaque membre pilote ses activités comme des **to-do
millimétrés**, mesure le temps réellement passé, et reçoit un **rapport
d'activité hebdomadaire** qui dit combien de temps prennent les tâches et ce
qu'il faut optimiser.

---

## 1. Besoin & principe

- **Le matin, je pose ma journée en blocs.** « Cette heure : brief Solibra.
  Deux heures : montage. » Chaque activité est une carte avec une durée cible.
- **Je mesure le réel.** Un minuteur enregistre le temps effectivement passé,
  pas seulement une case cochée.
- **La semaine se lit d'un coup.** Vendredi, un rapport montre le temps par
  activité et par catégorie, le réalisé face à la cible, et pointe ce qui
  déborde — donc ce qu'il faut optimiser.
- **C'est personnel.** Chaque personne voit et gère ses propres activités ;
  aucune permission spéciale. La direction ne surveille pas — l'outil aide
  chacun à se piloter.

Positionnement : nouveau module **« Mon temps »** dans la navigation (domaine
`suivi`), à côté de « Mon espace ». Il complète Progress (les tâches
d'agence) par une couche personnelle de routines et de mesure du temps.

---

## 2. Modèle de données (Prisma)

Trois tables, transposées du schéma SQL de Grit vers notre convention (cuid,
`organizationId`, rattachement `userId`). Nouveau fichier
`prisma/schema/routine.prisma`.

```prisma
enum TypeActivite {
  COCHE      // simple validation (fait / pas fait)
  MINUTEUR   // mesurée au temps passé
}

enum FrequenceActivite {
  QUOTIDIEN
  JOURS_CHOISIS
}

/// Catégorie personnelle d'activités (« Deep work », « Sport », « Admin »…).
model RoutineCategorie {
  id             String   @id @default(cuid())
  organizationId String
  userId         String
  nom            String
  couleur        String              // HEX, identité visuelle
  icone          String?             // nom d'icône lucide (ex. "Dumbbell")
  position       Int      @default(0)
  createdAt      DateTime @default(now())

  user       User              @relation(fields: [userId], references: [id], onDelete: Cascade)
  activites  RoutineActivite[]

  @@index([userId, position])
  @@map("routine_categories")
}

/// Une activité récurrente à suivre.
model RoutineActivite {
  id             String            @id @default(cuid())
  organizationId String
  userId         String
  categorieId    String?
  titre          String
  description    String?
  type           TypeActivite      @default(COCHE)
  /// Cible en secondes (type MINUTEUR) ou 0.
  cibleSecondes  Int               @default(0)
  frequence      FrequenceActivite @default(QUOTIDIEN)
  /// Jours actifs si JOURS_CHOISIS : "1,3,5" (lun, mer, ven ; 1 = lundi).
  jours          String?
  position       Int               @default(0)
  archivee       Boolean           @default(false)
  createdAt      DateTime          @default(now())

  categorie RoutineCategorie? @relation(fields: [categorieId], references: [id], onDelete: SetNull)
  user      User              @relation(fields: [userId], references: [id], onDelete: Cascade)
  journaux  RoutineJournal[]

  @@index([userId, archivee])
  @@map("routine_activites")
}

/// Validation d'une activité pour une date métier donnée.
model RoutineJournal {
  id         String   @id @default(cuid())
  activiteId String
  /// Date métier stricte 'AAAA-MM-JJ' (voir heure de bascule).
  date       String
  /// 1 pour COCHE ; nombre de secondes réalisées pour MINUTEUR.
  realise    Int      @default(1)
  updatedAt  DateTime @updatedAt

  activite RoutineActivite @relation(fields: [activiteId], references: [id], onDelete: Cascade)

  @@unique([activiteId, date])
  @@index([activiteId, date])
  @@map("routine_journaux")
}
```

Relations à ajouter côté `User` : `routineCategories`, `routineActivites`.
Migration : `npx prisma migrate dev --name routines`.

---

## 3. Logique métier

Fonctions pures dans `src/lib/routine.ts` (vérifiables sans base), transposées
des algorithmes Grit et complétées par les agrégats du rapport hebdomadaire.

### 3.1 Date métier (heure de bascule)

La journée ne s'arrête pas à minuit : valider à 1 h 30 compte pour la veille.

```ts
import { subDays, format } from "date-fns";

const HEURE_BASCULE = 3; // 03:00 ; à rendre réglable par utilisateur (§7)

export function dateMetier(maintenant = new Date()): string {
  const base =
    maintenant.getHours() < HEURE_BASCULE ? subDays(maintenant, 1) : maintenant;
  return format(base, "yyyy-MM-dd");
}
```

### 3.2 Séries (streaks) et grille de contribution

Reprendre `calculateStreaks` (série en cours + record) et
`generateContributionGrid` (365 jours) du fichier Grit, en français
(`calculerSeries`, `grilleContribution`), alimentées par les dates de
`RoutineJournal` d'une activité.

### 3.3 Agrégats du rapport hebdomadaire (le cœur du besoin)

```ts
export type LigneRapport = {
  activiteId: string;
  titre: string;
  categorie: string | null;
  cibleSecondes: number;    // cible × jours prévus dans la semaine
  realiseSecondes: number;  // somme des journaux de la semaine
  ecartSecondes: number;    // realise - cible (négatif = sous la cible)
  joursTenus: number;       // nb de jours validés / jours prévus
};

/**
 * Bilan d'une semaine (lundi→dimanche en date métier) : temps réalisé par
 * activité, comparé à la cible, plus les écarts qui désignent ce qu'il faut
 * optimiser. Fonction pure : on lui passe les activités et leurs journaux.
 */
export function rapportHebdomadaire(
  activites: ActiviteAvecJournaux[],
  debutSemaine: string,
): {
  lignes: LigneRapport[];
  totalRealiseSecondes: number;
  parCategorie: { categorie: string; realiseSecondes: number; part: number }[];
  aOptimiser: LigneRapport[]; // plus gros dépassements de cible, triés
};
```

Règles :
- **Réalisé** = somme des `realise` (secondes) des journaux de la semaine.
- **Cible de la semaine** = `cibleSecondes` × nombre de jours où l'activité
  était prévue (QUOTIDIEN = 7, JOURS_CHOISIS = jours listés).
- **À optimiser** = activités dont le réalisé dépasse nettement la cible
  (temps qui fuit) ou dont la cible n'est jamais tenue (à replanifier).
- **Répartition par catégorie** = part de chaque catégorie dans le temps
  total, pour voir où part la semaine.

---

## 4. Le minuteur

- **Démarrage / pause / reprise** sur une activité de type MINUTEUR ; à
  l'arrêt, les secondes s'ajoutent au `RoutineJournal` du jour (date métier).
- **Persistance sans thread bloquant** : on ne fait pas tourner un
  `setInterval` fragile. On stocke l'instant de démarrage (timestamp) ; le
  temps écoulé se calcule par différence, si bien qu'un changement d'onglet ou
  un rechargement ne fausse rien. L'état du minuteur en cours vit dans
  `localStorage` (par personne, par navigateur).
- **Mini-lecteur flottant** : un panneau compact, toujours visible dans l'app,
  qui montre l'activité en cours et le temps qui tourne pendant qu'on travaille
  ailleurs dans Hybride OS (repris du « floating widget » de Grit, version web).
- **Écriture différée** : on enregistre à la pause / à l'arrêt, pas à chaque
  seconde, pour ne pas marteler le serveur.

---

## 5. Écrans

### 5.1 « Mon temps » — la journée

- **En-tête** : salutation, date, **jauge du jour** (activités validées /
  prévues) et **temps mesuré aujourd'hui**.
- **Colonnes par catégorie** (verre sombre/clair, teinte de la catégorie),
  chacune listant ses **cartes d'activité** :
  - *Non validée* : fond adouci, liseré de la couleur de catégorie, case à
    cocher (COCHE) ou bouton « Démarrer » (MINUTEUR) avec la cible affichée.
  - *Validée* : la carte se remplit de la couleur de catégorie (effet « glow »),
    texte en contraste ; pour un minuteur, affiche réalisé / cible.
  - *Micro-interaction* : survol léger (`scale`, luminosité), transition douce.
- **Mini-lecteur** du minuteur en cours, détachable.

### 5.2 Détail d'une activité

Série en cours + record, **grille de contribution 365 jours** (style GitHub,
aux teintes de la catégorie), historique et réglages (cible, fréquence,
archivage).

### 5.3 Rapport d'activité hebdomadaire

- Sélecteur de semaine.
- **Temps total mesuré** + **répartition par catégorie** (barres).
- **Tableau** : activité · réalisé · cible · écart · jours tenus.
- **« À optimiser »** : les activités qui débordent le plus de leur cible, et
  celles jamais tenues — la liste des chantiers de la semaine suivante.
- Export possible (réutiliser le générateur PDF déjà présent).

---

## 6. UI / UX (aligné Hybride OS)

- **Thème** : réutiliser le système de couleurs commuté sombre/clair déjà en
  place (jetons `verre`, `surface`, `nuit-*`, teintes de domaine). Ne pas
  réintroduire un fond en dur : les cartes d'activité empruntent la couleur de
  leur catégorie sur les jetons existants.
- **Cartes & avatars** : réemployer les composants `Card`, `Badge`, `Avatar`
  et la grammaire kanban déjà livrée.
- **Réduction de friction** : raccourcis clavier — `Espace` coche l'activité
  sélectionnée, `↑/↓` navigue, `Entrée` démarre/pause le minuteur.
- **Gratification** : confettis discrets à 100 % de la jauge du jour
  (`canvas-confetti`, à charger en dynamique côté client) et petit « pop »
  optionnel à la validation, désactivable dans les réglages.

---

## 7. Réglages (par utilisateur)

- **Heure de bascule** de journée (défaut 03:00).
- **Sons / confettis** activés ou non.
- **Thème** (déjà en place, sombre/clair).
- Ces préférences peuvent réutiliser le modèle de préférences existant plutôt
  qu'une nouvelle table.

---

## 8. Intégrations Hybride OS

- **Navigation** : entrée « Mon temps » (domaine `suivi`), sans permission
  particulière (données personnelles).
- **To-do quotidien 7 h** : le cron existant peut inclure un rappel « posez
  votre journée » et, le vendredi, « votre rapport d'activité est prêt ».
- **Lien avec Progress** : une tâche d'agence peut, en option, démarrer un
  minuteur de routine, pour mesurer le temps réel d'une tâche projet — la
  passerelle vers « combien de temps prend cette tâche ».
- **Rapports direction** : agrégats strictement personnels ; aucun accès
  croisé sans décision explicite (respect de la logique de portée actuelle).

---

## 9. Découpage de livraison

1. **Socle** : modèle Prisma + migration, `lib/routine.ts` (date métier,
   séries, grille), écran « Mon temps » avec cartes COCHE et validation du
   jour. Entrée de navigation.
2. **Minuteur** : type MINUTEUR, enregistrement du temps, mini-lecteur flottant,
   persistance par timestamp.
3. **Historique** : détail d'activité + grille de contribution + séries.
4. **Rapport hebdomadaire** : agrégats, répartition par catégorie, « à
   optimiser », export PDF.
5. **Finitions** : raccourcis clavier, confettis/son, heure de bascule réglable.

Chaque phase est livrable et vérifiable seule.
