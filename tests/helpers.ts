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
  lifeGoalSchema, deductionSchema, onboardingStepSchema,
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
import lifeGoalsJson from '../src/data/lifeGoals.json';
import deductionsJson from '../src/data/deductions.json';
import onboardingJson from '../src/data/onboarding.json';

export const data = {
  items: itemSchema.array().parse(itemsJson),
  jobs: jobSchema.array().parse(jobsJson),
  documents: documentSchema.array().parse(documentsJson),
  npcs: npcSchema.array().parse(npcsJson),
  activityDefs: activitySchema.array().parse(activitiesJson),
  pois: poiSchema.array().parse(poisJson),
  expenses: expenseSchema.array().parse(expensesJson),
  training: trainingSchema.array().parse(trainingJson),
  events: eventSchema.array().parse(eventsJson),
  backgrounds: backgroundSchema.array().parse(backgroundsJson),
  difficulties: difficultySchema.array().parse(difficultiesJson),
  favors: favorSchema.array().parse(favorsJson),
  transport: transportSchema.parse(transportJson),
  lifeGoals: lifeGoalSchema.array().parse(lifeGoalsJson),
  deductions: deductionSchema.array().parse(deductionsJson),
  onboardingSteps: onboardingStepSchema.array().parse(onboardingJson),
};

export interface GameServices {
  sim: Simulation;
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
  favors: FavorsService;
  goals: LifeGoalService;
  onboarding: OnboardingService;
  scheduler: Scheduler;
}

// One fresh game world per call — deterministic seed, no cross-test leakage.
export function makeGame(eventSeed = 1): GameServices {
  const clock = new Clock();
  const wallet = new Wallet();
  const ledger = new Ledger();
  const tx = new TransactionService(wallet, ledger);
  const needs = new Needs();
  const inventory = new Inventory();
  const documents = new DocumentsService();
  const career = new CareerService();
  const priceEngine = new PriceEngine(1337);
  const expenses = new ExpenseService(data.expenses.map((d) => ({ ...d })));
  const events = new EventEngine(eventSeed, data.events);
  const schedules: NpcSchedule[] = data.npcs.map((n) => ({
    npcId: n.id, role: n.role, startHour: n.startHour, endHour: n.endHour, poiId: n.poiId,
  }));
  const scheduler = new Scheduler(schedules);
  const favors = new FavorsService();
  const goals = new LifeGoalService();
  const loans = new LoanService();
  const onboarding = new OnboardingService(data.onboardingSteps);
  const sim = new Simulation({
    clock, wallet, ledger, tx, needs, inventory, documents, career,
    expenses, priceEngine, events, scheduler, favors,
    favorDefs: data.favors, transport: data.transport,
    deductionDefs: data.deductions, goals, loans, onboarding,
    items: data.items, documentDefs: data.documents, jobs: data.jobs,
    expenseDefs: data.expenses, pois: data.pois, npcs: data.npcs, training: data.training,
    activityDefs: data.activityDefs,
  });
  return {
    sim, clock, wallet, ledger, tx, needs, inventory, documents, career,
    expenses, priceEngine, events, favors, goals, onboarding, scheduler,
  };
}
