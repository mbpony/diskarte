import { actions, useGameStore } from '../state/store';
import { formatPesoShort } from '../types/money';
import type { Speed } from '../core/time/clock';

const SPEEDS: Speed[] = [0, 1, 2, 4];
const SPEED_LABEL: Record<Speed, string> = { 0: '⏸', 1: '▶', 2: '▶▶', 4: '▶▶▶' };

export function TopBar(): JSX.Element {
  const clock = useGameStore((s) => s.clock);
  const wallet = useGameStore((s) => s.wallet);
  const sim = useGameStore((s) => s.sim);
  const balance = wallet.balance();
  const job = sim.currentJobData();
  const overdue = sim.overdueCount();

  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm">
      <span className="font-semibold">{clock.format()}</span>
      <span key={`c${balance.cash}`} className="animate-pulse-once">Cash {formatPesoShort(balance.cash)}</span>
      <span key={`b${balance.bank}`} className="animate-pulse-once">Bank {formatPesoShort(balance.bank)}</span>
      {job ? (
        <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-xs text-emerald-200">
          {job.title}
        </span>
      ) : (
        <span className="rounded bg-white/10 px-2 py-0.5 text-xs text-white/60">Unemployed</span>
      )}
      {overdue > 0 && (
        <span className="rounded bg-rose-500/25 px-2 py-0.5 text-xs font-semibold text-rose-200">
          ⚠ {overdue} overdue bill{overdue > 1 ? 's' : ''}
        </span>
      )}
      {sim.activeEvents().map((e) => (
        <span
          key={e.id}
          className="rounded bg-violet-500/25 px-2 py-0.5 text-xs font-semibold text-violet-200"
          title={e.description}
        >
          {e.name}
        </span>
      ))}
      <button
        className="rounded bg-white/10 px-2 py-0.5 text-sm hover:bg-white/20"
        onClick={() => actions.togglePhone()}
        title="Phone (P)"
        aria-label="Open phone"
      >
        📱
      </button>
      <button
        className="rounded bg-white/10 px-2 py-0.5 text-sm font-bold hover:bg-white/20"
        onClick={() => actions.openHelp()}
        title="Help"
        aria-label="Open help"
      >
        ?
      </button>
      <div className="flex gap-1" role="group" aria-label="Game speed">
        {SPEEDS.map((s) => (
          <button
            key={s}
            className={`rounded px-2 py-0.5 text-xs ${
              clock.now().speed === s
                ? 'bg-amber-400 font-bold text-black'
                : 'bg-white/10 text-white/70 hover:bg-white/20'
            }`}
            onClick={() => actions.setSpeed(s)}
            aria-label={`Speed ${s === 0 ? 'paused' : `${s}x`}`}
          >
            {SPEED_LABEL[s]}
          </button>
        ))}
      </div>
    </div>
  );
}
