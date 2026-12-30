import { toCentavos, type Centavos } from '../../types/money';
import { ok, err, type Result } from '../../types/result';

export interface WalletState { cash: Centavos; bank: Centavos; }
export class Wallet {
  private state: WalletState = { cash: toCentavos(500000), bank: toCentavos(0) };
  balance(): WalletState { return { ...this.state }; }
  restore(state: WalletState): void { this.state = { ...state }; }
  total(): Centavos { return toCentavos(this.state.cash + this.state.bank); }
  canAfford(amount: Centavos): boolean { return this.total() >= amount; }
  debit(amount: Centavos, from: 'cash' | 'bank' = 'cash'): Result<void> {
    if (amount < 0) return err('Amount cannot be negative');
    if (from === 'bank') return this.debitBank(amount);
    if (!this.canAfford(amount)) return err('Insufficient funds');
    // Purchases drain cash first, then bank.
    const cashDebit = Math.min(this.state.cash, amount);
    const bankDebit = amount - cashDebit;
    this.state = {
      cash: toCentavos(this.state.cash - cashDebit),
      bank: toCentavos(this.state.bank - bankDebit),
    };
    return ok(undefined);
  }

  // Withdrawals (e.g. withheld contributions) come from the bank account only.
  debitBank(amount: Centavos): Result<void> {
    if (amount < 0) return err('Amount cannot be negative');
    if (this.state.bank < amount) return err('Insufficient bank funds');
    this.state = { ...this.state, bank: toCentavos(this.state.bank - amount) };
    return ok(undefined);
  }
  credit(amount: Centavos, to: 'cash' | 'bank' = 'cash'): Result<void> {
    if (amount < 0) return err('Amount cannot be negative');
    this.state = to === 'cash'
      ? { ...this.state, cash: toCentavos(this.state.cash + amount) }
      : { ...this.state, bank: toCentavos(this.state.bank + amount) };
    return ok(undefined);
  }
}
