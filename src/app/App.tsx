import { useEffect } from 'react';
import { GameCanvas } from '../ui/GameCanvas';
import { TopBar } from '../ui/TopBar';
import { InventoryPanel } from '../ui/InventoryPanel';
import { LedgerPanel } from '../ui/LedgerPanel';
import { SavePanel } from '../ui/SavePanel';
import { InteractionModal } from '../ui/InteractionModal';
import { Toast } from '../ui/Toast';
import { FRAME_MS, actions, useGameStore } from '../state/store';

export function App(): JSX.Element {
  // Subscribing to frame forces a re-render after every simulation tick.
  const frame = useGameStore((s) => s.frame);
  void frame;

  useEffect(() => {
    const t = setInterval(actions.tickFrame, FRAME_MS);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="flex min-h-screen flex-col gap-4 bg-[#10231b] p-4 text-white">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">DISKARTE</h1>
          <p className="text-xs text-white/60">Buhay at Hanapbuhay — M1 prototype</p>
        </div>
        <TopBar />
      </header>
      <main className="flex flex-1 gap-4">
        <GameCanvas />
        <aside className="flex w-72 flex-col gap-4">
          <InventoryPanel />
          <LedgerPanel ledger={useGameStore((s) => s.ledger)} />
          <SavePanel />
        </aside>
      </main>
      <InteractionModal />
      <Toast />
    </div>
  );
}
