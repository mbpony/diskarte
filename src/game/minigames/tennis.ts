// Tennis engine (pure): bounce physics + IN/OUT calls — the real tennis skill
// is judgment: let a ball that's sailing long bounce, or smack it back.
export const TENNIS = {
  width: 560,
  height: 360,
  groundY: 316,
  netX: 280,
  netTopY: 226,
  ballR: 8,
  gravity: 640,
  bounceKeep: 0.56,
  reachR: 42,
  farBaseX: 516, // beyond = OUT long (his side)
  nearBaseX: 44, // before = OUT long (your side)
  playerX: 170,
  aiX: 420,
  winScore: 4,
} as const;

export interface TennisState {
  ball: { x: number; y: number; vx: number; vy: number };
  px: number; // your racket x (pointer)
  ox: number; // Berto's x
  scoreYou: number;
  scoreThem: number;
  serving: 'you' | 'them';
  live: boolean;
  bounces: number; // since last net crossing
  aiSwung: boolean; // AI swung at this incoming ball already
  aiError: number; // per-match skill: higher = shakier (can hit OUT)
  message: string;
}

export function newTennis(aiError = 0.5): TennisState {
  return {
    ball: { x: TENNIS.aiX, y: 220, vx: 0, vy: 0 },
    px: TENNIS.playerX,
    ox: TENNIS.aiX,
    scoreYou: 0,
    scoreThem: 0,
    serving: 'them',
    live: false,
    bounces: 0,
    aiSwung: false,
    aiError,
    message: 'Tennis sa Ilog Court — serve ni Berto!',
  };
}

export const tennisDone = (s: TennisState): boolean =>
  s.scoreYou >= TENNIS.winScore || s.scoreThem >= TENNIS.winScore;

// Launch the ball so it LANDS at tx (solve vx from flight time to ground).
function launchToward(
  ball: { x: number; y: number; vx: number; vy: number },
  tx: number,
  apexVy: number,
): void {
  const g = TENNIS.gravity;
  const dy = TENNIS.groundY - ball.y;
  const T = (-apexVy + Math.sqrt(apexVy * apexVy + 2 * g * dy)) / g;
  ball.vy = apexVy;
  ball.vx = (tx - ball.x) / T;
}

export function serveTennis(s: TennisState, from: 'you' | 'them'): void {
  // A serve must land on the OTHER side — target the opponent's court.
  if (from === 'them') {
    s.ball.x = TENNIS.aiX;
    s.ball.y = 218;
    launchToward(s.ball, 90 + Math.random() * 150, -340);
  } else {
    s.ball.x = TENNIS.playerX;
    s.ball.y = 218;
    launchToward(s.ball, 340 + Math.random() * 120, -340);
  }
  s.live = true;
  s.bounces = 0;
  s.aiSwung = false;
}

// Your swing: reachable if the ball is close, on your side, bounced ≤ once.
export function playerSwing(s: TennisState, roll: number): boolean {
  if (!s.live) return false;
  const d = Math.hypot(s.ball.x - s.px, s.ball.y - 288);
  if (d > TENNIS.reachR || s.ball.x > TENNIS.netX - 8) return false;
  const quality = Math.max(0, 1 - d / TENNIS.reachR);
  // clean contact drives deep; an overcooked perfect hit risks sailing long
  const target = roll < 0.18 && quality > 0.85
    ? 540 + roll * 60 // puro lakas — lumalagpas!
    : 350 + quality * 130;
  launchToward(s.ball, target, -500);
  s.bounces = 0;
  s.aiSwung = false;
  return true;
}

export interface TennisStepResult { point: 'you' | 'them' | null }

export function tennisStep(s: TennisState, dt: number): TennisStepResult {
  if (tennisDone(s)) return { point: null };

  if (!s.live) {
    serveTennis(s, s.serving);
    return { point: null };
  }

  const b = s.ball;
  b.vy += TENNIS.gravity * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;

  // Net kill.
  if (Math.abs(b.x - TENNIS.netX) < 8 && b.y > TENNIS.netTopY) {
    b.x = TENNIS.netX + (b.vx > 0 ? 9 : -9);
    b.vx = -b.vx * 0.25;
    b.vy = Math.min(b.vy, 60);
  }

  // Berto chases on his side and swings (racket reach, after ≤ one bounce).
  if (b.x > TENNIS.netX + 10) {
    const lead = b.x + b.vx * 0.16;
    s.ox += Math.max(-175 * dt, Math.min(175 * dt, lead - s.ox));
    const d = Math.hypot(b.x - s.ox, b.y - 288);
    if (!s.aiSwung && s.bounces <= 1 && d < TENNIS.reachR && b.vy > -60) {
      s.aiSwung = true;
      // Wrong-footing: aim the corner FARTHEST from where you're standing.
      // Shakier Berto also aims OUT more often — let it bounce, hija!
      const out = Math.random() < s.aiError * 0.55;
      const target = out
        ? TENNIS.farBaseX + 24 + Math.random() * 30
        : s.px < 160 ? 244 + Math.random() * 20 : 70 + Math.random() * 30;
      launchToward(b, target, out ? -460 : -420); // flat pace on in-bounds shots
      s.bounces = 0;
    }
  }

  // Ground: bounce, then IN/OUT calls and double-bounce points.
  if (b.y >= TENNIS.groundY - TENNIS.ballR) {
    b.y = TENNIS.groundY - TENNIS.ballR;
    b.vy = -b.vy * TENNIS.bounceKeep;
    b.vx *= 0.9;
    s.bounces += 1;
    const yourSide = b.x < TENNIS.netX;

    if (yourSide && b.x < TENNIS.nearBaseX) {
      // OUT long on your side — their point.
      s.scoreThem += 1;
      s.serving = 'you';
      s.live = false;
      s.message = 'Sarili mong baseline — lumabas. Punto ni Berto.';
      return { point: 'them' };
    }
    if (!yourSide && b.x > TENNIS.farBaseX) {
      // OUT long on his side — YOUR point. Ang hula, ang panalo!
      s.scoreYou += 1;
      s.serving = 'them';
      s.live = false;
      s.message = 'LUMABAS! Hindi mo tinamaan — punto mo. 🎾';
      return { point: 'you' };
    }
    if (s.bounces >= 2) {
      if (yourSide) {
        s.scoreThem += 1;
        s.serving = 'you';
        s.message = 'Dalawang bounce sa inyo — punto ni Berto.';
      } else {
        s.scoreYou += 1;
        s.serving = 'them';
        s.message = 'Hindi na umabot si Berto — punto mo!';
      }
      s.live = false;
      return { point: yourSide ? 'them' : 'you' };
    }
  }
  return { point: null };
}
