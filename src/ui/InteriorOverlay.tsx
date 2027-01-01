import { actions, useGameStore } from '../state/store';
import { interiorFor } from '../game/interiors';

// §17.2: floating room bar while inside an interior — name + exit, mobile-friendly.
export function InteriorOverlay(): JSX.Element | null {
  const poiId = useGameStore((s) => s.interiorPoiId);
  const prompt = useGameStore((s) => s.interiorPrompt);
  if (!poiId) return null;
  const cfg = interiorFor(poiId);
  if (!cfg) return null;

  return (
    <div className="pointer-events-none fixed left-1/2 top-24 z-20 -translate-x-1/2 sm:top-28">
      <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-[#4a2c14]/40 bg-[#f7e7c6] px-2 py-1.5 shadow-xl  sm:px-3.5">
        <span className="whitespace-nowrap px-1 text-xs font-bold text-amber-100 sm:text-sm">
          🚪 {cfg.name}
        </span>
        {prompt?.kind === 'prop' && (
          <span className="hidden whitespace-nowrap rounded-full bg-[#e6d2a6] px-2.5 py-1 text-[11px] text-[#4a2c14] sm:inline">
            [E] {prompt.label}
          </span>
        )}
        {prompt?.kind === 'prop' && (
          <button
            className="rounded-full bg-fuchsia-500/90 px-3 py-1.5 text-xs font-bold text-[#4a2c14] active:scale-95 sm:hidden"
            onClick={() => actions.interiorActivate()}
          >
            {prompt.label}
          </button>
        )}
        <button
          className="rounded-full bg-amber-400 px-3 py-1.5 text-xs font-bold text-black active:scale-95"
          onClick={() => actions.exitInterior()}
        >
          Lumabas
        </button>
      </div>
    </div>
  );
}
