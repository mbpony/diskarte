import { actions, useGameStore } from '../state/store';
import { formatPesoShort } from '../types/money';
import type { Speed } from '../core/time/clock';

// r42: floating HUD cards over the scene — status card (left) and the
// money + speed card (right), styled like the pixel-parchment art direction.

const SPEEDS: Speed[] = [0, 1, 2, 4];
const SPEED_LABEL: Record<Speed, string> = { 0: '⏸', 1: '1×', 2: '2×', 4: '4×' };

function Bar({ label, value, color }: { label: string; value: number; color: string }): JSX.Element {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="flex items-center gap-1.5 text-[11px] font-bold">
      <span className="w-10 shrink-0">{label}</span>
      <span className="pix-bar flex-1 align-middle">
        <i style={{ width: `${v}%`, background: color }} />
      </span>
      <span className="w-6 text-right tabular-nums">{v}</span>
    </div>
  );
}

export function HudCards(): JSX.Element {
  const clock = useGameStore((s) => s.clock);
  const wallet = useGameStore((s) => s.wallet);
  const sim = useGameStore((s) => s.sim);
  const needs = useGameStore((s) => s.needs);
  const playerName = useGameStore((s) => s.playerName);
  const frame = useGameStore((s) => s.frame);
  void frame; // re-render every tick so the clock/bars stay live

  const balance = wallet.balance();
  const job = sim.currentJobData();
  const overdue = sim.overdueCount();
  const events = sim.activeEvents();
  const n = needs.get();
  const food = 100 - n.hunger; // hunger high = Food bar low
  const friends = sim.friendSummary();

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-1.5 sm:p-2">
      {/* Status card */}
      <div className="pix-panel pointer-events-auto min-w-[168px] max-w-[54%] px-2.5 py-1.5 sm:min-w-[220px]">
        <p className="truncate text-sm font-bold leading-tight sm:text-base">{playerName}</p>
        <p className="text-[12px] font-semibold leading-tight text-[#6b4226] sm:text-[13px]">{clock.format()}</p>
        <p className="truncate text-[11px] italic leading-tight text-[#8a6a45]">
          {job ? job.title : 'Looking for work'}
        </p>
        <div className="mt-1.5 space-y-1">
          <Bar label="Food" value={food} color="#e08a2c" />
          <Bar label="Energy" value={n.energy} color="#3f7fbf" />
          <Bar label="Mood" value={n.mood} color="#3f9d55" />
        </div>
        {friends.totalPoints > 0 && (
          <p className="mt-1 text-[11px] font-semibold text-[#8a4a58]" title="Kaibigan ng Barangay — friendship points at suki discounts">
            💛 {friends.totalPoints} kaibigan · {friends.suki} suki (−10%)
          </p>
        )}
        {(overdue > 0 || events.length > 0) && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {overdue > 0 && (
              <span className="pix-chip alert" title="Unpaid bills">
                ⚠ {overdue} overdue
              </span>
            )}
            {events.map((e) => (
              <span key={e.id} className="pix-chip" title={e.description}>
                {e.name}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Money + speed card */}
      <div className="pix-panel pointer-events-auto px-2.5 py-1.5 text-right sm:px-3">
        <p className="text-2xl font-bold leading-none tabular-nums sm:text-3xl">
          <span key={`c${balance.cash}`} className="animate-pulse-once">
            {formatPesoShort(balance.cash)}
          </span>
        </p>
        <p className="mt-0.5 text-[11px] font-semibold text-[#6b4226]">
          in the bank{' '}
          <span key={`b${balance.bank}`} className="animate-pulse-once">
            {formatPesoShort(balance.bank)}
          </span>
        </p>
        <div className="mt-1.5 flex justify-end gap-1" role="group" aria-label="Game speed">
          {SPEEDS.map((s) => (
            <button
              key={s}
              className={`pix-btn px-2 py-1 text-[11px] leading-none ${clock.now().speed === s ? 'on' : ''}`}
              onClick={() => actions.setSpeed(s)}
              aria-label={`Speed ${s === 0 ? 'paused' : `${s}x`}`}
              aria-pressed={clock.now().speed === s}
            >
              {SPEED_LABEL[s]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
