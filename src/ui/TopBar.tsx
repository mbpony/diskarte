import type { Clock } from '../core/time/clock';
import type { Wallet } from '../core/finance/wallet';
import { formatPeso } from '../types/money';

export function TopBar({ clock, wallet }: { clock: Clock; wallet: Wallet }): JSX.Element {
  const balance = wallet.balance();
  return (
    <div className="flex gap-4 text-sm">
      <span>{clock.format()}</span>
      <span>Cash {formatPeso(balance.cash)}</span>
      <span>Bank {formatPeso(balance.bank)}</span>
    </div>
  );
}
