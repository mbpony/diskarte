import { ok, err, type Result } from '../../types/result';
import { toCentavos, formatPeso, type Centavos } from '../../types/money';
import { Wallet } from './wallet';
import { Ledger } from './ledger';

// Single choke point for all money movement (GDD §9.8).
export class TransactionService {
  constructor(private wallet: Wallet, private ledger: Ledger) {}
  purchase(amount: Centavos, reason: string, refId?: string): Result<void> {
    // §17.5: errors say what failed AND the numbers.
    if (!this.wallet.canAfford(amount)) {
      return err(`Not enough money for ${reason} — need ${formatPeso(amount)}, have ${formatPeso(this.wallet.total())}.`);
    }
    const debit = this.wallet.debit(amount);
    if (!debit.ok) return debit;
    this.ledger.record('purchase', amount, this.wallet.total(), reason, refId);
    return ok(undefined);
  }
  // §9.5 Accounts: transfers between cash and bank. Zero-delta ledger rows —
  // conservation invariants are untouched by moving money between pockets.
  transfer(to: 'bank' | 'cash', amount: Centavos, reason: string): Result<void> {
    if (amount <= 0) return err('Transfer amount must be positive');
    if (to === 'bank') {
      if (this.wallet.balance().cash < amount) {
        return err(`Not enough cash to deposit — need ${formatPeso(amount)}, have ${formatPeso(this.wallet.balance().cash)} in cash.`);
      }
      const moved = this.wallet.debit(amount);
      if (!moved.ok) return moved;
      const credited = this.wallet.credit(amount, 'bank');
      if (!credited.ok) return credited;
    } else {
      if (this.wallet.balance().bank < amount) {
        return err(`Not enough bank funds to withdraw — need ${formatPeso(amount)}, have ${formatPeso(this.wallet.balance().bank)} in the bank.`);
      }
      const moved = this.wallet.debitBank(amount);
      if (!moved.ok) return moved;
      const credited = this.wallet.credit(amount, 'cash');
      if (!credited.ok) return credited;
    }
    this.ledger.record('transfer', toCentavos(0), this.wallet.total(), reason);
    return ok(undefined);
  }

  salary(amount: Centavos, reason: string): Result<void> {
    const credit = this.wallet.credit(amount, 'bank');
    if (!credit.ok) return credit;
    this.ledger.record('salary', amount, this.wallet.total(), reason);
    return ok(undefined);
  }
  // Withheld amounts: gross was credited, this debits the share — wallet ends net.
  deduction(amount: Centavos, kind: 'contribution' | 'tax', reason: string): Result<void> {
    const debit = this.wallet.debitBank(amount);
    if (!debit.ok) return err(`Could not record ${reason}`);
    this.ledger.record(kind, amount, this.wallet.total(), reason);
    return ok(undefined);
  }

  // Event money: found cash credits the pocket; forced expenses debit cash only.
  eventCash(amount: Centavos, reason: string): Result<void> {
    if (amount >= 0) {
      const credit = this.wallet.credit(amount, 'cash');
      if (!credit.ok) return credit;
      this.ledger.record('event', amount, this.wallet.total(), reason);
      return ok(undefined);
    }
    const debit = this.wallet.debit(toCentavos(-amount), 'cash');
    if (!debit.ok) return err(`Not enough cash for ${reason}`);
    this.ledger.record('event', amount, this.wallet.total(), reason);
    return ok(undefined);
  }
}
