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
import { Scheduler, type NpcSchedule } from '../core/npc/scheduler';
import { EventEngine } from '../core/events/eventEngine';
import { FavorsService } from '../core/social/favors';
import { Simulation, type JobOutcome } from '../core/simulation';
import type { Result } from '../types/result';
import { loadGame, saveGame, clearSave } from '../persistence/save';
import type { SaveDataV1 } from '../persistence/saveSchema';
import itemsJson from '../data/items.json';
import jobsJson from '../data/jobs.json';
import documentsJson from '../data/documents.json';
import npcsJson from '../data/npcs.json';
import poisJson from '../data/pois.json';
import expensesJson from '../data/expenses.json';
import trainingJson from '../data/training.json';
import eventsJson from '../data/events.json';
import backgroundsJson from '../data/backgrounds.json';
import difficultiesJson from '../data/difficulties.json';
import favorsJson from '../data/favors.json';
import {
  itemSchema, jobSchema, documentSchema, npcSchema, poiSchema, expenseSchema, trainingSchema, eventSchema,
  backgroundSchema, difficultySchema, favorSchema,
} from '../data/schemas';
import type {
  ItemData, JobData, DocumentData, NpcData, PoiData, ExpenseData, TrainingData, EventData,
  BackgroundData, DifficultyData, FavorData,
} from '../data/types';

const items: ItemData[] = itemSchema.array().parse(itemsJson);
const jobs: JobData[] = jobSchema.array().parse(jobsJson);
const documentDefs: DocumentData[] = documentSchema.array().parse(documentsJson);
const npcs: NpcData[] = npcSchema.array().parse(npcsJson);
const pois: PoiData[] = poiSchema.array().parse(poisJson);
const expenseDefs: ExpenseData[] = expenseSchema.array().parse(expensesJson);
const trainingDefs: TrainingData[] = trainingSchema.array().parse(trainingJson);
const eventDefs: EventData[] = eventSchema.array().parse(eventsJson);
const backgrounds: BackgroundData[] = backgroundSchema.array().parse(backgroundsJson);
const difficulties: DifficultyData[] = difficultySchema.array().parse(difficultiesJson);
const favorDefs: FavorData[] = favorSchema.array().parse(favorsJson);

const schedules: NpcSchedule[] = npcs.map((n) => ({
  npcId: n.id, role: n.role, startHour: n.startHour, endHour: n.endHour, poiId: n.poiId,
}));

function createGame(save?: SaveDataV1) {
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
  const scheduler = new Scheduler(schedules);
  const events = new EventEngine(20260, eventDefs);
  const favors = new FavorsService();
  const sim = new Simulation({
    clock, wallet, ledger, tx, needs, inventory, documents, career,
    expenses, priceEngine, events, scheduler, favors, favorDefs,
    items, documentDefs, jobs, expenseDefs, pois, training: trainingDefs,
  });
  if (save) sim.applySave(save);
  return { sim, clock, wallet, ledger, needs, inventory, documents, career, expenses, priceEngine, scheduler, events, favors };
}

export type Phase = 'title' | 'creation' | 'playing';

export interface GameState {
  phase: Phase;
  playerName: string;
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
  scheduler: Scheduler;
  events: EventEngine;
  favors: FavorsService;
  data: {
    items: ItemData[]; jobs: JobData[]; documents: DocumentData[]; npcs: NpcData[];
    pois: PoiData[]; expenses: ExpenseData[]; training: TrainingData[];
    backgrounds: BackgroundData[]; difficulties: DifficultyData[]; favors: FavorData[];
  };
}

// Boot: restore the autosave if one exists, otherwise start fresh.
const bootSave = loadGame();
const game = createGame(bootSave ?? undefined);

export const useGameStore = create<GameState>()(() => ({
  phase: bootSave ? 'playing' : 'title',
  playerName: 'Newcomer',
  frame: 0,
  activePoiId: null,
  toast: bootSave ? `Welcome back — Day ${bootSave.savedAtDay}.` : null,
  lastOutcome: null,
  ...game,
  data: {
    items, jobs, documents: documentDefs, npcs, pois, expenses: expenseDefs,
    training: trainingDefs, backgrounds, difficulties, favors: favorDefs,
  },
}));

export const FRAME_MS = 250;

function bump(): void {
  useGameStore.setState((s) => ({ frame: s.frame + 1 }));
}

export const actions = {
  tickFrame(): void {
    const { sim } = useGameStore.getState();
    sim.tick(FRAME_MS);
    const notice = sim.consumeNotice();
    if (notice) useGameStore.setState({ toast: notice });
    bump();
  },
  openPoi(id: string): void {
    useGameStore.setState({ activePoiId: id, lastOutcome: null });
  },
  closePoi(): void {
    useGameStore.setState({ activePoiId: null, lastOutcome: null });
  },
  // Runs a simulation action; Result<string> success values become toasts.
  run(fn: (sim: Simulation) => Result<unknown>): boolean {
    const { sim } = useGameStore.getState();
    const result = fn(sim);
    if (!result.ok) useGameStore.setState({ toast: result.error });
    else if (typeof result.value === 'string') useGameStore.setState({ toast: result.value });
    bump();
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
    bump();
  },
  setSpeed(speed: 0 | 1 | 2 | 4): void {
    const { clock } = useGameStore.getState();
    clock.setSpeed(speed);
    bump();
  },
  saveNow(): void {
    const { sim } = useGameStore.getState();
    const data = sim.exportSave();
    const saved = saveGame(data);
    useGameStore.setState({
      toast: saved ? `Saved — Day ${data.savedAtDay}.` : 'Saving unavailable in this environment.',
    });
    bump();
  },
  loadAutosave(): void {
    const data = loadGame();
    if (!data) {
      useGameStore.setState({ toast: 'No save found.' });
      bump();
      return;
    }
    const fresh = createGame(data);
    useGameStore.setState({ ...fresh, toast: `Loaded Day ${data.savedAtDay}.`, activePoiId: null, lastOutcome: null });
    bump();
  },
  // Character creation confirm (GDD §4.1–4.2).
  startNewGame(name: string, backgroundId: string, difficultyId: string): void {
    const { data } = useGameStore.getState();
    const bg = data.backgrounds.find((b) => b.id === backgroundId);
    const diff = data.difficulties.find((d) => d.id === difficultyId);
    if (!bg || !diff) return;
    clearSave();
    const fresh = createGame();
    fresh.sim.applyBackground(bg, diff);
    const cash = diff.startingCashCentavos ?? bg.startingCashCentavos;
    useGameStore.setState({
      ...fresh,
      phase: 'playing',
      playerName: name.trim() || 'Newcomer',
      activePoiId: null,
      lastOutcome: null,
      toast: `Day 1 in San Isidro — ${diff.name}, ₱${(cash / 100).toLocaleString('en-US')} in your pocket.`,
    });
    bump();
  },
  openCreation(): void {
    useGameStore.setState({ phase: 'creation', activePoiId: null, lastOutcome: null, toast: null });
    bump();
  },
  toTitle(): void {
    useGameStore.setState({ phase: 'title', activePoiId: null, lastOutcome: null, toast: null });
    bump();
  },
  continueGame(): void {
    if (!loadGame()) {
      useGameStore.setState({ toast: 'No save found.' });
      bump();
      return;
    }
    actions.loadAutosave();
    useGameStore.setState({ phase: 'playing' });
    bump();
  },
  clearToast(): void {
    useGameStore.setState({ toast: null });
  },
};
