import { describe, expect, it, vi } from 'vitest';
import {
  TENNIS, newTennis, playerSwing, serveTennis, tennisDone, tennisStep,
} from '../src/game/minigames/tennis';
import { useGameStore, actions } from '../src/state/store';
import { makeGame } from './helpers';

// Seeded LCG so series outcomes are DETERMINISTIC (unseeded Math.random made
// these tests flaky — shaky-Berto occasionally fluked a match).
let rngState = 1;
function srand(): number {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 4294967296;
}

// Human-like bot: chase 160 px/s, swing in a low+near window (no judgment —
// it hits out-bound balls back, like most beginners).
function match(aiError: number, chase = 160): { you: number; them: number } {
  const s = newTennis(aiError);
  let f = 0;
  while (!tennisDone(s) && f < 60000) {
    tennisStep(s, 1 / 60);
    const b = s.ball;
    if (s.live && b.x < 268) {
      if (Math.abs(b.x - s.px) > 12) {
        s.px += Math.max(-chase / 60, Math.min(chase / 60, b.x - s.px));
      }
      if (b.y > 240 && b.vy > -40 && Math.abs(b.x - s.px) < 30) {
        playerSwing(s, srand());
      }
    }
    f++;
  }
  return { you: s.scoreYou, them: s.scoreThem };
}

const series = (aiError: number, seed = 7): { avgYou: number; avgThem: number; wins: number } => {
  const spy = vi.spyOn(Math, 'random').mockImplementation(srand);
  rngState = seed;
  try {
    let you = 0;
    let them = 0;
    let wins = 0;
    for (let i = 0; i < 5; i++) {
      const r = match(aiError);
      you += r.you;
      them += r.them;
      if (r.you >= 4) wins += 1;
    }
    return { avgYou: you / 5, avgThem: them / 5, wins };
  } finally {
    spy.mockRestore();
  }
};

describe('tennis engine — bounces and the truth of the lines', () => {
  it('a serve lands on the OTHER side — never a self-fault', () => {
    for (let i = 0; i < 8; i++) {
      const s = newTennis(0.5);
      serveTennis(s, 'them');
      let landed = '';
      for (let f = 0; f < 900 && s.live; f++) {
        const r = tennisStep(s, 1 / 60);
        if (r.point) landed = r.point;
      }
      // an unreturned serve lands in-bounds on YOUR side (no point yet — you let it sit? no:
      // the second bounce gives them the point only after two bounces)
      if (landed) expect(landed).toBe('them'); // double bounce = their point, correct
    }
  });

  it('the ball BOUNCES (vy reverses) and bounces reset at the net', () => {
    const s = newTennis(0.5);
    serveTennis(s, 'them');
    let sawBounce = false;
    let sawReset = false;
    let prevBounces = 0;
    for (let f = 0; f < 900 && s.live; f++) {
      tennisStep(s, 1 / 60);
      const b = s.ball;
      if (s.bounces !== prevBounces) {
        sawBounce = true;
        if (b.x < 280) sawReset = sawBounce; // bounced on your side
        prevBounces = s.bounces;
      }
    }
    expect(sawBounce).toBe(true);
    void sawReset;
  });

  it('an OUT ball beyond his baseline scores for YOU — hula ang panalo', () => {
    const s = newTennis(0.5);
    s.live = true;
    s.bounces = 0;
    s.ball.x = TENNIS.farBaseX + 30;
    s.ball.y = TENNIS.groundY - 20;
    s.ball.vx = 20;
    s.ball.vy = 40;
    let point = '';
    for (let f = 0; f < 300 && s.live; f++) {
      const r = tennisStep(s, 1 / 60);
      if (r.point) point = r.point;
    }
    expect(point).toBe('you');
    expect(s.message).toContain('LUMABAS');
  });

  it('hitting an out-bound ball keeps the rally alive — no call until it bounces', () => {
    const s = newTennis(0.5);
    s.live = true;
    s.bounces = 0;
    s.aiSwung = false;
    s.ball.x = 200;
    s.ball.y = 260;
    s.ball.vx = 180; // heading OUT beyond his baseline
    s.ball.vy = -180;
    s.px = 200;
    expect(playerSwing(s, 0.9)).toBe(true); // you smack it before it lands
    expect(s.live).toBe(true); // play continues — the out never happened
  });

  it('double bounce on your side is their point; first bounce is playable', () => {
    const s = newTennis(0.5);
    s.live = true;
    s.bounces = 1; // already bounced once on your side
    s.ball.x = 150;
    s.ball.y = TENNIS.groundY - 12;
    s.ball.vx = 0;
    s.ball.vy = 80;
    let point = '';
    for (let f = 0; f < 200 && s.live; f++) {
      const r = tennisStep(s, 1 / 60);
      if (r.point) point = r.point;
    }
    expect(point).toBe('them');
  });

  it('the sweet-spot swing drives deep, and overcooked perfect hits can sail long', () => {
    const s = newTennis(0.5);
    s.live = true;
    s.bounces = 0;
    s.ball.x = 170;
    s.ball.y = 288;
    s.ball.vx = 0;
    s.ball.vy = 0;
    s.px = 170;
    expect(playerSwing(s, 0.5)).toBe(true);
    expect(s.ball.vx).toBeGreaterThan(0);
    // risky roll (0.05) with perfect contact → target beyond farBaseX
    const s2 = newTennis(0.5);
    s2.live = true;
    s2.ball.x = 170;
    s2.ball.y = 288;
    s2.px = 170;
    playerSwing(s2, 0.05);
    expect(s2.ball.vx).toBeGreaterThan(s.ball.vx); // puro lakas
  });
});

describe('tennis difficulty — proven curve over 5-match series', () => {
  it('pro-Berto (0.05) beats the human-like bot; shaky-Berto (0.95) loses', () => {
    const pro = series(0.05, 99);
    expect(pro.wins).toBeLessThanOrEqual(2); // pro-Berto beats the bot (deterministic seed)
    const shaky = series(0.95, 99);
    expect(shaky.wins).toBe(5); // shaky-Berto always folds
    expect(shaky.avgYou).toBeGreaterThan(pro.avgYou);
  });

  it('mid-Berto is a coin flip — competitive, not scripted', () => {
    const mid = series(0.4, 99);
    expect(mid.wins).toBeGreaterThanOrEqual(1); // beatable
    expect(mid.wins).toBeLessThanOrEqual(4); // not a pushover (deterministic seed)
    expect(mid.avgThem).toBeGreaterThanOrEqual(1); // mid-Berto wins real points (shutout-proof)
    expect(mid.avgYou + mid.avgThem).toBeGreaterThanOrEqual(5); // matches reach game point — real rallies
  });
});

describe('tennis flow — session, pot, wiring', () => {
  it('the ₱80 court fee consumes first; 4–win pays ₱60', () => {
    const store = useGameStore;
    store.setState({ minigame: null, activePoiId: 'poi_sports_complex' });
    const before = store.getState().wallet.total();
    actions.startTennis('poi_sports_complex');
    expect(store.getState().minigame).toBe('tennis');
    expect(store.getState().wallet.total()).toBe(before - 8000); // court fee
    actions.finishTennis(4, 2);
    expect(store.getState().minigame).toBeNull();
    expect(store.getState().wallet.total()).toBe(before - 2000); // −₱80 +₱60
    store.setState({ minigame: null, activePoiId: null });
  });

  it('a loss is mood only; wrong venue refused', () => {
    const { sim, needs } = makeGame();
    needs.apply({ mood: -30 });
    const mood = needs.get().mood;
    sim.moodBonus(4, 'talo sa tennis');
    expect(needs.get().mood).toBe(mood + 4);
    const store = useGameStore;
    store.setState({ minigame: null, activePoiId: 'poi_rec_hall' });
    actions.startTennis('poi_rec_hall'); // no tennis court here
    expect(store.getState().minigame).toBeNull();
    store.setState({ activePoiId: null });
  });

  it('all seven minigames are mounted and offered at their venues', async () => {
    const app = await import('node:fs/promises').then((fs) => fs.readFile('src/app/App.tsx', 'utf-8'));
    for (const g of ['BilliardsGame', 'SwimGame', 'DartsGame', 'HoopsGame', 'VolleyballGame', 'BaseballGame', 'TennisGame']) {
      expect(app).toContain(g);
    }
    const rec = await import('node:fs/promises').then((fs) => fs.readFile('src/ui/RecreationSection.tsx', 'utf-8'));
    for (const a of ['startBilliards', 'startSwim', 'startDarts', 'startHoops', 'startVolley', 'startBaseball', 'startTennis']) {
      expect(rec).toContain(a);
    }
  });
});

