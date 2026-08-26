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
  /**
   * Lien vers une application externe : ouvert dans un nouvel onglet, jamais
   * traité comme une route interne (ni préchargé, ni marqué actif).
   */
  externe?: boolean;
  /** Permission minimale pour voir l'entrée. Absente = visible par tous. */
  permission?: PermissionKey;
  /**
   * Famille métier, qui donne sa teinte à l'entrée. Elle regroupe ce qui se
   * fait ensemble : on passe du brief à la reco sans changer de domaine, mais
   * on change en allant vers la production.
   */
  domaine?:
    | "suivi"
    | "strategie"
    | "creation"
    | "editorial"
    | "gestion"
    | "systeme";
};

export const NAVIGATION: EntreeNavigation[] = [
  { libelle: "Aujourd'hui", href: "/aujourdhui", icone: "Sun", phase: 1,
    domaine: "suivi",
  },
  { libelle: "Mon espace", href: "/mon-espace", icone: "User", phase: 1,
    domaine: "suivi",
  },
  { libelle: "Mon temps", href: "/mon-temps", icone: "Timer", phase: 1,
    domaine: "suivi",
  },
  { libelle: "Progress", href: "/progress", icone: "ListChecks", phase: 1,
    domaine: "suivi",
  },
  { libelle: "Projets", href: "/projets", icone: "FolderKanban", phase: 1,
    domaine: "suivi",
  },
  {
    libelle: "Brief Lab",
    href: "/brief-lab",
    icone: "FileSearch",
    phase: 2,
    disponible: true,
    permission: "brief.creer",
    domaine: "strategie",
  },
  {
    libelle: "Brainstormings",
    href: "/brainstormings",
    icone: "Lightbulb",
    phase: 2,
    disponible: true,
    permission: "brainstorm.animer",
    domaine: "strategie",
  },
  {
    libelle: "Recommandations",
    href: "/recommandations",
    icone: "Presentation",
    phase: 2,
    disponible: true,
    permission: "recommandation.creer",
    domaine: "strategie",
  },
  { libelle: "Création", href: "/creation", icone: "Palette", phase: 1,
    domaine: "creation",
  },
  {
    libelle: "Calendriers",
    href: "/calendriers",
    icone: "CalendarDays",
    phase: 2,
    disponible: true,
    permission: "editorial.produire",
    domaine: "editorial",
  },
  {
    libelle: "Agent IA",
    href: "/agent-ia",
    icone: "Bot",
    phase: 2,
    disponible: true,
    permission: "editorial.produire",
    domaine: "editorial",
  },
  {
    libelle: "Inspirations",
    href: "/inspirations",
    icone: "Lightbulb",
    phase: 2,
    disponible: true,
    permission: "editorial.produire",
    domaine: "editorial",
  },
  { libelle: "Production", href: "/production", icone: "Clapperboard", phase: 1,
    domaine: "creation",
  },
  {
    libelle: "Budgets et devis",
    href: "/budgets",
    icone: "Calculator",
    phase: 1,
    permission: "budget.creer",
    domaine: "gestion",
  },
  { libelle: "Clients", href: "/clients", icone: "Building2", phase: 1,
    domaine: "gestion",
  },
  { libelle: "Gbairai", href: "https://gbairai-five.vercel.app", icone: "MessagesSquare", phase: 1,
    externe: true,
    domaine: "systeme",
  },
  {
    libelle: "Automatisations",
    href: "/automatisations",
    icone: "Workflow",
    phase: 1,
    permission: "automatisation.gerer",
    domaine: "systeme",
  },
  {
    libelle: "Rapports",
    href: "/rapports",
    icone: "BarChart3",
    phase: 1,
    permission: "rapport.voir",
    domaine: "gestion",
  },
  {
    libelle: "Administration",
    href: "/administration",
    icone: "Settings",
    phase: 1,
    permission: "admin.utilisateurs",
    domaine: "systeme",
  },
  // Sans permission : comprendre comment l'outil s'utilise ne se restreint pas.
  { libelle: "Guide", href: "/guide", icone: "BookOpen", phase: 1,
    domaine: "systeme",
  },
];
