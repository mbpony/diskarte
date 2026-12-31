import { actions, useGameStore } from '../state/store';
import { formatPesoShort, toCentavos } from '../types/money';

// §9.5 bank counter: transfers, §9.9 loans finally have a door, and the
// relocation desk (cheaper rent across the river — §5.3).
export function BankSection(): JSX.Element {
  useGameStore((s) => s.frame); // live balances + standing
  const { sim, wallet } = useGameStore.getState();
  const balance = wallet.balance();
  const info = sim.loansInfo();
  const rent = sim.rentInfo();
  const standingPct = Math.round(info.standing);

  return (
    <>
      <section className="mt-3 rounded-lg bg-white/5 p-3">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/60">
          Teller · cash & savings
        </h3>
        <div className="mb-3 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-lg bg-white/5 p-2.5">
            <p className="text-[11px] text-white/50">Cash in pocket</p>
            <p className="font-bold">{formatPesoShort(balance.cash)}</p>
          </div>
          <div className="rounded-lg bg-emerald-400/10 p-2.5">
            <p className="text-[11px] text-white/50">Savings account</p>
            <p className="font-bold text-emerald-300">{formatPesoShort(balance.bank)}</p>
          </div>
        </div>

        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-white/50">Deposit</p>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {[50000, 100000].map((c) => (
            <ChipButton key={`d${c}`} label={formatPesoShort(toCentavos(c))} onClick={() => actions.bankTransfer('deposit', c)} />
          ))}
          <ChipButton label="All cash" onClick={() => actions.bankTransfer('deposit', -1)} />
        </div>

        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-white/50">Withdraw</p>
        <div className="flex flex-wrap gap-1.5">
          {[50000, 100000].map((c) => (
            <ChipButton key={`w${c}`} label={formatPesoShort(toCentavos(c))} onClick={() => actions.bankTransfer('withdraw', c)} />
          ))}
          <ChipButton label="All" onClick={() => actions.bankTransfer('withdraw', -1)} />
        </div>
      </section>

      <section className="mt-3 rounded-lg bg-white/5 p-3">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/60">
          Loans · credit standing {standingPct}/100
        </h3>
        <div className="mb-2 h-2 w-full overflow-hidden rounded bg-white/10">
          <div
            className={`h-full ${standingPct >= 70 ? 'bg-emerald-400' : standingPct >= 40 ? 'bg-amber-400' : 'bg-rose-400'}`}
            style={{ width: `${standingPct}%` }}
          />
        </div>
        <p className="mb-3 text-[11px] text-white/40">
          Miss an installment and standing drops — future loans get pricier. Pay on time and it climbs.
        </p>
        {info.quotes.map((q) => (
          <div key={q.periods} className="mb-2 rounded-lg bg-white/5 p-2.5 text-sm">
            <div className="flex items-baseline justify-between">
              <span className="font-semibold">{formatPesoShort(q.principal)}</span>
              <span className="text-xs text-white/60">
                {q.periods} weekly · {formatPesoShort(q.installment)}/wk
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-[11px] text-white/40">total {formatPesoShort(q.total)}</span>
              <ChipButton label="Take this loan" onClick={() => actions.takeLoan(q.principal, q.periods)} />
            </div>
          </div>
        ))}
        {info.open.length > 0 && (
          <div className="mt-2 rounded-lg bg-amber-400/10 p-2.5 text-xs">
            <p className="mb-1 font-semibold text-amber-200">Active loans</p>
            {info.open.map((l) => (
              <p key={l.id} className="text-white/70">
                {formatPesoShort(l.installment)} due <span className="text-amber-200">Day {l.nextDueDay}</span>
                {' · '}{l.periodsLeft} installments left{l.missed > 0 ? ` · ${l.missed} missed` : ''}
              </p>
            ))}
          </div>
        )}
      </section>

      <section className="mt-3 rounded-lg bg-white/5 p-3">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/60">
          Moving desk · rent today
        </h3>
        <p className="mb-2 text-xs text-white/60">
          Current rent: <span className="font-semibold">{formatPesoShort(rent.rentCentavos)}/week</span>
          {' · '}home: {rent.home === 'sta_elena' ? 'Sta. Elena' : 'San Isidro'}
        </p>
        <p className="text-[11px] text-white/40">
          The boarding house in Sta. Elena rents at ₱140/week — cheaper, but the jeepney line rides cost fare.
        </p>
        <div className="mt-2">
          {rent.home === 'san_isidro' ? (
            <ChipButton label="Move to Sta. Elena (₱500)" onClick={() => actions.relocate('poi_se_homes')} />
          ) : (
            <ChipButton label="Move back to San Isidro (₱500)" onClick={() => actions.relocate('poi_home')} />
          )}
        </div>
      </section>
    </>
  );
}

function ChipButton(props: { label: string; onClick: () => void }): JSX.Element {
  return (
    <button
      className="rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/20"
      onClick={props.onClick}
    >
      {props.label}
    </button>
  );
}
