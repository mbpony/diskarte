import { useGameStore } from '../state/store';
import { formatPesoShort } from '../types/money';

// §12.7 / §25.11: the pay stub answers "why is my pay this amount?".
export function PayStubPanel(): JSX.Element | null {
  const sim = useGameStore((s) => s.sim);
  const stub = sim.getPayStub();
  if (!stub) return null;

  return (
    <section className="rounded-lg bg-[#efdbab] p-3" aria-label="Pay stub">
      <h2 className="mb-1.5 text-sm font-semibold">Last pay stub</h2>
      <p className="text-[11px] text-[#8a6a45]">{stub.periodLabel} · {stub.daysPaid} day{stub.daysPaid > 1 ? 's' : ''}</p>
      <dl className="mt-2 space-y-1 text-xs">
        <div className="flex justify-between">
          <dt className="text-[#6b4226]">Gross</dt>
          <dd>{formatPesoShort(stub.gross)}</dd>
        </div>
        {stub.deductions.map((d) => (
          <div key={d.id} className="flex justify-between text-[#8a6a45]">
            <dt>− {d.label}</dt>
            <dd>{formatPesoShort(d.amount)}</dd>
          </div>
        ))}
        <div className="flex justify-between border-t border-[#4a2c14]/35 pt-1 font-semibold">
          <dt>Net to bank</dt>
          <dd className="text-emerald-300">{formatPesoShort(stub.net)}</dd>
        </div>
      </dl>
    </section>
  );
}
