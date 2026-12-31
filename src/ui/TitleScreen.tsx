import { actions } from '../state/store';
import { loadGame } from '../persistence/save';

const APP_VERSION = __APP_VERSION__;

export function TitleScreen(): JSX.Element {
  const hasSave = loadGame() !== null;
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#0c1a14] p-6 text-white">
      <img
        src="./og.png"
        alt=""
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0c1a14]/60 via-transparent to-[#0c1a14]/80" />
      <div className="relative z-10 max-w-md text-center">
        <p className="mb-2 text-xs uppercase tracking-[0.3em] text-amber-300/80">Isang barangay. Isang buhay.</p>
        <h1 className="text-6xl font-black tracking-tight text-amber-300">DISKARTE</h1>
        <p className="mt-2 text-lg font-semibold text-white/80">Buhay at Hanapbuhay</p>
        <p className="mt-4 text-sm italic text-white/50">
          “Start with what you have. Build what comes next.”
        </p>

        <div className="mt-10 flex flex-col gap-2">
          {hasSave && (
            <button
              className="rounded-lg bg-amber-400 px-6 py-3 font-bold text-black hover:bg-amber-300"
              onClick={() => actions.continueGame()}
            >
              Continue
            </button>
          )}
          <button
            className={`rounded-lg px-6 py-3 font-bold ${
              hasSave ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-amber-400 text-black hover:bg-amber-300'
            }`}
            onClick={() => actions.openCreation()}
          >
            Bagong buhay — New game
          </button>
        </div>

        <p className="mt-10 text-[11px] text-white/30">
          v{APP_VERSION} · single-player · offline · your save lives in this browser
        </p>
      </div>
    </div>
  );
}
