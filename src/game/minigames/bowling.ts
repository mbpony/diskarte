// Bowling engine (pure): 10 pins, gutter, hook, pin-chain knockdowns.
// Ritual: aim (pointer) → power (oscillating) → spin (oscillating) → roll.
export const BOWL = {
  laneHalf: 60, // playable half-width
  ballR: 9,
  pinR: 8,
  rowGap: 14, // depth between pin rows
  pinGap: 24,
  contactR: 27, // ball–pin contact in 2D (x over z)
  chainR: 26, // a downed pin sweeps 2D neighbors (staggered rows chain!)
  foulZ: 100, // ball starts here
} as const;

export interface Pin { x: number; z: number; down: boolean }

export function createPins(): Pin[] {
  const pins: Pin[] = [];
  // Triangle in 2D: 1 + 2 + 3 + 4, apex toward the bowler (z 60 → 18).
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i <= row; i++) {
      pins.push({
        x: -((row * BOWL.pinGap) / 2) + i * BOWL.pinGap,
        z: 60 - row * BOWL.rowGap,
        down: false,
      });
    }
  }
  return pins.slice(0, 10);
}

export interface RollPlan { x: number; power: number; spin: number } // x ∈ [-1,1] of lane

export interface RollResult {
  knocked: number;
  gutter: boolean;
  pinIds: number[];
}

// Simulate one roll (deterministic given the plan). Pins mutate in place.
// The ball travels INTO the pin deck in 2D — each row it reaches can knock
// pins, deflect the ball, and chain-sweep staggered neighbors.
export function rollBall(pins: Pin[], plan: RollPlan, roll: number): RollResult {
  let x = plan.x * (BOWL.laneHalf - BOWL.ballR);
  const speed = 0.28 + plan.power * 0.5;
  let dist = 0;
  const endDist = BOWL.foulZ + 6; // travel the whole deck
  let gutter = false;
  const knockedIds: number[] = [];
  const wob = (roll * 9301 + 49297) % 233280 / 233280 - 0.5;
  let v = speed;

  while (dist < endDist) {
    dist += v;
    x += plan.spin * 0.24 + wob * 0.18; // hook + lane noise
    if (Math.abs(x) > BOWL.laneHalf - BOWL.ballR) {
      gutter = true;
      break;
    }
    const bz = BOWL.foulZ - dist;
    pins.forEach((p, i) => {
      if (!p.down && Math.hypot(p.x - x, p.z - bz) < BOWL.contactR) {
        p.down = true;
        if (!knockedIds.includes(i)) knockedIds.push(i);
        v *= 0.88; // deflection — deep shots slow down and die in the deck
        // pin-on-pin action: up to 3 hops of pin carriers (the pocket strike!)
        const hop = (from: Pin, depth: number): void => {
          if (depth <= 0) return;
          let nearest: Pin | null = null;
          let nd = Infinity;
          pins.forEach((q) => {
            if (!q.down) {
              const d = Math.hypot(q.x - from.x, q.z - from.z);
              if (d < 24 && d < nd) { nd = d; nearest = q; }
            }
          });
          if (nearest) {
            const q = nearest as Pin;
            q.down = true;
            if (!knockedIds.includes(pins.indexOf(q))) knockedIds.push(pins.indexOf(q));
            hop(q, depth - 1);
          }
        };
        hop(p, 3);
      }
    });
    if (v < 0.12) break; // the ball died in the deck
  }
  return { knocked: knockedIds.length, gutter, pinIds: knockedIds };
}

// Frames: 3 frames × up to 2 rolls. Strike/spare bonuses are flat.
export const BOWL_FRAMES = 3;
export const BOWL_STRIKE_BONUS = 10;
export const BOWL_SPARE_BONUS = 5;
export const BOWL_POT_THRESHOLD = 42; // pocket strikes (60) or solid 27s — mastery earns the pot
export const BOWL_POT = 5000;

export interface BowlingGame {
  frame: number; // 0-based
  roll: number; // 0 or 1
  pins: Pin[];
  frames: { rolls: number[]; bonus: number }[];
  total: number;
  done: boolean;
  lastLabel: string;
}

export function newBowling(): BowlingGame {
  return {
    frame: 0,
    roll: 0,
    pins: createPins(),
    frames: [],
    total: 0,
    done: false,
    lastLabel: '',
  };
}

export function applyRoll(g: BowlingGame, result: RollResult): void {
  const frame = g.frames[g.frame] ?? { rolls: [], bonus: 0 };
  frame.rolls.push(result.knocked);
  g.frames[g.frame] = frame;
  g.total += result.knocked;

  const standing = g.pins.filter((p) => !p.down).length;
  if (result.knocked === 10 && g.roll === 0) {
    frame.bonus = BOWL_STRIKE_BONUS;
    g.total += BOWL_STRIKE_BONUS;
    g.lastLabel = 'STRIKE!! Isaang bagsak lahat — ang lakas mo!';
    g.frame += 1;
    g.roll = 0;
    g.pins = createPins(); // fresh rack for the next frame
  } else if (g.roll === 0 && standing > 0) {
    g.lastLabel = `${result.knocked} pin${result.knocked === 1 ? '' : 's'} — may natira pang ${standing}.`;
    g.roll = 1;
  } else {
    if (standing === 0) {
      frame.bonus = BOWL_SPARE_BONUS;
      g.total += BOWL_SPARE_BONUS;
      g.lastLabel = 'SPARE! Natapos ang mga natira — +5 bonus!';
    } else {
      g.lastLabel = result.gutter ? 'GUTTER… sa tabi dumausdos. 🫠' : `Wakas ng frame: ${result.knocked} pa.`;
    }
    g.frame += 1;
    g.roll = 0;
    g.pins = createPins();
  }
  if (g.frame >= BOWL_FRAMES) {
    g.done = true;
    g.lastLabel = g.total >= BOWL_POT_THRESHOLD
      ? `${g.total} pins — panalo sa lane! 🎳`
      : `${g.total} pins — practice pa, galing mo naman eh.`;
  }
}

// Oscillators for the power/spin ritual (deterministic per tick).
export function powerAt(elapsedMs: number): number {
  return Math.abs(Math.sin(elapsedMs / 700));
}
export function spinAt(elapsedMs: number): number {
  return Math.sin(elapsedMs / 620) * 2 - 1; // −1..1
}
