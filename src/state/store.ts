import { create } from 'zustand';
import { Clock } from '../core/time/clock';
import { Wallet } from '../core/finance/wallet';
import { Ledger } from '../core/finance/ledger';
import { TransactionService } from '../core/finance/transaction';
import { Needs } from '../core/needs/needs';
import { Inventory } from '../core/inventory/inventory';
import { CareerService } from '../core/career/career';
import { DocumentsService } from '../core/documents/documents';
import { ExpenseService } from '../core/economy/expenses';
import { PriceEngine } from '../core/economy/priceEngine';
import { Simulation, type JobOutcome } from '../core/simulation';
import type { Result } from '../types/result';
import itemsJson from '../data/items.json';
import jobsJson from '../data/jobs.json';
import documentsJson from '../data/documents.json';
import npcsJson from '../data/npcs.json';
import poisJson from '../data/pois.json';
import expensesJson from '../data/expenses.json';
import {
  itemSchema, jobSchema, documentSchema, npcSchema, poiSchema, expenseSchema,
} from '../data/schemas';
import type {
  ItemData, JobData, DocumentData, NpcData, PoiData, ExpenseData,
} from '../data/types';

const items: ItemData[] = itemSchema.array().parse(itemsJson);
const jobs: JobData[] = jobSchema.array().parse(jobsJson);
const documentDefs: DocumentData[] = documentSchema.array().parse(documentsJson);
const npcs: NpcData[] = npcSchema.array().parse(npcsJson);
const pois: PoiData[] = poiSchema.array().parse(poisJson);
const expenseDefs: ExpenseData[] = expenseSchema.array().parse(expensesJson);

function createGame() {
  const clock = new Clock();
  const wallet = new Wallet();
  const ledger = new Ledger();
  const tx = new TransactionService(wallet, ledger);
  const needs = new Needs();
  const inventory = new Inventory();
  const documents = new DocumentsService();
  const career = new CareerService();
  const priceEngine = new PriceEngine(1337);
  const expenses = new ExpenseService(expenseDefs);
  const sim = new Simulation({
    clock, wallet, ledger, tx, needs, inventory, documents, career,
    expenses, priceEngine, items, documentDefs, jobs, expenseDefs, pois,
  });
  return { sim, clock, wallet, ledger, needs, inventory, documents, career, expenses, priceEngine };
}

export interface GameState {
  frame: number;
  activePoiId: string | null;
  toast: string | null;
  lastOutcome: (JobOutcome & { jobId: string }) | null;
  sim: Simulation;
  clock: Clock;
  wallet: Wallet;
  ledger: Ledger;
  needs: Needs;
  inventory: Inventory;
  documents: DocumentsService;
  career: CareerService;
  expenses: ExpenseService;
  priceEngine: PriceEngine;
  data: {
    items: ItemData[]; jobs: JobData[]; documents: DocumentData[];
    npcs: NpcData[]; pois: PoiData[]; expenses: ExpenseData[];
  };
}

const game = createGame();

export const useGameStore = create<GameState>()(() => ({
  frame: 0,
  activePoiId: null,
  toast: null,
  lastOutcome: null,
  ...game,
  data: { items, jobs, documents: documentDefs, npcs, pois, expenses: expenseDefs },
}));

export const FRAME_MS = 250;

export const actions = {
  tickFrame(): void {
    const { sim } = useGameStore.getState();
    sim.tick(FRAME_MS);
    useGameStore.setState((s) => ({ frame: s.frame + 1 }));
  },
  openPoi(id: string): void {
    useGameStore.setState({ activePoiId: id, lastOutcome: null });
  },
  closePoi(): void {
    useGameStore.setState({ activePoiId: null, lastOutcome: null });
  },
  run(fn: (sim: Simulation) => Result<unknown>): boolean {
    const { sim } = useGameStore.getState();
    const result = fn(sim);
    if (!result.ok) useGameStore.setState({ toast: result.error });
    useGameStore.setState((s) => ({ frame: s.frame + 1 }));
    return result.ok;
  },
  applyToJob(jobId: string): void {
    const { sim } = useGameStore.getState();
    const result = sim.applyToJob(jobId);
    if (result.ok) {
      useGameStore.setState({
        lastOutcome: { jobId, ...result.value },
        toast: result.value.accepted ? `Hired! ${result.value.reason}` : result.value.reason,
      });
    } else {
      useGameStore.setState({ toast: result.error });
    }
    useGameStore.setState((s) => ({ frame: s.frame + 1 }));
  },
  setSpeed(speed: 0 | 1 | 2 | 4): void {
    const { clock } = useGameStore.getState();
    clock.setSpeed(speed);
    useGameStore.setState((s) => ({ frame: s.frame + 1 }));
  },
  clearToast(): void {
    useGameStore.setState({ toast: null });
  },
};
