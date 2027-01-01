import { useGameStore } from '../state/store';

// §4.4: Life Goal progress — milestones tracked, no rewards beyond the badge.
export function LifeGoalPanel(): JSX.Element {
  const goals = useGameStore((s) => s.goals);
  const wallet = useGameStore((s) => s.wallet);
  const career = useGameStore((s) => s.career);
  const { lifeGoals } = useGameStore((s) => s.data);

  const selectedId = goals.selected;
  const goal = lifeGoals.find((g) => g.id === selectedId);
  if (!goal) {
    return (
      <section className="rounded-lg bg-[#efdbab] p-3" aria-label="Life goal">
        <h2 className="text-sm font-semibold">Life Goal</h2>
        <p className="text-xs text-[#8a6a45]">Not set yet.</p>
      </section>
    );
  }

  const progress = goals.progress(goal, {
    savingsCentavos: wallet.total(),
    educationTier: career.skills.educationTier,
    reputationPercent: Math.round(career.skills.reputation * 100),
  });

  return (
    <section className="rounded-lg bg-[#efdbab] p-3" aria-label="Life goal">
      <h2 className="mb-0.5 text-sm font-semibold">Life Goal — {goal.name}</h2>
      {progress?.complete && (
        <p className="mb-1 rounded bg-amber-400/20 px-2 py-1 text-[11px] font-bold text-[#b45309]">
          ⭐ Life Chapter Complete!
        </p>
      )}
      <ul className="mt-1.5 space-y-1 text-[11px]">
        {progress?.milestones.map((m) => (
          <li key={m.label} className={m.done ? 'text-emerald-300' : 'text-[#6b4226]'}>
            {m.done ? '✓' : '○'} {m.label}
          </li>
        ))}
      </ul>
    </section>
  );
}
