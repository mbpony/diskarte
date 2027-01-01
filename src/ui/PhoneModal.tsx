import { useState } from 'react';
import { actions, useGameStore } from '../state/store';
import { CHALLENGES, challengeById, challengeProgress } from '../game/challenges';
import { formatPesoShort, toCentavos } from '../types/money';
import { EDUCATION_LABELS } from '../core/career/career';

type AppId = 'jobs' | 'bank' | 'messages' | 'calendar' | 'weather' | 'challenges';

const KIND_STYLE: Record<string, string> = {
  pay: 'text-emerald-300',
  job: 'text-sky-300',
  doc: 'text-violet-300',
  bill: 'text-[#b3382f]',
  event: 'text-[#b45309]',
  promo: 'text-fuchsia-300',
  info: 'text-[#6b4226]',
};

const APPS: { id: AppId; label: string; icon: string }[] = [
  { id: 'jobs', label: 'Trabaho', icon: '💼' },
  { id: 'bank', label: 'Bangko', icon: '🏦' },
  { id: 'messages', label: 'Mensahe', icon: '💬' },
  { id: 'calendar', label: 'Kalendaryo', icon: '📅' },
  { id: 'weather', label: 'Panahon', icon: '☀️' },
  { id: 'challenges', label: 'Hamon', icon: '🏆' },
];

// §17.3: the phone is convenience, not a replacement for walking the world.
export function PhoneModal(): JSX.Element | null {
  const open = useGameStore((s) => s.phoneOpen);
  const [app, setApp] = useState<AppId | null>(null);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4"
      onClick={() => actions.closePhone()}
      role="dialog"
      aria-label="Phone"
    >
      <div
        className="flex h-[560px] max-h-[85vh] w-full max-w-xs flex-col overflow-hidden rounded-3xl border-4 border-black/60 bg-[#0d1a14] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#4a2c14]/35 bg-black/30 px-4 py-2">
          <span className="text-xs font-semibold text-[#4a2c14]">{phoneClock()}</span>
          <button
            className="rounded px-2 py-0.5 text-[#8a6a45] hover:bg-[#e6d2a6] hover:text-[#4a2c14]"
            onClick={() => (app ? setApp(null) : actions.closePhone())}
            aria-label="Back"
          >
            {app ? '‹ Back' : '✕'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {app === null && (
            <div className="grid grid-cols-2 gap-3 pt-6">
              {APPS.map((a) => (
                <button
                  key={a.id}
                  className="flex flex-col items-center gap-1.5 rounded-2xl bg-[#efdbab] p-5 hover:bg-[#e6d2a6]"
                  onClick={() => setApp(a.id)}
                >
                  <span className="text-3xl">{a.icon}</span>
                  <span className="text-xs font-semibold text-[#4a2c14]">{a.label}</span>
                </button>
              ))}
            </div>
          )}
          {app === 'jobs' && <JobsApp />}
          {app === 'bank' && <BankApp />}
          {app === 'messages' && <MessagesApp />}
          {app === 'weather' && <WeatherApp />}
          {app === 'calendar' && <CalendarApp />}
          {app === 'challenges' && <ChallengesApp />}
        </div>
      </div>
    </div>
  );
}

// 🏆 Hamon: scenario runs with deadlines, goals and star ratings.
function ChallengesApp(): JSX.Element {
  useGameStore((s) => s.frame);
  useGameStore((s) => s.challenge);
  useGameStore((s) => s.trophies);
  const { challenge, trophies, sim } = useGameStore.getState();
  return (
    <div className="space-y-2">
      <p className="text-[11px] text-[#8a6a45]">Mga hamon — bagong simula, isang layunin, may deadline. Bitawan ang laro mo ngayon kapag nag-umpisa.</p>
      {CHALLENGES.map((def) => {
        const active = challenge?.id === def.id;
        const trophy = trophies[def.id];
        const prog = active ? challengeProgress(def, sim.challengeSnapshot()) : null;
        const otherActive = challenge && challenge.id !== def.id;
        return (
          <div key={def.id} className={`rounded-lg border p-2.5 ${active ? 'border-amber-400/50 bg-amber-400/10' : 'border-[#4a2c14]/35 bg-black/20'}`}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-bold">{def.trophy} {def.title}</span>
              {trophy && <span className="text-xs text-[#b45309]">{'⭐'.repeat(trophy.stars)}</span>}
            </div>
            <p className="mt-1 text-[11px] text-[#6b4226]">{def.brief}</p>
            <p className="mt-1 text-[11px] text-[#8a6a45]">Layunin: {def.goal.label} · {def.days} araw</p>
            {prog && (
              <div className="mt-1.5">
                <div className="h-1.5 rounded bg-black/40">
                  <div className="h-1.5 rounded bg-amber-400" style={{ width: `${Math.round(prog.ratio * 100)}%` }} />
                </div>
                <p className="mt-0.5 text-[10px] text-[#b45309]">{prog.detail} · deadline Day {challenge!.deadlineDay}</p>
              </div>
            )}
            {!active && (
              <div className="mt-2 flex items-center justify-between gap-2">
                {trophy ? (
                  <span className="text-[11px] text-[#b45309]">Nakamit: Day {trophy.day}</span>
                ) : (
                  <span className="text-[11px] text-[#8a6a45]">Hindi pa natatapos</span>
                )}
                <button
                  className="rounded bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-black hover:bg-amber-300 disabled:opacity-40"
                  disabled={!!otherActive}
                  onClick={() => actions.openCreationForChallenge(def.id)}
                  title={otherActive ? 'Iwan muna ang kasalukuyang hamon' : 'Simulan ang hamon — bagong simula'}
                >
                  Simulan
                </button>
              </div>
            )}
            {active && (
              <button
                className="mt-2 text-[11px] text-[#b3382f] underline"
                onClick={() => actions.abandonChallenge()}
              >
                Iwan ang hamon (walang trophy)
              </button>
            )}
          </div>
        );
      })}
      {challenge && (
        <p className="text-[10px] text-[#8a6a45]">
          Aktibo: {challengeById(challenge.id)?.title ?? challenge.id} — mauumpisaan mo ang iba pagkatapos.
        </p>
      )}
    </div>
  );
}

const FORECAST_ICON: Record<string, string> = {
  evt_fiesta: '🎉', evt_bagyo: '⛈️', evt_supply_delay: '🚚',
  evt_nakahanap: '🍀', evt_tulong: '🎁', evt_brownout: '🔌',
};

function WeatherApp(): JSX.Element {
  useGameStore((s) => s.frame);
  const { sim } = useGameStore.getState();
  const todayRain = sim.isRainingToday();
  const wet = sim.rainSlowdown();
  const fc = sim.forecastTomorrow();
  const owned = sim.wearablesOwned().find((w) => w.itemId === 'item_umbrella');
  return (
    <div className="p-4 text-sm">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#6b4226]">Panahon · barangay PAGASA</h3>
      <div className={`mb-3 rounded-xl p-4 ${todayRain ? 'bg-sky-900/50' : 'bg-amber-500/10'}`}>
        <p className="text-2xl">{todayRain ? '⛈️ Bagyo ngayon' : '☀️ Maayos ang panahon'}</p>
        <p className="mt-1 text-xs text-[#6b4226]">
          {todayRain
            ? (wet
              ? '−30% lakad, ₱25 ang trike. Isuot ang payong!'
              : 'Payong on — dry ka, normal lakad mo.')
            : 'Sakay ka nang maaga, presyong normal ang trike.'}
        </p>
      </div>
      <div className="mb-3 rounded-xl bg-[#efdbab] p-4">
        <p className="text-lg font-bold text-[#4a2c14]/90">
          {FORECAST_ICON[fc.raining ? 'evt_bagyo' : ''] ?? ''}
          {' '}Bukas (Day {fc.day}):{' '}
          {fc.raining
            ? (fc.continuing ? 'Bagyo — patuloy pa rin ⛈️' : 'Bagyo — dumating ⛈️')
            : (fc.eventName ? `${fc.eventName}` : 'Maayos ☀️')}
        </p>
        <p className="mt-1 text-xs text-[#6b4226]">
          {fc.raining
            ? 'Dala na ang payong bukas — ₱25 ang trike, mabagal ang lakad.'
            : fc.eventName
              ? 'May nangyayari bukas — abangan ang balita.'
              : 'Normal na presyo, normal na biyahe. Mag-ipon ka ngayon.'}
        </p>
      </div>
      <p className="text-[11px] text-[#8a6a45]">
        Payong: {owned ? (owned.worn ? 'suot mo na ✓ (hand slot)' : 'nasa aparador — isuot mo') : 'wala ka pa — ₱120 sa sari-sari store'}
      </p>
    </div>
  );
}

function phoneClock(): string {
  const { clock } = useGameStore.getState();
  return clock.format();
}

function JobsApp(): JSX.Element {
  const { data, documents, career } = useGameStore.getState();
  return (
    <div className="space-y-2">
      <p className="text-[11px] text-[#8a6a45]">Browse vacancies. Apply in person at the Employment Center — the phone doesn't shake hands.</p>
      {data.jobs.map((job) => {
        const eduOk = career.skills.educationTier >= job.requires.educationTier;
        return (
          <div key={job.id} className="rounded-lg bg-[#efdbab] p-2.5">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold">{job.title}</span>
              <span className="text-xs text-emerald-300">
                {job.payCentavosPerDay !== undefined
                  ? `${formatPesoShort(toCentavos(job.payCentavosPerDay))}/day`
                  : `${formatPesoShort(toCentavos(job.payCentavosPerMonth ?? 0))}/mo`}
              </span>
            </div>
            <p className="mt-1 text-[11px]">
              <span className={eduOk ? 'text-emerald-300' : 'text-[#b3382f]'}>
                {EDUCATION_LABELS[job.requires.educationTier]} {eduOk ? '✓' : '✗'}
              </span>
              {' · '}
              {job.requires.documents.map((docId) => (
                <span key={docId} className={documents.isOwned(docId) ? 'text-emerald-300' : 'text-[#b3382f]'}>
                  {data.documents.find((d) => d.id === docId)?.name ?? docId}{' '}
                  {documents.isOwned(docId) ? '✓' : '✗'}{' '}
                </span>
              ))}
            </p>
          </div>
        );
      })}
    </div>
  );
}

function BankApp(): JSX.Element {
  const wallet = useGameStore((s) => s.wallet);
  const ledger = useGameStore((s) => s.ledger);
  const sim = useGameStore((s) => s.sim);
  const balance = wallet.balance();
  const stub = sim.getPayStub();
  const rows = ledger.query().slice(-8).reverse();
  return (
    <div className="space-y-3">
      <div className="rounded-lg bg-[#efdbab] p-3">
        <p className="text-[11px] text-[#8a6a45]">Cash</p>
        <p className="text-lg font-bold">{formatPesoShort(balance.cash)}</p>
        <p className="mt-1 text-[11px] text-[#8a6a45]">Bank</p>
        <p className="text-lg font-bold text-emerald-300">{formatPesoShort(balance.bank)}</p>
      </div>
      {stub && (
        <div className="rounded-lg bg-[#efdbab] p-3 text-xs">
          <p className="font-semibold text-[#4a2c14]">Last payday — {stub.periodLabel}</p>
          <p className="mt-1 text-[#8a6a45]">
            Gross {formatPesoShort(stub.gross)} → net <span className="text-emerald-300">{formatPesoShort(stub.net)}</span>
          </p>
        </div>
      )}
      <div className="rounded-lg bg-[#efdbab] p-3">
        <p className="mb-1.5 text-[11px] font-semibold uppercase text-[#8a6a45]">Recent transactions</p>
        {rows.length === 0 ? (
          <p className="text-[11px] text-[#8a6a45]">Nothing yet.</p>
        ) : (
          <ul className="space-y-1 text-[11px]">
            {rows.map((e) => (
              <li key={e.id} className="flex justify-between gap-2">
                <span className="truncate text-[#4a2c14]">{e.reason}</span>
                <span className={e.kind === 'salary' ? 'text-emerald-300' : 'text-[#b3382f]'}>
                  {e.kind === 'salary' ? '+' : '−'}{formatPesoShort(e.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function MessagesApp(): JSX.Element {
  const messages = useGameStore((s) => s.phoneMessages);
  const texts = useGameStore((s) => s.sim.phoneTexts());
  const SENDER_ICON: Record<string, string> = {
    npc_aling_rosa: '🏪', npc_mang_domeng: '🛺', npc_ate_liza: '💼',
    npc_dr_cruz: '🩺', npc_kuya_ben: '🍲', npc_mang_berto: '🐟',
    npc_torre_hr: '🏢', npc_tala_cto: '🖥️', npc_dalena: '🏝️', bank: '🏦',
  };
  if (messages.length === 0 && texts.length === 0) {
    return <p className="p-4 text-center text-xs text-[#8a6a45]">Wala pang mensahe. Go do something worth texting about.</p>;
  }
  return (
    <ul className="space-y-1.5">
      {texts.slice().reverse().map((t, i) => (
        <li key={`t${t.day}-${t.from}-${i}`} className="rounded-lg bg-black/25 p-2.5 text-xs">
          <span className="mr-1.5">{SENDER_ICON[t.from] ?? '📱'}</span>
          <span className="mr-1.5 font-bold text-[#b45309]">D{t.day} {t.fromName}</span>
          <span className="text-[#4a2c14]">{t.body}</span>
        </li>
      ))}
      {messages.map((m) => (
        <li key={m.id} className="rounded-lg bg-[#efdbab] p-2.5 text-xs">
          <span className={`mr-1.5 font-bold ${KIND_STYLE[m.kind] ?? 'text-[#6b4226]'}`}>D{m.day}</span>
          <span className="text-[#4a2c14]">{m.text}</span>
        </li>
      ))}
    </ul>
  );
}

function CalendarApp(): JSX.Element {
  const clock = useGameStore((s) => s.clock);
  const sim = useGameStore((s) => s.sim);
  const now = clock.now();
  const day = now.day;
  const dom = ((day - 1) % 30) + 1;
  const nextRent = day % 7 === 0 ? day : day + (7 - (day % 7));
  const nextPayday = dom < 15 ? (day - dom) + 15 : (day - dom) + 30;
  const events = sim.activeEvents();
  return (
    <div className="space-y-3 text-xs">
      <div className="rounded-lg bg-[#efdbab] p-3">
        <p className="text-lg font-bold text-[#b45309]">Day {day}</p>
        <p className="text-[#8a6a45]">{clock.format()}</p>
      </div>
      <div className="rounded-lg bg-[#efdbab] p-3">
        <p>🚍 Next payday: <span className="font-semibold text-emerald-300">Day {nextPayday}</span> (semi-monthly)</p>
        <p className="mt-1">🏠 Rent + utilities: <span className="font-semibold text-[#b3382f]">Day {nextRent}</span></p>
      </div>
      <div className="rounded-lg bg-[#efdbab] p-3">
        <p className="mb-1 font-semibold text-[#4a2c14]">Happening now</p>
        {events.length === 0 ? (
          <p className="text-[#8a6a45]">Quiet day in San Isidro.</p>
        ) : (
          events.map((e) => (
            <p key={e.id} className="text-[#b45309]">🎉 {e.name}</p>
          ))
        )}
        <p className="mt-2 text-[11px] text-[#8a6a45]">Fiesta every 10 days — free food, good mood.</p>
      </div>
    </div>
  );
}
