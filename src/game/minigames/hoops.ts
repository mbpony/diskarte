// Basketball shoot-out engine (pure): projectile arcs, rim collisions,
// backboard banks, swish detection. Your drag decides everything.
export interface HoopBall {
  x: number; y: number; vx: number; vy: number;
  flying: boolean;
  scored: boolean;
  missed: boolean;
  touchedRim: boolean;
  prevY: number;
}

export const HOOP = {
  rimX: 430,
  rimY: 150,
  rimR: 24, // rim half-width (inner scoring window = rimR − 4)
  boardX: 470,
  boardTop: 112,
  boardBot: 178,
  ballR: 11,
  gravity: 900,
  floorY: 342,
  restitution: 0.5,
} as const;

export interface HoopSpot { x: number; y: number; label: string }

// Five attempts cycle the spots: close, mid, 3pt, mid, 3pt.
export const HOOP_SPOTS: HoopSpot[] = [
  { x: 70, y: 290, label: 'Close' },
  { x: 150, y: 305, label: 'Mid-range' },
  { x: 235, y: 318, label: '3-Pointer' },
];
export const HOOP_ATTEMPTS = 5;
export const hoopSpotFor = (attempt: number): HoopSpot =>
  HOOP_SPOTS[attempt === 0 ? 0 : attempt === 1 ? 1 : attempt === 2 ? 2 : attempt === 3 ? 1 : 2]!;

export function hoopBallAt(attempt: number): HoopBall {
  const spot = hoopSpotFor(attempt);
  return { x: spot.x, y: spot.y, vx: 0, vy: 0, flying: false, scored: false, missed: false, touchedRim: false, prevY: spot.y };
}

export function launchHoop(b: HoopBall, angle: number, power: number): void {
  if (b.flying || b.scored || b.missed) return;
  b.vx = Math.cos(angle) * power;
  b.vy = Math.sin(angle) * power;
  b.flying = true;
}

export interface HoopStepResult { scored: boolean; missed: boolean; swish: boolean }

// One physics tick (call in sub-steps for stability).
export function hoopStep(b: HoopBall, dt: number): HoopStepResult {
  if (!b.flying) return { scored: false, missed: false, swish: false };
  b.prevY = b.y;
  b.vy += HOOP.gravity * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;

  // Backboard: a vertical plane the ball can bank off.
  if (b.vx > 0 && b.x + HOOP.ballR >= HOOP.boardX && b.y >= HOOP.boardTop && b.y <= HOOP.boardBot) {
    b.x = HOOP.boardX - HOOP.ballR;
    b.vx = -b.vx * HOOP.restitution;
    b.touchedRim = true; // a bank is not a swish
  }
  // Rim: two rim-edge colliders.
  for (const rx of [HOOP.rimX - HOOP.rimR, HOOP.rimX + HOOP.rimR]) {
    const dx = b.x - rx;
    const dy = b.y - HOOP.rimY;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d < HOOP.ballR + 3) {
      const nx = dx / d;
      const ny = dy / d;
      const dot = b.vx * nx + b.vy * ny;
      if (dot < 0) {
        b.vx -= 2 * dot * nx;
        b.vy -= 2 * dot * ny;
        b.vx *= HOOP.restitution;
        b.vy *= HOOP.restitution;
        b.x = rx + nx * (HOOP.ballR + 3);
        b.y = HOOP.rimY + ny * (HOOP.ballR + 3);
        b.touchedRim = true;
      }
    }
  }
  // Score: crossing the rim plane downward inside the window.
  let scored = false;
  if (
    b.prevY <= HOOP.rimY && b.y > HOOP.rimY && b.vy > 0
    && Math.abs(b.x - HOOP.rimX) < HOOP.rimR - 4
  ) {
    b.scored = true;
    b.flying = false;
    scored = true;
  }
  // Miss: hit the floor or fly away.
  let missed = false;
  if (!scored && (b.y - HOOP.ballR > HOOP.floorY || b.x > 560 || b.x < -30)) {
    b.missed = true;
    b.flying = false;
    missed = true;
  }
  return { scored, missed, swish: scored && !b.touchedRim };
}

// Power for a drag distance (px) — the same feel as the pool cue.
export const hoopPowerFor = (dist: number): number => Math.min(820, dist * 2.0);
