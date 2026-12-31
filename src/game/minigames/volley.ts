// Volleyball rally engine (pure): side-view court, real gravity, a net that
// kills steep balls, an AI receiver with bounded error. First to 5 points.
export const VOLLEY = {
  width: 520,
  height: 360,
  groundY: 320,
  netX: 260,
  netTopY: 230, // net sits ~2 bumper-radius above the floor — arcs can clear it
  ballR: 9,
  bumpR: 42,
  gravity: 620,
  playerX: 170, // your bumper's home — mid-court
  aiX: 400,
  winScore: 5,
} as const;

export interface VolleyState {
  ball: { x: number; y: number; vx: number; vy: number };
  px: number; // your bumper x (pointer-driven)
  ox: number; // AI receiver x
  scoreYou: number;
  scoreThem: number;
  serving: 'you' | 'them';
  live: boolean; // ball in play
  aiBumped: boolean; // AI bumped this incoming ball already
  aiError: number; // set per rally from a roll — AI imperfection
  message: string;
}

export function newVolley(aiError = 0.5): VolleyState {
  return {
    ball: { x: VOLLEY.aiX, y: 240, vx: 0, vy: 0 },
    px: VOLLEY.playerX,
    ox: VOLLEY.aiX,
    scoreYou: 0,
    scoreThem: 0,
    serving: 'them',
    live: false,
    aiBumped: false,
    aiError,
    message: 'Handa na? Serve ni Berto…',
  };
}

export const volleyDone = (s: VolleyState): boolean =>
  s.scoreYou >= VOLLEY.winScore || s.scoreThem >= VOLLEY.winScore;

// Launch a serve/return that clears the net from x → the other side.
export function serveBall(s: VolleyState, from: 'you' | 'them'): void {
  if (from === 'them') {
    s.ball.x = VOLLEY.aiX;
    s.ball.y = 238;
    s.ball.vx = -180 - (1 - s.aiError) * 40; // better Berto serves flatter
    s.ball.vy = -260; // floater that clears the net tape
  } else {
    s.ball.x = VOLLEY.playerX;
    s.ball.y = 238;
    s.ball.vx = 180;
    s.ball.vy = -260;
  }
  s.live = true;
  s.aiBumped = false;
}

// Your bump: only when the ball is near and on your side.
export function playerBump(s: VolleyState): boolean {
  if (!s.live) return false;
  const d = Math.hypot(s.ball.x - s.px, s.ball.y - 296);
  if (d > VOLLEY.bumpR || s.ball.x > VOLLEY.netX - 10) return false;
  s.ball.vy = -470;
  s.ball.vx = Math.max(90, Math.min(270, (VOLLEY.netX + 90 - s.ball.x) * 1.4));
  s.live = true;
  return true;
}

export interface VolleyStepResult { point: 'you' | 'them' | null }

// One physics tick. AI movement + auto-bump included.
export function volleyStep(s: VolleyState, dt: number): VolleyStepResult {
  if (volleyDone(s)) return { point: null };

  // Serve when idle.
  if (!s.live) {
    serveBall(s, s.serving);
    return { point: null };
  }

  const b = s.ball;
  b.vy += VOLLEY.gravity * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;

  // Net: steep balls into the net fabric die and drop on the hitter's side.
  if (Math.abs(b.x - VOLLEY.netX) < 8 && b.y > VOLLEY.netTopY) {
    b.x = VOLLEY.netX + (b.vx > 0 ? 9 : -9);
    b.vx = -b.vx * 0.25;
    b.vy = Math.min(b.vy, 60);
  }

  // AI receiver chases the ball's x on his side.
  if (b.x > VOLLEY.netX + 10) {
    const target = b.x + b.vx * 0.18; // crude interception lead
    const dx = target - s.ox;
    const step = Math.max(-170 * dt, Math.min(170 * dt, dx));
    s.ox += step;
    // Auto-bump when the ball is close and descending.
    const d = Math.hypot(b.x - s.ox, b.y - 296);
    if (!s.aiBumped && d < VOLLEY.bumpR && b.vy > -40) {
      s.aiBumped = true;
      b.vy = -430;
      // aim scatters WITH error but stays in-bounds — wild ≠ unplayable
      const aim = Math.max(40, Math.min(240, VOLLEY.playerX + 30 + (s.aiError - 0.5) * 120));
      b.vx = Math.max(-270, Math.min(-90, (aim - b.x) * 1.3));
    }
  }

  // Ground = a point for the other side.
  if (b.y >= VOLLEY.groundY - VOLLEY.ballR) {
    s.live = false;
    const landedYourSide = b.x < VOLLEY.netX;
    if (landedYourSide) {
      s.scoreThem += 1;
      s.serving = 'you';
      s.message = 'Tumama sa sahig sa inyo — punto ni Berto.';
    } else {
      s.scoreYou += 1;
      s.serving = 'them';
      s.message = 'Hindi umabot si Berto — punto mo!';
    }
    return { point: landedYourSide ? 'them' : 'you' };
  }
  return { point: null };
}
