import { toCentavos, formatPeso, type Centavos } from '../../types/money';
import type { JobData } from '../../data/types';
import type { CareerService } from './career';

// 30-day months, paydays on the 15th and 30th (GDD §12.7).
export interface PayCredit {
  amount: Centavos;
  label: string;
  fromDay: number;
  toDay: number;
  daysPaid: number;
}

export const dayOfMonth = (day: number): number => ((day - 1) % 30) + 1;
export const monthStart = (day: number): number => Math.floor((day - 1) / 30) * 30 + 1;
export const WORKDAYS_PER_MONTH = 22;

export function computePayDue(job: JobData, career: CareerService, completedDay: number): PayCredit | null {
  const dom = dayOfMonth(completedDay);

  // Daily-wage jobs (weekly frequency) are credited for the completed day.
  if (job.payFrequency === 'weekly') {
    if (job.payCentavosPerDay === undefined || !career.hasWorked(completedDay)) return null;
    return {
      amount: toCentavos(job.payCentavosPerDay),
      label: `${job.title} — daily wage`,
      fromDay: completedDay,
      toDay: completedDay,
      daysPaid: 1,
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
    if (job.payCentavosPerDay !== undefined) {
      const daily = toCentavos(job.payCentavosPerDay);
      return {
        amount: toCentavos(job.payCentavosPerDay * days),
        label: `${job.title} — ${half} pay (${days} days × ${formatPeso(daily)})`,
        fromDay, toDay, daysPaid: days,
      };
    }
    if (job.payCentavosPerMonth !== undefined) {
      const amount = Math.round((job.payCentavosPerMonth / WORKDAYS_PER_MONTH) * days);
      return {
        amount: toCentavos(amount),
        label: `${job.title} — ${half} salary (${days} days)`,
        fromDay, toDay, daysPaid: days,
      };
    }
  }
  return null;
}
