import type { Ledger } from '../core/finance/ledger';
import { formatPeso } from '../types/money';

export function LedgerPanel({ ledger }: { ledger: Ledger }): JSX.Element {
  const rows = ledger.query().slice(-8).reverse();
  return (
    <section className="rounded-lg bg-white/5 p-3" aria-label="Ledger">
      <h2 className="mb-2 text-sm font-semibold">Ledger</h2>
      {rows.length === 0 ? (
        <p className="text-xs text-white/50">No transactions yet.</p>
      ) : (
        <ul className="space-y-1 text-xs">
          {rows.map((e) => (
            <li key={e.id} className="flex justify-between gap-2">
              <span className="truncate">{e.reason}</span>
              <span className={e.kind === 'salary' ? 'text-emerald-300' : 'text-rose-300'}>
                {e.kind === 'salary' ? '+' : '−'}
                {formatPeso(e.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
