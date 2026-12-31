import { toCentavos, type Centavos } from '../../types/money';
import type { ExpenseData } from '../../data/types';

export interface ExpenseCharge { expenseId: string; amount: Centavos; label: string; }

// Recurring bills (rent, utilities). Unpaid charges become overdue and retry daily.
export class ExpenseService {
  private overdue = new Map<string, { amount: Centavos; dayDue: number }>();

  constructor(private defs: ExpenseData[]) {}

  private name(id: string): string { return this.defs.find((d) => d.id === id)?.name ?? id; }

  // Backgrounds can add obligations (e.g. family support) at character creation.
  private extras: ExpenseData[] = [];
  addExpense(def: ExpenseData): void {
    if (!this.defs.some((d) => d.id === def.id)) {
      this.defs.push(def);
      this.extras.push(def);
    }
  }

  // Relocation: the rent line changes amount, same id and cadence.
  setRentAmount(amountCentavos: number): void {
    const def = this.defs.find((d) => d.id === 'exp_rent');
    if (def) def.amountCentavos = amountCentavos;
  }

  // Definitions beyond the global catalog (§9.6 background obligations) —
  // persisted so they survive save/load.
  extrasSnapshot(): ExpenseData[] { return this.extras.map((d) => ({ ...d })); }
  restoreExtras(defs: ExpenseData[]): void {
    for (const def of defs) this.addExpense(def);
  }

  dueOn(day: number): ExpenseCharge[] {
    const charges: ExpenseCharge[] = [];
    for (const d of this.defs) {
      if (day % d.chargeDayMod !== 0) continue;
      const existing = this.overdue.get(d.id);
      charges.push(existing
        ? { expenseId: d.id, amount: existing.amount, label: `${d.name} (overdue)` }
        : { expenseId: d.id, amount: toCentavos(d.amountCentavos), label: d.name });
    }
    for (const [id, o] of this.overdue) {
      if (charges.some((c) => c.expenseId === id)) continue;
      charges.push({ expenseId: id, amount: o.amount, label: `${this.name(id)} (overdue)` });
    }
    return charges;
  }

  markUnpaid(expenseId: string, amount: Centavos, day: number): void {
    if (!this.overdue.has(expenseId)) this.overdue.set(expenseId, { amount, dayDue: day });
  }
  clearOverdue(expenseId: string): void { this.overdue.delete(expenseId); }
  overdueCount(): number { return this.overdue.size; }
  overdueExpenseIds(): string[] { return [...this.overdue.keys()]; }
  overdueSnapshot(): [string, { amount: Centavos; dayDue: number }][] {
    return [...this.overdue.entries()].map(([id, o]) => [id, { ...o }]);
  }
  restoreOverdue(entries: [string, { amount: Centavos; dayDue: number }][]): void {
    this.overdue = new Map(entries);
  }
}
