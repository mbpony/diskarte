import type { ReactNode } from 'react';

// r42: parchment dialog shell used by the right-rail side panels.
interface PanelModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}

export function PanelModal({ title, onClose, children, wide = false }: PanelModalProps): JSX.Element {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3"
      onClick={onClose}
      role="presentation"
    >
      <div
        className={`pix-panel max-h-[86dvh] w-full overflow-y-auto p-3.5 sm:p-4 ${wide ? 'max-w-lg' : 'max-w-md'}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={title}
      >
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <h2 className="text-base font-bold sm:text-lg">{title}</h2>
          <button className="pix-btn px-2.5 py-1 text-sm leading-none" onClick={onClose} aria-label="Close panel">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
