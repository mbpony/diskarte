import { describe, expect, it } from 'vitest';
import { computePayDue } from '../src/core/career/payroll';
import { CareerService } from '../src/core/career/career';
import { jobSchema } from '../src/data/schemas';
import jobsJson from '../src/data/jobs.json';

const jobs = jobSchema.array().parse(jobsJson);
const foodStall = jobs.find((j) => j.id === 'job_food_stall_helper')!;
const retail = jobs.find((j) => j.id === 'job_retail_assistant')!;
const clerk = jobs.find((j) => j.id === 'job_office_clerk')!;

describe('payroll (GDD §12.7)', () => {
  it('pays daily-wage jobs at the day rollover', () => {
    const c = new CareerService();
    c.markWorked(5);
    const credit = computePayDue(foodStall, c, 5);
    expect(credit?.amount).toBe(45000);
    expect(credit?.daysPaid).toBe(1);
    expect(credit?.label).toMatch(/daily wage/);
  });

  it('pays nothing when the day was not worked', () => {
    const c = new CareerService();
    expect(computePayDue(foodStall, c, 5)).toBeNull();
  });

  it('pays semi-monthly daily-rate wages on the 15th and 30th', () => {
    const c = new CareerService();
    for (const day of [10, 12, 14]) c.markWorked(day);
    const credit = computePayDue(retail, c, 15);
    expect(credit?.amount).toBe(3 * 55000);
    expect(credit?.daysPaid).toBe(3);
    expect(credit?.label).toMatch(/3 days/);
    expect(credit?.fromDay).toBe(1);
    expect(credit?.toDay).toBe(15);
    expect(computePayDue(retail, c, 14)).toBeNull();
  });

  it('pays the 2nd half on the 30th', () => {
    const c = new CareerService();
    c.markWorked(20);
    const credit = computePayDue(retail, c, 30);
    expect(credit?.amount).toBe(55000);
    expect(credit?.fromDay).toBe(16);
    expect(credit?.toDay).toBe(30);
  });

  it('prorates monthly salaries over 22 workdays', () => {
    const c = new CareerService();
    for (let d = 2; d <= 11; d++) c.markWorked(d);
    const credit = computePayDue(clerk, c, 15);
    expect(credit?.amount).toBe(Math.round((1_800_000 / 22) * 10));
    expect(credit?.label).toMatch(/salary/);
  });

  it('handles month boundaries for semi-monthly pay', () => {
    const c = new CareerService();
    c.markWorked(31);
    c.markWorked(33);
    const credit = computePayDue(retail, c, 45); // day 45 = 15th of month 2
    expect(credit?.amount).toBe(2 * 55000);
    expect(credit?.fromDay).toBe(31);
    expect(credit?.toDay).toBe(45);
  });
});
