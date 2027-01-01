import { actions, useGameStore } from '../state/store';
import { formatPesoShort, toCentavos } from '../types/money';

// §17.6 MVP screen: Sleep/Summary — shown after sleeping through the night.
export function DaySummaryModal(): JSX.Element | null {
  const summary = useGameStore((s) => s.daySummary);
  if (!summary) return null;
  const net = summary.earned - summary.spent;
  const tomorrow = summary.day + 1;
  const rentDueTomorrow = tomorrow % 7 === 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-label="Day summary"
    >
      <div className="w-full max-w-sm rounded-xl border border-[#4a2c14]/35 bg-[#16241d] p-5 shadow-2xl">
        <h2 className="text-lg font-bold text-[#b45309]">Day {summary.day} — wrap-up</h2>
        <p className="mt-0.5 text-xs text-[#8a6a45]">
          {summary.worked ? 'Shift complete. Good day’s work.' : 'No shift today.'}
        </p>

        <dl className="mt-4 space-y-1.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-[#6b4226]">Earned</dt>
            <dd className="text-emerald-300">+{formatPesoShort(toCentavos(summary.earned))}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[#6b4226]">Spent</dt>
            <dd className="text-[#b3382f]">−{formatPesoShort(toCentavos(summary.spent))}</dd>
          </div>
          <div className="flex justify-between border-t border-[#4a2c14]/35 pt-1.5 font-semibold">
            <dt>Net</dt>
            <dd className={net >= 0 ? 'text-emerald-300' : 'text-[#b3382f]'}>
              {net >= 0 ? '+' : '−'}{formatPesoShort(toCentavos(Math.abs(net)))}
            </dd>
          </div>
        </dl>

        {rentDueTomorrow && (
          <p className="mt-3 rounded bg-amber-400/15 p-2 text-xs text-[#b45309]">
            ⚠ Rent and utilities are due tomorrow — keep cash ready.
          </p>
        )}

        <button
          className="mt-4 w-full rounded-lg bg-amber-400 px-4 py-2.5 font-bold text-black hover:bg-amber-300"
          onClick={() => actions.dismissDaySummary()}
        >
          Simula ng bagong araw
        </button>
      </div>
    </div>
  );
}
