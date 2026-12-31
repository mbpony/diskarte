// Metropolis rail (pure): the MRT line shuttling between stations. Two trains
// cycle endlessly — dwell (doors open, passengers swap) → run (accelerate
// along the deck) → dwell at the next station → reverse at the terminus.
// Everything is a pure function of elapsed ms, so tests run headless.
export const METRO = {
  width: 2400,
  height: 1440,
  deckTop: 210, // rail deck band (elevated)
  deckBottom: 300,
  railY: 258, // trains ride at this y
  stationXs: [520, 1880], // Central + Tala East (deck-level platforms)
  platformW: 230,
  dwellMs: 3800,
  runMs: 8200,
  cars: 3,
  carLen: 88,
  carGap: 6,
  maxHeads: 8, // passenger heads per car window
} as const;

export type MetroPhase = 'dwell' | 'run';

export interface TrainState {
  id: number;
  x: number; // nose position (world px)
  dir: 1 | -1;
  phase: MetroPhase;
  atStation: number; // index into stationXs when dwelling
  heads: number[]; // passenger head count per car
  doorOpen: boolean;
}

const CYCLE = METRO.dwellMs + METRO.runMs;

// Deterministic 3-8 passenger heads per car, changing every cycle (boarding
// and alighting between stops — the train never looks frozen).
export function headsFor(trainId: number, cycle: number, car: number): number {
  const h = (trainId * 7919 + cycle * 104729 + car * 31337) % 1000003;
  return 3 + (h % (METRO.maxHeads - 2));
}

export function trainsAt(tMs: number): TrainState[] {
  const trains: TrainState[] = [];
  for (let id = 0; id < 2; id++) {
    const offset = id * (CYCLE / 2);
    const t = ((tMs + offset) % (CYCLE * 2) + CYCLE * 2) % (CYCLE * 2);
    // Each full shuttle (2 cycles) covers there-and-back. Within one cycle:
    // dwell at legStart, then run toward legEnd. Legs alternate direction.
    const leg = Math.floor(t / CYCLE); // 0: west→east, 1: east→west
    const phaseT = t % CYCLE;
    const dir: 1 | -1 = leg === 0 ? 1 : -1;
    const from = leg === 0 ? METRO.stationXs[0]! : METRO.stationXs[1]!;
    const to = leg === 0 ? METRO.stationXs[1]! : METRO.stationXs[0]!;
    const dwell = phaseT < METRO.dwellMs;
    const atStation = leg === 0 ? 0 : 1;
    const runT = Math.max(0, phaseT - METRO.dwellMs);
    const eased = runT / METRO.runMs;
    const smooth = eased * eased * (3 - 2 * eased); // smoothstep: accel + decel
    const x = dwell ? from : from + (to - from) * smooth;
    const cycle = Math.floor((tMs + offset) / CYCLE);
    trains.push({
      id,
      x,
      dir,
      phase: dwell ? 'dwell' : 'run',
      atStation,
      heads: Array.from({ length: METRO.cars }, (_, car) => headsFor(id, cycle, car)),
      doorOpen: dwell,
    });
  }
  return trains;
}

// Metro-district POIs live in pois.json under the poi_metro_ prefix; the
// barangay scene filters them out and the metro scene renders only them.
export const isMetroPoi = (id: string): boolean => id.startsWith('poi_metro_');
// --- LRT circulator (elevated ring around the district) --------------------
// The LRT loop runs a rectangular ring: west side up, across the north, down
// the east, back along the south. Two 2-car trains circulate forever.
export const LRT = {
  railY: 380, // north segment y (deck band drawn per segment)
  ringCorners: [
    { x: 240, y: 960 }, // s = 0 (start of the west leg, heading up)
    { x: 240, y: 380 },
    { x: 2160, y: 380 },
    { x: 2160, y: 960 },
  ] as { x: number; y: number }[],
  perimeter: 2 * (1920 + 580),
  cars: 2,
  carLen: 74,
  speedPxPerS: 128,
  maxHeads: 6,
} as const;

// Stop ids in circulation order (s ascending): west → north → south.
export const LRT_STOPS: { poiId: string; s: number; label: string }[] = [
  { poiId: 'poi_metro_lrt_market', s: 260, label: 'Pamilihang Metro' },
  { poiId: 'poi_metro_lrt_tech', s: 1900, label: 'Tala Tech Park' },
  { poiId: 'poi_metro_lrt_office', s: 3940, label: 'Torre Apostol' },
];

export function nextLrtStop(poiId: string): { poiId: string; s: number; label: string } | null {
  const idx = LRT_STOPS.findIndex((st) => st.poiId === poiId);
  if (idx < 0) return null;
  return LRT_STOPS[(idx + 1) % LRT_STOPS.length]!;
}

// s (distance along the ring) → position + travel heading.
export function lrtPointAt(s: number): { x: number; y: number; dirX: number; dirY: number } {
  const c = LRT.ringCorners;
  const legs: { ax: number; ay: number; bx: number; by: number; len: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const a = c[i]!;
    const b = c[(i + 1) % 4]!;
    legs.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, len: Math.hypot(b.x - a.x, b.y - a.y) });
  }
  let rest = ((s % LRT.perimeter) + LRT.perimeter) % LRT.perimeter;
  for (const leg of legs) {
    if (rest <= leg.len) {
      const ux = (leg.bx - leg.ax) / leg.len;
      const uy = (leg.by - leg.ay) / leg.len;
      return { x: leg.ax + ux * rest, y: leg.ay + uy * rest, dirX: ux, dirY: uy };
    }
    rest -= leg.len;
  }
  return { x: c[0]!.x, y: c[0]!.y, dirX: 0, dirY: 1 };
}

export interface LrtTrain { id: number; s: number; x: number; y: number; dirX: number; dirY: number; heads: number[] }

export function lrtTrainsAt(tMs: number): LrtTrain[] {
  const trains: LrtTrain[] = [];
  for (let id = 0; id < 2; id++) {
    const s = ((tMs / 1000) * LRT.speedPxPerS + id * (LRT.perimeter / 2)) % LRT.perimeter;
    const pt = lrtPointAt(s);
    const cycle = Math.floor((tMs / 1000) / 12); // load swaps every ~12s
    trains.push({
      id,
      s,
      x: pt.x,
      y: pt.y,
      dirX: pt.dirX,
      dirY: pt.dirY,
      heads: Array.from({ length: LRT.cars }, (_, car) => 2 + ((id * 7919 + cycle * 104729 + car * 31337) >>> 3) % (LRT.maxHeads - 1)),
    });
  }
  return trains;
}

// --- Subway (underground express, visible as a cutaway at the map bottom) ---
export const SUBWAY = {
  railY: 1412, // inside the cutaway band (1360–1440)
  stationXs: [520, 1880], // Central-U and Tala East-U
  dwellMs: 3000,
  runMs: 7000,
  cars: 4,
  carLen: 80,
  carGap: 5,
  maxHeads: 8,
} as const;

export interface SubwayTrain { id: number; x: number; dir: 1 | -1; phase: MetroPhase; heads: number[]; doorOpen: boolean }

export function subwayTrainsAt(tMs: number): SubwayTrain[] {
  const trains: SubwayTrain[] = [];
  const cycle = SUBWAY.dwellMs + SUBWAY.runMs;
  for (let id = 0; id < 2; id++) {
    const t = ((tMs + id * (cycle / 2)) % (cycle * 2) + cycle * 2) % (cycle * 2);
    const leg = Math.floor(t / cycle);
    const phaseT = t % cycle;
    const dir: 1 | -1 = leg === 0 ? 1 : -1;
    const from = leg === 0 ? SUBWAY.stationXs[0]! : SUBWAY.stationXs[1]!;
    const to = leg === 0 ? SUBWAY.stationXs[1]! : SUBWAY.stationXs[0]!;
    const dwell = phaseT < SUBWAY.dwellMs;
    const runT = Math.max(0, phaseT - SUBWAY.dwellMs);
    const eased = runT / SUBWAY.runMs;
    const smooth = eased * eased * (3 - 2 * eased);
    const x = dwell ? from : from + (to - from) * smooth;
    const loadCycle = Math.floor((tMs + id * (cycle / 2)) / cycle);
    trains.push({
      id,
      x,
      dir,
      phase: dwell ? 'dwell' : 'run',
      doorOpen: dwell,
      heads: Array.from({ length: SUBWAY.cars }, (_, car) => 3 + ((id * 5 + loadCycle * 11 + car * 17) >>> 2) % (SUBWAY.maxHeads - 2)),
    });
  }
  return trains;
}
// --- Bituin Commuter (elevated overland line through Sta. Elena) -----------
// Runs along the barangay map's north corridor (y ≈ 350), San Isidro ↔
// Sta. Elena, over the paddies and the river. Same dwell/run/reverse math
// as the MRT; the barangay scene draws the deck and the trains.
export const COMMUTER = {
  deckTop: 300,
  deckBottom: 380,
  railY: 350,
  stationXs: [1010, 4710], // San Isidro ↔ Sta. Elena (station POI centers)
  riverX0: 3380,
  riverX1: 3520,
  dwellMs: 4200,
  runMs: 11000,
  cars: 3,
  carLen: 78,
  carGap: 6,
  maxHeads: 8,
} as const;

export interface CommuterTrain { id: number; x: number; dir: 1 | -1; phase: MetroPhase; heads: number[]; doorOpen: boolean }

export function commuterTrainsAt(tMs: number): CommuterTrain[] {
  const trains: CommuterTrain[] = [];
  const cycle = COMMUTER.dwellMs + COMMUTER.runMs;
  for (let id = 0; id < 2; id++) {
    const t = ((tMs + id * (cycle / 2)) % (cycle * 2) + cycle * 2) % (cycle * 2);
    const leg = Math.floor(t / cycle);
    const phaseT = t % cycle;
    const dir: 1 | -1 = leg === 0 ? 1 : -1;
    const from = leg === 0 ? COMMUTER.stationXs[0]! : COMMUTER.stationXs[1]!;
    const to = leg === 0 ? COMMUTER.stationXs[1]! : COMMUTER.stationXs[0]!;
    const dwell = phaseT < COMMUTER.dwellMs;
    const runT = Math.max(0, phaseT - COMMUTER.dwellMs);
    const eased = runT / COMMUTER.runMs;
    const smooth = eased * eased * (3 - 2 * eased);
    const x = dwell ? from : from + (to - from) * smooth;
    const loadCycle = Math.floor((tMs + id * (cycle / 2)) / cycle);
    trains.push({
      id,
      x,
      dir,
      phase: dwell ? 'dwell' : 'run',
      doorOpen: dwell,
      heads: Array.from({ length: COMMUTER.cars }, (_, car) => 3 + ((id * 13 + loadCycle * 29 + car * 7) >>> 2) % (COMMUTER.maxHeads - 2)),
    });
  }
  return trains;
}
