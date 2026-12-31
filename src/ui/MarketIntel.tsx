import { useGameStore } from '../state/store';
import { formatPesoShort } from '../types/money';

// §9.7: "Every price change has a logged cause shown in the market info panel."
export function MarketIntel(): JSX.Element {
  const { priceEngine, sim, data } = useGameStore.getState();
  const changes = priceEngine.changes().slice(0, 6);
  const activeEffects = sim
    .activeEvents()
    .map((e) => data.events.find((def) => def.id === e.id))
    .filter((def) => def && def.priceMultiplier !== undefined && def.priceMultiplier !== 1);

  return (
    <section className="mt-4 rounded-lg bg-white/5 p-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-white/60">
        📈 Market intel
      </h3>

      {activeEffects.map((def) => (
        <p key={def!.id} className="mt-1.5 text-xs text-amber-200">
          {def!.name}: {def!.targetCategory} prices ×{def!.priceMultiplier} right now
        </p>
      ))}

      {changes.length === 0 ? (
        <p className="mt-1.5 text-xs text-white/50">
          Quiet week at the palengke — prices shift every 7th day.
        </p>
      ) : (
        <ul className="mt-2 space-y-1">
          {changes.map((c, i) => {
            const up = c.to > c.from;
            const name = data.items.find((it) => it.id === c.itemId)?.name ?? c.itemId;
            return (
              <li key={`${c.itemId}-${c.day}-${i}`} className="flex justify-between gap-2 text-xs">
                <span className="truncate text-white/70">{name}</span>
                <span className={up ? 'text-rose-300' : 'text-emerald-300'}>
                  {formatPesoShort(c.from)} → {formatPesoShort(c.to)}
                  <span className="ml-1.5 text-white/40">
                    D{c.day} · {c.cause}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
