import { actions, useGameStore } from '../state/store';
import { formatPesoShort, toCentavos } from '../types/money';

// §16 player dream: sports and games as hobbies — practice the week, league on Sunday.
export function RecreationSection(props: { poiId: string }): JSX.Element {
  useGameStore((s) => s.frame);
  const { sim, wallet } = useGameStore.getState();
  const activities = sim.recreationAt(props.poiId);
  const cash = wallet.balance().cash + wallet.balance().bank;
  const isSunday = sim.chapelInfo('poi_chapel').isSunday; // day % 7 === 0 — same flag

  return (
    <section className="mt-3 rounded-lg bg-white/5 p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/60">
        Recreation · hobbies that pay off
      </h3>
      <ul className="space-y-1.5">
        {activities.map((a) => {
          const level = sim.hobbyLevelOf(a.id);
          const price = a.costCentavos;
          const affordable = cash >= price;
          const leagueReady = a.league && level >= 3;
          return (
            <li key={a.id} className="flex items-center justify-between gap-2 text-sm">
              <span>
                {a.name}
                <span className="ml-2 text-xs text-white/50">
                  {price === 0 ? 'Free' : formatPesoShort(toCentavos(price))}
                </span>
                <span className="ml-1.5 text-[10px] text-white/35">
                  mood +{a.moodGain} · energy −{a.energyCost}
                </span>
                <span className={`ml-1.5 text-[10px] font-bold ${level >= 3 ? 'text-amber-300' : 'text-white/40'}`}>
                  Lv {level}
                </span>
              </span>
              <span className="flex shrink-0 gap-1">
                {a.id === 'act_billiards' && (
                  <button
                    className="rounded bg-sky-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-400"
                    onClick={() => actions.startBilliards()}
                    title="Playable 8-ball against Berto — ₱50 side bet"
                  >
                    🎯 8-Ball
                  </button>
                )}
                {a.id === 'act_darts' && (
                  <button
                    className="rounded bg-sky-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-400"
                    onClick={() => actions.startDarts(props.poiId)}
                    title="3 darts at the real board — 140+ beats Berto's ₱30"
                  >
                    🎯 Tira
                  </button>
                )}
                {a.id === 'act_basketball' && (
                  <button
                    className="rounded bg-sky-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-400"
                    onClick={() => actions.startHoops(props.poiId)}
                    title="Shoot-out: 5 attempts, real arcs — perfect 5/5 pays ₱50"
                  >
                    🏀 Tira
                  </button>
                )}
                {a.id === 'act_volleyball' && (
                  <button
                    className="rounded bg-sky-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-400"
                    onClick={() => actions.startVolley(props.poiId)}
                    title="Rally vs Berto — first to 5 wins ₱40"
                  >
                    🏐 Tira
                  </button>
                )}
                {a.id === 'act_baseball' && (
                  <button
                    className="rounded bg-sky-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-400"
                    onClick={() => actions.startBaseball(props.poiId)}
                    title="Batting: 5 pitches — 4+ hits pays ₱40"
                  >
                    ⚾ Tira
                  </button>
                )}
                {a.id === 'act_tennis' && (
                  <button
                    className="rounded bg-sky-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-400"
                    onClick={() => actions.startTennis(props.poiId)}
                    title="Tennis vs Berto — real bounces, IN/OUT calls — first to 4 pays ₱60"
                  >
                    🎾 Tira
                  </button>
                )}
                {a.id === 'act_bowling' && (
                  <button
                    className="rounded bg-sky-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-400"
                    onClick={() => actions.startBowling(props.poiId)}
                    title="3 frames, real pins — 24+ pins pays ₱50"
                  >
                    🎳 Tira
                  </button>
                )}
                {a.id === 'act_badminton' && (
                  <button
                    className="rounded bg-sky-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-400"
                    onClick={() => actions.startBadminton(props.poiId)}
                    title="Smash or lift vs Berto — first to 5 pays ₱45"
                  >
                    🏸 Tira
                  </button>
                )}
                {a.id === 'act_fishing' && (
                  <button
                    className="rounded bg-sky-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-400"
                    onClick={() => actions.startFishing(props.poiId)}
                    title="Rent a bangka — cast, hook, reel with feel. Benta ang huli sa port!"
                  >
                    🎣 Huli
                  </button>
                )}
                {a.id === 'act_boxing' && (
                  <button
                    className="rounded bg-sky-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-400"
                    onClick={() => actions.startBoxing(props.poiId)}
                    title="Pad work — 12+ perfect punches pays ₱35"
                  >
                    🥊 Tira
                  </button>
                )}
                {a.id === 'act_swimming' && (
                  <button
                    className="rounded bg-sky-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-400"
                    onClick={() => actions.startSwim()}
                    title="Rhythm strokes — perfect strokes pay mood"
                  >
                    🏊 Laro
                  </button>
                )}
                {isSunday && leagueReady && (
                  <button
                    className="rounded bg-fuchsia-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-fuchsia-400"
                    onClick={() => actions.run((s) => s.playTournament(a.id, props.poiId), 'promote')}
                    title="Sunday league — win the prize pot"
                  >
                    🏆 League
                  </button>
                )}
                <button
                  className={`rounded px-2.5 py-1 text-xs font-semibold ${
                    affordable ? 'bg-amber-400 text-black hover:bg-amber-300' : 'bg-white/10 text-white/40'
                  }`}
                  disabled={!affordable}
                  onClick={() => actions.run((s) => s.playActivity(a.id, props.poiId), 'coin')}
                >
                  {affordable ? 'Play' : 'Save up'}
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[11px] text-white/40">
        Every session counts — Lv 3 unlocks Sunday league (Day 7, 14, 21…) for a prize pot.
        Tournaments cost real energy; eat first.
      </p>
    </section>
  );
}
