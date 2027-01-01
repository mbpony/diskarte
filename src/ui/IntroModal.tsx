import { actions, useGameStore } from '../state/store';

// §4.2: skippable lore intro (≤30 seconds, dismissible).
export function IntroModal(): JSX.Element | null {
  const lorePending = useGameStore((s) => s.lorePending);
  if (!lorePending) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" role="dialog" aria-label="Welcome">
      <div className="max-w-md rounded-xl border border-white/10 bg-[#0c1a14] p-6 text-center text-white shadow-2xl">
        <p className="text-xs uppercase tracking-[0.25em] text-amber-300/80">Barangay San Isidro</p>
        <h2 className="mt-2 text-2xl font-black text-amber-300">Bagong simula.</h2>
        <p className="mt-4 text-sm leading-relaxed text-white/70">
          You step off the tricycle with a bag, a pocket of cash, and a name people
          will learn to say right. The bakery smells like pandesal. Ate Liza's job
          board already has three openings. Rent is due in seven days.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-white/70">
          Nobody here will hand you anything — but nobody will stop you either.
          <span className="block mt-1 italic text-amber-200/80">
            Start with what you have. Build what comes next.
          </span>
        </p>
        <button
          className="mt-6 w-full rounded-lg bg-amber-400 px-4 py-3 font-bold text-black hover:bg-amber-300"
          onClick={() => actions.dismissLore()}
        >
          Simulan ang buhay
        </button>
        <p className="mt-2 text-[10px] text-white/30">Takes about 20 seconds to read. Skippable, always.</p>
      </div>
    </div>
  );
}
