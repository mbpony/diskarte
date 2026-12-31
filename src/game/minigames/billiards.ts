// 8-Ball pool engine (pure): physics step, pocket detection, and rules.
// The React canvas renders this; node tests can play frames without a DOM.
export interface Ball {
  id: number; // 0 = cue, 1–7 solids, 8 = black, 9–15 stripes
  x: number;
  y: number;
  vx: number;
  vy: number;
  potted: boolean;
}

export interface TableSpec {
  width: number;
  height: number;
  ballR: number;
  pocketR: number;
  pockets: { x: number; y: number }[];
}

export const TABLE: TableSpec = {
  width: 800,
  height: 480,
  ballR: 11,
  pocketR: 20,
  pockets: [
    { x: 24, y: 24 }, { x: 400, y: 18 }, { x: 776, y: 24 },
    { x: 24, y: 456 }, { x: 400, y: 462 }, { x: 776, y: 456 },
  ],
};

const FRICTION = 120; // px/s² — real felt drag: a full-power shot settles in ~4s
const STOP_EPS = 3.5;
const RESTITUTION = 0.94;

// Standard rack: apex ball on the foot spot, 8 in the middle of the third row.
export function createTable(): Ball[] {
  const balls: Ball[] = [{ id: 0, x: 170, y: 240, vx: 0, vy: 0, potted: false }];
  const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
  const footX = 560;
  const gap = TABLE.ballR * 2 + 0.6;
  let i = 0;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col <= row; col++) {
      const id = order[i++];
      balls.push({
        id: id!,
        x: footX + row * gap * 0.87,
        y: 240 - (row * gap) / 2 + col * gap,
        vx: 0, vy: 0, potted: false,
      });
    }
  }
  return balls;
}

// One physics tick. Returns the ids potted during THIS tick.
export function step(balls: Ball[], dt: number): number[] {
  const potted: number[] = [];
  for (const b of balls) {
    if (b.potted) continue;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 0) {
      const drop = FRICTION * dt;
      const ns = Math.max(0, sp - drop);
      const k = ns / sp;
      b.vx *= k;
      b.vy *= k;
      if (ns < STOP_EPS) { b.vx = 0; b.vy = 0; }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    // Cushions.
    const r = TABLE.ballR;
    if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx) * RESTITUTION; }
    if (b.x > TABLE.width - r) { b.x = TABLE.width - r; b.vx = -Math.abs(b.vx) * RESTITUTION; }
    if (b.y < r) { b.y = r; b.vy = Math.abs(b.vy) * RESTITUTION; }
    if (b.y > TABLE.height - r) { b.y = TABLE.height - r; b.vy = -Math.abs(b.vy) * RESTITUTION; }
    // Pockets.
    for (const p of TABLE.pockets) {
      if (Math.hypot(b.x - p.x, b.y - p.y) < TABLE.pocketR) {
        b.potted = true;
        b.vx = 0;
        b.vy = 0;
        potted.push(b.id);
        break;
      }
    }
  }
  // Ball–ball (equal mass, elastic along the contact normal).
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i]!;
    if (a.potted) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j]!;
      if (b.potted) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = TABLE.ballR * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d;
      const ny = dy / d;
      // separate overlap
      const overlap = (min - d) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      // impulse
      const va = a.vx * nx + a.vy * ny;
      const vb = b.vx * nx + b.vy * ny;
      if (va - vb <= 0) continue;
      const da = (va - vb) * RESTITUTION;
      a.vx -= da * nx;
      a.vy -= da * ny;
      b.vx += da * nx;
      b.vy += da * ny;
    }
  }
  return potted;
}

export const anyMoving = (balls: Ball[]): boolean =>
  balls.some((b) => !b.potted && (b.vx !== 0 || b.vy !== 0));

export const isScratch = (balls: Ball[]): boolean => balls[0]!.potted;

// --- rules -----------------------------------------------------------------

export type Group = 'solids' | 'stripes' | null;
export const groupOf = (id: number): Exclude<Group, null> =>
  id === 8 ? 'eight' as never : id < 8 ? 'solids' : 'stripes';

export interface ShotOutcome {
  potted: number[];
  scratch: boolean;
  eightPotted: boolean;
  groupsAssigned: boolean; // set after the shot when they were open before
  playerGroup: Group;
  opponentGroup: Group;
  turnKept: boolean;
  gameover: 'player' | 'opponent' | null;
  reason: string;
}

// Apply the rules to one completed shot. `shooter` is 'player' | 'opponent';
// groups are named from the PLAYER's perspective ('player'/'opponent' groups
// internally, exposed as the shooter's perspective in reason strings).
export function applyShot(
  balls: Ball[],
  shooter: 'player' | 'opponent',
  shooterGroup: Group,
  potted: number[],
): ShotOutcome {
  const scratch = balls[0]!.potted;
  const eightPotted = potted.includes(8);
  let group = shooterGroup;
  let other: Exclude<Group, null> | null = shooterGroup === 'solids' ? 'stripes' : shooterGroup === 'stripes' ? 'solids' : null;

  // Open table: first potted object ball assigns groups.
  if (!group && potted.length > 0) {
    const first = potted.find((id) => id !== 8 && id !== 0);
    if (first !== undefined) {
      group = first < 8 ? 'solids' : 'stripes';
      other = group === 'solids' ? 'stripes' : 'solids';
    }
  }

  const remaining = (g: Exclude<Group, null>): number =>
    balls.filter((b) => !b.potted && b.id !== 0 && b.id !== 8 && groupOf(b.id) === g).length;

  const out: ShotOutcome = {
    potted, scratch, eightPotted,
    groupsAssigned: group !== null,
    playerGroup: group,
    opponentGroup: other,
    turnKept: false,
    gameover: null,
    reason: '',
  };

  if (eightPotted) {
    const cleared = group !== null && remaining(group) === 0;
    if (cleared && !scratch) {
      out.gameover = shooter;
      out.reason = '8-ball down — panalo!';
    } else {
      out.gameover = shooter === 'player' ? 'opponent' : 'player';
      out.reason = scratch ? '8-ball with a scratch — talo iyon.' : '8-ball too early — talo iyon.';
    }
    return out;
  }

  if (scratch) {
    // Cue ball back on the head spot; turn passes.
    balls[0]!.potted = false;
    balls[0]!.x = 170;
    balls[0]!.y = 240;
    balls[0]!.vx = 0;
    balls[0]!.vy = 0;
    out.reason = 'Scratch — pasok ang puti. Turn ng kalaban.';
    return out;
  }

  const ownPotted = group !== null && potted.some((id) => id !== 0 && id !== 8 && groupOf(id) === group);
  out.turnKept = ownPotted;
  out.reason = ownPotted ? 'Maganda — tuloy pa rin ang turn.' : 'Wala — turn ng kalaban.';
  return out;
}

// --- Berto's brain ----------------------------------------------------------

export interface Aim { angle: number; power: number; targetId: number; pocket: { x: number; y: number } }

// Ghost-ball aiming at the easiest pocket, with a skill-error angle wobble.
export function bertoAim(balls: Ball[], bertoGroup: Group, error: number, roll: number): Aim | null {
  const cue = balls[0]!;
  if (cue.potted) return null;
  const legal = balls.filter((b) => !b.potted && b.id !== 0 && (bertoGroup === null ? b.id !== 8 : (b.id === 8 ? remainingFor(balls, bertoGroup) === 0 : groupOf(b.id) === bertoGroup)));
  if (legal.length === 0 && bertoGroup !== null) {
    // group cleared: shoot the 8
    const eight = balls.find((b) => b.id === 8 && !b.potted);
    if (eight) legal.push(eight);
  }
  if (legal.length === 0) return null;
  let best: Aim | null = null;
  let bestScore = Infinity;
  for (const target of legal) {
    for (const pocket of TABLE.pockets) {
      const pd = Math.hypot(pocket.x - target.x, pocket.y - target.y);
      const ghost = {
        x: target.x - ((pocket.x - target.x) / pd) * TABLE.ballR * 2,
        y: target.y - ((pocket.y - target.y) / pd) * TABLE.ballR * 2,
      };
      const cd = Math.hypot(ghost.x - cue.x, ghost.y - cue.y);
      const score = cd + pd * 0.6;
      if (score < bestScore) {
        bestScore = score;
        const angle = Math.atan2(ghost.y - cue.y, ghost.x - cue.x) + (roll - 0.5) * 2 * error;
        best = { angle, power: Math.min(520, 240 + score * 0.55), targetId: target.id, pocket };
      }
    }
  }
  return best;
}

function remainingFor(balls: Ball[], g: Exclude<Group, null>): number {
  return balls.filter((b) => !b.potted && b.id !== 0 && b.id !== 8 && groupOf(b.id) === g).length;
}

// Shoot the cue ball along an angle with a power (px/s).
export function shoot(balls: Ball[], angle: number, power: number): void {
  const cue = balls[0]!;
  if (cue.potted) return;
  cue.vx = Math.cos(angle) * power;
  cue.vy = Math.sin(angle) * power;
}
