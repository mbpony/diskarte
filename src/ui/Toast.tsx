import { useEffect } from 'react';
import { actions, useGameStore } from '../state/store';

export function Toast(): JSX.Element | null {
  const toast = useGameStore((s) => s.toast);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(actions.clearToast, 3500);
    return () => clearTimeout(t);
  }, [toast]);
  if (!toast) return null;
  return (
    <div className="pix-panel fixed bottom-24 left-1/2 z-50 max-w-[92vw] -translate-x-1/2 px-4 py-2 text-center text-sm shadow-xl">
      {toast}
    </div>
  );
}
