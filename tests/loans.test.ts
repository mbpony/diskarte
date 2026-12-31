import { describe, expect, it } from 'vitest';
import {
  CREDIT_MISS_PENALTY,
  CREDIT_START,
  LoanService,
  periodPayment,
  quoteRateBps,
  totalCost,
} from '../src/core/finance/loans';
import { toCentavos } from '../src/types/money';
import { makeGame } from './helpers';

describe('credit standing → rate (GDD §9.9)', () => {
  it('perfect standing quotes the base rate', () => {
    expect(quoteRateBps(100)).toBe(300);
    expect(quoteRateBps(CREDIT_START)).toBe(300 + 30 * 8);
  });

  it('missed payments raise the rate monotonically; repairs lower it', () => {
    const loans = new LoanService();
    const start = loans.creditStanding;
    loans.markMissed('loan_none'); // no such loan — standing still drops? No: unknown loans are ignored
    expect(loans.creditStanding).toBe(start);
    const l = loans.take({ principalCentavos: toCentavos(1000000), rateBps: quoteRateBps(loans.creditStanding), periods: 4, dueEveryDays: 7 }, 1);
    loans.markMissed(l.id);
    expect(loans.creditStanding).toBe(start - CREDIT_MISS_PENALTY);
    const worse = quoteRateBps(loans.creditStanding);
    loans.markMissed(l.id);
    expect(quoteRateBps(loans.creditStanding)).toBeGreaterThan(worse);
    for (let i = 0; i < 5; i++) loans.markPaid(l.id);
    expect(loans.creditStanding).toBeGreaterThan(start - 2 * CREDIT_MISS_PENALTY);
  });

  it('standing is clamped to [0, 100]', () => {
    const loans = new LoanService();
    const l = loans.take({ principalCentavos: toCentavos(500000), rateBps: 300, periods: 20, dueEveryDays: 7 }, 1);
    for (let i = 0; i < 30; i++) loans.markMissed(l.id);
    expect(loans.creditStanding).toBe(0);
    const l2 = loans.take({ principalCentavos: toCentavos(500000), rateBps: 300, periods: 20, dueEveryDays: 7 }, 1);
    for (let i = 0; i < 30; i++) loans.markPaid(l2.id);
    expect(loans.creditStanding).toBe(100);
  });
});

describe('amortization math (integer centavos)', () => {
  it('zero interest divides the principal into whole centavos', () => {
    expect(periodPayment(toCentavos(1000000), 0, 4)).toBe(250000);
    expect(periodPayment(toCentavos(1000001), 0, 4)).toBe(250001); // ceil, never underpays
  });

  it('installments sum to at least the principal (lender never loses)', () => {
    const pay = periodPayment(toCentavos(500000), 575, 6);
    expect(totalCost(toCentavos(500000), 575, 6)).toBeGreaterThanOrEqual(500000);
    expect(pay * 6).toBe(totalCost(toCentavos(500000), 575, 6));
  });

  it('higher standing → cheaper total cost', () => {
    const good = totalCost(toCentavos(1000000), quoteRateBps(100), 6);
    const bad = totalCost(toCentavos(1000000), quoteRateBps(40), 6);
    expect(bad).toBeGreaterThan(good);
  });
});

describe('due dates and settlement', () => {
  it('first installment is due one period after start, then every period', () => {
    const loans = new LoanService();
    const l = loans.take({ principalCentavos: toCentavos(1200000), rateBps: 300, periods: 3, dueEveryDays: 7 }, 1);
    expect(loans.dueOn(1)).toEqual([]);
    expect(loans.dueOn(7)).toEqual([]); // the start period hasn't elapsed yet
    expect(loans.dueOn(8)).toHaveLength(1); // first due: start + 7
    expect(loans.dueOn(9)).toHaveLength(1); // stays listed until paid (§9.9 pressure)
    loans.markPaid(l.id);
    expect(loans.dueOn(9)).toEqual([]);
    expect(loans.dueOn(15)).toHaveLength(1);
    loans.markPaid(l.id);
    loans.markPaid(l.id);
    expect(l.settled).toBe(true);
    expect(loans.openLoans()).toEqual([]);
  });

  it('overdue installments keep appearing until paid (pressure, not game over)', () => {
    const loans = new LoanService();
    loans.take({ principalCentavos: toCentavos(900000), rateBps: 575, periods: 4, dueEveryDays: 7 }, 1);
    expect(loans.dueOn(10)).toHaveLength(1); // due day 8, still unpaid day 10
    expect(loans.dueOn(20)).toHaveLength(1); // and day 15, still unpaid day 20
  });

  it('snapshot/restore roundtrip keeps standing and loan books', () => {
    const loans = new LoanService();
    loans.take({ principalCentavos: toCentavos(300000), rateBps: 300, periods: 2, dueEveryDays: 7 }, 1);
    loans.markMissed('loan_1');
    const snap = loans.snapshot();
    const restored = new LoanService();
    restored.restore(snap);
    expect(restored.creditStanding).toBe(loans.creditStanding);
    expect(restored.openLoans()).toEqual(loans.openLoans());
  });

  it('restore tolerates missing save data (forward-compat)', () => {
    const loans = new LoanService();
    expect(() => loans.restore(undefined)).not.toThrow();
    expect(loans.creditStanding).toBe(CREDIT_START);
  });
});

describe('§9.10 stub discipline — loans are interface-only', () => {
  it('the save schema has no loan fields (stub is not persisted yet)', () => {
    const { sim } = makeGame();
    const save = sim.exportSave();
    expect(save).not.toHaveProperty('loans');
    expect(save).not.toHaveProperty('creditStanding');
  });
});
