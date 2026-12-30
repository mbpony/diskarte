import { toCentavos, formatPeso, type Centavos } from '../../types/money';
import type { JobData, DeductionData } from '../../data/types';
import type { CareerService } from './career';

// 30-day months, paydays on the 15th and 30th (GDD §12.7).
export interface DeductionLine { id: string; label: string; kind: 'contribution' | 'tax'; amount: Centavos; }
export interface PayStub {
  gross: Centavos;
  deductions: DeductionLine[];
  net: Centavos;
  daysPaid: number;
  periodLabel: string;
}

export interface PayCredit {
  amount: Centavos; // NET amount actually credited to the bank
  label: string;
  fromDay: number;
  toDay: number;
  daysPaid: number;
  stub: PayStub;
}

export const dayOfMonth = (day: number): number => ((day - 1) % 30) + 1;
export const monthStart = (day: number): number => Math.floor((day - 1) / 30) * 30 + 1;
export const WORKDAYS_PER_MONTH = 22;

// §12.7: deductions happen automatically and appear as separate ledger lines.
// Daily-wage (minimum-wage) jobs are exempt — salaried jobs contribute; monthly
// salaries additionally withhold tax.
function computeDeductions(gross: Centavos, job: JobData, defs: DeductionData[]): DeductionLine[] {
  const lines: DeductionLine[] = [];
  if (job.payFrequency !== 'semi_monthly') return lines; // daily-wage exemption
  const salaried = job.payCentavosPerMonth !== undefined;
  for (const d of defs) {
    if (d.appliesTo === 'monthly_salaried' && !salaried) continue;
    lines.push({
      id: d.id,
      label: d.label,
      kind: d.kind,
      amount: toCentavos(Math.floor((gross * d.percent) / 100)),
    });
  }
  return lines;
}

function buildStub(gross: Centavos, days: number, periodLabel: string, job: JobData, defs: DeductionData[]): PayStub {
  const deductions = computeDeductions(gross, job, defs);
  const net = toCentavos(gross - deductions.reduce((s, d) => s + d.amount, 0));
  return { gross, deductions, net, daysPaid: days, periodLabel };
}

export function computePayDue(job: JobData, career: CareerService, completedDay: number, deductionDefs: DeductionData[]): PayCredit | null {
  const dom = dayOfMonth(completedDay);

  // Daily-wage jobs (weekly frequency) are credited for the completed day, no deductions.
  if (job.payFrequency === 'weekly') {
    if (job.payCentavosPerDay === undefined || !career.hasWorked(completedDay)) return null;
    const gross = toCentavos(job.payCentavosPerDay);
    return {
      amount: gross,
      label: `${job.title} — daily wage`,
      fromDay: completedDay,
      toDay: completedDay,
      daysPaid: 1,
      stub: buildStub(gross, 1, `Day ${completedDay}`, job, deductionDefs),
    };
  }

  // Semi-monthly paydays: 15th and 30th.
  if (job.payFrequency === 'semi_monthly' && (dom === 15 || dom === 30)) {
    const start = monthStart(completedDay);
    const fromDay = dom === 15 ? start : start + 15;
    const toDay = dom === 15 ? start + 14 : start + 29;
    const days = career.workedDaysIn(fromDay, toDay);
    if (days === 0) return null;
    const half = dom === 15 ? '1st half' : '2nd half';
    let gross: Centavos;
    let rateLabel: string;
    if (job.payCentavosPerDay !== undefined) {
      gross = toCentavos(job.payCentavosPerDay * days);
      rateLabel = `${days} days × ${formatPeso(toCentavos(job.payCentavosPerDay))}`;
    } else if (job.payCentavosPerMonth !== undefined) {
      gross = toCentavos(Math.round((job.payCentavosPerMonth / WORKDAYS_PER_MONTH) * days));
      rateLabel = `${days} days`;
    } else {
      return null;
    }
    return {
      amount: toCentavos(gross), // replaced by net below
      label: `${job.title} — ${half} pay (${rateLabel})`,
      fromDay, toDay, daysPaid: days,
      stub: buildStub(gross, days, `${half}, days ${fromDay}–${toDay}`, job, deductionDefs),
    };
  }
  return null;
}

// Wrap computePayDue to swap the credit amount for the net (keeps the original
// function shape for tests that inspect the window).
export function computePayWithStub(job: JobData, career: CareerService, completedDay: number, deductionDefs: DeductionData[]): PayCredit | null {
  const credit = computePayDue(job, career, completedDay, deductionDefs);
  if (!credit) return null;
  return { ...credit, amount: credit.stub.net };
}
