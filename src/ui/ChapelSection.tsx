import { actions, useGameStore } from '../state/store';

// §15: the chapel is where you catch your breath — one candle, one prayer a day.
export function ChapelSection(props: { poiId: string }): JSX.Element {
  useGameStore((s) => s.frame);
  const { sim } = useGameStore.getState();
  const info = sim.chapelInfo(props.poiId);

  return (
    <section className="mt-3 rounded-lg bg-white/5 p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/60">
        Simbahan · spirit needs tending too
      </h3>
      <ul className="space-y-1.5 text-sm">
        <li className="flex items-center justify-between gap-2">
          <span>
            Light a candle
            <span className="ml-2 text-xs text-white/50">₱10 · mood +8</span>
          </span>
          <button
            className={`shrink-0 rounded px-2.5 py-1 text-xs font-semibold ${
              info.candleDone ? 'bg-white/10 text-white/40' : 'bg-amber-400 text-black hover:bg-amber-300'
            }`}
            disabled={info.candleDone}
            onClick={() => actions.lightCandle()}
          >
            {info.candleDone ? 'Offered today ✓' : 'Offer ₱10'}
          </button>
        </li>
        <li className="flex items-center justify-between gap-2">
          <span>
            Sit and pray
            <span className="ml-2 text-xs text-white/50">free · mood +4</span>
          </span>
          <button
            className={`shrink-0 rounded px-2.5 py-1 text-xs font-semibold ${
              info.prayedToday ? 'bg-white/10 text-white/40' : 'bg-amber-400 text-black hover:bg-amber-300'
            }`}
            disabled={info.prayedToday}
            onClick={() => actions.pray()}
          >
            {info.prayedToday ? 'Prayed today ✓' : 'Pray'}
          </button>
        </li>
        {info.isSunday && (
          <li className="flex items-center justify-between gap-2">
            <span>
              Hear mass
              <span className="ml-2 text-xs text-white/50">free · mood +15, energy +5</span>
            </span>
            <button
              className={`shrink-0 rounded px-2.5 py-1 text-xs font-semibold ${
                info.prayedToday ? 'bg-white/10 text-white/40' : 'bg-amber-400 text-black hover:bg-amber-300'
              }`}
              disabled={info.prayedToday}
              onClick={() => actions.hearMass()}
            >
              {info.prayedToday ? 'Done today ✓' : 'Amen'}
            </button>
          </li>
        )}
      </ul>
      <p className="mt-2 text-[11px] text-white/40">
        One candle and one prayer a day — dasal, hindi mood farm. Mass is every Sunday (Day 7, 14, 21…).
      </p>
    </section>
  );
}
