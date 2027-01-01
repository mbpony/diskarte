import { useGameStore } from '../state/store';
import { challengeById, challengeProgress } from '../game/challenges';

// 🏆 The goal banner shown while a Hamon run is live: trophy, title, live
// progress toward the goal, and the deadline clock. Nothing renders when
// there is no active challenge (or during creation/title phases).
export function ChallengeBanner(): JSX.Element | null {
  useGameStore((s) => s.frame);
  const phase = useGameStore((s) => s.phase);
  const challenge = useGameStore((s) => s.challenge);
  if (phase !== 'playing' || !challenge) return null;
  const def = challengeById(challenge.id);
  if (!def) return null;
  const { sim } = useGameStore.getState();
  const prog = challengeProgress(def, sim.challengeSnapshot());
  const day = useGameStore.getState().clock.now().day;
  const daysLeft = challenge.deadlineDay - day + 1;
  return (
    <div
      className="pix-panel mx-auto flex w-full max-w-[1024px] items-center gap-3 px-3 py-2"
      role="status"
      aria-label="Active challenge"
    >
      <span className="text-lg" aria-hidden>{def.trophy}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-xs font-bold text-[#b45309]">HAMON: {def.title}</span>
          <span className={`text-[11px] font-bold ${daysLeft <= 3 ? 'text-[#b3382f]' : 'text-[#6b4226]'}`}>
            Day {day}/{challenge.deadlineDay} · {daysLeft} araw {daysLeft <= 3 ? '⏰' : ''}
          </span>
        </div>
        <div className="mt-1 h-1.5 pix-bar w-full !h-2.5 rounded">
          <div
            className="h-1.5 rounded bg-[#2f7d46] transition-[width]"
            style={{ width: `${Math.round(prog.ratio * 100)}%` }}
          />
        </div>
        <p className="mt-0.5 text-[10px] text-[#6b4226]">{prog.detail}</p>
      </div>
    </div>
  );
}
