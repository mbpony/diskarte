import { describe, expect, it } from 'vitest';
import { computePayWithStub } from '../src/core/career/payroll';
import { CareerService } from '../src/core/career/career';
import { makeGame, data } from './helpers';

const foodStall = data.jobs.find((j) => j.id === 'job_food_stall_helper')!;
const retail = data.jobs.find((j) => j.id === 'job_retail_assistant')!;
const clerk = data.jobs.find((j) => j.id === 'job_office_clerk')!;
const deductions = data.deductions;

describe('payroll with pay stubs (GDD §12.7, §25.11)', () => {
  it('daily-wage jobs: gross = net, no deductions (minimum-wage exemption)', () => {
    const c = new CareerService();
    c.markWorked(5);
    const credit = computePayWithStub(foodStall, c, 5, deductions);
    expect(credit?.amount).toBe(45000);
    expect(credit?.stub.gross).toBe(45000);
    expect(credit?.stub.net).toBe(45000);
    expect(credit?.stub.deductions).toEqual([]);
  });

  it('salaried daily-rate jobs deduct contributions on payday', () => {
    const c = new CareerService();
    for (const day of [10, 12, 14]) c.markWorked(day);
    const credit = computePayWithStub(retail, c, 15, deductions);
    const gross = 3 * 55000;
    const expectedDeductions = deductions
      .filter((d) => d.appliesTo === 'salaried')
      .map((d) => Math.floor((gross * d.percent) / 100));
    const expectedNet = gross - expectedDeductions.reduce((s, n) => s + n, 0);
    expect(credit?.stub.gross).toBe(gross);
    expect(credit?.stub.deductions).toHaveLength(2); // security + health, no withholding
    expect(credit?.amount).toBe(expectedNet);
    expect(credit?.stub.daysPaid).toBe(3);
    expect(credit?.stub.periodLabel).toMatch(/1st half/);
    expect(computePayWithStub(retail, c, 14, deductions)).toBeNull();
  });

  it('monthly salaries also withhold tax', () => {
    const c = new CareerService();
    for (let d = 2; d <= 11; d++) c.markWorked(d);
    const credit = computePayWithStub(clerk, c, 15, deductions);
    const gross = Math.round((1_800_000 / 22) * 10);
    expect(credit?.stub.deductions).toHaveLength(3); // + withholding tax
    const net = credit?.stub.net ?? 0;
    const sumDeductions = credit?.stub.deductions.reduce((s, d) => s + d.amount, 0) ?? 0;
    expect(net).toBe(gross - sumDeductions);
    expect(credit?.amount).toBe(net);
  });

  it('pays the 2nd half on the 30th', () => {
    const c = new CareerService();
    c.markWorked(20);
    const credit = computePayWithStub(retail, c, 30, deductions);
    expect(credit?.stub.gross).toBe(55000);
    expect(credit?.stub.periodLabel).toMatch(/2nd half/);
  });

  it('handles month boundaries for semi-monthly pay', () => {
    const c = new CareerService();
    c.markWorked(31);
    c.markWorked(33);
    const credit = computePayWithStub(retail, c, 45, deductions); // day 45 = 15th of month 2
    expect(credit?.stub.gross).toBe(2 * 55000);
    expect(credit?.stub.periodLabel).toMatch(/days 31–45/);
  });
});

void makeGame;
