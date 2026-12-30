import { useEffect } from 'react';
import { GameCanvas } from '../ui/GameCanvas';
import { TopBar } from '../ui/TopBar';
import { InventoryPanel } from '../ui/InventoryPanel';
import { LedgerPanel } from '../ui/LedgerPanel';
import { useGameStore } from '../state/store';

export function App(): JSX.Element {
  const clock = useGameStore((s) => s.clock);
  const wallet = useGameStore((s) => s.wallet);
  const needs = useGameStore((s) => s.needs);
  const inventory = useGameStore((s) => s.inventory);
  const ledger = useGameStore((s) => s.ledger);

  useEffect(() => {
    const t = setInterval(() => clock.tick(250), 250);
    return () => clearInterval(t);
  }, [clock]);

  return (
    <div className="flex min-h-screen flex-col gap-4 bg-[#10231b] p-4 text-white">
      <header className="flex items-baseline justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">DISKARTE</h1>
          <p className="text-xs text-white/60">Buhay at Hanapbuhay — M1 prototype</p>
        </div>
        <TopBar clock={clock} wallet={wallet} />
      </header>
      <main className="flex flex-1 gap-4">
        <GameCanvas />
        <aside className="flex w-72 flex-col gap-4">
          <InventoryPanel inventory={inventory} needs={needs} />
          <LedgerPanel ledger={ledger} />
        </aside>
      </main>
    </div>
  );
}
