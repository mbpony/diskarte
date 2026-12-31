import { toCentavos, type Centavos } from '../../types/money';

// §9.9 Debt: "Loans have principal, interest rate, term, and due dates.
// Missed payments reduce credit standing, which raises future rates.
// No instant game over from debt — only escalating pressure."
//
// §9.10 MVP slice: "Loans are stubbed (interface only) in v0.1."
// This module is that stub: the full data model, credit-standing math, and
// amortization are implemented and tested, but the Simulation does not offer
// loans yet — no UI flow, no economy activation. A future chapter flips the
// switch without touching the math.

export const CREDIT_START = 70;          // standing 0..100
export const CREDIT_MISS_PENALTY = 15;   // missed installment
export const CREDIT_ON_TIME_BONUS = 5;   // paid on time
export const RATE_BASE_BPS = 300;        // 3% per period at perfect standing
export const RATE_PER_STANDING_POINT_BPS = 8; // +8 bps per point below 100

export interface LoanTerms {
  principalCentavos: Centavos;
  rateBps: number;        // interest per period, basis points
  periods: number;        // term length in periods
  dueEveryDays: number;   // one installment per N days
}

export interface LoanState {
  id: string;
  principalCentavos: Centavos;
  rateBps: number;
  periodsTotal: number;
  periodsPaid: number;
  dueEveryDays: number;
  startDay: number;
  missed: number;
  settled: boolean;
}

// Pure: standing (0..100) → per-period rate in basis points.
export function quoteRateBps(standing: number): number {
  const s = Math.max(0, Math.min(100, standing));
  return RATE_BASE_BPS + (100 - s) * RATE_PER_STANDING_POINT_BPS;
}

// Pure: standard annuity installment, rounded to whole centavos.
//   A = P·r / (1 − (1+r)^−n)   (r = rateBps / 10000)
// Falls back to straight division when r = 0.
export function periodPayment(principal: Centavos, rateBps: number, periods: number): Centavos {
  if (periods <= 0) return toCentavos(0);
  const r = rateBps / 10000;
  if (r === 0) return toCentavos(Math.ceil(principal / periods));
  const factor = r / (1 - Math.pow(1 + r, -periods));
  return toCentavos(Math.ceil(principal * factor));
}

// Pure: total cost of a loan (sum of installments) — for the offer UI.
export function totalCost(principal: Centavos, rateBps: number, periods: number): Centavos {
  return toCentavos(periodPayment(principal, rateBps, periods) * periods);
}

export class LoanService {
  private standing = CREDIT_START;
  private loans: LoanState[] = [];
  private seq = 0;

  get creditStanding(): number { return this.standing; }

  quote(principal: Centavos, periods: number, dueEveryDays: number): LoanTerms {
    return {
      principalCentavos: principal,
      rateBps: quoteRateBps(this.standing),
      periods,
      dueEveryDays,
    };
  }

  // Activates a loan (called by a future chapter; not wired into the sim yet).
  take(terms: LoanTerms, day: number): LoanState {
    const loan: LoanState = {
      id: `loan_${++this.seq}`,
      principalCentavos: terms.principalCentavos,
      rateBps: terms.rateBps,
      periodsTotal: terms.periods,
      periodsPaid: 0,
      dueEveryDays: terms.dueEveryDays,
      startDay: day,
      missed: 0,
      settled: false,
    };
    this.loans.push(loan);
    return loan;
  }

  installmentFor(loan: LoanState): Centavos {
    return periodPayment(loan.principalCentavos, loan.rateBps, loan.periodsTotal);
  }

  // Installments due on `day` (first due one period after start).
  dueOn(day: number): { loan: LoanState; amount: Centavos }[] {
    const out: { loan: LoanState; amount: Centavos }[] = [];
    for (const loan of this.loans) {
      if (loan.settled) continue;
      const periodsElapsed = Math.floor((day - loan.startDay) / loan.dueEveryDays);
      const duePeriods = Math.min(periodsElapsed, loan.periodsTotal);
      if (duePeriods > loan.periodsPaid) out.push({ loan, amount: this.installmentFor(loan) });
    }
    return out;
  }

  markPaid(loanId: string): void {
    const loan = this.loans.find((l) => l.id === loanId);
    if (!loan || loan.settled) return;
    loan.periodsPaid += 1;
    if (loan.periodsPaid >= loan.periodsTotal) loan.settled = true;
    this.standing = Math.min(100, this.standing + CREDIT_ON_TIME_BONUS);
  }

  markMissed(loanId: string): void {
    const loan = this.loans.find((l) => l.id === loanId);
    if (!loan || loan.settled) return;
    loan.missed += 1;
    // §9.9: missed payments reduce standing → future rates rise (no game over).
    this.standing = Math.max(0, this.standing - CREDIT_MISS_PENALTY);
  }

  openLoans(): LoanState[] {
    return this.loans.filter((l) => !l.settled);
  }

  snapshot(): { standing: number; loans: LoanState[] } {
    return { standing: this.standing, loans: this.loans.map((l) => ({ ...l })) };
  }

  restore(state: { standing: number; loans: LoanState[] } | undefined): void {
    if (!state) return;
    this.standing = state.standing;
    this.loans = state.loans.map((l) => ({ ...l }));
    this.seq = state.loans.length;
  }
}
