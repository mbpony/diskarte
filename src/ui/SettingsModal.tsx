import { actions, useGameStore, type Settings } from '../state/store';

const TEXT_SCALES: { id: Settings['textScale']; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'large', label: 'Large (1.25×)' },
];

// §17.6 Settings screen + §27 text-scale budget.
export function SettingsModal(): JSX.Element | null {
  const open = useGameStore((s) => s.settingsOpen);
  const settings = useGameStore((s) => s.settings);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4"
      onClick={() => actions.closeSettings()}
      role="dialog"
      aria-label="Settings"
    >
      <div
        className="w-full max-w-sm rounded-xl border border-[#4a2c14]/35 bg-[#16241d] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">Settings</h2>
          <button
            className="rounded px-2 py-1 text-[#6b4226] hover:bg-[#e6d2a6] hover:text-[#4a2c14]"
            onClick={() => actions.closeSettings()}
            aria-label="Close settings"
          >
            ✕
          </button>
        </header>

        <section className="mb-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6b4226]">Text size</h3>
          <div className="flex gap-2">
            {TEXT_SCALES.map((t) => (
              <button
                key={t.id}
                className={`rounded-lg border px-4 py-2 text-sm ${
                  settings.textScale === t.id
                    ? 'border-amber-400 bg-amber-400/10 text-[#b45309]'
                    : 'border-[#4a2c14]/35 bg-[#efdbab] text-[#4a2c14] hover:bg-[#e6d2a6]'
                }`}
                onClick={() => actions.updateSettings({ textScale: t.id })}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-[#8a6a45]">Scales the whole interface (§27: 1.25× without layout break).</p>
        </section>

        <section className="mb-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6b4226]">Sound (§16.3 placeholder audio)</h3>
          <label className="flex cursor-pointer items-center justify-between rounded-lg bg-[#efdbab] p-3 text-sm">
            <span>Ambience, UI sounds, and day/night music</span>
            <input
              type="checkbox"
              className="h-5 w-5 accent-amber-400"
              checked={settings.sound}
              onChange={(e) => actions.updateSettings({ sound: e.target.checked })}
            />
          </label>
        </section>

        <section className="mb-2">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6b4226]">Day summary</h3>
          <label className="flex cursor-pointer items-center justify-between rounded-lg bg-[#efdbab] p-3 text-sm">
            <span>Show the wrap-up card after sleeping</span>
            <input
              type="checkbox"
              className="h-5 w-5 accent-amber-400"
              checked={settings.showDaySummary}
              onChange={(e) => actions.updateSettings({ showDaySummary: e.target.checked })}
            />
          </label>
          <p className="mt-1 text-[11px] text-[#8a6a45]">The ledger and phone always have the full record.</p>
        </section>

        <p className="mt-3 text-[10px] text-[#8a6a45]">
          Preferences persist in this browser, separate from your save.
        </p>
      </div>
    </div>
  );
}
