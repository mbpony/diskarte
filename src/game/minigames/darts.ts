// Darts engine (pure): real dartboard scoring + an oscillating aim reticle.
// The tap throws the dart at the reticle — timing and a little nerve.
export const DART_SEGMENTS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5] as const;

export const DART_RINGS = {
  bull: 8, // inner bull = 50
  bull25: 20, // outer bull = 25
  tripleIn: 96,
  tripleOut: 110,
  doubleIn: 150,
  doubleOut: 165, // beyond = miss (0)
} as const;

export interface DartScore { points: number; number: number; mult: 0 | 1 | 2 | 3; ring: 'bull' | '25' | 'single' | 'double' | 'triple' | 'miss' }

export function dartScoreAt(dx: number, dy: number): DartScore {
  const d = Math.hypot(dx, dy);
  if (d <= DART_RINGS.bull) return { points: 50, number: 25, mult: 1, ring: 'bull' };
  if (d <= DART_RINGS.bull25) return { points: 25, number: 25, mult: 1, ring: '25' };
  if (d > DART_RINGS.doubleOut) return { points: 0, number: 0, mult: 0, ring: 'miss' };
  // 0° = straight up, clockwise: the classic board order.
  const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  const idx = Math.round(deg / 18);
  const n = DART_SEGMENTS[((idx % 20) + 20) % 20]!;
  if (d > DART_RINGS.tripleIn && d <= DART_RINGS.tripleOut) {
    return { points: n * 3, number: n, mult: 3, ring: 'triple' };
  }
  if (d > DART_RINGS.doubleIn) return { points: n * 2, number: n, mult: 2, ring: 'double' };
  return { points: n, number: n, mult: 1, ring: 'single' };
}

// Aim reticle: a Lissajous wander — deterministic, trackable, humbling.
export function dartsReticle(elapsedMs: number, ax = 168, ay = 138): { x: number; y: number } {
  return { x: Math.sin(elapsedMs / 940) * ax, y: Math.sin(elapsedMs / 610 + 1.2) * ay };
}

export const DARTS_PER_TURN = 3;
// Berto covers a ₱30 pot if you can break 140 on three darts.
export const DARTS_POT_THRESHOLD = 140;
export const DARTS_POT = 3000;
