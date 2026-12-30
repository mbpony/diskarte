import { ok, err, type Result } from '../../types/result';
import type { Centavos } from '../../types/money';
import { Wallet } from './wallet';
import { Ledger } from './ledger';

// Single choke point for all money movement (GDD §9.8).
export class TransactionService {
  constructor(private wallet: Wallet, private ledger: Ledger) {}
  purchase(amount: Centavos, reason: string, refId?: string): Result<void> {
    if (!this.wallet.canAfford(amount)) return err(`Insufficient funds for ${reason}`);
    const debit = this.wallet.debit(amount);
    if (!debit.ok) return debit;
    this.ledger.record('purchase', amount, this.wallet.total(), reason, refId);
    return ok(undefined);
  }
  salary(amount: Centavos, reason: string): Result<void> {
    const credit = this.wallet.credit(amount, 'bank');
    if (!credit.ok) return credit;
    this.ledger.record('salary', amount, this.wallet.total(), reason);
    return ok(undefined);
  }
}
