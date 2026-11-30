/**
 * Bande des sept jours de la semaine, façon tracker de référence : chaque jour
 * porte un anneau de progression (part d'activités tenues ce jour-là) et le
 * jour courant est mis en avant. Composant serveur : pur affichage.
 */
export type JourBande = {
  date: string;
  label: string;
  numero: number;
  ratio: number; // 0..1
  estAujourdhui: boolean;
  futur: boolean;
};

export function BandeSemaine({ jours }: { jours: JourBande[] }) {
  return (
    <div className="mb-6 flex items-stretch justify-between gap-1">
      {jours.map((j) => {
        const deg = Math.round(j.ratio * 360);
        return (
          <div key={j.date} className="flex flex-1 flex-col items-center gap-1.5">
            <span
              className={`text-[11px] ${
                j.estAujourdhui ? "font-semibold text-nuit-900" : "text-nuit-500"
              }`}
            >
              {j.label}
            </span>
            <span
              className="relative flex size-9 items-center justify-center rounded-full"
              style={{
                background:
                  j.ratio > 0
                    ? `conic-gradient(var(--color-action-500) ${deg}deg, var(--color-surface-sunken) 0deg)`
                    : "var(--color-surface-sunken)",
              }}
            >
              <span
                className={`flex size-7 items-center justify-center rounded-full text-xs tabular-nums ${
                  j.estAujourdhui
                    ? "bg-action-plein font-semibold text-white"
                    : j.futur
                      ? "bg-panneau text-nuit-400"
                      : "bg-panneau text-nuit-700"
                }`}
              >
                {j.numero}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
