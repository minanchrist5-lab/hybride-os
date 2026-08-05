import type { PermissionKey } from "@/lib/auth/permissions";

/**
 * Navigation principale.
 *
 * `phase` indique quand l'entrée devient réellement utilisable. Une entrée
 * non encore livrée est affichée mais non cliquable et porte son numéro de
 * phase : mieux vaut une feuille de route lisible qu'un bouton qui ne fait
 * rien ou une navigation qui change de forme à chaque livraison.
 */
export type EntreeNavigation = {
  libelle: string;
  href: string;
  icone: string;
  phase: 1 | 2 | 3 | 4;
  /**
   * Livrée avant sa phase : une entrée peut être ouverte plus tôt que la
   * feuille de route ne le prévoyait. Le numéro de phase reste affiché pour
   * ne pas réécrire l'histoire de la roadmap, mais l'entrée devient
   * cliquable. Absent : l'entrée suit sa phase.
   */
  disponible?: boolean;
  /** Permission minimale pour voir l'entrée. Absente = visible par tous. */
  permission?: PermissionKey;
};

export const NAVIGATION: EntreeNavigation[] = [
  { libelle: "Aujourd'hui", href: "/aujourdhui", icone: "Sun", phase: 1 },
  { libelle: "Mon espace", href: "/mon-espace", icone: "User", phase: 1 },
  { libelle: "Progress", href: "/progress", icone: "ListChecks", phase: 1 },
  { libelle: "Projets", href: "/projets", icone: "FolderKanban", phase: 1 },
  {
    libelle: "Brief Lab",
    href: "/brief-lab",
    icone: "FileSearch",
    phase: 2,
    disponible: true,
    permission: "brief.creer",
  },
  {
    libelle: "Brainstormings",
    href: "/brainstormings",
    icone: "Lightbulb",
    phase: 2,
    disponible: true,
    permission: "brainstorm.animer",
  },
  {
    libelle: "Recommandations",
    href: "/recommandations",
    icone: "Presentation",
    phase: 2,
    disponible: true,
    permission: "recommandation.creer",
  },
  { libelle: "Création", href: "/creation", icone: "Palette", phase: 1 },
  {
    libelle: "Calendriers",
    href: "/calendriers",
    icone: "CalendarDays",
    phase: 2,
    disponible: true,
    permission: "editorial.produire",
  },
  { libelle: "Production", href: "/production", icone: "Clapperboard", phase: 1 },
  {
    libelle: "Budgets et devis",
    href: "/budgets",
    icone: "Calculator",
    phase: 1,
    permission: "budget.creer",
  },
  { libelle: "Clients", href: "/clients", icone: "Building2", phase: 1 },
  { libelle: "Potins", href: "/potins", icone: "MessagesSquare", phase: 1 },
  {
    libelle: "Automatisations",
    href: "/automatisations",
    icone: "Workflow",
    phase: 1,
    permission: "automatisation.gerer",
  },
  {
    libelle: "Rapports",
    href: "/rapports",
    icone: "BarChart3",
    phase: 1,
    permission: "rapport.voir",
  },
  {
    libelle: "Administration",
    href: "/administration",
    icone: "Settings",
    phase: 1,
    permission: "admin.utilisateurs",
  },
  // Sans permission : comprendre comment l'outil s'utilise ne se restreint pas.
  { libelle: "Guide", href: "/guide", icone: "BookOpen", phase: 1 },
];
