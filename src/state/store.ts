import { create } from 'zustand';
import { toCentavos } from '../types/money';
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
import { LifeGoalService } from '../core/goals/lifeGoals';
import { LoanService } from '../core/finance/loans';
import { OnboardingService } from '../core/onboarding/onboarding';
import { activeAmbienceLayers, audio, musicTrack, type SfxName } from '../core/audio/audioEngine';
import { Simulation, type JobOutcome, type DaySummary } from '../core/simulation';
import { barangayById, type BrgyId } from '../game/brgy';

export type MessageKind = 'pay' | 'job' | 'doc' | 'bill' | 'event' | 'promo' | 'info';
export interface PhoneMessage { id: number; day: number; text: string; kind: MessageKind; }

// §17.3: phone messages derive from simulation notices.
function classifyMessage(text: string): MessageKind {
  if (/Payday|promotion/i.test(text)) return /Payday/i.test(text) ? 'pay' : 'promo';
  if (/ready|certificate|clearance|Resume|ID/i.test(text)) return 'doc';
  if (/overdue|rent|utilities|installment/i.test(text)) return 'bill';
  if (/Hired|job|Orientation/i.test(text)) return 'job';
  if (/Fiesta|Bagyo|Brownout|delay|pera|kapitbahay/i.test(text)) return 'event';
  return 'info';
}
import type { Result } from '../types/result';
import { loadGame, saveGame, clearSave } from '../persistence/save';
import type { SaveDataV1 } from '../persistence/saveSchema';
import itemsJson from '../data/items.json';
import jobsJson from '../data/jobs.json';
import documentsJson from '../data/documents.json';
import npcsJson from '../data/npcs.json';
import activitiesJson from '../data/activities.json';
import poisJson from '../data/pois.json';
import expensesJson from '../data/expenses.json';
import trainingJson from '../data/training.json';
import eventsJson from '../data/events.json';
import backgroundsJson from '../data/backgrounds.json';
import difficultiesJson from '../data/difficulties.json';
import favorsJson from '../data/favors.json';
import transportJson from '../data/transport.json';
import lifeGoalsJson from '../data/lifeGoals.json';
import { challengeById, challengeProgress, gradeFor } from '../game/challenges';
import deductionsJson from '../data/deductions.json';
import onboardingJson from '../data/onboarding.json';
import {
  itemSchema, jobSchema, documentSchema, npcSchema, poiSchema, expenseSchema, trainingSchema, activitySchema, eventSchema,
  backgroundSchema, difficultySchema, favorSchema, transportSchema,
  lifeGoalSchema, deductionSchema, onboardingStepSchema,
} from '../data/schemas';
import type {
  ItemData, JobData, DocumentData, NpcData, PoiData, ExpenseData, TrainingData, EventData,
  BackgroundData, DifficultyData, FavorData, TransportData,
  LifeGoalData, DeductionData, OnboardingStepData,
} from '../data/types';

const items: ItemData[] = itemSchema.array().parse(itemsJson);
const jobs: JobData[] = jobSchema.array().parse(jobsJson);
const documentDefs: DocumentData[] = documentSchema.array().parse(documentsJson);
const npcs: NpcData[] = npcSchema.array().parse(npcsJson);
const activityDefs = activitySchema.array().parse(activitiesJson);
const pois: PoiData[] = poiSchema.array().parse(poisJson);
const expenseDefs: ExpenseData[] = expenseSchema.array().parse(expensesJson);
const trainingDefs: TrainingData[] = trainingSchema.array().parse(trainingJson);
const eventDefs: EventData[] = eventSchema.array().parse(eventsJson);
const backgrounds: BackgroundData[] = backgroundSchema.array().parse(backgroundsJson);
const difficulties: DifficultyData[] = difficultySchema.array().parse(difficultiesJson);
const favorDefs: FavorData[] = favorSchema.array().parse(favorsJson);
const transport: TransportData = transportSchema.parse(transportJson);
const lifeGoals: LifeGoalData[] = lifeGoalSchema.array().parse(lifeGoalsJson);
const deductionDefs: DeductionData[] = deductionSchema.array().parse(deductionsJson);
const onboardingSteps: OnboardingStepData[] = onboardingStepSchema.array().parse(onboardingJson);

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
  const goals = new LifeGoalService();
  const loans = new LoanService();
  const onboarding = new OnboardingService(onboardingSteps);
  const sim = new Simulation({
    clock, wallet, ledger, tx, needs, inventory, documents, career,
    expenses, priceEngine, events, scheduler, favors, favorDefs, transport,
    deductionDefs, goals, loans, onboarding,
    items, documentDefs, jobs, expenseDefs, pois, npcs, training: trainingDefs, activityDefs,
  });
  if (save) sim.applySave(save);
  return { sim, clock, wallet, ledger, needs, inventory, documents, career, expenses, priceEngine, scheduler, events, favors, goals, onboarding };
}

export type Phase = 'title' | 'creation' | 'playing';

export interface GameState {
  phase: Phase;
  playerName: string;
  playerGender: 'f' | 'm' | null; // null = the original San Isidro boy (backward compat)
  frame: number;
  activePoiId: string | null;
  pendingTeleportPoiId: string | null;
  interiorPoiId: string | null;
  district: 'san_isidro' | 'metro' | 'isla';
  /** r42: which of the three barangay zones the player is standing in. */
  barangay: BrgyId;
  /** r42: floating side panel opened from the right rail (Bag/Outfit/Goals/Menu). */
  sidePanel: 'bag' | 'outfit' | 'goals' | 'menu' | null;
  interiorPrompt: { poiId: string; label: string; kind: 'prop' | 'door' } | null;
  challenge: { id: string; startDay: number; deadlineDay: number } | null;
  pendingChallengeId: string | null;
  trophies: Record<string, { stars: number; day: number }>;
  minigame: 'billiards' | 'swim' | 'darts' | 'hoops' | 'volley' | 'baseball' | 'tennis' | 'bowling' | 'badminton' | 'boxing' | 'fishing' | null;
  daySummary: DaySummary | null;
  nearPoiId: string | null;
  activeRide: { vehicle: 'jeepney' | 'tricycle' | 'bangka' | 'mrt' | 'lrt' | 'subway' | 'barko' | 'eroplano' | 'commuter'; fromPoiId?: string; toPoiId: string; targetDistrict?: 'san_isidro' | 'metro' | 'isla' } | null;
  phoneOpen: boolean;
  settingsOpen: boolean;
  helpOpen: boolean;
  phoneMessages: PhoneMessage[];
  lorePending: boolean;
  settings: Settings;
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
  goals: LifeGoalService;
  onboarding: OnboardingService;
  data: {
    items: ItemData[]; jobs: JobData[]; documents: DocumentData[]; npcs: NpcData[];
    pois: PoiData[]; expenses: ExpenseData[]; training: TrainingData[];
    backgrounds: BackgroundData[]; difficulties: DifficultyData[]; favors: FavorData[];
    transport: TransportData; lifeGoals: LifeGoalData[]; onboardingSteps: OnboardingStepData[];
    events: EventData[];
  };
}

// Boot: restore the autosave if one exists, otherwise start fresh.
const bootSave = loadGame();
const game = createGame(bootSave ?? undefined);

export const useGameStore = create<GameState>()(() => ({
  phase: bootSave ? 'playing' : 'title',
  playerName: 'Newcomer',
  playerGender: null,
  frame: 0,
  activePoiId: null,
  pendingTeleportPoiId: null,
  interiorPoiId: null,
  district: 'san_isidro',
  barangay: 'san_isidro',
  sidePanel: null,
  interiorPrompt: null,
  challenge: bootSave?.challenge ?? null,
  pendingChallengeId: null,
  trophies: bootSave?.trophies ?? {},
  minigame: null,
  nearPoiId: null,
  activeRide: null,
  daySummary: null,
  phoneOpen: false,
  settingsOpen: false,
  helpOpen: false,
  phoneMessages: [],
  lorePending: false,
  settings: loadSettings(),
  toast: bootSave ? `Welcome back — Day ${bootSave.savedAtDay}.` : null,
  lastOutcome: null,
  ...game,
  data: {
    items, jobs, documents: documentDefs, npcs, pois, expenses: expenseDefs,
    training: trainingDefs, backgrounds, difficulties, favors: favorDefs, transport,
    lifeGoals, onboardingSteps, events: eventDefs,
  },
}));

export const FRAME_MS = 250;

// §17.6 Settings: small preferences live outside the save file.
export interface Settings { textScale: 'normal' | 'large'; showDaySummary: boolean; sound: boolean; }
const SETTINGS_KEY = 'diskarte.settings.v1';
function loadSettings(): Settings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Settings>;
      return {
        textScale: parsed.textScale === 'large' ? 'large' : 'normal',
        showDaySummary: parsed.showDaySummary !== false,
        sound: parsed.sound !== false,
      };
    }
  } catch { /* sandboxed or corrupt — defaults */ }
  return { textScale: 'normal', showDaySummary: true, sound: true };
}
function persistSettings(s: Settings): void {
  try { window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

// §25.4: the clock pauses when the page is hidden and resumes at the prior speed.
let preHideSpeed: 0 | 1 | 2 | 4 | null = null;

let messageId = 0;
function pushMessages(texts: string[]): void {
  if (texts.length === 0) return;
  const { clock } = useGameStore.getState();
  const day = clock.now().day;
  useGameStore.setState((s) => ({
    phoneMessages: [
      ...texts.map((text) => ({ id: ++messageId, day, text, kind: classifyMessage(text) as MessageKind })),
      ...s.phoneMessages,
    ].slice(0, 40),
  }));
}

function bump(): void {
  useGameStore.setState((s) => ({ frame: s.frame + 1 }));
}

export const actions = {
  tickFrame(): void {
    const { sim, clock } = useGameStore.getState();
    sim.tick(FRAME_MS);
    const notices = sim.drainNotices();
    if (notices.length > 0) {
      pushMessages(notices);
      useGameStore.setState({ toast: notices[notices.length - 1]! });
      for (const n of notices) {
        const kind = classifyMessage(n);
        const sfx: SfxName | null =
          kind === 'pay' ? 'coin' : kind === 'promo' ? 'promote' : kind === 'doc' ? 'document'
          : kind === 'bill' ? 'error' : kind === 'event' ? 'event' : null;
        if (sfx) audio.sfx(sfx);
      }
    }
    // §16.3: ambience follows the world (hour + bagyo), music follows day/night.
    if (useGameStore.getState().phase === 'playing' && useGameStore.getState().settings.sound) {
      const hour = Math.floor((clock.now().minutes % 1440) / 60);
      const raining = sim.activeEvents().some((e) => e.id === 'evt_bagyo');
      audio.syncAmbience(activeAmbienceLayers(hour, raining), musicTrack(hour));
    }
    bump();
  },
  togglePhone(): void {
    useGameStore.setState((s) => ({ phoneOpen: !s.phoneOpen, activePoiId: null }));
    useGameStore.getState().onboarding.complete('obj_phone');
    bump();
  },
  closePhone(): void {
    useGameStore.setState({ phoneOpen: false });
    bump();
  },
  openSettings(): void {
    useGameStore.setState({ settingsOpen: true, activePoiId: null, phoneOpen: false });
    bump();
  },
  closeSettings(): void {
    useGameStore.setState({ settingsOpen: false });
    bump();
  },
  openHelp(): void {
    useGameStore.setState({ helpOpen: true, activePoiId: null, phoneOpen: false });
    bump();
  },
  closeHelp(): void {
    useGameStore.setState({ helpOpen: false });
    bump();
  },
  openPoi(id: string): void {
    useGameStore.setState({ activePoiId: id, lastOutcome: null });
    if (id === 'poi_employment_center') {
      useGameStore.getState().onboarding.complete('obj_job_board');
    }
    bump();
  },
  // Tricycle: pay at the terminal, then the scene teleports the player door-to-door.
  tricycleHop(targetPoiId: string): void {
    const { sim } = useGameStore.getState();
    const atPoiId = useGameStore.getState().activePoiId;
    if (!atPoiId) return;
    const result = sim.tricycleHop(atPoiId, targetPoiId);
    if (result.ok) {
      useGameStore.setState({ activePoiId: null, activeRide: { vehicle: 'tricycle', toPoiId: targetPoiId }, toast: result.value });
    } else {
      useGameStore.setState({ toast: result.error });
    }
    bump();
  },
  // Jeepney: board at any route stop, ride 20 minutes, hop off at the chosen stop.
  rideJeepney(targetStopPoiId: string): void {
    const { sim } = useGameStore.getState();
    const atPoiId = useGameStore.getState().activePoiId;
    if (!atPoiId) return;
    const result = sim.boardJeepney(targetStopPoiId, atPoiId);
    if (result.ok) {
      useGameStore.setState({ activePoiId: null, activeRide: { vehicle: 'jeepney', toPoiId: targetStopPoiId }, toast: result.value });
    } else {
      useGameStore.setState({ toast: result.error });
    }
    bump();
  },
  // r42: the scene calls this when the player crosses a zone boundary.
  enterBarangay(id: BrgyId): void {
    const cur = useGameStore.getState().barangay;
    if (cur === id) return;
    const def = barangayById(id);
    useGameStore.setState(def ? { barangay: id, toast: `Nasa ${def.name} ka na.` } : { barangay: id });
    bump();
  },
  // r42: right-rail side panels (toggle; closes the POI window underneath).
  openSidePanel(p: 'bag' | 'outfit' | 'goals' | 'menu'): void {
    useGameStore.setState((s) => ({ sidePanel: s.sidePanel === p ? null : p, activePoiId: null, phoneOpen: false }));
    bump();
  },
  closeSidePanel(): void {
    if (!useGameStore.getState().sidePanel) return;
    useGameStore.setState({ sidePanel: null });
    bump();
  },
  restAtPark(): void {
    const { sim } = useGameStore.getState();
    const atPoiId = useGameStore.getState().activePoiId;
    if (!atPoiId) return;
    const result = sim.restAtPark(atPoiId);
    useGameStore.setState(result.ok ? { toast: result.value } : { toast: result.error });
    bump();
  },
  smallTalk(npcId: string): void {
    const { sim } = useGameStore.getState();
    const atPoiId = useGameStore.getState().activePoiId;
    if (!atPoiId) return;
    const result = sim.smallTalk(npcId, atPoiId);
    useGameStore.setState(result.ok ? { toast: result.value } : { toast: result.error });
    bump();
  },
  playActivity(activityId: string, atPoiId: string): void {
    const { sim } = useGameStore.getState();
    const result = sim.playActivity(activityId, atPoiId);
    useGameStore.setState(result.ok ? { toast: result.value } : { toast: result.error });
    bump();
  },
  playTournament(activityId: string, atPoiId: string): void {
    const { sim } = useGameStore.getState();
    const result = sim.playTournament(activityId, atPoiId);
    useGameStore.setState(result.ok ? { toast: result.value } : { toast: result.error });
    bump();
  },
  rideMrt(): void {
    const { sim } = useGameStore.getState();
    const atPoiId = useGameStore.getState().activePoiId;
    if (!atPoiId) return;
    const result = sim.rideMrt(atPoiId);
    if (result.ok) {
      useGameStore.setState({
        activePoiId: null,
        activeRide: { vehicle: 'mrt', fromPoiId: atPoiId, toPoiId: result.value.toPoiId, targetDistrict: result.value.district },
        toast: result.value.message,
      });
    } else {
      useGameStore.setState({ toast: result.error });
    }
    bump();
  },
  rideLrt(): void {
    const { sim } = useGameStore.getState();
    const atPoiId = useGameStore.getState().activePoiId;
    if (!atPoiId) return;
    const result = sim.rideLocalRail('lrt', atPoiId);
    if (result.ok) {
      useGameStore.setState({
        activePoiId: null,
        activeRide: { vehicle: 'lrt', fromPoiId: atPoiId, toPoiId: result.value.toPoiId },
        toast: result.value.message,
      });
    } else {
      useGameStore.setState({ toast: result.error });
    }
    bump();
  },
  rideSubway(): void {
    const { sim } = useGameStore.getState();
    const atPoiId = useGameStore.getState().activePoiId;
    if (!atPoiId) return;
    const result = sim.rideLocalRail('subway', atPoiId);
    if (result.ok) {
      useGameStore.setState({
        activePoiId: null,
        activeRide: { vehicle: 'subway', fromPoiId: atPoiId, toPoiId: result.value.toPoiId },
        toast: result.value.message,
      });
    } else {
      useGameStore.setState({ toast: result.error });
    }
    bump();
  },
  rideCommuter(): void {
    const { sim } = useGameStore.getState();
    const atPoiId = useGameStore.getState().activePoiId;
    if (!atPoiId) return;
    const result = sim.rideCommuter(atPoiId);
    if (result.ok) {
      useGameStore.setState({
        activePoiId: null,
        activeRide: { vehicle: 'commuter', fromPoiId: atPoiId, toPoiId: result.value.toPoiId },
        toast: result.value.message,
      });
    } else {
      useGameStore.setState({ toast: result.error });
    }
    bump();
  },
  rideFerry(): void {
    const { sim } = useGameStore.getState();
    const atPoiId = useGameStore.getState().activePoiId;
    if (!atPoiId) return;
    const result = sim.rideInterIsland('barko', atPoiId);
    if (result.ok) {
      useGameStore.setState({
        activePoiId: null,
        activeRide: { vehicle: 'barko', fromPoiId: atPoiId, toPoiId: result.value.toPoiId, targetDistrict: result.value.district },
        toast: result.value.message,
      });
    } else {
      useGameStore.setState({ toast: result.error });
    }
    bump();
  },
  ridePlane(): void {
    const { sim } = useGameStore.getState();
    const atPoiId = useGameStore.getState().activePoiId;
    if (!atPoiId) return;
    const result = sim.rideInterIsland('eroplano', atPoiId);
    if (result.ok) {
      useGameStore.setState({
        activePoiId: null,
        activeRide: { vehicle: 'eroplano', fromPoiId: atPoiId, toPoiId: result.value.toPoiId, targetDistrict: result.value.district },
        toast: result.value.message,
      });
    } else {
      useGameStore.setState({ toast: result.error });
    }
    bump();
  },
  // Scenes call this at the end of a rail cinematic: flips the district for
  // MRT rides (when it hasn't flipped yet), clears the booked ride.
  finishRailCine(): void {
    const { activeRide, district } = useGameStore.getState();
    if (!activeRide) return;
    if (['mrt', 'barko', 'eroplano'].includes(activeRide.vehicle) && activeRide.targetDistrict && district !== activeRide.targetDistrict) {
      useGameStore.setState({ district: activeRide.targetDistrict, pendingTeleportPoiId: activeRide.toPoiId, activeRide: null });
    } else {
      useGameStore.setState({ activeRide: null });
    }
    bump();
  },
  rideBangka(): void {
    const { sim } = useGameStore.getState();
    const atPoiId = useGameStore.getState().activePoiId;
    if (!atPoiId) return;
    const target = atPoiId === 'poi_dock_west' ? 'poi_dock_east' : 'poi_dock_east' === atPoiId ? 'poi_dock_west' : null;
    if (!target) { useGameStore.setState({ toast: 'Board the bangka at a riverside dock' }); bump(); return; }
    const result = sim.rideBangka(atPoiId);
    if (result.ok) {
      useGameStore.setState({ activePoiId: null, activeRide: { vehicle: 'bangka', toPoiId: target }, toast: result.value });
    } else {
      useGameStore.setState({ toast: result.error });
    }
    bump();
  },
  lightCandle(): void {
    const { sim } = useGameStore.getState();
    const atPoiId = useGameStore.getState().activePoiId;
    if (!atPoiId) return;
    const result = sim.lightCandle(atPoiId);
    useGameStore.setState(result.ok ? { toast: result.value } : { toast: result.error });
    bump();
  },
  pray(): void {
    const { sim } = useGameStore.getState();
    const atPoiId = useGameStore.getState().activePoiId;
    if (!atPoiId) return;
    const result = sim.pray(atPoiId);
    useGameStore.setState(result.ok ? { toast: result.value } : { toast: result.error });
    bump();
  },
  hearMass(): void {
    const { sim } = useGameStore.getState();
    const atPoiId = useGameStore.getState().activePoiId;
    if (!atPoiId) return;
    const result = sim.hearMass(atPoiId);
    useGameStore.setState(result.ok ? { toast: result.value } : { toast: result.error });
    bump();
  },
  closePoi(): void {
    useGameStore.setState({ activePoiId: null, lastOutcome: null });
  },
  // §17.2 interiors: entering swaps the world map for a dedicated room instance.
  enterInterior(poiId: string): void {
    const name = useGameStore.getState().data.pois.find((p) => p.id === poiId)?.name ?? poiId;
    useGameStore.setState({
      interiorPoiId: poiId,
      activePoiId: null,
      interiorPrompt: null,
      toast: `Pumasok sa ${name} — lumapit sa altar/istatwa at pindutin [E] (o tap ang button).`,
    });
    bump();
  },
  exitInterior(): void {
    const { interiorPoiId } = useGameStore.getState();
    if (!interiorPoiId) return;
    const name = useGameStore.getState().data.pois.find((p) => p.id === interiorPoiId)?.name ?? interiorPoiId;
    useGameStore.setState({
      interiorPoiId: null,
      interiorPrompt: null,
      activePoiId: null,
      pendingTeleportPoiId: interiorPoiId, // BarangayScene drops you at the doorstep
      toast: `Lumabas ka na sa ${name}.`,
    });
    bump();
  },
  // §16 interactive hobbies: the session (fee/time/energy) starts with the game.
  startBilliards(): void {
    const { sim } = useGameStore.getState();
    const r = sim.playActivity('act_billiards', 'poi_rec_hall');
    if (!r.ok) { useGameStore.setState({ toast: r.error }); bump(); return; }
    useGameStore.setState({ minigame: 'billiards', toast: r.value });
    bump();
  },
  finishBilliards(won: boolean): void {
    const { sim } = useGameStore.getState();
    const result = won ? sim.sideBetWin(5000, '8-ball side bet vs Berto') : sim.sideBetLoss('Talo sa 8-ball — bayad na, rematch bukas.');
    useGameStore.setState({ minigame: null, toast: result.ok ? result.value : result.error });
    bump();
  },
  startSwim(): void {
    const { sim } = useGameStore.getState();
    const r = sim.playActivity('act_swimming', 'poi_sports_complex');
    if (!r.ok) { useGameStore.setState({ toast: r.error }); bump(); return; }
    useGameStore.setState({ minigame: 'swim', toast: r.value });
    bump();
  },
  finishSwim(perfect: number): void {
    const { sim } = useGameStore.getState();
    const result = sim.swimBonus(perfect);
    useGameStore.setState({ minigame: null, toast: result.ok ? result.value : result.error });
    bump();
  },
  closeMinigame(): void {
    useGameStore.setState({ minigame: null });
    bump();
  },
  startFishing(atPoiId: string): void {
    const { sim } = useGameStore.getState();
    const r = sim.playActivity('act_fishing', atPoiId);
    if (!r.ok) { useGameStore.setState({ toast: r.error }); bump(); return; }
    useGameStore.setState({ minigame: 'fishing', toast: r.value });
    bump();
  },
  finishFishing(totalCentavos: number, caught: number): void {
    const { sim } = useGameStore.getState();
    let result;
    if (totalCentavos > 0) {
      result = sim.sellCatch(totalCentavos, `Benta ng huli — ${caught} isda mula sa bangka`);
      useGameStore.setState({ toast: result.ok ? result.value : result.error });
    } else {
      useGameStore.setState({ toast: 'Walang huli kahit isa… ganyan talaga ang dagat.' });
    }
    let mood;
    if (totalCentavos >= 9000) {
      mood = sim.moodBonus(8, 'Bangis ng huli mo — pasabog sa palengke! Mood +8.');
    } else if (caught >= 2) {
      mood = sim.moodBonus(5, 'Magandang trapo. Mood +5.');
    } else if (caught >= 1) {
      mood = sim.moodBonus(3, 'May maidadagdag sa ulam. Mood +3.');
    } else {
      mood = sim.moodBonus(1, 'Bait lang ng bait — swerte bukas. Mood +1.');
    }
    useGameStore.setState({ minigame: null, toast: mood.ok ? mood.value : mood.error });
    bump();
  },
  startBowling(atPoiId: string): void {
    const { sim } = useGameStore.getState();
    const r = sim.playActivity('act_bowling', atPoiId);
    if (!r.ok) { useGameStore.setState({ toast: r.error }); bump(); return; }
    useGameStore.setState({ minigame: 'bowling', toast: r.value });
    bump();
  },
  finishBowling(total: number): void {
    const { sim } = useGameStore.getState();
    let result;
    if (total >= 24) {
      result = sim.sideBetWin(5000, `Bowling ${total} pins in 3 frames — panalo sa lane`);
    } else if (total >= 15) {
      result = sim.moodBonus(6, `${total} pins — ganda ng form mo. Mood +6.`);
    } else {
      result = sim.moodBonus(3, `${total} pins — ang importante, nag-enjoy. Mood +3.`);
    }
    useGameStore.setState({ minigame: null, toast: result.ok ? result.value : result.error });
    bump();
  },
  startBadminton(atPoiId: string): void {
    const { sim } = useGameStore.getState();
    const r = sim.playActivity('act_badminton', atPoiId);
    if (!r.ok) { useGameStore.setState({ toast: r.error }); bump(); return; }
    useGameStore.setState({ minigame: 'badminton', toast: r.value });
    bump();
  },
  finishBadminton(you: number, them: number): void {
    const { sim } = useGameStore.getState();
    let result;
    if (you >= 5) {
      result = sim.sideBetWin(4500, `Badminton match ${you}–${them} vs Berto`);
    } else {
      result = sim.moodBonus(4, `Natalo sa badminton (${you}–${them}) — ang smash, susi. Mood +4.`);
    }
    useGameStore.setState({ minigame: null, toast: result.ok ? result.value : result.error });
    bump();
  },
  startBoxing(atPoiId: string): void {
    const { sim } = useGameStore.getState();
    const r = sim.playActivity('act_boxing', atPoiId);
    if (!r.ok) { useGameStore.setState({ toast: r.error }); bump(); return; }
    useGameStore.setState({ minigame: 'boxing', toast: r.value });
    bump();
  },
  finishBoxing(perfect: number, good: number): void {
    const { sim } = useGameStore.getState();
    let result;
    if (perfect >= 12) {
      result = sim.sideBetWin(3500, `Pad work — ${perfect} perfect punches, nagulat ang sparmate`);
    } else if (perfect + good >= 10) {
      result = sim.moodBonus(6, `${perfect} perfect + ${good} ok — may chinaman ka na. Mood +6.`);
    } else {
      result = sim.moodBonus(2, `Timing pa lang, galing mo na sumapak… este. Mood +2.`);
    }
    useGameStore.setState({ minigame: null, toast: result.ok ? result.value : result.error });
    bump();
  },
  startTennis(atPoiId: string): void {
    const { sim } = useGameStore.getState();
    const r = sim.playActivity('act_tennis', atPoiId);
    if (!r.ok) { useGameStore.setState({ toast: r.error }); bump(); return; }
    useGameStore.setState({ minigame: 'tennis', toast: r.value });
    bump();
  },
  finishTennis(you: number, them: number): void {
    const { sim } = useGameStore.getState();
    let result;
    if (you >= 4) {
      result = sim.sideBetWin(6000, `Tennis match ${you}–${them} vs Berto`);
    } else {
      result = sim.moodBonus(4, `Natalo sa tennis (${you}–${them}) — ang linya, hindi ang lakas. Mood +4.`);
    }
    useGameStore.setState({ minigame: null, toast: result.ok ? result.value : result.error });
    bump();
  },
  startVolley(atPoiId: string): void {
    const { sim } = useGameStore.getState();
    const r = sim.playActivity('act_volleyball', atPoiId);
    if (!r.ok) { useGameStore.setState({ toast: r.error }); bump(); return; }
    useGameStore.setState({ minigame: 'volley', toast: r.value });
    bump();
  },
  finishVolley(you: number, them: number): void {
    const { sim } = useGameStore.getState();
    let result;
    if (you >= 5) {
      result = sim.sideBetWin(4000, `Volleyball rally ${you}–${them} vs Berto`);
    } else {
      result = sim.moodBonus(4, `Natalo sa rally (${you}–${them}) — next time, isulat ang laro. Mood +4.`);
    }
    useGameStore.setState({ minigame: null, toast: result.ok ? result.value : result.error });
    bump();
  },
  startBaseball(atPoiId: string): void {
    const { sim } = useGameStore.getState();
    const r = sim.playActivity('act_baseball', atPoiId);
    if (!r.ok) { useGameStore.setState({ toast: r.error }); bump(); return; }
    useGameStore.setState({ minigame: 'baseball', toast: r.value });
    bump();
  },
  finishBaseball(hits: number, hrs: number): void {
    const { sim } = useGameStore.getState();
    let result;
    if (hits >= 4) {
      result = sim.sideBetWin(4000, `Batting ${hits}/5${hrs > 0 ? ` with ${hrs} HR` : ''} — panalo sa tambayan`);
    } else if (hits >= 3) {
      result = sim.moodBonus(6, `${hits}/5 hits — malapit na. Mood +6.`);
    } else {
      result = sim.moodBonus(2, `${hits}/5 hits — ang mahalaga, naglaro. Mood +2.`);
    }
    useGameStore.setState({ minigame: null, toast: result.ok ? result.value : result.error });
    bump();
  },
  startDarts(atPoiId: string): void {
    const { sim } = useGameStore.getState();
    const r = sim.playActivity('act_darts', atPoiId);
    if (!r.ok) { useGameStore.setState({ toast: r.error }); bump(); return; }
    useGameStore.setState({ minigame: 'darts', toast: r.value });
    bump();
  },
  finishDarts(total: number): void {
    const { sim } = useGameStore.getState();
    let result;
    if (total >= 140) {
      result = sim.sideBetWin(3000, `Darts mastery — ${total} pts vs Berto`);
    } else if (total >= 100) {
      result = sim.moodBonus(8, `${total} points — malakas ang kamay mo ngayon! Mood +8.`);
    } else {
      result = sim.moodBonus(4, `${total} points — pasok pa rin sa tambayan talk. Mood +4.`);
    }
    useGameStore.setState({ minigame: null, toast: result.ok ? result.value : result.error });
    bump();
  },
  startHoops(atPoiId: string): void {
    const { sim } = useGameStore.getState();
    const r = sim.playActivity('act_basketball', atPoiId);
    if (!r.ok) { useGameStore.setState({ toast: r.error }); bump(); return; }
    useGameStore.setState({ minigame: 'hoops', toast: r.value });
    bump();
  },
  finishHoops(madeCount: number, swishes: number): void {
    const { sim } = useGameStore.getState();
    let result;
    if (madeCount === 5) {
      result = sim.sideBetWin(5000, `Perfect shoot-out${swishes > 0 ? ` (${swishes} swish${swishes > 1 ? 'es' : ''})` : ''} — panalo sa tambayan`);
    } else if (madeCount >= 3) {
      result = sim.moodBonus(6, `${madeCount}/5 — may future ka sa barangay league. Mood +6.`);
    } else {
      result = sim.moodBonus(2, `${madeCount}/5 — practice pa, champ. Mood +2.`);
    }
    useGameStore.setState({ minigame: null, toast: result.ok ? result.value : result.error });
    bump();
  },
  // The [E] key inside an interior: walk to a prop to act, door to leave.
  interiorActivate(): void {
    const prompt = useGameStore.getState().interiorPrompt;
    if (!prompt) return;
    if (prompt.kind === 'door') actions.exitInterior();
    else actions.openPoi(prompt.poiId);
  },
  // Runs a simulation action; Result<string> success values become toasts.
  run(fn: (sim: Simulation) => Result<unknown>, okSfx: SfxName | null = null): boolean {
    const { sim } = useGameStore.getState();
    const result = fn(sim);
    if (!result.ok) {
      audio.sfx('error');
      useGameStore.setState({ toast: result.error });
    } else {
      if (okSfx) audio.sfx(okSfx);
      if (typeof result.value === 'string') useGameStore.setState({ toast: result.value });
    }
    bump();
    return result.ok;
  },
  // Sleep via the dedicated action so the day-summary modal can open.
  sleep(): void {
    const { sim } = useGameStore.getState();
    const result = sim.sleep();
    if (result.ok) {
      const showModal = useGameStore.getState().settings.showDaySummary;
      useGameStore.setState({ toast: result.value, daySummary: showModal ? sim.getLastDaySummary() : null, activePoiId: null });
    } else {
      useGameStore.setState({ toast: result.error });
    }
    actions.checkChallenge();
    bump();
  },
  dismissDaySummary(): void {
    useGameStore.setState({ daySummary: null });
    actions.checkChallenge();
    bump();
  },
  applyToJob(jobId: string): void {
    const { sim } = useGameStore.getState();
    const result = sim.applyToJob(jobId);
    if (result.ok) {
      const text = result.value.accepted ? `Hired! ${result.value.reason}` : `Not hired: ${result.value.reason}`;
      useGameStore.setState({
        lastOutcome: { jobId, ...result.value },
        toast: result.value.accepted ? `Hired! ${result.value.reason}` : result.value.reason,
      });
      pushMessages([text]);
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
    const { sim, challenge, trophies, barangay } = useGameStore.getState();
    const data = { ...sim.exportSave(), challenge, trophies, barangay };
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
    useGameStore.setState({ ...fresh, toast: `Loaded Day ${data.savedAtDay}.`, activePoiId: null, lastOutcome: null, challenge: data.challenge ?? null, trophies: data.trophies ?? {}, barangay: data.barangay ?? 'san_isidro' });
    bump();
  },
  // Character creation confirm (GDD §4.1–4.2).
  startNewGame(name: string, backgroundId: string, difficultyId: string, goalId: string, gender: 'f' | 'm' | null = null): void {
    const { data, pendingChallengeId } = useGameStore.getState();
    const hamon = pendingChallengeId ? challengeById(pendingChallengeId) : null;
    const bg = data.backgrounds.find((b) => b.id === (hamon?.forcedBackgroundId ?? backgroundId));
    const diff = data.difficulties.find((d) => d.id === (hamon?.forcedDifficultyId ?? difficultyId));
    if (!bg || !diff) return;
    clearSave();
    const fresh = createGame();
    fresh.sim.applyBackground(bg, diff);
    fresh.sim.selectGoal(goalId);
    const cash = hamon?.cashOverrideCentavos ?? (diff.startingCashCentavos ?? bg.startingCashCentavos);
    if (hamon?.cashOverrideCentavos != null) {
      fresh.sim.overrideStartingCash(hamon.cashOverrideCentavos);
    }
    useGameStore.setState({
      ...fresh,
      phase: 'playing',
      playerName: name.trim() || 'Newcomer',
      playerGender: gender,
      activePoiId: null,
      lastOutcome: null,
      lorePending: true,
      challenge: hamon ? { id: hamon.id, startDay: 1, deadlineDay: hamon.days } : null,
      pendingChallengeId: null,
      toast: hamon
        ? `Hamon: ${hamon.title} — ${hamon.days} araw. ${hamon.goal.label}. Kaya mo 'yan!`
        : `Day 1 in San Isidro — ${diff.name}, ₱${(cash / 100).toLocaleString('en-US')} in your pocket.`,
    });
    bump();
  },
  // Hamon: open character creation primed for a challenge run.
  openCreationForChallenge(challengeId: string): void {
    const def = challengeById(challengeId);
    if (!def) return;
    useGameStore.setState({
      pendingChallengeId: challengeId,
      phase: 'creation',
      activePoiId: null,
      interiorPoiId: null,
      daySummary: null,
      toast: `Hamon: ${def.title} — ${def.goal.label}, ${def.days} araw.`,
    });
    bump();
  },
  abandonChallenge(): void {
    const { challenge } = useGameStore.getState();
    if (!challenge) return;
    const def = challengeById(challenge.id);
    useGameStore.setState({ challenge: null });
    useGameStore.setState({ toast: def ? `Iniwan ang hamon: ${def.title}. Walang gantimpala.` : 'Iniwan ang hamon.' });
    bump();
  },
  // Evaluated after every day advance: win → trophy + stars; deadline miss → failed.
  checkChallenge(): void {
    const { challenge, clock } = useGameStore.getState();
    if (!challenge) return;
    const def = challengeById(challenge.id);
    if (!def) { useGameStore.setState({ challenge: null }); return; }
    const { sim } = useGameStore.getState();
    const day = clock.now().day;
    const snap = sim.challengeSnapshot();
    const prog = challengeProgress(def, snap);
    if (prog.done) {
      const daysUsed = day - challenge.startDay + 1;
      const stars = gradeFor(daysUsed, def.days);
      const { trophies } = useGameStore.getState();
      const prev = trophies[def.id];
      useGameStore.setState({
        challenge: null,
        trophies: { ...trophies, [def.id]: prev && prev.stars >= stars ? prev : { stars, day } },
        toast: `${def.trophy} HAMON NAIPASA: ${def.title} — ${'⭐'.repeat(stars)} sa araw ${day}!`,
      });
      const bonus = sim.moodBonus(12, `Trophy secured: ${def.title}. Mood +12.`);
      void bonus;
      bump();
      return;
    }
    if (day > challenge.deadlineDay) {
      useGameStore.setState({ challenge: null, toast: `PASADO ANG ORAS sa ${def.title} — ${prog.detail}. Subukan muli!` });
      bump();
    }
  },
  dismissLore(): void {
    useGameStore.setState({ lorePending: false });
    bump();
  },
  updateSettings(patch: Partial<Settings>): void {
    const settings = { ...useGameStore.getState().settings, ...patch };
    persistSettings(settings);
    useGameStore.setState({ settings });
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
  flashToast(text: string): void {
    useGameStore.setState({ toast: text });
  },
  bankTransfer(direction: 'deposit' | 'withdraw', amount: number): void {
    const { sim, wallet } = useGameStore.getState();
    const all = direction === 'deposit' ? wallet.balance().cash : wallet.balance().bank;
    const cents = amount === -1 ? all : toCentavos(amount);
    const r = direction === 'deposit' ? sim.depositToBank(cents) : sim.withdrawFromBank(cents);
    if (r.ok) { audio.sfx('coin'); useGameStore.setState({ toast: r.value }); }
    else useGameStore.setState({ toast: r.error });
    bump();
  },
  takeLoan(principal: number, periods: number): void {
    const { sim } = useGameStore.getState();
    const r = sim.takeLoan(toCentavos(principal), periods);
    if (r.ok) { audio.sfx('coin'); useGameStore.setState({ toast: r.value }); }
    else useGameStore.setState({ toast: r.error });
    bump();
  },
  relocate(homeId: string): void {
    const { sim } = useGameStore.getState();
    const r = sim.relocateTo(homeId);
    if (r.ok) { audio.sfx('coin'); useGameStore.setState({ toast: r.value, activePoiId: null }); }
    else useGameStore.setState({ toast: r.error });
    bump();
  },
  buyItemBulk(itemId: string, poiId: string, qty: number): void {
    this.run((s) => s.buyItemBulk(itemId, poiId, qty), 'coin');
  },
  acceptPoach(): void {
    const { sim } = useGameStore.getState();
    const r = sim.acceptPoach();
    if (r.ok) {
      audio.sfx('promote');
      useGameStore.setState({ toast: r.value, activePoiId: null });
    } else {
      useGameStore.setState({ toast: r.error });
    }
    bump();
  },
  declinePoach(): void {
    const { sim } = useGameStore.getState();
    const r = sim.declinePoach();
    if (r.ok) {
      audio.sfx('click');
      useGameStore.setState({ toast: r.value });
    } else {
      useGameStore.setState({ toast: r.error });
    }
    bump();
  },
  skipObjective(): void {
    useGameStore.getState().onboarding.skip();
    bump();
  },
  // §17.4: Esc closes whatever is on top.
  escapeTopModal(): void {
    const s = useGameStore.getState();
    if (s.daySummary) useGameStore.setState({ daySummary: null });
    else if (s.settingsOpen) useGameStore.setState({ settingsOpen: false });
    else if (s.helpOpen) useGameStore.setState({ helpOpen: false });
    else if (s.phoneOpen) useGameStore.setState({ phoneOpen: false });
    else if (s.sidePanel) useGameStore.setState({ sidePanel: null });
    else if (s.activePoiId) useGameStore.setState({ activePoiId: null });
    bump();
  },
  pauseForHidden(): void {
    const { clock } = useGameStore.getState();
    const speed = clock.now().speed;
    if (speed !== 0) preHideSpeed = speed;
    clock.setSpeed(0);
    bump();
  },
  resumeFromHidden(): void {
    const { clock } = useGameStore.getState();
    if (preHideSpeed !== null) {
      clock.setSpeed(preHideSpeed);
      preHideSpeed = null;
      bump();
    }
  },
};
