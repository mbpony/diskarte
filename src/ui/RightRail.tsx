import { actions, useGameStore } from '../state/store';

// r42: right-edge quick rail — Bag, Outfit, Phone, Goals, Menu.
// Replaces the always-on side column; panels open as parchment dialogs.

const ITEMS = [
  { id: 'bag', icon: '🎒', label: 'Bag' },
  { id: 'outfit', icon: '👕', label: 'Outfit' },
  { id: 'phone', icon: '📱', label: 'Phone' },
  { id: 'goals', icon: '⭐', label: 'Goals' },
  { id: 'menu', icon: '📋', label: 'Menu' },
] as const;

export function RightRail(): JSX.Element {
  const sidePanel = useGameStore((s) => s.sidePanel);
  const phoneOpen = useGameStore((s) => s.phoneOpen);

  return (
    <nav
      className="rail fixed right-1.5 top-[38%] z-30 flex flex-col gap-1.5"
      aria-label="Quick actions"
    >
      {ITEMS.map((it) => {
        const active = it.id === 'phone' ? phoneOpen : sidePanel === it.id;
        return (
          <button
            key={it.id}
            className={`pix-icon-btn ${active ? 'on' : ''}`}
            onClick={() => {
              if (it.id === 'phone') actions.togglePhone();
              else actions.openSidePanel(it.id);
            }}
            aria-label={it.label}
            aria-pressed={active}
          >
            <span className="text-lg leading-none">{it.icon}</span>
            <span>{it.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
