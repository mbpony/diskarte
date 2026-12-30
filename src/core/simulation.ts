import { ok, err, type Result } from '../types/result';
import { toCentavos, type Centavos } from '../types/money';
import type { Clock, ClockState } from './time/clock';
import type { Wallet } from './finance/wallet';
import type { Ledger } from './finance/ledger';
import type { TransactionService } from './finance/transaction';
import type { Needs } from './needs/needs';
import type { Inventory } from './inventory/inventory';
import type { CareerService } from './career/career';
import { evaluateHiring } from './career/hiring';
import { computePayDue } from './career/payroll';
import type { DocumentsService } from './documents/documents';
import type { ExpenseService } from './economy/expenses';
import type { PriceEngine } from './economy/priceEngine';
import type { ItemData, DocumentData, JobData, ExpenseData, PoiData } from '../data/types';

export const WORK_HOUR_START = 7;
export const WORK_HOUR_END = 18;

export interface SimulationDeps {
  clock: Clock;
  wallet: Wallet;
  ledger: Ledger;
  tx: TransactionService;
  needs: Needs;
  inventory: Inventory;
  documents: DocumentsService;
  career: CareerService;
  expenses: ExpenseService;
  priceEngine: PriceEngine;
  items: ItemData[];
  documentDefs: DocumentData[];
  jobs: JobData[];
  expenseDefs: ExpenseData[];
  pois: PoiData[];
}

export interface JobOutcome { accepted: boolean; reason: string; breakdown: string; }

// The game master: orchestrates time, money, needs, documents, career and expenses.
// Domain services stay pure; every rule that touches several systems lives here.
export class Simulation {
  private pendingDecayMinutes = 0;

  constructor(private deps: SimulationDeps) {
    for (const item of deps.items) deps.priceEngine.setBase(item.id, toCentavos(item.basePriceCentavos));
  }

  // --- time -----------------------------------------------------------------

  tick(realMs: number): void {
    this.advanceByTick(realMs);
  }

  private advanceByTick(realMs: number): void {
    const before = this.deps.clock.now();
    this.deps.clock.tick(realMs);
    this.afterTimeMoved(before);
  }

  advanceMinutes(minutes: number): void {
    const before = this.deps.clock.now();
    this.deps.clock.skip(minutes);
    this.afterTimeMoved(before);
  }

  sleep(): Result<void> {
    const now = this.deps.clock.now();
    const minutesTo6AM = 24 * 60 - Math.floor(now.minutes) + 6 * 60;
    this.advanceMinutes(minutesTo6AM);
    this.deps.needs.apply({ energy: 90, mood: 10 });
    return ok(undefined);
  }

  private afterTimeMoved(before: ClockState): void {
    const after = this.deps.clock.now();
    const elapsed =
      after.day * 24 * 60 + after.minutes - (before.day * 24 * 60 + before.minutes);
    this.pendingDecayMinutes += elapsed;
    while (this.pendingDecayMinutes >= 60) {
      this.deps.needs.decay(1);
      this.pendingDecayMinutes -= 60;
    }
    this.processDayBoundaries(before.day, after.day);
  }

  private processDayBoundaries(fromDay: number, toDay: number): void {
    for (let d = fromDay + 1; d <= toDay; d++) this.endOfDay(d - 1);
  }

  private endOfDay(completedDay: number): void {
    // payroll
    const assignment = this.deps.career.currentJob();
    if (assignment) {
      const job = this.deps.jobs.find((j) => j.id === assignment.jobId);
      if (job) {
        const credit = computePayDue(job, this.deps.career, completedDay);
        if (credit) {
          this.deps.tx.salary(credit.amount, credit.label);
          this.deps.career.clearWorkedDays(credit.fromDay, credit.toDay);
        }
      }
    }
    // documents arriving overnight
    this.deps.documents.tickDay(completedDay + 1);
    // bills
    for (const charge of this.deps.expenses.dueOn(completedDay)) {
      if (this.deps.tx.purchase(charge.amount, charge.label).ok) {
        this.deps.expenses.clearOverdue(charge.expenseId);
      } else {
        this.deps.expenses.markUnpaid(charge.expenseId, charge.amount, completedDay);
      }
    }
  }

  // --- shopping -------------------------------------------------------------

  buyItem(itemId: string, poiId: string): Result<void> {
    const item = this.deps.items.find((i) => i.id === itemId);
    if (!item) return err(`Unknown item: ${itemId}`);
    const poi = this.deps.pois.find((p) => p.id === poiId);
    if (!poi) return err(`Unknown POI: ${poiId}`);
    if (!item.vendors.some((v) => poi.vendorIds.includes(v))) {
      return err(`${item.name} is not sold here`);
    }
    const price: Centavos = this.deps.priceEngine.priceOf(itemId);
    const paid = this.deps.tx.purchase(price, `Bought ${item.name}`);
    if (!paid.ok) return paid;
    this.deps.inventory.add(itemId, 1);
    this.advanceMinutes(item.durationMinutes);
    return ok(undefined);
  }

  consumeItem(itemId: string): Result<void> {
    const item = this.deps.items.find((i) => i.id === itemId);
    if (!item) return err(`Unknown item: ${itemId}`);
    const removed = this.deps.inventory.remove(itemId, 1);
    if (!removed.ok) return err(`You don't have ${item.name}`);
    const e = item.effects;
    this.deps.needs.apply({ hunger: e.hunger, energy: e.energy, mood: e.mood });
    this.advanceMinutes(item.durationMinutes);
    return ok(undefined);
  }

  // --- documents ------------------------------------------------------------

  documentsAt(poiId: string): DocumentData[] {
    return this.deps.documentDefs.filter((d) => d.sourcePoiId === poiId);
  }

  acquireDocument(docId: string): Result<void> {
    const doc = this.deps.documentDefs.find((d) => d.id === docId);
    if (!doc) return err(`Unknown document: ${docId}`);
    if (!this.deps.documents.canAcquire(docId)) return err('Already owned or in progress');
    const paid = this.deps.tx.purchase(toCentavos(doc.costCentavos), `Secured ${doc.name}`);
    if (!paid.ok) return paid;
    this.deps.documents.acquire(docId, this.deps.clock.now().day, doc.waitDays);
    this.advanceMinutes(doc.durationMinutes);
    return ok(undefined);
  }

  // --- career ---------------------------------------------------------------

  applyToJob(jobId: string): Result<JobOutcome> {
    const job = this.deps.jobs.find((j) => j.id === jobId);
    if (!job) return err(`Unknown job: ${jobId}`);
    if (this.deps.career.currentJob()?.jobId === jobId) return err('You already work there');

    if (this.deps.career.skills.educationTier < job.requires.educationTier) {
      return ok({
        accepted: false,
        reason: `Education requirement not met (needs tier ${job.requires.educationTier})`,
        breakdown: 'Study or train to raise your education tier, then apply again.',
      });
    }
    const missing = job.requires.documents.filter((d) => !this.deps.documents.isOwned(d));
    if (missing.length > 0) {
      const names = missing
        .map((id) => this.deps.documentDefs.find((d) => d.id === id)?.name ?? id)
        .join(', ');
      return ok({
        accepted: false,
        reason: `Missing required documents: ${names}`,
        breakdown: 'Secure the documents first, then apply again.',
      });
    }
    const skills = this.deps.career.skills;
    const outcome = evaluateHiring({
      skillMatch: this.deps.career.skillByName(job.skillMatch),
      communication: skills.communication,
      experience: skills.experience,
      documentCompleteness: 1,
      reputation: skills.reputation,
    });
    if (outcome.accepted) this.deps.career.assignJob(jobId, this.deps.clock.now().day);
    return ok(outcome);
  }

  workShift(atPoiId: string): Result<void> {
    const assignment = this.deps.career.currentJob();
    if (!assignment) return err('You are not employed yet');
    const job = this.deps.jobs.find((j) => j.id === assignment.jobId);
    if (!job) return err('Job data missing');
    if (job.locationId !== atPoiId) return err('Go to your workplace first');
    if (this.deps.career.hasWorked(this.deps.clock.now().day)) return err('Already worked today');
    const hour = Math.floor(this.deps.clock.now().minutes / 60);
    if (hour < WORK_HOUR_START || hour >= WORK_HOUR_END) {
      return err(`Work hours are ${WORK_HOUR_START}:00 AM – ${WORK_HOUR_END}:00 PM`);
    }
    if (this.deps.needs.get().energy < 15) return err('Too exhausted to work — sleep first');
    this.deps.career.markWorked(this.deps.clock.now().day);
    this.advanceMinutes(job.hoursPerDay * 60);
    this.deps.needs.apply({ energy: -25, mood: -5 });
    return ok(undefined);
  }

  // --- queries for HUD ------------------------------------------------------

  overdueCount(): number { return this.deps.expenses.overdueCount(); }

  currentJobData(): JobData | null {
    const assignment = this.deps.career.currentJob();
    if (!assignment) return null;
    return this.deps.jobs.find((j) => j.id === assignment.jobId) ?? null;
  }
}
