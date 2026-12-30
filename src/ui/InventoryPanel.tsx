import type { Inventory } from '../core/inventory/inventory';
import type { Needs } from '../core/needs/needs';

const CATALOG: { id: string; name: string }[] = [
  { id: 'item_pandesal', name: 'Pandesal' },
  { id: 'item_silog', name: 'Silog' },
  { id: 'item_coffee', name: 'Coffee' },
];

export function InventoryPanel({ inventory, needs }: { inventory: Inventory; needs: Needs }): JSX.Element {
  const n = needs.get();
  return (
    <section className="rounded-lg bg-white/5 p-3" aria-label="Needs and inventory">
      <h2 className="mb-2 text-sm font-semibold">Needs</h2>
      <div className="mb-3 grid grid-cols-3 gap-1 text-xs">
        <Meter label="Hunger" value={n.hunger} invert />
        <Meter label="Energy" value={n.energy} />
        <Meter label="Mood" value={n.mood} />
      </div>
      <h2 className="mb-2 text-sm font-semibold">Inventory</h2>
      <ul className="space-y-1 text-xs">
        {CATALOG.map((c) => (
          <li key={c.id} className="flex justify-between">
            <span>{c.name}</span>
            <span className="text-white/60">{inventory.count(c.id)}</span>
          </li>
        ))}
      </ul>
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
      <div className="h-1.5 rounded bg-white/10">
        <div className={`h-1.5 rounded ${invert ? 'bg-rose-400' : 'bg-emerald-400'}`} style={{ width: pct }} />
      </div>
    </div>
  );
}
