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
    <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-black/85 px-4 py-2 text-sm text-white shadow-xl">
      {toast}
    </div>
  );
}
