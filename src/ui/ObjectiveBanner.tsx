import { actions, useGameStore } from '../state/store';

// §6.3: one objective at a time, every one dismissible, no fail state.
export function ObjectiveBanner(): JSX.Element | null {
  const onboarding = useGameStore((s) => s.onboarding);
  const current = onboarding.current();
  if (!current) return null;

  return (
    <div
      className="flex items-center justify-between gap-3 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2"
      role="status"
      aria-label="Current objective"
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold text-amber-200">{current.title}</p>
        <p className="truncate text-[11px] text-white/60">{current.hint}</p>
      </div>
      <button
        className="shrink-0 rounded bg-white/10 px-2 py-1 text-[11px] text-white/70 hover:bg-white/20"
        onClick={() => actions.skipObjective()}
        title="Every objective can be dismissed — no fail state"
      >
        Skip
      </button>
    </div>
  );
}
