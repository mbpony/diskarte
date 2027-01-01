import { actions, useGameStore } from '../state/store';
import { SLOT_LABELS } from '../core/wardrobe';

// §17.3 closet: wear what you own at either boarding house. The chibi shows it.
export function WardrobeSection(): JSX.Element {
  useGameStore((s) => s.frame);
  const { sim } = useGameStore.getState();
  const owned = sim.wearablesOwned();

  return (
    <section className="mt-3 rounded-lg bg-[#efdbab] p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6b4226]">
        Wardrobe · wear your diskarte
      </h3>
      {owned.length === 0 ? (
        <p className="text-[11px] text-[#8a6a45]">
          Nothing in the closet yet. Ukay-ukay at the palengke from ₱80 — or the Galleria if
          you're feeling flush.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {owned.map((w) => (
            <li key={w.itemId} className="flex items-center justify-between gap-2 text-sm">
              <span>
                {w.name}
                <span className="ml-2 text-[10px] uppercase tracking-wide text-[#8a6a45]">
                  {SLOT_LABELS[w.slot]}
                </span>
              </span>
              {w.worn ? (
                <button
                  className="shrink-0 rounded bg-[#e6d2a6] px-2.5 py-1 text-xs font-semibold text-[#4a2c14] hover:bg-white/15"
                  onClick={() => actions.run((s) => s.unequipItem(w.itemId))}
                >
                  Remove
                </button>
              ) : (
                <button
                  className="shrink-0 rounded bg-amber-400 px-2.5 py-1 text-xs font-semibold text-black hover:bg-amber-300"
                  onClick={() => actions.run((s) => s.equipItem(w.itemId))}
                >
                  Wear
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-[11px] text-[#8a6a45]">
        Sneakers make you walk faster. Ukay or mall — the mirror doesn't judge.
      </p>
    </section>
  );
}
