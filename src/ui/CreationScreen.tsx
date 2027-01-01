import { useState } from 'react';
import { actions, useGameStore } from '../state/store';
import { EDUCATION_LABELS } from '../core/career/career';
import { formatPesoShort, toCentavos } from '../types/money';

const FIRST_NAMES = ['Juan', 'Maria', 'Pedro', 'Ana', 'Jose', 'Liza', 'Carlo', 'Bea', 'Nico', 'Rosa'];
const SURNAMES = ['dela Cruz', 'Santos', 'Reyes', 'Bautista', 'Garcia', 'Mendoza', 'Torres', 'Lim'];

export function CreationScreen(): JSX.Element {
  const { backgrounds, difficulties, lifeGoals } = useGameStore((s) => s.data);
  const [name, setName] = useState(() => randomName());
  const [gender, setGender] = useState<'f' | 'm'>('m');
  const [bgId, setBgId] = useState('bg_senior_high');
  const [diffId, setDiffId] = useState('diff_normal');
  const [goalId, setGoalId] = useState('goal_stable_life');

  const bg = backgrounds.find((b) => b.id === bgId)!;
  const diff = difficulties.find((d) => d.id === diffId)!;
  const cash = diff.startingCashCentavos ?? bg.startingCashCentavos;

  const randomize = (): void => {
    setName(randomName());
    setBgId(backgrounds[Math.floor(Math.random() * backgrounds.length)]!.id);
    setGoalId(lifeGoals[Math.floor(Math.random() * lifeGoals.length)]!.id);
  };

  return (
    <div className="min-h-screen bg-[#f7e7c6] p-6 text-[#4a2c14]">
      <div className="mx-auto max-w-3xl">
        <header className="mb-6 text-center">
          <h1 className="text-3xl font-black tracking-tight text-[#b45309]">DISKARTE</h1>
          <p className="text-sm text-[#6b4226]">Sino ka? Saan ka galing? (GDD §4.2 — under 90 seconds)</p>
        </header>

        <section className="mb-5 rounded-xl border border-[#4a2c14]/35 bg-[#efdbab] p-4">
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#6b4226]" htmlFor="player-name">
            Pangalan
          </label>
          <div className="flex gap-2">
            <input
              id="player-name"
              className="flex-1 rounded-lg border border-[#4a2c14]/40 bg-black/30 px-3 py-2 text-[#4a2c14] outline-none focus:border-amber-400"
              value={name}
              maxLength={24}
              onChange={(e) => setName(e.target.value)}
            />
            <button
              className="rounded-lg bg-[#e6d2a6] px-4 py-2 text-sm font-semibold hover:bg-[#dcc694]"
              onClick={randomize}
              title="Randomize name and background (GDD §4.2)"
            >
              🎲 Randomize
            </button>
          </div>
        </section>

        <section className="mb-5">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6b4226]">Sino ikaw?</h2>
          <div className="grid grid-cols-2 gap-2">
            {([
              { id: 'f', label: 'Babae', sprite: 'game/character_f.png' },
              { id: 'm', label: 'Lalake', sprite: 'game/character_m.png' },
            ] as const).map((g) => (
              <button
                key={g.id}
                className={`flex items-center gap-3 rounded-lg border p-3 text-left ${
                  gender === g.id ? 'border-amber-400 bg-amber-400/10' : 'border-[#4a2c14]/35 bg-[#efdbab] hover:bg-[#e6d2a6]'
                }`}
                onClick={() => setGender(g.id)}
              >
                <img src={g.sprite} alt={g.label} className="h-20 w-auto" />
                <span className="text-sm font-bold">{g.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="mb-5">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6b4226]">Starting cash (difficulty)</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {difficulties.map((d) => (
              <button
                key={d.id}
                className={`rounded-lg border p-3 text-left ${
                  diffId === d.id ? 'border-amber-400 bg-amber-400/10' : 'border-[#4a2c14]/35 bg-[#efdbab] hover:bg-[#e6d2a6]'
                }`}
                onClick={() => setDiffId(d.id)}
              >
                <div className="text-sm font-bold">{d.name}</div>
                <div className="text-xs text-emerald-300">
                  {d.startingCashCentavos === null ? 'per background' : formatPesoShort(toCentavos(d.startingCashCentavos))}
                </div>
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-[#8a6a45]">{diff.description}</p>
        </section>

        <section className="mb-5">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6b4226]">Life Goal (§4.4 — changeable later)</h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {lifeGoals.map((g) => (
              <button
                key={g.id}
                className={`rounded-lg border p-3 text-left ${
                  goalId === g.id ? 'border-amber-400 bg-amber-400/10' : 'border-[#4a2c14]/35 bg-[#efdbab] hover:bg-[#e6d2a6]'
                }`}
                onClick={() => setGoalId(g.id)}
              >
                <div className="text-sm font-bold">{g.name}</div>
                <div className="mt-0.5 text-[11px] text-[#8a6a45]">{g.description}</div>
              </button>
            ))}
          </div>
        </section>

        <section className="mb-6">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6b4226]">Background</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {backgrounds.map((b) => (
              <button
                key={b.id}
                className={`rounded-lg border p-3 text-left ${
                  bgId === b.id ? 'border-amber-400 bg-amber-400/10' : 'border-[#4a2c14]/35 bg-[#efdbab] hover:bg-[#e6d2a6]'
                }`}
                onClick={() => setBgId(b.id)}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-bold">{b.name}</span>
                  <span className="text-xs text-emerald-300">{formatPesoShort(toCentavos(b.startingCashCentavos))}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-[#8a6a45]">
                  {EDUCATION_LABELS[b.educationTier]} · exp {Math.round(b.skills.experience * 100)}%
                </div>
                <div className="mt-1.5 text-[11px] text-[#2f7d46]/80">✓ {b.advantage}</div>
                <div className="text-[11px] text-[#b3382f]/80">✗ {b.challenge}</div>
              </button>
            ))}
          </div>
        </section>

        <div className="flex items-center justify-between gap-3">
          <button
            className="rounded-lg bg-[#e6d2a6] px-5 py-2.5 text-sm font-semibold hover:bg-[#dcc694]"
            onClick={() => actions.toTitle()}
          >
            Back
          </button>
          <div className="text-right">
            <p className="text-[11px] text-[#8a6a45]">
              Starting: {formatPesoShort(toCentavos(cash))} · {bg.name} · {diff.name}
            </p>
            <button
              className="mt-1 rounded-lg bg-amber-400 px-8 py-3 font-bold text-black hover:bg-amber-300"
              onClick={() => actions.startNewGame(name, bgId, diffId, goalId, gender)}
            >
              Simulan ang buhay
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function randomName(): string {
  return `${FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)]} ${SURNAMES[Math.floor(Math.random() * SURNAMES.length)]}`;
}
