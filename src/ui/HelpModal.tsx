import { actions, useGameStore } from '../state/store';

const CONTROLS: [string, string][] = [
  ['WASD / Arrows', 'Walk around San Isidro'],
  ['E', 'Interact with the nearest building (or close its window)'],
  ['P', 'Open the phone'],
  ['Esc', 'Close the top window'],
  ['⏸ ▶ ▶▶ ▶▶▶', 'Pause / game speed'],
];

const HOW_TO_EARN: string[] = [
  'Favors (talk to neighbors at their workplaces — they pay reputation, some pay cash)',
  'Documents first, then apply at the Employment Center (rejections tell you what to fix)',
  'Work shifts 7 AM–6 PM; Food Stall pays daily at midnight, salaried jobs on the 15th & 30th',
  'Train skills to raise your hiring odds and unlock the Office Clerk path',
];

// §17.6 Help screen: controls + the "how do I earn money?" answer.
export function HelpModal(): JSX.Element | null {
  const open = useGameStore((s) => s.helpOpen);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4"
      onClick={() => actions.closeHelp()}
      role="dialog"
      aria-label="Help"
    >
      <div
        className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-xl border border-white/10 bg-[#16241d] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">Paano laruin — How to play</h2>
          <button
            className="rounded px-2 py-1 text-white/60 hover:bg-white/10 hover:text-white"
            onClick={() => actions.closeHelp()}
            aria-label="Close help"
          >
            ✕
          </button>
        </header>

        <section className="mb-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/60">Controls</h3>
          <dl className="space-y-1 text-sm">
            {CONTROLS.map(([key, action]) => (
              <div key={key} className="flex justify-between gap-3">
                <dt className="shrink-0 font-mono text-xs text-amber-200">{key}</dt>
                <dd className="text-right text-white/70">{action}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mb-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/60">How do I earn money?</h3>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-white/70">
            {HOW_TO_EARN.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </section>

        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/60">Surviving the first week</h3>
          <p className="text-sm text-white/70">
            Rent (₱180) and utilities (₱65) land every 7th day. Keep cash ready — overdue
            bills warn on your phone and retry daily. Eat before long blocks; starving
            doubles energy drain and tanks your shift performance.
          </p>
        </section>
      </div>
    </div>
  );
}
