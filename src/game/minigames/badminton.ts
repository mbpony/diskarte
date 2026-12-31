// Badminton engine (pure): shuttlecock drag physics + the smash/lift choice.
// Tap high = SMASH (fast, risky); tap low = LIFT (safe, high arc). First to 5.
export const BAD = {
  width: 520,
  height: 360,
  groundY: 322,
  netX: 260,
  netTopY: 210,
  shuttleR: 7,
  drag: 2.6, // per-second velocity fraction lost — the cork drops FAST
  gravity: 700,
  reachR: 44,
  farBaseX: 508,
  nearBaseX: 52,
  playerX: 150,
  aiX: 400,
  winScore: 5,
} as const;

export interface BadState {
  sh: { x: number; y: number; vx: number; vy: number };
  px: number;
  ox: number;
  scoreYou: number;
  scoreThem: number;
  serving: 'you' | 'them';
  live: boolean;
  aiHit: boolean;
  lastHit: 'you' | 'them';
  aiError: number;
  message: string;
}

export function newBadminton(aiError = 0.5): BadState {
  return {
    sh: { x: BAD.aiX, y: 230, vx: 0, vy: 0 },
    px: BAD.playerX,
    ox: BAD.aiX,
    scoreYou: 0,
    scoreThem: 0,
    serving: 'them',
    live: false,
    aiHit: false,
    lastHit: 'them',
    aiError,
    message: 'Shuttlecock muna — serve ni Berto!',
  };
}

export const badDone = (s: BadState): boolean =>
  s.scoreYou >= BAD.winScore || s.scoreThem >= BAD.winScore;

function flightTo(sh: { x: number; y: number; vx: number; vy: number }, tx: number, vy: number, drag: number): void {
  // Solve vx so the shuttle lands near tx accounting for exponential drag.
  const T = (-vy + Math.sqrt(vy * vy + 2 * BAD.gravity * (BAD.groundY - sh.y))) / BAD.gravity;
  sh.vy = vy;
  sh.vx = ((tx - sh.x) * drag) / (1 - Math.exp(-drag * T)); // exact integral of exp drag
}

export function serveBad(s: BadState, from: 'you' | 'them'): void {
  if (from === 'them') {
    s.sh.x = BAD.aiX;
    s.sh.y = 226;
    flightTo(s.sh, 110 + Math.random() * 130, -520, BAD.drag);
  } else {
    s.sh.x = BAD.playerX;
    s.sh.y = 226;
    flightTo(s.sh, 340 + Math.random() * 110, -520, BAD.drag);
  }
  s.live = true;
  s.aiHit = false;
  s.lastHit = from;
}

export interface BadSwing { smashed: boolean }

// Your swing: high contact = SMASH (fast flat bomb, small net-fault chance),
// low contact = LIFT (safe lofty arc).
export function badSwing(s: BadState, roll: number): BadSwing | null {
  if (!s.live) return null;
  const d = Math.hypot(s.sh.x - s.px, s.sh.y - 290);
  if (d > BAD.reachR || s.sh.x > BAD.netX - 8) return null;
  const high = s.sh.y < 282; // contact above chest height = SMASH; wait for the drop = LIFT
  if (high) {
    // SMASH
    if (roll < 0.14) {
      // net fault — the cork clips the tape
      s.sh.vx = 60;
      s.sh.vy = 120;
      s.message = 'Smash sa net! Delikado ang masyadong lakas.';
      return { smashed: true };
    }
    s.sh.vy = 150; // downward!
    s.sh.vx = Math.max(200, Math.min(300, (BAD.aiX - s.px) * 1.7));
    s.message = 'SMASH!!';
  } else {
    // LIFT
    const target = roll < 0.12 ? BAD.farBaseX + 20 : 330 + Math.random() * 90;
    flightTo(s.sh, target, -560, BAD.drag);
    s.message = 'Lift — mataas at safe.';
  }
  s.aiHit = false;
  s.lastHit = 'you';
  return { smashed: high };
}

export interface BadStepResult { point: 'you' | 'them' | null }

export function badStep(s: BadState, dt: number): BadStepResult {
  if (badDone(s)) return { point: null };
  if (!s.live) {
    serveBad(s, s.serving);
    return { point: null };
  }
  const c = s.sh;
  c.vy += BAD.gravity * dt;
  const dragK = Math.exp(-BAD.drag * dt);
  c.vx *= dragK;
  c.x += c.vx * dt;
  c.y += c.vy * dt;

  // Net kill.
  if (Math.abs(c.x - BAD.netX) < 7 && c.y > BAD.netTopY) {
    c.x = BAD.netX + (c.vx > 0 ? 8 : -8);
    c.vx = -c.vx * 0.2;
    c.vy = Math.min(c.vy, 40);
  }

  // Berto covers and answers — smash returns are a gamble for him.
  if (c.x > BAD.netX + 10) {
    const lead = c.x + c.vx * 0.2;
    s.ox += Math.max(-180 * dt, Math.min(180 * dt, lead - s.ox));
    const d = Math.hypot(c.x - s.ox, c.y - 292);
    if (!s.aiHit && d < BAD.reachR && c.vy > -160) {
      s.aiHit = true;
      if (c.vy > 260 && Math.random() < 0.2 + s.aiError * 0.35) {
        // failed smash return — Berto whiffs at the cork (pros dig it out, casuals eat it)
        s.message = 'Nasagasaan si Berto sa lakas ng smash!';
        s.lastHit = 'them'; // grazed the cork on the way down
      } else if (c.y < 280 && Math.random() > 0.35 + s.aiError * 0.45) {
        // Berto attacks too — his own smash back at you
        const out = Math.random() < s.aiError * 0.5;
        if (out) {
          flightTo(c, BAD.nearBaseX - 26, 150, BAD.drag);
        } else {
          flightTo(c, Math.max(60, Math.min(240, s.px + (Math.random() * 60 - 30))), 150, BAD.drag);
        }
        s.lastHit = 'them';
        s.message = out ? 'Smash ni Berto, lumabas!' : 'SMASH ni Berto — depensa!';
      } else {
        const out = Math.random() < s.aiError * 0.5;
        if (out) {
          flightTo(c, BAD.farBaseX + 26, -500, BAD.drag);
        } else {
          flightTo(c, 70 + Math.random() * 150, -460, BAD.drag);
        }
        s.lastHit = 'them';
        s.message = out ? 'Si Berto, lumalabas ang hit — hayaan mo!' : 'Berto returns…';
      }
    }
  }

  if (c.y >= BAD.groundY - BAD.shuttleR) {
    s.live = false;
    const yourSide = c.x < BAD.netX;
    const inBounds = yourSide ? c.x >= BAD.nearBaseX : c.x <= BAD.farBaseX;
    let point: 'you' | 'them';
    if (inBounds) {
      point = yourSide ? 'them' : 'you'; // it dropped IN — that side failed to return
    } else {
      point = s.lastHit === 'you' ? 'them' : 'you'; // sailed out — last hitter pays
    }
    if (point === 'you') {
      s.scoreYou += 1;
      s.serving = 'them';
      s.message = inBounds ? 'Hindi umabot si Berto — punto mo!' : 'Lumabas si Berto — punto mo!';
    } else {
      s.scoreThem += 1;
      s.serving = 'you';
      s.message = inBounds ? 'Lumapag sa inyo — punto ni Berto.' : 'Lumabas ang hit mo — punto ni Berto.';
    }
    return { point };
  }
  return { point: null };
}
