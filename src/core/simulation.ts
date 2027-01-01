import {
  pasalubongSenders, sukiCount, sukiDiscountBps,
} from '../game/suki';
import { ok, err, type Result } from '../types/result';
import { toCentavos, formatPeso, type Centavos } from '../types/money';
import type { Clock, ClockState } from './time/clock';
import type { Wallet } from './finance/wallet';
import type { Ledger } from './finance/ledger';
import type { TransactionService } from './finance/transaction';
import type { Needs } from './needs/needs';
import type { Inventory } from './inventory/inventory';
import { WEARABLES, type WearSlot } from './wardrobe';
import {
  advanceFarmDay, harvestPlot, newFarm, plantPlot, tillPlot, waterPlot,
  cropById, CROPS, PLOT_COUNT,
  type FarmState,
} from '../game/farming';
import {
  advanceBakuranDay, BABOY_READY_DAYS, BABOY_SELL_PRICE, buyBaboy,
  buyManok, feedBaboy, feedItemId, feedManok, MANOK_EGG_VALUE,
  newBakuran, sendBaboy,
  type BakuranState,
} from '../game/bakuran';
import { boardForDay, type OrderBoard } from '../game/orders';
import {
  applyGift, applySmallTalk, newFriendship, PRODUCE_IDS, tierFor,
  type FriendshipMap,
} from '../game/friends';
import { SKILL_LABELS } from './career/career';
import { gossipLine } from './social/gossip';
import type { TextMessage } from './social/texts';
import { npcTexts } from './social/texts';
import type { CareerService } from './career/career';
import { PROMOTION_AFTER_DAYS, PROMOTION_MIN_PERFORMANCE } from './career/career';
import { evaluateHiring } from './career/hiring';
import { computePayWithStub, type PayStub } from './career/payroll';
import type { DocumentsService } from './documents/documents';
import type { ExpenseService } from './economy/expenses';
import type { PriceEngine } from './economy/priceEngine';
import { Rng } from './rng/rng';
import { periodPayment, totalCost } from './finance/loans';
import type { EventEngine } from './events/eventEngine';
import type { Scheduler } from './npc/scheduler';
import type { FavorsService } from './social/favors';
import type { LoanService } from './finance/loans';
import type { LifeGoalService } from './goals/lifeGoals';
import type { OnboardingService } from './onboarding/onboarding';
import type {
  ItemData, DocumentData, JobData, ExpenseData, PoiData, TrainingData, NpcData, ActivityData,
  BackgroundData, DifficultyData, FavorData, TransportData, DeductionData,
} from '../data/types';
import type { SaveDataV1 } from '../persistence/saveSchema';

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
  events: EventEngine;
  scheduler: Scheduler;
  favors: FavorsService;
  favorDefs: FavorData[];
  transport: TransportData;
  deductionDefs: DeductionData[];
  goals: LifeGoalService;
  loans: LoanService;
  onboarding: OnboardingService;
  items: ItemData[];
  documentDefs: DocumentData[];
  jobs: JobData[];
  expenseDefs: ExpenseData[];
  pois: PoiData[];
  training: TrainingData[];
  npcs: NpcData[];
  activityDefs: ActivityData[];
}

export interface JobOutcome { accepted: boolean; reason: string; breakdown: string; }

// §10.1: "Public market: raw ingredients, cheaper in bulk, morning-only stock."
export const MARKET_CLOSE_HOUR = 12;
export const BULK_MIN_QTY = 5;
export const BULK_DISCOUNT_BPS = 1000; // 10% off per unit

// Pure: total for a bulk buy (null when the quantity doesn't qualify).
export function bulkTotal(unit: Centavos, qty: number): Centavos | null {
  if (qty < BULK_MIN_QTY) return null;
  return toCentavos(Math.ceil((unit * qty * (10000 - BULK_DISCOUNT_BPS)) / 10000));
}

// §17.6 Sleep/Summary screen data.
export interface DaySummary { day: number; earned: number; spent: number; worked: boolean; }

// The game master: orchestrates time, money, needs, documents, career and expenses.
// Domain services stay pure; every rule that touches several systems lives here.
export class Simulation {
  private pendingDecayMinutes = 0;
  private notices: string[] = [];
  private lastPayStub: PayStub | null = null;
  private dayStats = { earned: 0, spent: 0 };
  private lastSummary: DaySummary | null = null;
  private promotionNotifiedFor: string | null = null;
  private poachRng = new Rng(90210);
  private relocatedRent: number | null = null;
  private pendingPoach: { jobId: string; multiplierBps: number; offeredDay: number; expiresDay: number } | null = null;
  private farm: FarmState = newFarm();
  private bakuran: BakuranState = newBakuran();
  private orderBoard: OrderBoard = { day: 0, rows: [] };
  private friendships: FriendshipMap = {};

  constructor(private deps: SimulationDeps) {
    for (const item of deps.items) deps.priceEngine.setBase(item.id, toCentavos(item.basePriceCentavos));
    // Every centavo flows through the ledger — observe it for the day summary.
    deps.ledger.onRecord = (entry) => {
      if (entry.kind === 'salary' || entry.kind === 'prize') this.dayStats.earned += entry.amount;
      else if (entry.kind === 'transfer' || entry.kind === 'loan') {
        // cash↔bank moves are neither income nor spending; loans are debt, not wages
      } else if (entry.kind === 'event') {
        if (entry.amount >= 0) this.dayStats.earned += entry.amount;
        else this.dayStats.spent += -entry.amount;
      } else this.dayStats.spent += entry.amount;
    };
  }

  // --- time -----------------------------------------------------------------

  tick(realMs: number): void {
    const before = this.deps.clock.now();
    this.deps.clock.tick(realMs);
    this.afterTimeMoved(before);
  }

  advanceMinutes(minutes: number): void {
    const before = this.deps.clock.now();
    this.deps.clock.skip(minutes);
    this.afterTimeMoved(before);
  }

  sleep(): Result<string> {
    const minutesTo6AM = 24 * 60 - Math.floor(this.deps.clock.now().minutes) + 6 * 60;
    this.advanceMinutes(minutesTo6AM);
    this.deps.needs.apply({ energy: 90, mood: 10 });
    return ok('Slept until 6:00 AM — a new day begins.');
  }

  getLastDaySummary(): DaySummary | null { return this.lastSummary; }

  private afterTimeMoved(before: ClockState): void {
    const after = this.deps.clock.now();
    const elapsed =
      after.day * 24 * 60 + after.minutes - (before.day * 24 * 60 + before.minutes);
    this.pendingDecayMinutes += elapsed;
    while (this.pendingDecayMinutes >= 60) {
      this.deps.needs.decay(1);
      this.pendingDecayMinutes -= 60;
    }
    for (let d = before.day + 1; d <= after.day; d++) {
      this.endOfDay(d - 1);
      this.startOfDay(d);
    }
  }

  // Barangay texture: one roll per day — festival, weather, economy, or quiet.
  private startOfDay(newDay: number): void {
    this.dayStats = { earned: 0, spent: 0 };
    const event = this.deps.events.rollForDay(newDay);
    if (event) this.applyEvent(event);
  }

  private applyEvent(event: { id?: string; name: string; description: string; needs: { hunger?: number | undefined; energy?: number | undefined; mood?: number | undefined }; cashDeltaCentavos: number }): void {
    this.deps.needs.apply(event.needs);
    if (event.cashDeltaCentavos !== 0) {
      this.deps.tx.eventCash(toCentavos(event.cashDeltaCentavos), event.name);
    }
    if (event.id === 'evt_fiesta') this.deps.goals.bump('fiestaAttended');
    if (event.id === 'evt_bagyo') {
      this.pushText('npc_mang_domeng', 'Mang Domeng', 'Boss, may bagyo! Bente ang trike ngayon, ha. 🛺🌧️');
      this.pushText('npc_aling_rosa', 'Aling Rosa', 'Anak, payong! ₱120 dito sa tindahan, huwag ka nang magpabasa. 🌂');
    }
    this.pushNotice(`${event.name} — ${event.description}`);
  }

  // Debug/tooling hook (GDD §19.6): force an event now, applying its full effects.
  debugTriggerEvent(eventId: string): boolean {
    const event = this.deps.events.force(eventId, this.deps.clock.now().day);
    if (!event) return false;
    this.applyEvent(event);
    return true;
  }

  // Phone/notification feed (§17.3): drained by the UI each frame.
  private pushNotice(msg: string): void { this.notices.push(msg); }
  drainNotices(): string[] {
    const n = this.notices;
    this.notices = [];
    return n;
  }

  private endOfDay(completedDay: number): void {
    // Payroll clears worked days as it pays, so capture "did they work?" first.
    const workedToday = this.deps.career.hasWorked(completedDay);
    // Bukid: the night passes on the farm. Bagyo = free watering for everything.
    const raining = this.activeEvents().some((e) => e.id === 'evt_bagyo');
    for (const n of advanceFarmDay(this.farm, raining)) this.pushNotice(n);
    // Bakuran: manok lay eggs, baboy gain weight — only if they were fed.
    const bako = advanceBakuranDay(this.bakuran);
    if (bako.eggs > 0) this.deps.inventory.add('item_itlog', bako.eggs);
    for (const n of bako.notices) this.pushNotice(n);
    // Kaibigan: close friends drop off feeds overnight (feeds → bakuran loop).
    const senders = pasalubongSenders(
      this.friendships,
      completedDay + 1,
      this.deps.npcs.map((n) => n.id),
    );
    if (senders.length > 0) {
      this.deps.inventory.add('item_feeds', senders.length);
      const names = senders.map((id) => this.deps.npcs.find((n) => n.id === id)?.name ?? 'kaibigan');
      this.pushNotice(`Pasalubong nina ${names.join(' at ')}: ${senders.length}× feeds para sa bakuran.`);
      this.deps.needs.apply({ mood: 1 });
    }
    // payroll (uses the promoted job data when a promotion is active)
    const job = this.currentJobData();
    if (job) {
      const credit = computePayWithStub(job, this.deps.career, completedDay, this.deps.deductionDefs);
      if (credit) {
        // Gross credited, deductions debited as separate ledger lines (§12.7);
        // the wallet therefore ends at net, and the stub explains every centavo.
        this.deps.tx.salary(credit.stub.gross, credit.label);
        for (const d of credit.stub.deductions) {
          this.deps.tx.deduction(d.amount, d.kind, d.label);
        }
        this.lastPayStub = credit.stub;
        this.deps.goals.addEarned(credit.stub.gross);
        this.deps.career.clearWorkedDays(credit.fromDay, credit.toDay);
        this.pushNotice(`Payday! ${credit.label} — net ${formatPeso(credit.stub.net)} credited to your bank.`);
      }
    }
    // goal counters + discipline (§12.7: skipping shifts damages discipline)
    if (workedToday) this.deps.goals.bump('daysEmployed');
    else if (this.deps.career.currentJob()) this.deps.career.daySkipped();
    // documents arriving overnight → phone messages
    for (const docId of this.deps.documents.tickDay(completedDay + 1)) {
      const doc = this.deps.documentDefs.find((d) => d.id === docId);
      this.pushNotice(`${doc?.name ?? docId} is ready — pick it up where you applied for it.`);
    }
    // §9.7: bounded weekly drift, every price change logged with its cause.
    if (completedDay % 7 === 0) {
      this.deps.priceEngine.applyWeeklyDrift(completedDay);
      this.pushNotice('Weekly trade shifted market prices — check the market intel board.');
    }
    // bills
    for (const charge of this.deps.expenses.dueOn(completedDay)) {
      if (this.deps.tx.purchase(charge.amount, charge.label).ok) {
        this.deps.expenses.clearOverdue(charge.expenseId);
        if (charge.expenseId === 'exp_rent') this.deps.goals.bump('rentPaidOnTime');
      } else {
        this.deps.expenses.markUnpaid(charge.expenseId, charge.amount, completedDay);
        this.pushNotice(`${charge.label} is overdue — settle it when you have cash.`);
      }
    }
    // §9.9: loan installments due today — pay or lose credit standing.
    for (const { loan, amount } of this.deps.loans.dueOn(completedDay)) {
      const paid = this.deps.tx.purchase(amount, `Loan installment (${loan.id})`);
      if (paid.ok) {
        this.deps.loans.markPaid(loan.id);
        this.pushNotice('Loan installment paid — credit standing rises.');
      } else {
        this.deps.loans.markMissed(loan.id);
        this.pushNotice('Loan installment MISSED — credit standing drops, future loans cost more.');
      }
    }
    // promotion availability (§12.7) → one phone message per job
    const assignmentNow = this.deps.career.currentJob();
    if (assignmentNow && this.promotionNotifiedFor !== assignmentNow.jobId && this.promotionEligible()) {
      this.promotionNotifiedFor = assignmentNow.jobId;
      this.pushNotice('Your employer is eyeing you for promotion — visit your workplace.');
    }
    // §12.2 step 11: poaching — expire stale offers, then roll for a new one.
    if (this.pendingPoach && completedDay >= this.pendingPoach.expiresDay) this.pendingPoach = null;
    if (assignmentNow && !this.pendingPoach) {
      this.attemptPoach(
        completedDay,
        this.poachRng.next(),
        this.deps.career.workedDaysIn(assignmentNow.startedDay, completedDay),
        this.deps.career.skills.reputation,
      );
    }
    // Phone v2: the bank texts you before installments bite; a kapitbahay
    // texts every night (sender rotates deterministically per day).
    const openLoans = this.deps.loans.openLoans();
    if (openLoans.length > 0) {
      const nextDue = Math.min(...openLoans.map((l) => l.startDay + (l.periodsPaid + 1) * l.dueEveryDays));
      if (nextDue - completedDay <= 3) {
        const amount = this.deps.loans.installmentFor(openLoans[0]!);
        this.pushText('bank', 'Rural Bank', `Paalala: Loan installment due Day ${nextDue} — ${Math.round(amount / 100)} pesos. Ensure funds. 🏦`, completedDay);
      }
    }
    const nightNpc = this.deps.npcs[(completedDay + 1) % this.deps.npcs.length];
    if (nightNpc) {
      const pool = npcTexts[nightNpc.id] ?? [];
      const body = pool[(completedDay + 1) % Math.max(1, pool.length)] ?? 'Ingat ka palagi, ha.';
      this.pushText(nightNpc.id, nightNpc.name, body, completedDay);
    }

    // §17.6: the day's recap settles once payroll and bills are final.
    this.lastSummary = {
      day: completedDay,
      earned: this.dayStats.earned,
      spent: this.dayStats.spent,
      worked: workedToday,
    };
  }

  // Suki: 10% off at any shop where a close friend works.
  private sukiBps(poiId: string): number {
    return sukiDiscountBps(
      this.friendships,
      this.deps.npcs.filter((n) => n.poiId === poiId).map((n) => n.id),
    );
  }

  friendSummary(): { totalPoints: number; suki: number } {
    const ids = this.deps.npcs.map((n) => n.id);
    return {
      totalPoints: ids.reduce((a, id) => a + (this.friendships[id]?.points ?? 0), 0),
      suki: sukiCount(this.friendships, ids),
    };
  }

  // --- shopping -------------------------------------------------------------

  buyItem(itemId: string, poiId: string): Result<string> {
    const item = this.deps.items.find((i) => i.id === itemId);
    if (!item) return err(`Unknown item: ${itemId}`);
    const poi = this.deps.pois.find((p) => p.id === poiId);
    if (!poi) return err(`Unknown POI: ${poiId}`);
    if (!item.vendors.some((v) => poi.vendorIds.includes(v))) {
      return err(`${item.name} is not sold here`);
    }
    // §10.1: wet market stalls trade in the morning only.
    if (poi.kind === 'market') {
      const hour = Math.floor((this.deps.clock.now().minutes % 1440) / 60);
      if (hour >= MARKET_CLOSE_HOUR) {
        return err(`The market vendors have packed up — ${poi.name} trades mornings only, back before ${MARKET_CLOSE_HOUR}:00.`);
      }
    }
    const bps = this.sukiBps(poiId);
    const price: Centavos = Math.round((this.priceOf(itemId) as number) * (10000 - bps) / 10000) as Centavos;
    const paid = this.deps.tx.purchase(price, `Bought ${item.name}`);
    if (!paid.ok) return paid;
    this.deps.inventory.add(itemId, 1);
    this.advanceMinutes(item.durationMinutes);
    return ok(`Bought ${item.name} for ${Math.round(price / 100)} pesos.${bps ? ' (suki −10%)' : ''}`);
  }

  // §10.1: "cheaper in bulk" — one transaction, one ledger row, discounted total.
  buyItemBulk(itemId: string, poiId: string, qty: number): Result<string> {
    const item = this.deps.items.find((i) => i.id === itemId);
    if (!item) return err(`Unknown item: ${itemId}`);
    const poi = this.deps.pois.find((p) => p.id === poiId);
    if (!poi) return err(`Unknown POI: ${poiId}`);
    if (!item.vendors.some((v) => poi.vendorIds.includes(v))) {
      return err(`${item.name} is not sold here`);
    }
    if (poi.kind !== 'market') return err(`Bulk deals are a wet-market thing — ${poi.name} sells one at a time.`);
    if (qty < BULK_MIN_QTY) return err(`Bulk price needs at least ${BULK_MIN_QTY} — buy single if you want fewer.`);
    const hour = Math.floor((this.deps.clock.now().minutes % 1440) / 60);
    if (hour >= MARKET_CLOSE_HOUR) {
      return err(`The market vendors have packed up — ${poi.name} trades mornings only, back before ${MARKET_CLOSE_HOUR}:00.`);
    }
    const unit = this.priceOf(itemId);
    const rawTotal = bulkTotal(unit, qty);
    if (rawTotal === null) return err(`Bulk price needs at least ${BULK_MIN_QTY}.`);
    const bps = this.sukiBps(poiId);
    const total: Centavos = Math.round((rawTotal as number) * (10000 - bps) / 10000) as Centavos;
    const paid = this.deps.tx.purchase(total, `Bought ${item.name} ×${qty}`);
    if (!paid.ok) return paid;
    this.deps.inventory.add(itemId, qty);
    this.advanceMinutes(item.durationMinutes * qty);
    const perUnit = Math.round(total / qty / 100);
    return ok(`Bought ${item.name} ×${qty} for ${Math.round(total / 100)} pesos (≈${perUnit}/pc, bulk discount${bps ? ' + suki −10%' : ''}).`);
  }

  consumeItem(itemId: string): Result<string> {
    const item = this.deps.items.find((i) => i.id === itemId);
    if (!item) return err(`Unknown item: ${itemId}`);
    const removed = this.deps.inventory.remove(itemId, 1);
    if (!removed.ok) return err(`You don't have ${item.name}`);
    const wornDef = WEARABLES[itemId];
    if (wornDef && this.equipped.get(wornDef.slot) === itemId) this.equipped.delete(wornDef.slot);
    const e = item.effects;
    this.deps.needs.apply({ hunger: e.hunger, energy: e.energy, mood: e.mood });
    this.deps.onboarding.complete('obj_breakfast');
    this.advanceMinutes(item.durationMinutes);
    return ok(`Used ${item.name}.`);
  }

  // --- wardrobe: wear what you own (§17.3 closet) -----------------------------

  private equipped = new Map<WearSlot, string>(); // slot → itemId

  wearablesOwned(): { itemId: string; name: string; slot: WearSlot; worn: boolean }[] {
    return Object.entries(WEARABLES)
      .filter(([id]) => this.deps.inventory.has(id, 1))
      .map(([id, def]) => ({
        itemId: id,
        name: this.deps.items.find((i) => i.id === id)?.name ?? id,
        slot: def.slot,
        worn: this.equipped.get(def.slot) === id,
      }));
  }

  equipItem(itemId: string): Result<string> {
    const item = this.deps.items.find((i) => i.id === itemId);
    if (!item) return err(`Unknown item: ${itemId}`);
    const def = WEARABLES[itemId];
    if (!def) return err(`${item.name} isn't something you can wear`);
    if (!this.deps.inventory.has(itemId, 1)) return err(`You don't own a ${item.name} yet`);
    const current = this.equipped.get(def.slot);
    if (current === itemId) return ok(`Already wearing ${item.name}.`);
    this.equipped.set(def.slot, itemId);
    if (current) {
      const prev = this.deps.items.find((i) => i.id === current)?.name ?? current;
      return ok(`Changed into ${item.name} — ${prev} back in the closet.`);
    }
    return ok(`Wearing ${item.name}. Ayos!`);
  }

  unequipItem(itemId: string): Result<string> {
    const def = WEARABLES[itemId];
    if (!def || this.equipped.get(def.slot) !== itemId) return err("You're not wearing that");
    this.equipped.delete(def.slot);
    const item = this.deps.items.find((i) => i.id === itemId);
    return ok(`Took off ${item?.name ?? itemId} — back in the closet.`);
  }

  equippedIds(): string[] {
    return [...this.equipped.values()];
  }

  // Bagyo bites: soaked shoes are heavy — unless you brought the payong.
  rainSlowdown(): boolean {
    return this.activeEvents().some((e) => e.id === 'evt_bagyo') && this.equipped.get('hand') !== 'item_umbrella';
  }

  // --- documents ------------------------------------------------------------

  documentsAt(poiId: string): DocumentData[] {
    return this.deps.documentDefs.filter((d) => d.sourcePoiId === poiId);
  }

  acquireDocument(docId: string): Result<string> {
    const doc = this.deps.documentDefs.find((d) => d.id === docId);
    if (!doc) return err(`Unknown document: ${docId}`);
    if (!this.deps.documents.canAcquire(docId)) return err('Already owned or in progress');
    const paid = this.deps.tx.purchase(toCentavos(doc.costCentavos), `Secured ${doc.name}`);
    if (!paid.ok) return paid;
    this.deps.documents.acquire(docId, this.deps.clock.now().day, doc.waitDays);
    this.deps.onboarding.complete('obj_documents');
    this.advanceMinutes(doc.durationMinutes);
    return ok(doc.waitDays > 0
      ? `${doc.name} processing — pick it up on Day ${this.deps.clock.now().day + doc.waitDays}.`
      : `${doc.name} secured.`);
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
    // §12.2 step 4: the application is actually submitted now — costs time,
    // and sometimes a fee. Qualification/document failures above cost nothing.
    const fee = toCentavos(job.applicationFeeCentavos ?? 0);
    if (fee > 0) {
      const charged = this.deps.tx.purchase(fee, `${job.title} application fee`);
      if (!charged.ok) return err(charged.error);
    }
    this.advanceMinutes(30);

    const outcome = evaluateHiring({
      skillMatch: this.deps.career.skillByName(job.skillMatch),
      communication: skills.communication,
      experience: skills.experience,
      documentCompleteness: 1,
      reputation: skills.reputation,
    });
    if (outcome.accepted) {
      this.deps.career.assignJob(jobId, this.deps.clock.now().day);
      this.promotionNotifiedFor = null;
      this.deps.onboarding.complete('obj_hired');
    }
    return ok(outcome);
  }

  // §12.4: orientation days gate shifts. One attendance per day, an 8-hour block.
  attendOrientation(atPoiId: string): Result<string> {
    const assignment = this.deps.career.currentJob();
    if (!assignment) return err('You are not employed yet');
    const job = this.currentJobData();
    if (!job) return err('Job data missing');
    if (job.locationId !== atPoiId) return err('Orientation happens at your workplace');
    if (this.deps.career.orientationDone >= job.orientationDays) {
      return err('Orientation already complete — go to work');
    }
    if (this.deps.career.hasWorked(this.deps.clock.now().day)) {
      return err('You already worked today — orientation waits for tomorrow');
    }
    if (this.deps.needs.get().energy < 15) return err('Too exhausted — sleep first');
    this.deps.career.attendOrientation();
    this.advanceMinutes(job.hoursPerDay * 60);
    this.deps.needs.apply({ energy: -20, mood: 2 });
    const done = this.deps.career.orientationDone >= job.orientationDays;
    return ok(done
      ? 'Orientation complete — your first real shift awaits.'
      : `Orientation day ${this.deps.career.orientationDone} of ${job.orientationDays} done.`);
  }

  orientationComplete(): boolean {
    const assignment = this.deps.career.currentJob();
    if (!assignment) return true;
    const job = this.deps.jobs.find((j) => j.id === assignment.jobId);
    return (job?.orientationDays ?? 1) <= this.deps.career.orientationDone;
  }

  workShift(atPoiId: string): Result<string> {
    const assignment = this.deps.career.currentJob();
    if (!assignment) return err('You are not employed yet');
    const job = this.currentJobData();
    if (!job) return err('Job data missing');
    if (job.locationId !== atPoiId) return err('Go to your workplace first');
    if (!this.orientationComplete()) return err('Complete your orientation first');
    if (this.deps.career.hasWorked(this.deps.clock.now().day)) return err('Already worked today');
    const hour = Math.floor(this.deps.clock.now().minutes / 60);
    if (hour < WORK_HOUR_START || hour >= WORK_HOUR_END) {
      return err(`Work hours are ${WORK_HOUR_START}:00 AM – ${WORK_HOUR_END}:00 PM`);
    }
    if (this.deps.needs.get().energy < 15) return err('Too exhausted to work — sleep first');
    // §12.7: performance from condition at shift start — visible, never a hidden dice roll.
    const n = this.deps.needs.get();
    const score =
      0.4 * (n.energy / 100) + 0.3 * (n.hunger / 100) +
      0.2 * (n.mood / 100) + 0.1 * this.deps.career.disciplineLevel;
    this.deps.career.recordPerformance(score);
    const label = score >= 0.8 ? 'Excellent' : score >= 0.65 ? 'Good' : score >= 0.5 ? 'Fair' : 'Poor';
    this.deps.career.markWorked(this.deps.clock.now().day);
    this.deps.career.recordShift();
    this.deps.goals.bump('shiftsWorked');
    this.advanceMinutes(job.hoursPerDay * 60);
    this.deps.needs.apply({ energy: -25, mood: -5 });
    return ok(`Shift complete — performance ${Math.round(score * 100)}% (${label}).`);
  }

  // §12.7 v2: skill gaps between the player and the next rung of the ladder.
  promotionSkillGaps(): { skill: string; label: string; have: number; need: number }[] {
    const assignment = this.deps.career.currentJob();
    const job = assignment && this.deps.jobs.find((j) => j.id === assignment.jobId);
    const reqs = job?.promotion?.skills ?? {};
    const skills = this.deps.career.skills;
    return Object.entries(reqs)
      .filter(([k, need]) => (skills[k as keyof typeof skills] ?? 0) < need)
      .map(([k, need]) => ({
        skill: k,
        label: SKILL_LABELS[k] ?? k,
        have: Math.round((skills[k as keyof typeof skills] ?? 0) * 100),
        need: Math.round(need * 100),
      }));
  }

  promotionEligible(): boolean {
    const assignment = this.deps.career.currentJob();
    if (!assignment || assignment.promoted) return false;
    const job = this.deps.jobs.find((j) => j.id === assignment.jobId);
    if (!job?.promotion) return false;
    const today = this.deps.clock.now().day;
    if (this.deps.career.workedDaysIn(assignment.startedDay, today) < PROMOTION_AFTER_DAYS) return false;
    // §12.7: performance drives promotion — no history counts as passable.
    const avg = this.deps.career.avgPerformance();
    if (avg !== null && avg < PROMOTION_MIN_PERFORMANCE) return false;
    return this.promotionSkillGaps().length === 0;
  }

  acceptPromotion(): Result<string> {
    if (!this.promotionEligible()) {
      const gaps = this.promotionSkillGaps();
      if (gaps.length > 0) {
        const assignment = this.deps.career.currentJob();
        const job = assignment && this.deps.jobs.find((j) => j.id === assignment.jobId);
        const detail = gaps.map((g) => `${g.label} ${g.have}% → ${g.need}%`).join(', ');
        return err(`Hindi pa ngayon — ${job?.promotion.title ?? 'The next rank'} needs ${detail}. Train up.`);
      }
      return err('Promotion not available yet');
    }
    const assignment = this.deps.career.currentJob();
    if (!assignment) return err('You are not employed');
    const job = this.deps.jobs.find((j) => j.id === assignment.jobId);
    if (!job) return err('Job data missing');
    this.deps.career.markPromoted();
    this.deps.goals.bump('promotions');
    return ok(`Promoted to ${job.promotion.title}!`);
  }

  // --- training ---------------------------------------------------------------

  train(trainingId: string, atPoiId: string): Result<string> {
    const def = this.deps.training.find((t) => t.id === trainingId);
    if (!def) return err(`Unknown training: ${trainingId}`);
    if (def.poiId !== atPoiId) return err('That course is not offered here');
    const paid = this.deps.tx.purchase(toCentavos(def.costCentavos), `Trained: ${def.name}`);
    if (!paid.ok) return paid;
    const result = this.deps.career.train(def.skill, def.skillGain, def.grantsEducationProgress);
    this.deps.goals.bump('trainingsDone');
    this.advanceMinutes(def.durationMinutes);
    this.deps.needs.apply({ energy: -def.energyCost, mood: 5 });
    return ok(result.tierUp
      ? 'Education tier increased! New opportunities may open up.'
      : def.grantsEducationProgress
        ? `Equivalency progress ${result.educationProgress}/3.`
        : 'Training complete. You feel more capable.');
  }

  // --- transportation (GDD §11) -------------------------------------------------

  private poiIsLocal(poiId: string): boolean {
    return this.deps.pois.some((p) => p.id === poiId);
  }

  // Jeepney: fixed route, fare shown before boarding, single ride 20 min.
  boardJeepney(targetStopPoiId: string, atPoiId: string): Result<string> {
    if (this.deps.transport.jeepneyRoutes.length === 0) return err('No jeepney routes yet');
    if (!this.poiIsLocal(atPoiId)) return err('Unknown stop');
    // Find a line that serves BOTH where you stand and where you're going.
    const route = this.deps.transport.jeepneyRoutes.find(
      (r) => r.stopPoiIds.includes(atPoiId) && r.stopPoiIds.includes(targetStopPoiId),
    );
    if (!route) {
      if (this.deps.transport.jeepneyRoutes.some((r) => r.stopPoiIds.includes(atPoiId))) {
        return err('That stop is not on this line — check the routes on the board');
      }
      return err('Board at any route stop: sheds along the main road');
    }
    if (targetStopPoiId === atPoiId) return err('You are already there');
    const paid = this.deps.tx.purchase(toCentavos(route.fareCentavos), `Jeepney fare — ${route.name}`);
    if (!paid.ok) return paid;
    this.advanceMinutes(route.rideMinutes);
    return ok(`Rode the ${route.name} for ₱${route.fareCentavos / 100}.`);
  }

  // Tricycle: door-to-door hop from the tricycle terminal to any POI.
  tricycleHop(atPoiId: string, targetPoiId: string): Result<string> {
    if (atPoiId !== 'poi_tricycle_terminal') {
      return err('Hire a tricycle at the tricycle terminal');
    }
    const target = this.deps.pois.find((p) => p.id === targetPoiId);
    if (!target) return err('Unknown destination');
    // Tricycles are local — cross-country rides belong to the jeepney line.
    if (target.x > 2600) {
      return err('Too far for a tricycle — take the San Isidro – Sta. Elena jeepney line');
    }
    if (targetPoiId === atPoiId) return err('You are already here');
    // Tag-ulan surcharge — the driver's seat gets wet too.
    const raining = this.activeEvents().some((e) => e.id === 'evt_bagyo');
    const fare = this.deps.transport.tricycle.fareCentavos + (raining ? 1000 : 0);
    const paid = this.deps.tx.purchase(toCentavos(fare), raining ? 'Tricycle fare (tag-ulan)' : 'Tricycle fare');
    if (!paid.ok) return paid;
    this.advanceMinutes(this.deps.transport.tricycle.hopMinutes);
    return ok(raining
      ? `Tricycle to ${target.name} — ₱${fare / 100} (tag-ulan surcharge, sabi ng driver).`
      : `Tricycle to ${target.name} — ₱${fare / 100}.`);
  }

  // Bangka: the scenic river crossing — docks face each other across the water.
  rideBangka(atPoiId: string): Result<string> {
    const svc = this.deps.transport.bangka;
    const west = this.deps.pois.find((p) => p.id === 'poi_dock_west');
    const east = this.deps.pois.find((p) => p.id === 'poi_dock_east');
    if (!west || !east) return err('The ferry docks are missing');
    const target = atPoiId === west.id ? east : atPoiId === east.id ? west : null;
    if (!target) return err('Board the bangka at a riverside dock');
    const hour = Math.floor((this.deps.clock.now().minutes % 1440) / 60);
    if (hour < svc.startHour || hour >= svc.endHour) {
      return err(`Ang bangka ay 5:00 AM – 7:00 PM lang — may bangka bang lumalayag sa gabi?`);
    }
    const paid = this.deps.tx.purchase(toCentavos(svc.fareCentavos), 'Bangka fare');
    if (!paid.ok) return paid;
    this.advanceMinutes(svc.minutes);
    return ok(`Sakay na! Crossing to ${target.name} — hangin ng ilog, ₱${svc.fareCentavos / 100}.`);
  }

  rideMrt(atPoiId: string): Result<{ message: string; toPoiId: string; district: 'san_isidro' | 'metro' }> {
    const svc = this.deps.transport.mrt;
    const home = this.deps.pois.find((p) => p.id === 'poi_mrt_san_isidro');
    const city = this.deps.pois.find((p) => p.id === 'poi_metro_central');
    if (!home || !city) return err('The MRT stations are missing');
    const toMetro = atPoiId === home.id;
    if (atPoiId !== home.id && atPoiId !== city.id) {
      return err('Sumakay sa MRT station — hindi sa kahit saan.');
    }
    const hour = Math.floor((this.deps.clock.now().minutes % 1440) / 60);
    if (hour < svc.startHour || hour >= svc.endHour) {
      return err(`Sarado ang MRT (5:00 AM – 10:00 PM) — mag-jeep muna o matulog ka na.`);
    }
    const paid = this.deps.tx.purchase(toCentavos(svc.fareCentavos), 'MRT fare');
    if (!paid.ok) return paid;
    this.advanceMinutes(svc.minutes);
    const target = toMetro ? city : home;
    return ok({
      message: `Sakay na! Papunta kang ${toMetro ? 'Metropolis' : 'San Isidro'} — ₱${svc.fareCentavos / 100}, ${svc.minutes} min.`,
      toPoiId: target.id,
      district: toMetro ? 'metro' : 'san_isidro',
    });
  }

  rideLocalRail(line: 'lrt' | 'subway', atPoiId: string): Result<{ message: string; toPoiId: string }> {
    const hour = Math.floor((this.deps.clock.now().minutes % 1440) / 60);
    if (line === 'lrt') {
      const svc = this.deps.transport.lrt;
      const stops = ['poi_metro_lrt_market', 'poi_metro_lrt_tech', 'poi_metro_lrt_office'];
      if (!stops.includes(atPoiId)) return err('Sumakay sa LRT stop — yan ay hindi ring stop.');
      if (hour < 5 || hour >= 22) return err('Ang LRT ay 5:00 AM – 10:00 PM lang.');
      const idx = stops.indexOf(atPoiId);
      const next = stops[(idx + 1) % stops.length]!;
      const target = this.deps.pois.find((p) => p.id === next);
      const paid = this.deps.tx.purchase(toCentavos(svc.fareCentavos), 'LRT fare');
      if (!paid.ok) return paid;
      this.advanceMinutes(svc.minutes);
      return ok({ message: `LRT circulator — papuntang ${target?.name ?? next}. ₱${svc.fareCentavos / 100}.`, toPoiId: next });
    }
    const svc = this.deps.transport.subway;
    const pair = ['poi_metro_subway_central', 'poi_metro_subway_east'];
    if (!pair.includes(atPoiId)) return err('Bumaba sa subway entrance — hindi yan subway station.');
    if (hour < svc.startHour || hour >= svc.endHour) {
      return err(`Sarado ang subway (${svc.startHour}:00 AM – ${svc.endHour - 12}:00 PM) — tulog pa ang mga riles.`);
    }
    const next = atPoiId === pair[0] ? pair[1]! : pair[0]!;
    const target = this.deps.pois.find((p) => p.id === next);
    const paid = this.deps.tx.purchase(toCentavos(svc.fareCentavos), 'Subway fare');
    if (!paid.ok) return paid;
    this.advanceMinutes(svc.minutes);
    return ok({ message: `Subway express — papuntang ${target?.name ?? next}. ₱${svc.fareCentavos / 100}, ${svc.minutes} min.`, toPoiId: next });
  }

  rideInterIsland(vehicle: 'barko' | 'eroplano', atPoiId: string): Result<{ message: string; toPoiId: string; district: 'san_isidro' | 'metro' | 'isla' }> {
    const svc = vehicle === 'barko' ? this.deps.transport.barko : this.deps.transport.eroplano;
    const metroPort = vehicle === 'barko' ? 'poi_metro_seaport' : 'poi_metro_airport';
    const islaPort = vehicle === 'barko' ? 'poi_isla_ferry' : 'poi_isla_airstrip';
    const toIsla = atPoiId === metroPort;
    if (atPoiId !== metroPort && atPoiId !== islaPort) {
      return err(vehicle === 'barko' ? 'Sumakay sa ferry terminal — hindi sa kahit saan.' : 'Ang eroplano ay sa airport sakay, hindi sa kalsada.');
    }
    const hour = Math.floor((this.deps.clock.now().minutes % 1440) / 60);
    if (hour < svc.startHour || hour >= svc.endHour) {
      return err(`${vehicle === 'barko' ? 'Ang barko' : 'Ang eroplano'} ay ${svc.startHour}:00 AM – ${svc.endHour}:00 PM lang.`);
    }
    const label = vehicle === 'barko' ? 'Ferry fare' : 'Plane fare';
    const paid = this.deps.tx.purchase(toCentavos(svc.fareCentavos), label);
    if (!paid.ok) return paid;
    this.advanceMinutes(svc.minutes);
    const target = this.deps.pois.find((p) => p.id === (toIsla ? islaPort : metroPort));
    return ok({
      message: `${vehicle === 'barko' ? 'Pakisakay sa barko' : 'Fasten your seatbelt'} — papunta sa ${target?.name ?? ''} (${svc.fareCentavos / 100}₱, ${svc.minutes} min).`,
      toPoiId: toIsla ? islaPort : metroPort,
      district: toIsla ? 'isla' : 'metro',
    });
  }

  rideCommuter(atPoiId: string): Result<{ message: string; toPoiId: string }> {
    const svc = this.deps.transport.commuter;
    const west = this.deps.pois.find((p) => p.id === 'poi_commuter_san_isidro');
    const east = this.deps.pois.find((p) => p.id === 'poi_commuter_sta_elena');
    if (!west || !east) return err('The commuter stations are missing');
    const toEast = atPoiId === west.id;
    if (atPoiId !== west.id && atPoiId !== east.id) {
      return err('Sumakay sa commuter station — mataas yan sa kalsada, hindi sa tabi-tabay.');
    }
    const hour = Math.floor((this.deps.clock.now().minutes % 1440) / 60);
    if (hour < svc.startHour || hour >= svc.endHour) {
      return err(`Ang commuter ay ${svc.startHour}:00 AM – ${svc.endHour}:00 PM lang — tulog pa ang tren.`);
    }
    const paid = this.deps.tx.purchase(toCentavos(svc.fareCentavos), 'Commuter fare');
    if (!paid.ok) return paid;
    this.advanceMinutes(svc.minutes);
    const target = toEast ? east : west;
    return ok({
      message: `Bituin Commuter — papuntang ${target.name} (${svc.fareCentavos / 100}₱, ${svc.minutes} min).`,
      toPoiId: target.id,
    });
  }

  // Hamon runs may override the standard starting cash (fair scenarios).
  overrideStartingCash(cashCentavos: number): void {
    this.deps.wallet.restore({ cash: cashCentavos as Centavos, bank: 0 as Centavos }); // already centavos
  }

  // Hamon (challenge) scoring inputs — pure snapshot for the engine.
  bestHobbyLevel(): number {
    let best = 0;
    for (const id of this.hobbies.keys()) best = Math.max(best, this.hobbyLevelOf(id));
    return best;
  }

  challengeSnapshot(): { totalMoney: number; educationTier: number; jobPay: number; bestHobbyLevel: number } {
    const job = this.currentJobData();
    return {
      totalMoney: this.deps.wallet.total(),
      educationTier: this.deps.career.skills.educationTier,
      jobPay: job?.payCentavosPerDay ?? 0,
      bestHobbyLevel: this.bestHobbyLevel(),
    };
  }

  // Park benches: free rest, small recovery (GDD §5.3 #15).
  restAtPark(atPoiId: string): Result<string> {
    if (!['poi_park', 'poi_metro_plaza', 'poi_isla_lighthouse'].includes(atPoiId)) {
      return err('Find a bench at the park');
    }
    this.advanceMinutes(15);
    this.deps.needs.apply({ mood: 8, energy: 5 });
    return ok('Rested on a bench. Mahangin pa, sarap.');
  }

  // --- chapel rituals (GDD §15: spirit is a need too) --------------------------
  // One candle and one prayer per day — ritual, not a mood farm.

  private candleDay = 0;
  private riteDay = 0;

  private chapelGuard(atPoiId: string): Result<string> {
    const poi = this.deps.pois.find((p) => p.id === atPoiId);
    if (!poi || !poi.id.includes('chapel')) return err('That is not a chapel');
    return ok('');
  }

  lightCandle(atPoiId: string): Result<string> {
    const guard = this.chapelGuard(atPoiId);
    if (!guard.ok) return guard;
    const day = this.deps.clock.now().day;
    if (this.candleDay === day) return err('Nag-alay ka na kanina — bukas ulit, may kandila pa naman.');
    const paid = this.deps.tx.purchase(toCentavos(1000), 'Candle offering');
    if (!paid.ok) return paid;
    this.candleDay = day;
    this.deps.needs.apply({ mood: 8, energy: 2 });
    this.advanceMinutes(10);
    return ok('Nakalagay ang kandila. May hiling man o wala, gumaan ang loob mo.');
  }

  pray(atPoiId: string): Result<string> {
    const guard = this.chapelGuard(atPoiId);
    if (!guard.ok) return guard;
    const day = this.deps.clock.now().day;
    if (this.riteDay === day) return err('Tapos ka nang manalangin ngayong araw — bukas muli.');
    this.riteDay = day;
    this.deps.needs.apply({ mood: 4 });
    this.advanceMinutes(10);
    return ok('You sat quietly in the last pew. Gumaan ang pakiramdam.');
  }

  hearMass(atPoiId: string): Result<string> {
    const guard = this.chapelGuard(atPoiId);
    if (!guard.ok) return guard;
    const day = this.deps.clock.now().day;
    if (day % 7 !== 0) return err('May misa tuwing Linggo — balik ka sa Day 7, 14, 21…');
    if (this.riteDay === day) return err('Isang misa lang sa isang araw — see you next Sunday.');
    this.riteDay = day;
    this.deps.needs.apply({ mood: 15, energy: 5 });
    this.advanceMinutes(60);
    return ok('Amen. Lakas ng loob mo ngayong linggo, puno na naman.');
  }

  // --- phone v2: forecast + texts (§17.3) --------------------------------------

  // PAGASA ng barangay: tomorrow's weather, exact because rolls are day-seeded.
  forecastTomorrow(): { day: number; raining: boolean; eventName: string | null; continuing: boolean } {
    const tomorrow = this.deps.clock.now().day + 1;
    const rolled = this.deps.events.forecast(tomorrow);
    const continuing = rolled?.id !== 'evt_bagyo'
      && this.deps.events.activeEvents(tomorrow).some((e) => e.id === 'evt_bagyo');
    return {
      day: tomorrow,
      raining: rolled?.id === 'evt_bagyo' || continuing,
      eventName: rolled?.name ?? null,
      continuing,
    };
  }

  isRainingToday(): boolean {
    return this.activeEvents().some((e) => e.id === 'evt_bagyo');
  }

  private texts: TextMessage[] = [];

  private pushText(from: string, fromName: string, body: string, dayOverride?: number): void {
    this.texts.push({ from, fromName, body, day: dayOverride ?? this.deps.clock.now().day });
    if (this.texts.length > 30) this.texts.shift();
  }

  phoneTexts(): TextMessage[] {
    return [...this.texts];
  }

  // --- kapitbahay: NPCs notice the world (§15.2 flavor) -----------------------

  // Context-aware line: gossip beats stock dialogue whenever something's up.
  npcLine(npcId: string): string {
    const npc = this.deps.npcs.find((n) => n.id === npcId);
    if (!npc) return '…';
    const now = this.deps.clock.now();
    const hour = Math.floor((now.minutes % 1440) / 60);
    const luxury = this.equippedIds().filter((id) =>
      ['item_necklace', 'item_wristwatch', 'item_earrings'].includes(id));
    const open = this.deps.loans.openLoans();
    const nextDue = open.length > 0
      ? Math.min(...open.map((l) => l.startDay + (l.periodsPaid + 1) * l.dueEveryDays))
      : null;
    const gossip = gossipLine({
      npcId,
      raining: this.activeEvents().some((e) => e.id === 'evt_bagyo'),
      umbrellaOn: this.equipped.get('hand') === 'item_umbrella',
      luxuryWorn: luxury,
      loanDueInDays: nextDue === null ? null : nextDue - now.day,
      hunger: this.deps.needs.get().hunger,
      mood: this.deps.needs.get().mood,
    });
    const stock = npc.dialogue[(now.day + hour) % npc.dialogue.length] ?? npc.dialogue[0];
    return gossip ? gossip.line : (stock ?? '…');
  }

  // Small talk: on-duty only, once per NPC per day, +1 mood and a real line.
  private talkedToday = new Map<string, number>();

  smallTalk(npcId: string, atPoiId: string): Result<string> {
    const npc = this.deps.npcs.find((n) => n.id === npcId);
    if (!npc) return err(`Unknown NPC: ${npcId}`);
    const hour = Math.floor((this.deps.clock.now().minutes % 1440) / 60);
    if (this.deps.scheduler.whereIs(npcId, hour) !== atPoiId) {
      return err(`Wala si ${npc.name} dito ngayon — balik ka sa oras ng duty niya.`);
    }
    const day = this.deps.clock.now().day;
    if (this.talkedToday.get(npcId) === day) {
      return err(`Nakipag-kwentuhan ka na kay ${npc.name} ngayong araw — may ginagawa pa siya.`);
    }
    this.talkedToday.set(npcId, day);
    this.deps.needs.apply({ mood: 1 });
    applySmallTalk(this.friendRec(npcId)); // kamustahan builds friendship too
    this.advanceMinutes(5);
    return ok(this.npcLine(npcId));
  }

  // --- recreation: hobbies with real Sundays (§16 player dream) ---------------

  private hobbies = new Map<string, number>(); // activityId → sessions played (xp)

  recreationAt(poiId: string): ActivityData[] {
    return this.deps.activityDefs.filter((a) => a.venuePoiId === poiId);
  }

  hobbyLevelOf(activityId: string): number {
    return Math.min(5, 1 + Math.floor((this.hobbies.get(activityId) ?? 0) / 3));
  }

  playActivity(activityId: string, atPoiId: string): Result<string> {
    const def = this.deps.activityDefs.find((a) => a.id === activityId);
    if (!def) return err(`Unknown activity: ${activityId}`);
    if (def.venuePoiId !== atPoiId) return err(`${def.name} isn't played here`);
    if (def.costCentavos > 0) {
      const paid = this.deps.tx.purchase(toCentavos(def.costCentavos), `${def.name} session`);
      if (!paid.ok) return paid;
    }
    const bonus = 2 * (this.hobbyLevelOf(activityId) - 1);
    this.deps.needs.apply({ energy: -def.energyCost, hunger: -def.hungerCost, mood: def.moodGain + bonus });
    this.advanceMinutes(def.minutes);
    const xp = Math.min(15, (this.hobbies.get(activityId) ?? 0) + 1);
    this.hobbies.set(activityId, xp);
    return ok(`${def.name} session done — laro pa! (Hobby Lv ${this.hobbyLevelOf(activityId)}, ${xp} sessions)`);
  }

  // League day: Sundays only, and only for players who've put in the reps.
  tournamentOpen(activityId: string): boolean {
    const def = this.deps.activityDefs.find((a) => a.id === activityId);
    if (!def?.league) return false;
    if (this.deps.clock.now().day % 7 !== 0) return false;
    return this.hobbyLevelOf(activityId) >= 3;
  }

  playTournament(activityId: string, atPoiId: string): Result<string> {
    const def = this.deps.activityDefs.find((a) => a.id === activityId);
    if (!def) return err(`Unknown activity: ${activityId}`);
    if (def.venuePoiId !== atPoiId) return err(`${def.name} league is played elsewhere`);
    if (!def.league) return err(`${def.name} has no barangay league — just play for fun`);
    const day = this.deps.clock.now().day;
    if (day % 7 !== 0) return err('League day is Sunday — practice the rest of the week');
    const level = this.hobbyLevelOf(activityId);
    if (level < 3) return err(`League needs Hobby Lv 3 — you're Lv ${level}. Practice muna.`);
    // Day-seeded roll: the same Sunday always plays out the same way.
    const idx = Math.max(0, this.deps.activityDefs.findIndex((a) => a.id === activityId));
    const roll = new Rng(day * 7919 + idx).next();
    const winChance = Math.min(0.85, 0.35 + 0.1 * level);
    this.advanceMinutes(150);
    if (roll < winChance) {
      const prize = toCentavos(def.prizeCentavos);
      this.deps.wallet.credit(prize, 'cash');
      this.deps.ledger.record('prize', prize, this.deps.wallet.total(), `League prize — ${def.name} (Day ${day})`);
      this.deps.needs.apply({ energy: -28, hunger: -12, mood: 25 });
      this.hobbies.set(activityId, Math.min(15, (this.hobbies.get(activityId) ?? 0) + 2));
      return ok(`CHAMPION! ${def.name} league prize ₱${def.prizeCentavos / 100} — ang galing mo! 🏆`);
    }
    this.deps.needs.apply({ energy: -28, hunger: -12, mood: 8 });
    this.hobbies.set(activityId, Math.min(15, (this.hobbies.get(activityId) ?? 0) + 1));
    return ok(`${def.name} league: talo ngayon — the reps still count. Balik next Sunday.`);
  }

  // Minigame side bets & bonuses — every peso still hits the ledger (§9.8).
  // --- bukid: the Stardew loop, wired to weather + wallet ----------------------

  isRaining(): boolean {
    return this.activeEvents().some((e) => e.id === 'evt_bagyo');
  }

  farmPlots(): FarmState {
    return this.farm;
  }

  backpackCount(itemId: string): number {
    return this.deps.inventory.count(itemId);
  }

  clockNow(): ClockState {
    return this.deps.clock.now();
  }

  seedCount(cropId: string): number {
    const c = cropById(cropId);
    return c ? this.deps.inventory.count(c.seedItemId) : 0;
  }

  produceCounts(): { itemId: string; name: string; qty: number; valueCentavos: number }[] {
    const snap = new Map(this.deps.inventory.snapshot());
    const cropRows = CROPS.map((c) => ({
      itemId: c.produceItemId,
      name: c.name,
      qty: snap.get(c.produceItemId) ?? 0,
      valueCentavos: c.sellCentavos * (snap.get(c.produceItemId) ?? 0),
    }));
    const eggQty = snap.get('item_itlog') ?? 0;
    cropRows.push({ itemId: 'item_itlog', name: 'Itlog', qty: eggQty, valueCentavos: MANOK_EGG_VALUE * eggQty });
    return cropRows.filter((r) => r.qty > 0);
  }

  tillPlot(i: number): Result<string> {
    if (i < 0 || i >= PLOT_COUNT) return err('Walang ganyang lote.');
    if (!tillPlot(this.farm, i)) return err('Ang lote ay hindi pa maaaring araruhin.');
    return ok('Nakararo na ang lote — handa nang tamnan.');
  }

  plantPlot(i: number, cropId: string): Result<string> {
    const c = cropById(cropId);
    if (!c) return err('Di-kilalang pananim.');
    if (i < 0 || i >= PLOT_COUNT) return err('Walang ganyang lote.');
    const removed = this.deps.inventory.remove(c.seedItemId, 1);
    if (!removed.ok) return err(`Kailangan mo ng ${c.name} seed — bili sa sari-sari store.`);
    if (!plantPlot(this.farm, i, cropId)) {
      this.deps.inventory.add(c.seedItemId, 1); // refund on invalid plot
      return err('Ang lote ay dapat araro muna bago magtanim.');
    }
    return ok(`Naitanim ang ${c.name} — diligan araw-araw (o umulan na lang!).`);
  }

  waterPlot(i: number): Result<string> {
    if (i < 0 || i >= PLOT_COUNT) return err('Walang ganyang lote.');
    if (!waterPlot(this.farm, i)) return err('Dilig na dyan / walang itinanim.');
    return ok(' Nadilig — dadami kapag gabi na.');
  }

  harvestPlot(i: number): Result<string> {
    if (i < 0 || i >= PLOT_COUNT) return err('Walang ganyang lote.');
    const cropId = harvestPlot(this.farm, i);
    if (!cropId) return err('Hindi pa handa ang ani dito.');
    const c = cropById(cropId)!;
    this.deps.inventory.add(c.produceItemId, 1);
    return ok(`Ani: 1 ${c.name}! Kainin o ipagbenta sa palengke.`);
  }

  sellProduce(): Result<string> {
    const rows = this.produceCounts();
    if (rows.length === 0) return err('Walang ani sa backpack na maibebenta.');
    const total = rows.reduce((s, r) => s + r.valueCentavos, 0);
    const lines = rows.map((r) => `${r.qty}× ${r.name}`);
    for (const r of rows) this.deps.inventory.remove(r.itemId, r.qty);
    return this.sellCatch(total, `Benta sa palengke: ${lines.join(', ')}`);
  }

  // --- bakuran: manok at baboy, the coop/barn loop -----------------------------

  bakuranState(): BakuranState {
    return this.bakuran;
  }

  buyManok(): Result<string> {
    if (this.bakuran.manok >= 4) return err('Apat na ang gulang nang manok — sapat na sa bakuran.');
    const paid = this.deps.tx.purchase(8000 as Centavos, 'Bumili ng manok');
    if (!paid.ok) return paid;
    if (!buyManok(this.bakuran)) return err('Puno na ang kulungan.');
    return ok('May bagong manok sa kulungan — pakainin araw-araw para may itlog.');
  }

  buyBaboy(): Result<string> {
    if (this.bakuran.baboy.length >= 2) return err('Dalawa na ang baboy — sapat na sa bakuran.');
    const paid = this.deps.tx.purchase(35000 as Centavos, 'Bumili ng sangatong baboy');
    if (!paid.ok) return paid;
    if (!buyBaboy(this.bakuran)) return err('Puno na ang bakuran.');
    return ok('May bagong baboy — anim na araw ng pakain at handa na sa bilihan.');
  }

  private consumeFeed(): boolean {
    const id = feedItemId((x) => this.deps.inventory.count(x));
    if (!id) return false;
    return this.deps.inventory.remove(id, 1).ok;
  }

  feedManok(): Result<string> {
    if (this.bakuran.manok === 0) return err('Wala ka pang manok.');
    if (this.bakuran.manokFed) return err('Nakakain na ang manok ngayong araw.');
    if (!this.consumeFeed()) return err('Walang pakain — bili ng feeds sa sari-sari o gamitin ang ani.');
    if (!feedManok(this.bakuran)) return err('Nakakain na.');
    return ok('Nakakain na ang manok — may itlog mamayang gabi.');
  }

  feedBaboy(i: number): Result<string> {
    const pig = this.bakuran.baboy[i];
    if (!pig) return err('Walang ganyang baboy.');
    if (pig.fedToday) return err('Kumakain pa ang baboy ngayong araw.');
    if (pig.weight >= BABOY_READY_DAYS) return err('Tuma-timbang na — ipadala na sa bilihan.');
    if (!this.consumeFeed()) return err('Walang pakain — bili ng feeds sa sari-sari o gamitin ang ani.');
    if (!feedBaboy(this.bakuran, i)) return err('Kumakain pa.');
    return ok(`Kumakain ang baboy — ${Math.min(pig.weight + 1, BABOY_READY_DAYS)}/${BABOY_READY_DAYS} araw ang timbang.`);
  }

  sendBaboy(i: number): Result<string> {
    const pig = this.bakuran.baboy[i];
    if (!pig) return err('Walang ganyang baboy.');
    if (pig.weight < BABOY_READY_DAYS) return err(`Maliit pa — ${pig.weight}/${BABOY_READY_DAYS} araw ang timbang.`);
    if (!sendBaboy(this.bakuran, i)) return err('Hindi pa handa.');
    const r = this.sellCatch(BABOY_SELL_PRICE, 'Baboy — ipadala sa bilihan');
    if (!r.ok) {
      this.bakuran.baboy.splice(i, 0, pig); // undo
      return r;
    }
    return ok('Naipadala ang baboy sa bilihan — malaking kita!');
  }

  // --- Luto ng Araw: karinderya order board -----------------------------------

  ordersBoard(): OrderBoard {
    const today = this.deps.clock.now().day;
    this.orderBoard = boardForDay(this.orderBoard, today);
    return this.orderBoard;
  }

  fulfillOrder(i: number): Result<string> {
    const board = this.ordersBoard();
    const row = board.rows[i];
    if (!row) return err('Walang ganyang order.');
    if (row.done) return err('Natupad na ang order ngayong araw.');
    const crop = cropById(row.cropId);
    if (!crop) return err('Di-kilalang ani sa order.');
    if (this.deps.inventory.count(crop.produceItemId) < row.qty) {
      return err(`Kailangan: ${row.qty}× ${crop.name} — ${this.deps.inventory.count(crop.produceItemId)} ang nasa backpack.`);
    }
    const total = Math.round((crop.sellCentavos * row.qty * (10000 + row.bonusBps)) / 10000);
    this.deps.inventory.remove(crop.produceItemId, row.qty);
    const paid = this.sellCatch(total, `Luto ng Araw: ${row.qty}× ${crop.name} sa karinderya`);
    if (!paid.ok) {
      this.deps.inventory.add(crop.produceItemId, row.qty); // undo
      return paid;
    }
    row.done = true;
    this.deps.needs.apply({ mood: 6 });
    return ok(`Natupad ang order — ${formatPeso(total as Centavos)} + tip ng masayang lasa (mood +6).`);
  }

  // --- kaibigan: friendship + gifting (Stardew social layer) -------------------

  private friendRec(npcId: string): FriendshipMap[string] {
    if (!this.friendships[npcId]) this.friendships[npcId] = newFriendship();
    return this.friendships[npcId]!;
  }

  friendshipFor(npcId: string): { points: number; tierName: string; giftedToday: boolean } {
    const rec = this.friendRec(npcId);
    return {
      points: rec.points,
      tierName: tierFor(rec.points).tier.name,
      giftedToday: rec.giftedDay === this.deps.clock.now().day,
    };
  }

  /** Giftable backpack items with flags the UI uses for sorting/highlighting. */
  giftableItems(): { itemId: string; name: string; qty: number; produce: boolean; food: boolean }[] {
    const snap = this.deps.inventory.snapshot();
    const rows: { itemId: string; name: string; qty: number; produce: boolean; food: boolean }[] = [];
    for (const [id, qty] of snap) {
      if (qty <= 0) continue;
      const item = this.deps.items.find((i) => i.id === id);
      if (!item) continue;
      rows.push({
        itemId: id, name: item.name, qty,
        produce: PRODUCE_IDS.includes(id),
        food: item.category === 'food',
      });
    }
    return rows;
  }

  giveGift(npcId: string, itemId: string, atPoiId: string): Result<string> {
    const npc = this.deps.npcs.find((n) => n.id === npcId);
    if (!npc) return err(`Unknown NPC: ${npcId}`);
    const hour = Math.floor((this.deps.clock.now().minutes % 1440) / 60);
    if (this.deps.scheduler.whereIs(npcId, hour) !== atPoiId) {
      return err(`Wala si ${npc.name} dito ngayon — balik ka sa oras ng duty niya.`);
    }
    const day = this.deps.clock.now().day;
    const rec = this.friendRec(npcId);
    if (rec.giftedDay === day) return err(`Nabigyan mo na si ${npc.name} ngayong araw — isang regalo lang kada araw.`);
    const item = this.deps.items.find((i) => i.id === itemId);
    if (!item) return err(`Unknown item: ${itemId}`);
    if (this.deps.inventory.count(itemId) < 1) return err(`Wala ka nang ${item.name} sa backpack.`);
    const removed = this.deps.inventory.remove(itemId, 1);
    if (!removed.ok) return removed;
    const outcome = applyGift(rec, npcId, item, day);
    this.deps.needs.apply({ mood: 2 });
    let message = `🎁 ${item.name} → ${npc.name}: “${outcome.reaction}” (+${outcome.pts} friendship, mood +2)`;
    for (const tier of outcome.newTiers) {
      const paid = this.sellCatch(tier.rewardCentavos, `Regalo ni ${npc.name} — ${tier.name} na kayo!`);
      if (paid.ok) {
        this.deps.needs.apply({ mood: tier.rewardMood });
        message += ` 💛 ${tier.name} kayo ni ${npc.name}! Regalo: ${formatPeso(tier.rewardCentavos as Centavos)}.`;
      }
    }
    this.advanceMinutes(5);
    return ok(message);
  }

  sellCatch(amountCentavos: number, reason: string): Result<string> {
    const c = toCentavos(amountCentavos);
    this.deps.wallet.credit(c, 'cash');
    this.deps.ledger.record('prize', c, this.deps.wallet.total(), reason);
    return ok(`${reason} — ₱${(c / 100).toFixed(0)} cash.`);
  }

  sideBetWin(amountCentavos: number, reason: string): Result<string> {
    const prize = toCentavos(amountCentavos);
    this.deps.wallet.credit(prize, 'cash');
    this.deps.ledger.record('prize', prize, this.deps.wallet.total(), reason);
    this.deps.needs.apply({ mood: 8 });
    return ok(`Panalo! ${reason} — plus mood.`);
  }

  sideBetLoss(reason: string): Result<string> {
    this.deps.needs.apply({ mood: -4 });
    return ok(reason);
  }

  moodBonus(moodGain: number, message: string): Result<string> {
    this.deps.needs.apply({ mood: moodGain });
    return ok(message);
  }

  swimBonus(perfect: number): Result<string> {
    const tier = perfect >= 6 ? 8 : perfect >= 4 ? 4 : 0;
    if (tier > 0) this.deps.needs.apply({ mood: tier });
    return ok(tier > 0
      ? `Smooth strokes — ${perfect}/8 perfect, mood +${tier}.`
      : `Natapos ang lap set — tubig pa rin ang panalo.`);
  }

  chapelInfo(atPoiId: string): { candleDone: boolean; prayedToday: boolean; isSunday: boolean } {
    if (!this.chapelGuard(atPoiId).ok) return { candleDone: false, prayedToday: false, isSunday: false };
    const day = this.deps.clock.now().day;
    return { candleDone: this.candleDay === day, prayedToday: this.riteDay === day, isSunday: day % 7 === 0 };
  }

  // --- social favors (GDD §15.1) -----------------------------------------------

  private favorNpcOnDuty(poiId: string, npcId: string): boolean {
    const hour = Math.floor(this.deps.clock.now().minutes / 60);
    return this.deps.scheduler.atPoi(poiId, hour).includes(npcId);
  }

  acceptFavor(favorId: string, atPoiId: string): Result<string> {
    const favor = this.deps.favorDefs.find((f) => f.id === favorId);
    if (!favor) return err(`Unknown favor: ${favorId}`);
    if (favor.poiId !== atPoiId) return err('That favor belongs somewhere else');
    if (!this.favorNpcOnDuty(favor.poiId, favor.npcId)) {
      return err('They are not around right now — come back during their hours');
    }
    if (!this.deps.favors.isAvailable(favorId, this.deps.clock.now().day)) {
      return err('They have nothing for you right now');
    }
    this.deps.favors.accept(favorId);
    return ok(`Favor accepted: ${favor.title}`);
  }

  completeFavor(favorId: string, atPoiId: string): Result<string> {
    const favor = this.deps.favorDefs.find((f) => f.id === favorId);
    if (!favor) return err(`Unknown favor: ${favorId}`);
    if (favor.poiId !== atPoiId) return err('That favor belongs somewhere else');
    if (!this.deps.favors.isActive(favorId)) return err("You haven't accepted this favor yet");
    if (!this.favorNpcOnDuty(favor.poiId, favor.npcId)) {
      return err('They are not around right now — come back during their hours');
    }

    // Requirements
    if (favor.kind === 'item') {
      if (!favor.requiredItemId) return err('Favor data missing an item requirement');
      const item = this.deps.items.find((i) => i.id === favor.requiredItemId);
      if (!this.deps.inventory.has(favor.requiredItemId, 1)) {
        return err(`Bring ${item?.name ?? favor.requiredItemId} first`);
      }
      this.deps.inventory.remove(favor.requiredItemId, 1);
    }
    if (favor.kind === 'errand') {
      if (this.deps.needs.get().energy < favor.energyCost) {
        return err('Too exhausted for that right now — sleep first');
      }
      this.advanceMinutes(favor.durationMinutes);
      this.deps.needs.apply({ energy: -favor.energyCost });
    }

    // Rewards: reputation is the social lever that improves hiring odds.
    this.deps.career.skills.reputation = Math.min(
      1,
      this.deps.career.skills.reputation + favor.rewardReputation,
    );
    this.deps.needs.apply({
      mood: favor.rewardMood,
      hunger: favor.rewardHunger > 0 ? favor.rewardHunger : undefined,
    });
    if (favor.cashRewardCentavos > 0) {
      this.deps.tx.eventCash(toCentavos(favor.cashRewardCentavos), favor.title);
    }
    this.deps.favors.complete(favorId, this.deps.clock.now().day, favor.cooldownDays);
    this.deps.goals.bump('favorsCompleted');
    return ok(
      favor.rewardHunger > 0
        ? `${favor.title} — done, and the free meal was worth it.`
        : `${favor.title} — done. They won't forget this.`,
    );
  }

  // --- persistence ------------------------------------------------------------

  // Character creation (GDD §4.1): apply background + difficulty to a fresh game.
  applyBackground(bg: BackgroundData, difficulty: DifficultyData): void {
    const cash = difficulty.startingCashCentavos ?? bg.startingCashCentavos;
    this.deps.wallet.restore({ cash: toCentavos(cash), bank: toCentavos(0) });
    Object.assign(this.deps.career.skills, {
      educationTier: bg.educationTier,
      communication: bg.skills.communication,
      technical: bg.skills.technical,
      intelligence: bg.skills.intelligence,
      experience: bg.skills.experience,
      reputation: bg.skills.reputation,
    });
    this.deps.career.setEducationProgress(bg.educationProgress);
    if (bg.extraExpense) this.deps.expenses.addExpense(bg.extraExpense);
  }

  exportSave(): SaveDataV1 {
    const d = this.deps;
    const clock = d.clock.now();
    const assignment = d.career.currentJob();
    return {
      version: 1,
      savedAtDay: clock.day,
      clock: { day: clock.day, minutes: clock.minutes },
      wallet: d.wallet.balance(),
      needs: d.needs.get(),
      inventory: d.inventory.snapshot(),
      documentsOwned: d.documents.ownedList(),
      documentsPending: d.documents.pendingList().map((p) => [p.documentId, p.readyDay]),
      career: {
        skills: { ...d.career.skills },
        currentJob: assignment
          ? { jobId: assignment.jobId, startedDay: assignment.startedDay, promoted: assignment.promoted ?? false }
          : null,
        workedDays: d.career.allWorkedDays(),
        educationProgress: d.career.educationProgress,
        orientationDaysDone: d.career.orientationDone,
        discipline: d.career.disciplineLevel,
        performance: d.career.performanceHistory(),
      },
      overdue: d.expenses.overdueSnapshot(),
      ...(d.expenses.extrasSnapshot().length > 0 ? { extraExpenses: d.expenses.extrasSnapshot() } : {}),
      prices: d.priceEngine.snapshot(),
      ...(d.priceEngine.changesSnapshot().length > 0 ? { priceChanges: d.priceEngine.changesSnapshot() } : {}),
      ...(this.pendingPoach ? { poachOffer: this.pendingPoach } : {}),
      events: d.events.snapshot(),
      farm: this.farm.map((p) => ({ t: p.t, cropId: p.cropId, growth: p.growth, watered: p.watered })),
      bakuran: {
        manok: this.bakuran.manok,
        manokFed: this.bakuran.manokFed,
        baboy: this.bakuran.baboy.map((b) => ({ weight: b.weight, fedToday: b.fedToday })),
      },
      orders: { day: this.orderBoard.day, rows: this.orderBoard.rows.map((r) => ({ ...r })) },
      friendships: Object.fromEntries(
        Object.entries(this.friendships).map(([k, v]) => [k, { points: v.points, giftedDay: v.giftedDay, rewarded: v.rewarded }]),
      ),
      favors: d.favors.snapshot(),
      goal: d.goals.snapshot(),
      onboarding: d.onboarding.snapshot(),
      ...(this.lastPayStub ? { lastPayStub: this.lastPayStub } : {}),
      ...(this.deps.loans.creditStanding !== 70 || this.deps.loans.openLoans().length > 0
        ? { loans: this.deps.loans.snapshot() }
        : {}),
      ...(this.relocatedRent ? { relocatedRentCentavos: this.relocatedRent } : {}),
      ...(this.equipped.size > 0 ? { equipped: this.equippedIds() } : {}),
      ...(this.hobbies.size > 0 ? { hobbies: Object.fromEntries(this.hobbies) } : {}),
      ...(this.lastSummary ? { lastDaySummary: this.lastSummary } : {}),
      ledger: d.ledger.snapshot(30),
    };
  }

  applySave(save: SaveDataV1): void {
    const d = this.deps;
    d.clock.restore({ day: save.clock.day, minutes: save.clock.minutes, speed: 1 });
    // Re-brand money from the (untrusted) save file back into Centavos.
    d.wallet.restore({
      cash: toCentavos(save.wallet.cash),
      bank: toCentavos(save.wallet.bank),
    });
    d.needs.restore(save.needs);
    d.inventory.restore(save.inventory);
    d.documents.restore(save.documentsOwned, save.documentsPending.map(([documentId, readyDay]) => ({ documentId, readyDay })));
    d.career.restoreState({
      ...save.career,
      orientationDaysDone: save.career.orientationDaysDone ?? 0,
      discipline: save.career.discipline ?? 0.7,
      performance: save.career.performance ?? [],
      currentJob: save.career.currentJob
        ? {
            jobId: save.career.currentJob.jobId,
            startedDay: save.career.currentJob.startedDay,
            promoted: save.career.currentJob.promoted,
            ...(save.career.currentJob.payMultiplierBps !== undefined
              ? { payMultiplierBps: save.career.currentJob.payMultiplierBps }
              : {}),
          }
        : null,
    });
    this.lastSummary = save.lastDaySummary ?? null;
    this.hobbies = new Map(Object.entries(save.hobbies ?? {}));
    // Bukid: restore plot states; fall back to fresh grass on old saves.
    this.farm = save.farm
      ? Array.from({ length: PLOT_COUNT }, (_, i) => save.farm![i] ?? { t: 'grass', cropId: null, growth: 0, watered: false })
      : newFarm();
    this.bakuran = save.bakuran
      ? {
          manok: save.bakuran.manok ?? 0,
          manokFed: save.bakuran.manokFed ?? false,
          baboy: (save.bakuran.baboy ?? []).map((b) => ({ weight: b.weight, fedToday: b.fedToday })),
        }
      : newBakuran();
    this.orderBoard = save.orders && save.orders.day > 0
      ? { day: save.orders.day, rows: save.orders.rows.map((r) => ({ ...r })) }
      : { day: 0, rows: [] };
    this.friendships = {};
    for (const [npcId, rec] of Object.entries(save.friendships ?? {})) {
      this.friendships[npcId] = { points: rec.points, giftedDay: rec.giftedDay, rewarded: rec.rewarded };
    }
    // Wardrobe: only trust equipped items that are known wearables and still owned.
    this.equipped = new Map();
    if (save.equipped) {
      for (const id of save.equipped) {
        const def = WEARABLES[id];
        if (def && d.inventory.has(id, 1) && !this.equipped.has(def.slot)) {
          this.equipped.set(def.slot, id);
        }
      }
    }
    if (save.loans) {
      this.deps.loans.restore({
        standing: save.loans.standing,
        loans: save.loans.loans.map((l) => ({ ...l, principalCentavos: toCentavos(l.principalCentavos) })),
      });
    }
    if (save.relocatedRentCentavos) {
      this.relocatedRent = save.relocatedRentCentavos;
      this.deps.expenses.setRentAmount(save.relocatedRentCentavos);
    }
    for (const def of save.extraExpenses ?? []) d.expenses.addExpense(def);
    d.expenses.restoreOverdue(
      save.overdue.map(([id, o]) => [id, { amount: toCentavos(o.amount), dayDue: o.dayDue }]),
    );
    if (save.events) d.events.restore({ active: save.events.active, lastRolledDay: save.events.lastRolledDay });
    if (save.favors) d.favors.restore(save.favors);
    if (save.goal) d.goals.restore(save.goal);
    if (save.onboarding) d.onboarding.restore(save.onboarding);
    if (save.lastPayStub) {
      this.lastPayStub = {
        gross: toCentavos(save.lastPayStub.gross),
        net: toCentavos(save.lastPayStub.net),
        daysPaid: save.lastPayStub.daysPaid,
        periodLabel: save.lastPayStub.periodLabel,
        deductions: save.lastPayStub.deductions.map((d) => ({
          id: d.id, label: d.label, kind: d.kind, amount: toCentavos(d.amount),
        })),
      };
    }
    d.priceEngine.restore(
      save.prices,
      save.priceChanges?.map((c) => ({ ...c, from: toCentavos(c.from), to: toCentavos(c.to) })),
    );
    this.pendingPoach = save.poachOffer ?? null;
    d.ledger.restore(
      save.ledger.map((e) => ({
        id: e.id,
        ts: e.ts,
        kind: e.kind,
        amount: toCentavos(e.amount),
        balanceAfter: toCentavos(e.balanceAfter),
        reason: e.reason,
        ...(e.refId !== undefined ? { refId: e.refId } : {}),
      })),
    );
  }

  // --- queries for HUD ------------------------------------------------------

  overdueCount(): number { return this.deps.expenses.overdueCount(); }

  getPayStub(): PayStub | null { return this.lastPayStub; }

  selectGoal(goalId: string): void { this.deps.goals.select(goalId); }

  // Effective price of an item, including active event multipliers (integer centavos).
  priceOf(itemId: string): Centavos {
    const base = this.deps.priceEngine.priceOf(itemId);
    const item = this.deps.items.find((i) => i.id === itemId);
    if (!item) return base;
    const m = this.deps.events.categoryMultiplier(item.category, this.deps.clock.now().day);
    return toCentavos(Math.max(100, Math.round(base * m)));
  }

  activeEvents() {
    return this.deps.events.activeEvents(this.deps.clock.now().day);
  }

  // Merges the promotion into the job data when one is active.
  currentJobData(): JobData | null {
    const assignment = this.deps.career.currentJob();
    if (!assignment) return null;
    const job = this.deps.jobs.find((j) => j.id === assignment.jobId);
    if (!job) return null;
    let data: JobData = job;
    if (assignment.promoted) {
      data = {
        ...job,
        title: job.promotion.title,
        payCentavosPerDay: job.promotion.payCentavosPerDay ?? job.payCentavosPerDay,
        payCentavosPerMonth: job.promotion.payCentavosPerMonth ?? job.payCentavosPerMonth,
      };
    }
    const m = assignment.payMultiplierBps ?? 10000;
    if (m === 10000) return data;
    return {
      ...data,
      ...(data.payCentavosPerDay !== undefined
        ? { payCentavosPerDay: Math.ceil((data.payCentavosPerDay * m) / 10000) }
        : {}),
      ...(data.payCentavosPerMonth !== undefined
        ? { payCentavosPerMonth: Math.ceil((data.payCentavosPerMonth * m) / 10000) }
        : {}),
    };
  }

  // §12.2 step 11: a competitor circles. Eligibility: 15+ days held, reputation ≥ 0.45.
  // `roll` is the day's deterministic draw; < 0.08 fires. One offer at a time.
  attemptPoach(
    day: number,
    roll: number,
    heldDays?: number,
    reputation?: number,
  ): { jobId: string; multiplierBps: number; offeredDay: number; expiresDay: number } | null {
    const assignment = this.deps.career.currentJob();
    if (this.pendingPoach || !assignment) return null;
    const held = heldDays ?? this.deps.career.workedDaysIn(assignment.startedDay, day);
    const rep = reputation ?? this.deps.career.skills.reputation;
    if (held < 15 || rep < 0.45 || roll >= 0.08) return null;
    this.pendingPoach = { jobId: assignment.jobId, multiplierBps: 11500, offeredDay: day, expiresDay: day + 3 };
    this.pushNotice('A competitor offers your work at +15% pay — decide within 3 days.');
    return this.pendingPoach;
  }

  getPoachOffer(): { jobId: string; multiplierBps: number; offeredDay: number; expiresDay: number } | null {
    if (this.pendingPoach && this.deps.clock.now().day >= this.pendingPoach.expiresDay) return null;
    return this.pendingPoach;
  }

  // --- §9.5 bank transfers ------------------------------------------------
  depositToBank(amount: Centavos): Result<string> {
    const moved = this.deps.tx.transfer('bank', amount, 'Cash deposit');
    if (!moved.ok) return err(moved.error);
    return ok(`Deposited ${formatPeso(amount)} — safe from street temptations now.`);
  }

  withdrawFromBank(amount: Centavos): Result<string> {
    const moved = this.deps.tx.transfer('cash', amount, 'Bank withdrawal');
    if (!moved.ok) return err(moved.error);
    return ok(`Withdrew ${formatPeso(amount)} in cash.`);
  }

  // --- §9.9 loans, finally with a door ------------------------------------
  takeLoan(principal: Centavos, periods: number): Result<string> {
    const terms = this.deps.loans.quote(principal, periods, 7);
    const day = this.deps.clock.now().day;
    const loan = this.deps.loans.take(terms, day);
    // Loan cash lands in the pocket (it exists to be spent in the sari-sari).
    // Kind 'loan' marks a defined §9.8 money source (credit creation).
    const credited = this.deps.wallet.credit(principal, 'cash');
    if (!credited.ok) return err(credited.error);
    this.deps.ledger.record('loan', principal, this.deps.wallet.total(), `Loan released — ${loan.id}`);
    const installment = this.deps.loans.installmentFor(loan);
    this.pushNotice(`Loan released: ${formatPeso(principal)} in cash — first installment due Day ${day + 7}.`);
    return ok(
      `Loan released: ${formatPeso(principal)} — ${periods} weekly installments of ${formatPeso(installment)}. Miss them and your credit standing drops.`,
    );
  }

  loansInfo(): {
    standing: number;
    open: { id: string; installment: Centavos; nextDueDay: number; periodsLeft: number; missed: number }[];
    quotes: { principal: Centavos; periods: number; installment: Centavos; total: Centavos }[];
  } {
    const open = this.deps.loans.openLoans().map((l) => ({
      id: l.id,
      installment: this.deps.loans.installmentFor(l),
      nextDueDay: l.startDay + (l.periodsPaid + 1) * l.dueEveryDays,
      periodsLeft: l.periodsTotal - l.periodsPaid,
      missed: l.missed,
    }));
    const quotes = [
      { principal: toCentavos(200000), periods: 4 },
      { principal: toCentavos(500000), periods: 8 },
    ].map((q) => {
      const terms = this.deps.loans.quote(q.principal, q.periods, 7);
      return {
        principal: q.principal,
        periods: q.periods,
        installment: periodPayment(q.principal, terms.rateBps, q.periods),
        total: totalCost(q.principal, terms.rateBps, q.periods),
      };
    });
    return { standing: this.deps.loans.creditStanding, open, quotes };
  }

  rentInfo(): { rentCentavos: Centavos; home: 'san_isidro' | 'sta_elena' } {
    return {
      rentCentavos: toCentavos(this.relocatedRent ?? 18000),
      home: this.relocatedRent === 14000 ? 'sta_elena' : 'san_isidro',
    };
  }

  // --- relocation (§5.3: cheaper rent, farther ride) -----------------------
  relocateTo(homePoiId: string): Result<string> {
    const FEE = toCentavos(50000);
    const target = homePoiId === 'poi_se_homes'
      ? { rent: 14000, name: 'the Sta. Elena boarding house' }
      : homePoiId === 'poi_home'
        ? { rent: 18000, name: 'your old room in San Isidro' }
        : null;
    if (!target) return err('You cannot move there');
    const paid = this.deps.tx.purchase(FEE, 'Moving day (tricycle + bayad)');
    if (!paid.ok) return err(paid.error);
    this.deps.expenses.setRentAmount(target.rent);
    this.relocatedRent = target.rent;
    this.pushNotice('New home, new rent. Kaya mo yan.');
    return ok(`Moved into ${target.name} — rent is now ₱${target.rent / 100}/week.`);
  }

  acceptPoach(): Result<string> {
    const offer = this.pendingPoach;
    if (!offer || !this.getPoachOffer()) return err('No offer on the table.');
    const job = this.deps.jobs.find((j) => j.id === offer.jobId);
    const today = this.deps.clock.now().day;
    this.deps.career.assignJob(offer.jobId, today, offer.multiplierBps);
    this.deps.career.waiveOrientation(job?.orientationDays ?? 0);
    this.pendingPoach = null;
    this.promotionNotifiedFor = null;
    return ok('You took the offer — same work, better pay. Orientation waived; they know you.');
  }

  declinePoach(): Result<string> {
    if (!this.pendingPoach) return err('No offer on the table.');
    this.pendingPoach = null;
    return ok('You turned the poacher down. Word gets around that you are loyal.');
  }
}
