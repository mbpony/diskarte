import { useState } from 'react';
import { actions, useGameStore } from '../state/store';
import { formatPesoShort, toCentavos } from '../types/money';

// §17.3 shopping hub: the mall is ONE POI with departments (vendors).
export function MallSection(): JSX.Element {
  useGameStore((s) => s.frame); // live prices
  const { data, priceEngine, wallet } = useGameStore.getState();
  const departments: { id: string; label: string; icon: string }[] = [
    { id: 'shop_mall_electronics', label: 'Electronics', icon: '📱' },
    { id: 'shop_mall_fashion', label: 'Fashion', icon: '👟' },
    { id: 'shop_mall_jewelry', label: 'Jewelry', icon: '💎' },
    { id: 'shop_mall_grocery', label: 'Groceries', icon: '🛒' },
  ];
  // hooks stay above any early return (rules-of-hooks)
  const [active, setActive] = useState(departments[0]!.id);
  const poi = data.pois.find((p) => p.id === 'poi_mall');
  if (!poi) return <></>;
  const items = data.items.filter((i) => i.vendors.includes(active));
  const cash = wallet.balance();
  const cashTotal = cash.cash + cash.bank;

  return (
    <Section title="The Galleria · store hub">
      <div className="mb-2 grid grid-cols-4 gap-1.5">
        {departments.map((d) => (
          <button
            key={d.id}
            className={`rounded-lg px-2 py-2 text-center text-[11px] font-semibold ${
              active === d.id
                ? 'bg-fuchsia-400/20 text-fuchsia-200 ring-1 ring-fuchsia-300/40'
                : 'bg-white/5 text-white/60 hover:bg-white/10'
            }`}
            onClick={() => setActive(d.id)}
          >
            <span className="block text-lg leading-none">{d.icon}</span>
            {d.label}
          </button>
        ))}
      </div>
      <p className="mb-1.5 text-[11px] text-white/40">
        Prices follow the weekly market. Expensive tastes, expensive tags — the bank is across the river.
      </p>
      <ul className="space-y-1.5">
        {items.map((item) => {
          const price = priceEngine.priceOf(item.id);
          const affordable = cashTotal >= price;
          return (
            <li key={item.id} className="flex items-center justify-between gap-2 text-sm">
              <span>
                {item.name}
                <span className="ml-2 text-xs text-white/50">{formatPesoShort(price)}</span>
                <span className="ml-1.5 text-[10px] text-white/35">
                  mood +{item.effects.mood ?? 0}
                </span>
              </span>
              <button
                className={`shrink-0 rounded px-2.5 py-1 text-xs font-semibold ${
                  affordable
                    ? 'bg-amber-400 text-black hover:bg-amber-300'
                    : 'bg-white/10 text-white/40'
                }`}
                disabled={!affordable}
                onClick={() => actions.run((s) => s.buyItem(item.id, poi.id), 'coin')}
              >
                {affordable ? 'Buy' : 'Save up'}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[11px] text-white/40">
        Buying drains cash first, then your savings — deposits count. Wallet right now:{' '}
        {formatPesoShort(toCentavos(cashTotal))}
      </p>
    </Section>
  );
}

function Section(props: { title: string; children: React.ReactNode }): JSX.Element {
  return (
    <section className="mt-3 rounded-lg bg-white/5 p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/60">{props.title}</h3>
      {props.children}
    </section>
  );
}
