import { actions, useGameStore } from '../state/store';
import { InventoryPanel } from './InventoryPanel';
import { LifeGoalPanel } from './LifeGoalPanel';
import { WardrobeSection } from './WardrobeSection';
import { LedgerPanel } from './LedgerPanel';
import { PayStubPanel } from './PayStubPanel';
import { SavePanel } from './SavePanel';
import { PanelModal } from './PanelModal';
import { BARANGAYS, barangayById } from '../game/brgy';

// r42: content of the right-rail side panels (Bag / Outfit / Goals / Menu).

export function SidePanels(): JSX.Element | null {
  const sidePanel = useGameStore((s) => s.sidePanel);
  const ledger = useGameStore((s) => s.ledger);
  const barangay = useGameStore((s) => s.barangay);
  if (!sidePanel) return null;
  const close = actions.closeSidePanel;
  const current = barangayById(barangay);

  if (sidePanel === 'bag') {
    return (
      <PanelModal title="🎒 Bag" onClose={close}>
        <InventoryPanel />
      </PanelModal>
    );
  }
  if (sidePanel === 'outfit') {
    return (
      <PanelModal title="👕 Outfit" onClose={close}>
        <WardrobeSection />
      </PanelModal>
    );
  }
  if (sidePanel === 'goals') {
    return (
      <PanelModal title="⭐ Life Goals" onClose={close}>
        <LifeGoalPanel />
      </PanelModal>
    );
  }
  // Menu — settings/help/ledger/pay stub/save + the barangay map.
  return (
    <PanelModal title="📋 Menu" onClose={close} wide>
      <div className="mb-3 grid grid-cols-3 gap-1.5">
        <button className="pix-btn px-2 py-2 text-xs" onClick={() => actions.openSettings()}>
          ⚙️ Settings
        </button>
        <button className="pix-btn px-2 py-2 text-xs" onClick={() => actions.openHelp()}>
          ❓ Help
        </button>
        <button className="pix-btn px-2 py-2 text-xs" onClick={() => actions.saveNow()}>
          💾 Save
        </button>
      </div>

      <div className="pix-panel-2 mb-3 p-2.5">
        <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide">🗺️ Mapa ng Barangay</h3>
        <ul className="space-y-1.5">
          {BARANGAYS.map((b) => {
            const here = b.id === barangay;
            return (
              <li key={b.id} className={`rounded-md border-2 border-[#4a2c14] px-2 py-1.5 ${here ? 'bg-[#c8e6cd]' : 'bg-[#f7e7c6]'}`}>
                <p className="text-xs font-bold">
                  {here ? '📍 ' : '🚏 '}
                  {b.name} {here && <span className="text-[10px] font-semibold text-[#1f5c33]">(dito ka)</span>}
                </p>
                <p className="text-[10px] leading-snug text-[#6b4226]">{b.tagline}</p>
              </li>
            );
          })}
        </ul>
        <p className="mt-1.5 text-[10px] text-[#8a6a45]">
          Sakay sa terminal: {current?.short ?? 'San Isidro'} →₱10–₱18, 15–25 min. Magtanong sa
          route board kung saan bababa.
        </p>
      </div>

      <div className="space-y-3">
        <PayStubPanel />
        <LedgerPanel ledger={ledger} />
        <SavePanel />
      </div>
    </PanelModal>
  );
}
