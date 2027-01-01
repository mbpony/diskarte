import { actions, useGameStore } from '../state/store';
import { storageMode } from '../persistence/save';

export function SavePanel(): JSX.Element {
  const clock = useGameStore((s) => s.clock);
  return (
    <section className="rounded-lg bg-[#efdbab] p-3" aria-label="Save and load">
      <h2 className="mb-2 text-sm font-semibold">Save</h2>
      <p className="mb-2 text-[11px] text-[#8a6a45]">
        Autosaves when you sleep · storage: {storageMode() === 'localStorage' ? 'browser' : 'session'}
      </p>
      <div className="flex flex-wrap gap-1.5">
        <button
          className="rounded bg-[#e6d2a6] px-2 py-1 text-xs hover:bg-[#dcc694]"
          onClick={() => actions.saveNow()}
        >
          Save now
        </button>
        <button
          className="rounded bg-[#e6d2a6] px-2 py-1 text-xs hover:bg-[#dcc694]"
          onClick={() => actions.loadAutosave()}
        >
          Load
        </button>
        <button
          className="rounded bg-rose-500/30 px-2 py-1 text-xs text-rose-100 hover:bg-rose-500/50"
          onClick={() => actions.openCreation()}
          title="Start over with a new character"
        >
          New game
        </button>
        <button
          className="rounded bg-[#e6d2a6] px-2 py-1 text-xs text-[#4a2c14] hover:bg-[#dcc694]"
          onClick={() => actions.toTitle()}
        >
          Main menu
        </button>
        <button
          className="rounded bg-[#e6d2a6] px-2 py-1 text-xs text-[#4a2c14] hover:bg-[#dcc694]"
          onClick={() => actions.openSettings()}
        >
          ⚙ Settings
        </button>
      </div>
      <p className="mt-2 text-[10px] text-[#8a6a45]">{clock.format()}</p>
    </section>
  );
}
