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
