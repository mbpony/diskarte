import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/core/simulation';
import { Clock } from '../src/core/time/clock';
import { Wallet } from '../src/core/finance/wallet';
import { Ledger } from '../src/core/finance/ledger';
import { TransactionService } from '../src/core/finance/transaction';
import { Needs } from '../src/core/needs/needs';
import { Inventory } from '../src/core/inventory/inventory';
import { CareerService } from '../src/core/career/career';
import { DocumentsService } from '../src/core/documents/documents';
import { ExpenseService } from '../src/core/economy/expenses';
import { PriceEngine } from '../src/core/economy/priceEngine';
import { EventEngine } from '../src/core/events/eventEngine';
import {
  itemSchema, jobSchema, documentSchema, poiSchema, expenseSchema, trainingSchema,
  eventSchema, backgroundSchema, difficultySchema,
} from '../src/data/schemas';
import itemsJson from '../src/data/items.json';
import jobsJson from '../src/data/jobs.json';
import documentsJson from '../src/data/documents.json';
import poisJson from '../src/data/pois.json';
import expensesJson from '../src/data/expenses.json';
import trainingJson from '../src/data/training.json';
import eventsJson from '../src/data/events.json';
import backgroundsJson from '../src/data/backgrounds.json';
import difficultiesJson from '../src/data/difficulties.json';
import { EDUCATION_SESSIONS_NEEDED } from '../src/core/career/career';
import { saveDataSchema } from '../src/persistence/saveSchema';

const items = itemSchema.array().parse(itemsJson);
const jobs = jobSchema.array().parse(jobsJson);
const documentDefs = documentSchema.array().parse(documentsJson);
const pois = poiSchema.array().parse(poisJson);
const expenseDefs = expenseSchema.array().parse(expensesJson);
const trainingDefs = trainingSchema.array().parse(trainingJson);
const eventDefs = eventSchema.array().parse(eventsJson);
const backgrounds = backgroundSchema.array().parse(backgroundsJson);
const difficulties = difficultySchema.array().parse(difficultiesJson);

const byId = <T extends { id: string }>(xs: T[]) => new Map(xs.map((x) => [x.id, x]));
const bg = (id: string) => byId(backgrounds).get(id)!;
const diff = (id: string) => byId(difficulties).get(id)!;

function makeSim() {
  const clock = new Clock();
  const wallet = new Wallet();
  const ledger = new Ledger();
  const tx = new TransactionService(wallet, ledger);
  const needs = new Needs();
  const inventory = new Inventory();
  const documents = new DocumentsService();
  const career = new CareerService();
  const priceEngine = new PriceEngine(1337);
  const expenses = new ExpenseService(expenseDefs.map((d) => ({ ...d })));
  const events = new EventEngine(1, eventDefs);
  const sim = new Simulation({
    clock, wallet, ledger, tx, needs, inventory, documents, career,
    expenses, priceEngine, events, items, documentDefs, jobs, expenseDefs, pois, training: trainingDefs,
  });
  return { sim, wallet, ledger, career, expenses, documents };
}

describe('background & difficulty data (GDD §4.1)', () => {
  it('has six unique backgrounds and four difficulties', () => {
    expect(backgrounds).toHaveLength(6);
    expect(difficulties).toHaveLength(4);
    expect(new Set(backgrounds.map((b) => b.id)).size).toBe(6);
  });

  it('matches the GDD education tiers', () => {
    expect(bg('bg_college_grad').educationTier).toBe(3);
    expect(bg('bg_vocational').educationTier).toBe(2);
    for (const id of ['bg_senior_high', 'bg_undergrad', 'bg_experienced', 'bg_unemployed']) {
      expect(bg(id).educationTier).toBe(1);
    }
  });

  it('gives the experienced worker a family-support obligation', () => {
    const e = bg('bg_experienced').extraExpense;
    expect(e?.amountCentavos).toBe(200000);
    expect(e?.chargeDayMod).toBe(30);
  });

  it('keeps Normal difficulty on background cash and overrides the rest', () => {
    expect(diff('diff_normal').startingCashCentavos).toBeNull();
    expect(diff('diff_survival').startingCashCentavos).toBe(50000);
  });
});

describe('applyBackground (character creation)', () => {
  it('sets cash, skills and education from the background', () => {
    const { sim, wallet, career } = makeSim();
    sim.applyBackground(bg('bg_college_grad'), diff('diff_normal'));
    expect(wallet.balance().cash).toBe(500000);
    expect(career.skills.educationTier).toBe(3);
    expect(career.skills.experience).toBe(0);
    expect(career.skills.intelligence).toBeCloseTo(0.75);
  });

  it('difficulty overrides the starting cash', () => {
    const { sim, wallet } = makeSim();
    sim.applyBackground(bg('bg_college_grad'), diff('diff_survival'));
    expect(wallet.balance().cash).toBe(50000);
  });

  it('undergrad starts 2/3 into the next education tier', () => {
    const { sim, career } = makeSim();
    sim.applyBackground(bg('bg_undergrad'), diff('diff_normal'));
    expect(career.educationProgress).toBe(2);
    sim.train('train_equivalency', 'poi_employment_center');
    expect(career.skills.educationTier).toBe(2);
    expect(career.educationProgress).toBe(0);
    expect(EDUCATION_SESSIONS_NEEDED).toBe(3);
  });

  it('adds family support as a recurring bill on day 30', () => {
    const { sim, ledger, wallet } = makeSim();
    sim.applyBackground(bg('bg_experienced'), diff('diff_normal'));
    sim.advanceMinutes(30 * 1440); // day 1 → day 31, day 30 bills settled
    expect(ledger.query().some((e) => e.reason === 'Family support (padala)')).toBe(true);
    const eventNet = ledger.query({ kind: 'event' }).reduce((s, e) => s + e.amount, 0);
    const bills = ledger.query().filter((e) => e.kind === 'purchase').reduce((s, e) => s + e.amount, 0);
    expect(wallet.balance().cash).toBe(700000 - bills + eventNet);
  });

  it('unemployed adult starts below the hiring bar and trains into a job', () => {
    const { sim, career } = makeSim();
    sim.applyBackground(bg('bg_unemployed'), diff('diff_normal'));
    expect(career.skills.reputation).toBeCloseTo(0.35);
    sim.acquireDocument('doc_barangay_clearance');
    sim.acquireDocument('doc_resume');
    const first = sim.applyToJob('job_retail_assistant');
    expect(first.ok).toBe(true);
    if (first.ok) expect(first.value.accepted).toBe(false); // credibility too low yet
    sim.train('train_communication', 'poi_employment_center');
    sim.train('train_communication', 'poi_employment_center');
    const retry = sim.applyToJob('job_retail_assistant');
    expect(retry.ok).toBe(true);
    if (retry.ok) expect(retry.value.accepted).toBe(true);
  });

  it('college graduate passes the clerk education gate immediately', () => {
    const { sim } = makeSim();
    sim.applyBackground(bg('bg_college_grad'), diff('diff_normal'));
    sim.acquireDocument('doc_resume');
    sim.acquireDocument('doc_nbi');
    sim.advanceMinutes(2 * 1440 + 1); // NBI arrives
    const r = sim.applyToJob('job_office_clerk');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.reason).not.toMatch(/Education/);
  });

  it('saves and restores a created character', () => {
    const { sim } = makeSim();
    sim.applyBackground(bg('bg_experienced'), diff('diff_hard'));
    const save = sim.exportSave();
    expect(saveDataSchema.safeParse(save).success).toBe(true);
    const restored = makeSim();
    restored.sim.applySave(save);
    expect(restored.career.skills.experience).toBeCloseTo(0.45);
    expect(restored.career.skills.educationTier).toBe(1);
  });
});
