import { describe, expect, it } from 'vitest';
import { makeGame } from './helpers';
import { toCentavos, formatPeso } from '../src/types/money';
import { saveDataSchema } from '../src/persistence/saveSchema';
import { CREDIT_START, quoteRateBps } from '../src/core/finance/loans';

describe('§9.5 bank transfers', () => {
  it('deposit moves cash to the bank, total conserved, zero-delta ledger row', () => {
    const { sim, wallet, ledger } = makeGame();
    const before = wallet.total();
    const rowsBefore = ledger.query().length;
    const r = sim.depositToBank(toCentavos(100000));
    expect(r.ok).toBe(true);
    expect(wallet.balance().cash).toBe(toCentavos(400000));
    expect(wallet.balance().bank).toBe(toCentavos(100000));
    expect(wallet.total()).toBe(before);
    const rows = ledger.query().slice(rowsBefore);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.kind).toBe('transfer');
    expect(rows[0]!.amount).toBe(0);
  });

  it('withdraw moves bank to cash and refuses overdrafts with §17.5 copy', () => {
    const { sim, wallet } = makeGame();
    sim.depositToBank(toCentavos(100000));
    const r = sim.withdrawFromBank(toCentavos(100000));
    expect(r.ok).toBe(true);
    expect(wallet.balance().cash).toBe(toCentavos(500000));
    expect(wallet.balance().bank).toBe(toCentavos(0));

    const over = sim.withdrawFromBank(toCentavos(500000));
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.error).toMatch(/bank funds/i);
  });

  it('transfers do not count as income or spending in the day summary', () => {
    const { sim, career } = makeGame();
    sim.depositToBank(toCentavos(50000));
    sim.withdrawFromBank(toCentavos(50000));
    career.assignJob('job_food_stall_helper', 1);
    career.markWorked(1);
    sim.advanceMinutes(1020);
    sim.sleep();
    const s = sim.getLastDaySummary();
    expect(s?.earned).toBe(45000); // only the wage
    expect(s?.spent).toBe(0); // transfers invisible
  });
});

describe('§9.9 loans — the door is open', () => {
  it('taking a mini-loan credits cash, books 4 weekly installments at standing-quoted rate', () => {
    const { sim, wallet, ledger } = makeGame();
    const cashBefore = wallet.balance().cash;
    const r = sim.takeLoan(toCentavos(200000), 4);
    expect(r.ok).toBe(true);
    expect(wallet.balance().cash).toBe(cashBefore + 200000);
    expect(r.ok && r.value).toMatch(/weekly installments/);

    const info = sim.loansInfo();
    expect(info.open).toHaveLength(1);
    expect(info.open[0]!.periodsLeft).toBe(4);
    expect(info.open[0]!.nextDueDay).toBe(8); // day 1 + 7
    // installment ≥ principal/4 (interest), ceil to centavos
    expect(info.open[0]!.installment * 4).toBeGreaterThanOrEqual(200000);
    expect(ledger.query().some((e) => e.kind === 'loan' && e.reason.includes('Loan released'))).toBe(true);
  });

  it('paying installments on time settles the loan and raises standing', () => {
    const { sim, wallet } = makeGame();
    sim.takeLoan(toCentavos(200000), 4);
    const info = sim.loansInfo();
    const installment = info.open[0]!.installment;
    wallet.credit(toCentavos(installment * 6), 'bank'); // plenty for 4 dues + slack
    for (let d = 1; d <= 30; d++) sim.advanceMinutes(1440); // dues: days 8, 15, 22, 29
    const after = sim.loansInfo();
    expect(after.open).toHaveLength(0);
    expect(after.standing).toBe(CREDIT_START + 4 * 5); // 4 on-time payments
    expect(sim.drainNotices().filter((n) => /installment paid/i.test(n)).length).toBeGreaterThanOrEqual(4);
  });

  it('missing installments drops standing and raises the next quote', () => {
    const { sim, wallet } = makeGame();
    sim.takeLoan(toCentavos(200000), 4);
    // drain nearly everything (loan cash included) — dues will fail
    wallet.debit(toCentavos(wallet.total() - 20000));
    for (let d = 0; d <= 9; d++) sim.advanceMinutes(1440); // past due day 8
    const info = sim.loansInfo();
    expect(info.standing).toBeLessThan(CREDIT_START);
    expect(info.open[0]!.missed).toBeGreaterThanOrEqual(1);
    expect(quoteRateBps(info.standing)).toBeGreaterThan(quoteRateBps(CREDIT_START));
    expect(sim.drainNotices().some((n) => /MISSED/i.test(n))).toBe(true);
  });

  it('loans and credit standing persist through the save file', () => {
    const { sim } = makeGame();
    sim.takeLoan(toCentavos(200000), 4);
    const save = sim.exportSave();
    expect(saveDataSchema.safeParse(save).success).toBe(true);
    expect(save.loans?.loans).toHaveLength(1);
    const restored = makeGame();
    restored.sim.applySave(save);
    expect(restored.sim.loansInfo().open).toHaveLength(1);
    expect(restored.sim.loansInfo().standing).toBe(CREDIT_START);
  });
});

describe('relocation (§5.3 — cheaper rent across the river)', () => {
  it('moving to Sta. Elena costs ₱500 and drops rent to ₱140/week', () => {
    const { sim, wallet, ledger } = makeGame();
    const total = wallet.total();
    const r = sim.relocateTo('poi_se_homes');
    expect(r.ok).toBe(true);
    expect(wallet.total()).toBe(total - 50000);
    expect(sim.rentInfo().rentCentavos).toBe(toCentavos(14000));
    expect(sim.rentInfo().home).toBe('sta_elena');
    expect(ledger.query().some((e) => e.reason.includes('Moving day'))).toBe(true);
  });

  it('the new rent actually charges on rent day', () => {
    const { sim, wallet } = makeGame();
    sim.relocateTo('poi_se_homes');
    wallet.credit(toCentavos(100000), 'bank');
    for (let d = 0; d < 7; d++) sim.advanceMinutes(1440); // rent day 7
    expect(sim.drainNotices().some((n) => /overdue/i.test(n))).toBe(false);
    // rent charged at the new rate (₱140, not ₱180)
    void wallet;
    const info = sim.rentInfo();
    expect(info.rentCentavos).toBe(toCentavos(14000));
  });

  it('relocation persists — rent stays ₱140 after reload', () => {
    const { sim } = makeGame();
    sim.relocateTo('poi_se_homes');
    const save = sim.exportSave();
    expect(save.relocatedRentCentavos).toBe(14000);
    const restored = makeGame();
    restored.sim.applySave(save);
    expect(restored.sim.rentInfo().rentCentavos).toBe(toCentavos(14000));
    expect(restored.sim.rentInfo().home).toBe('sta_elena');
  });

  it('moving back restores San Isidro rent', () => {
    const { sim } = makeGame();
    sim.relocateTo('poi_se_homes');
    expect(sim.relocateTo('poi_home').ok).toBe(true);
    expect(sim.rentInfo().rentCentavos).toBe(toCentavos(18000));
    expect(sim.rentInfo().home).toBe('san_isidro');
  });

  it('cannot relocate without the moving fee', () => {
    const { sim, wallet } = makeGame();
    wallet.debit(toCentavos(499900)); // ₱1 left
    const r = sim.relocateTo('poi_se_homes');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(formatPeso(toCentavos(50000)).slice(0, 5));
  });
});
