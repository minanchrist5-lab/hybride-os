/**
 * Avatars proposés à l'inscription.
 *
 * Des emoji plutôt que des fichiers : rien à téléverser ni à héberger, un
 * rendu identique partout, et un choix qui personnalise sans formalité. La
 * valeur retenue est stockée telle quelle dans `User.image`, et validée
 * contre cette liste — on n'écrit jamais un emoji arbitraire venu du client.
 */
export const AVATARS = [
  "🦊", "🦁", "🐯", "🐼", "🦉", "🦅",
  "🐬", "🦋", "🌟", "🔥", "⚡", "🎨",
  "🎬", "🎯", "🚀", "💡", "🌊", "🍀",
] as const;

export function estAvatarValide(valeur: string): boolean {
  return (AVATARS as readonly string[]).includes(valeur);
}
