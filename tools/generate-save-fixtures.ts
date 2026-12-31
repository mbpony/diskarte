// Generates committed save fixtures for the §26 migration tests.
// Run: npm run gen:fixtures
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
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
import { Scheduler, type NpcSchedule } from '../src/core/npc/scheduler';
import { FavorsService } from '../src/core/social/favors';
import { LifeGoalService } from '../src/core/goals/lifeGoals';
import { LoanService } from '../src/core/finance/loans';
import { OnboardingService } from '../src/core/onboarding/onboarding';
import { Simulation } from '../src/core/simulation';
import {
  itemSchema, jobSchema, documentSchema, npcSchema, poiSchema, expenseSchema,
  trainingSchema, activitySchema, eventSchema, backgroundSchema, difficultySchema, favorSchema, transportSchema,
  deductionSchema, onboardingStepSchema,
} from '../src/data/schemas';
import itemsJson from '../src/data/items.json';
import jobsJson from '../src/data/jobs.json';
import documentsJson from '../src/data/documents.json';
import npcsJson from '../src/data/npcs.json';
import activitiesJson from '../src/data/activities.json';
import poisJson from '../src/data/pois.json';
import expensesJson from '../src/data/expenses.json';
import trainingJson from '../src/data/training.json';
import eventsJson from '../src/data/events.json';
import backgroundsJson from '../src/data/backgrounds.json';
import difficultiesJson from '../src/data/difficulties.json';
import favorsJson from '../src/data/favors.json';
import transportJson from '../src/data/transport.json';
import deductionsJson from '../src/data/deductions.json';
import onboardingJson from '../src/data/onboarding.json';

const items = itemSchema.array().parse(itemsJson);
const jobs = jobSchema.array().parse(jobsJson);
const documentDefs = documentSchema.array().parse(documentsJson);
const npcs = npcSchema.array().parse(npcsJson);
const activities = activitySchema.array().parse(activitiesJson);
const pois = poiSchema.array().parse(poisJson);
const expenseDefs = expenseSchema.array().parse(expensesJson);
const trainingDefs = trainingSchema.array().parse(trainingJson);
const eventDefs = eventSchema.array().parse(eventsJson);
const backgrounds = backgroundSchema.array().parse(backgroundsJson);
const difficulties = difficultySchema.array().parse(difficultiesJson);
const favorDefs = favorSchema.array().parse(favorsJson);
const transport = transportSchema.parse(transportJson);
const deductionDefs = deductionSchema.array().parse(deductionsJson);

function build() {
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
  const schedules: NpcSchedule[] = npcs.map((n) => ({
    npcId: n.id, role: n.role, startHour: n.startHour, endHour: n.endHour, poiId: n.poiId,
  }));
  const scheduler = new Scheduler(schedules);
  const favors = new FavorsService();
  const goals = new LifeGoalService();
  const loans = new LoanService();
  const onboarding = new OnboardingService(onboardingStepSchema.array().parse(onboardingJson));
  const sim = new Simulation({
    clock, wallet, ledger, tx, needs, inventory, documents, career,
    expenses, priceEngine, events, scheduler, favors, favorDefs, transport,
    deductionDefs, goals, loans, onboarding,
    items, documentDefs, jobs, expenseDefs, pois, npcs, training: trainingDefs, activityDefs: activities,
  });
  return { sim, career };
}

// Fixture 1: a representative mid-game session (creation, shopping, job, favor, payday).
const a = build();
a.sim.applyBackground(
  backgrounds.find((b) => b.id === 'bg_senior_high')!,
  difficulties.find((d) => d.id === 'diff_normal')!,
);
a.sim.selectGoal('goal_stable_life');
a.sim.buyItem('item_pandesal', 'poi_bakery');
a.sim.consumeItem('item_pandesal');
a.sim.acquireDocument('doc_barangay_clearance');
a.sim.acquireDocument('doc_resume');
a.sim.applyToJob('job_retail_assistant');
a.sim.advanceMinutes(15);
a.sim.attendOrientation('poi_sari_sari');
a.sim.advanceMinutes(1440 - 480 - 15); // rest of orientation day
a.sim.advanceMinutes(15);
a.sim.workShift('poi_sari_sari');
a.sim.acceptFavor('fav_rosa_load', 'poi_sari_sari');
// run out to the first payday (the 15th) with shifts worked
for (let d = 2; d <= 15; d++) {
  a.career.markWorked(d);
  a.sim.advanceMinutes(1440);
}
const v1Full = a.sim.exportSave();

// Fixture 2: a v1 save with all optional fields absent (pre-events/favors era file).
const b = build();
b.sim.advanceMinutes(90);
const minimal = b.sim.exportSave();
const v1Minimal = {
  ...minimal,
  events: undefined,
  favors: undefined,
  ledger: [],
};

const outDir = join(process.cwd(), 'tests', 'fixtures', 'saves');
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'v1_full.json'), JSON.stringify(v1Full, null, 2) + '\n');
writeFileSync(join(outDir, 'v1_minimal.json'), JSON.stringify(v1Minimal, null, 2) + '\n');
console.log('wrote tests/fixtures/saves/v1_full.json and v1_minimal.json');
