import { actions, useGameStore } from '../state/store';
import { formatPesoShort } from '../types/money';

export function InventoryPanel(): JSX.Element {
  const needs = useGameStore((s) => s.needs);
  const inventory = useGameStore((s) => s.inventory);
  const sim = useGameStore((s) => s.sim);
  const { items } = useGameStore((s) => s.data);
  const n = needs.get();
  const held = items.filter((i) => inventory.count(i.id) > 0);

  return (
    <section className="rounded-lg bg-[#efdbab] p-3" aria-label="Needs and inventory">
      <h2 className="mb-2 text-sm font-semibold">Needs</h2>
      <div className="mb-3 grid grid-cols-3 gap-1 text-xs">
        <Meter label="Hunger" value={n.hunger} invert />
        <Meter label="Energy" value={n.energy} />
        <Meter label="Mood" value={n.mood} />
      </div>
      <h2 className="mb-2 text-sm font-semibold">Inventory</h2>
      {held.length === 0 ? (
        <p className="text-xs text-[#8a6a45]">Empty. Buy food at the sari-sari store or bakery.</p>
      ) : (
        <ul className="space-y-1.5 text-xs">
          {held.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-2">
              <span>
                {item.name}
                <span className="ml-1.5 text-[#6b4226]">×{inventory.count(item.id)}</span>
                <span className="ml-1.5 text-[#8a6a45]">
                  {formatPesoShort(sim.priceOf(item.id))}
                </span>
              </span>
              <button
                className="rounded bg-[#e6d2a6] px-2 py-0.5 text-xs hover:bg-[#dcc694]"
                onClick={() => actions.run((s) => s.consumeItem(item.id), 'click')}
              >
                {item.category === 'food' ? 'Eat' : 'Use'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Meter({ label, value, invert = false }: { label: string; value: number; invert?: boolean }): JSX.Element {
  const pct = `${Math.max(0, Math.min(100, value))}%`;
  return (
    <div>
      <div className="mb-1 flex justify-between">
        <span>{label}</span>
        <span>{Math.round(value)}</span>
      </div>
      <div className="h-1.5 rounded bg-[#e6d2a6]">
        <div className={`h-1.5 rounded ${invert ? 'bg-rose-400' : 'bg-emerald-400'}`} style={{ width: pct }} />
      </div>
    </div>
  );
}
