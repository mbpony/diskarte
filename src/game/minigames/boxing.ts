// Boxing pad-work engine (pure): combos scroll toward the hit line — tap LEFT
// or RIGHT exactly when a marker crosses. Accuracy decides everything.
export const BOX = {
  hitLineX: 200,
  scrollPx: 190, // px per second
  spawnEvery: 1150, // ms between markers
  window: 14, // |dx| ≤ window = perfect (±74ms @ 190px/s)
  okWindow: 30,
  rounds: 16,
  potPerfect: 12,
  pot: 3500,
} as const;

export interface BoxMarker { id: number; side: 'L' | 'R'; x: number; hit: boolean; judged: boolean; dx: number }

export interface BoxState {
  markers: BoxMarker[];
  nextId: number;
  elapsed: number;
  spawnAcc: number;
  perfect: number;
  good: number;
  miss: number;
  done: boolean;
  sequence: ('L' | 'R')[];
}

export function newBoxing(): BoxState {
  const sequence: ('L' | 'R')[] = [];
  for (let i = 0; i < BOX.rounds; i++) sequence.push(Math.random() < 0.5 ? 'L' : 'R');
  return {
    markers: [],
    nextId: 0,
    elapsed: 0,
    spawnAcc: 0,
    perfect: 0,
    good: 0,
    miss: 0,
    done: false,
    sequence,
  };
}

// Advance the world; spawn markers per the scripted combo sequence.
export function boxStep(s: BoxState, dtMs: number): void {
  if (s.done) return;
  s.elapsed += dtMs;
  s.spawnAcc += dtMs;
  while (s.spawnAcc >= BOX.spawnEvery) {
    s.spawnAcc -= BOX.spawnEvery;
    const side = s.sequence[s.nextId % s.sequence.length] ?? 'R';
    s.markers.push({ id: s.nextId, side, x: BOX.hitLineX + 260, hit: false, judged: false, dx: 0 });
    s.nextId += 1;
  }
  for (const m of s.markers) m.x -= (BOX.scrollPx * dtMs) / 1000;
  // markers past the OK window without a tap = miss
  for (const m of s.markers) {
    if (!m.judged && m.x < BOX.hitLineX - BOX.okWindow) {
      m.judged = true;
      m.dx = BOX.hitLineX - m.x;
      s.miss += 1;
    }
  }
  s.markers = s.markers.filter((m) => m.x > BOX.hitLineX - BOX.okWindow - 20);
  if (s.nextId >= BOX.rounds && s.miss + s.perfect + s.good >= BOX.rounds) s.done = true;
}

export type BoxJudge = 'perfect' | 'good' | 'miss';

// Tap a side: the nearest un-judged marker of that side within the window is judged.
export function boxPunch(s: BoxState, side: 'L' | 'R'): BoxJudge | null {
  let best: BoxMarker | null = null;
  let bestDx = Infinity;
  for (const m of s.markers) {
    if (m.judged || m.side !== side) continue;
    const dx = Math.abs(m.x - BOX.hitLineX);
    if (dx < bestDx) {
      bestDx = dx;
      best = m;
    }
  }
  if (!best || bestDx > BOX.okWindow) return null; // swung at air
  best.judged = true;
  best.dx = bestDx;
  if (bestDx <= BOX.window) {
    s.perfect += 1;
    return 'perfect';
  }
  s.good += 1;
  return 'good';
}

export function boxFinished(s: BoxState): boolean {
  return s.nextId >= BOX.rounds && s.perfect + s.good + s.miss >= BOX.rounds;
}

export function boxTier(s: BoxState): 0 | 1 | 2 {
  if (s.perfect >= BOX.potPerfect) return 2;
  if (s.perfect + s.good >= 10) return 1;
  return 0;
}
