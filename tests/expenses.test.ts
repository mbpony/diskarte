import { describe, expect, it } from 'vitest';
import { ExpenseService } from '../src/core/economy/expenses';
import { expenseSchema } from '../src/data/schemas';
import expensesJson from '../src/data/expenses.json';
import { toCentavos } from '../src/types/money';

const defs = expenseSchema.array().parse(expensesJson);

describe('ExpenseService (rent & utilities, GDD §9.6)', () => {
  it('charges weekly bills on every 7th day', () => {
    const e = new ExpenseService(defs);
    const charges = e.dueOn(7);
    expect(charges).toHaveLength(2);
    const rent = charges.find((c) => c.expenseId === 'exp_rent');
    expect(rent?.amount).toBe(18000);
    expect(rent?.label).toBe('Boarding house rent');
    expect(e.dueOn(8)).toEqual([]);
    expect(e.dueOn(14)).toHaveLength(2);
  });

  it('retries unpaid bills daily as overdue', () => {
    const e = new ExpenseService(defs);
    e.markUnpaid('exp_rent', toCentavos(18000), 7);
    const nextDay = e.dueOn(8);
    expect(nextDay).toHaveLength(1);
    expect(nextDay[0]?.expenseId).toBe('exp_rent');
    expect(nextDay[0]?.label).toMatch(/overdue/);
    e.clearOverdue('exp_rent');
    expect(e.dueOn(8)).toEqual([]);
    expect(e.overdueCount()).toBe(0);
  });

  it('does not double-book overdue bills', () => {
    const e = new ExpenseService(defs);
    e.markUnpaid('exp_rent', toCentavos(18000), 7);
    e.markUnpaid('exp_rent', toCentavos(99999), 9);
    const charges = e.dueOn(14); // weekly charge + overdue, deduped
    const rentCharges = charges.filter((c) => c.expenseId === 'exp_rent');
    expect(rentCharges).toHaveLength(1);
    expect(rentCharges[0]?.amount).toBe(18000);
  });
});
