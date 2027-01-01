import { actions, useGameStore } from '../state/store';

// §6.3: one objective at a time, every one dismissible, no fail state.
export function ObjectiveBanner(): JSX.Element | null {
  const onboarding = useGameStore((s) => s.onboarding);
  const current = onboarding.current();
  if (!current) return null;

  return (
    <div
      className="pix-panel mx-auto flex w-full max-w-[1024px] items-center gap-3 px-3 py-2"
      role="status"
      aria-label="Current objective"
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#b45309]">{current.title}</p>
        <p className="truncate text-[11px] text-[#6b4226]">{current.hint}</p>
      </div>
      <button
        className="shrink-0 rounded bg-[#e6d2a6] px-2 py-1 text-[11px] text-[#4a2c14] hover:bg-[#dcc694]"
        onClick={() => actions.skipObjective()}
        title="Every objective can be dismissed — no fail state"
      >
        Skip
      </button>
    </div>
  );
}
