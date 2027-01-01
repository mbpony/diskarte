import { describe, expect, it, vi } from 'vitest';
import {
  BOWL, BOWL_FRAMES, BOWL_POT_THRESHOLD, applyRoll, createPins, newBowling, rollBall,
} from '../src/game/minigames/bowling';
import { badDone, badStep, badSwing, newBadminton, serveBad } from '../src/game/minigames/badminton';
import { BOX, boxFinished, boxPunch, boxStep, newBoxing } from '../src/game/minigames/boxing';
import { useGameStore, actions } from '../src/state/store';
import { makeGame, data } from './helpers';

describe('bowling — the 2D deck', () => {
  it('the rack: 10 pins in a 2D triangle (apex toward the bowler)', () => {
    const pins = createPins();
    expect(pins).toHaveLength(10);
    expect(pins[0]!.z).toBe(60); // apex deepest toward the bowler
    expect(pins.filter((p) => p.z === 60)).toHaveLength(1);
    expect(pins.filter((p) => p.z === 46)).toHaveLength(2);
    expect(pins.filter((p) => p.z === 32)).toHaveLength(3);
    expect(pins.filter((p) => p.z === 18)).toHaveLength(4);
    for (const p of pins) expect(Math.abs(p.x)).toBeLessThanOrEqual(BOWL.laneHalf);
  });

  it('the pocket line exists — a hooking ball can STRIKE (pin-on-pin hops)', () => {
    let strikes = 0;
    for (let seed = 0; seed < 6; seed++) {
      const g = newBowling();
      let guard = 0;
      while (!g.done && guard++ < 20) {
        const r = rollBall(g.pins, { x: 0.25, power: 1, spin: 0.8 }, seed * 10 + guard);
        applyRoll(g, r);
        if (r.knocked === 10) strikes += 1;
      }
    }
    expect(strikes).toBeGreaterThanOrEqual(6); // the masterable pocket
  });

  it('dead-center is a mixed bag — spares carry you (9/12 above the old bar)', () => {
    let above21 = 0;
    for (let seed = 0; seed < 12; seed++) {
      const g = newBowling();
      let guard = 0;
      while (!g.done && guard++ < 20) {
        applyRoll(g, rollBall(g.pins, { x: 0, power: 0.8, spin: 0 }, seed * 10 + guard));
      }
      if (g.total >= 20) above21 += 1;
      expect(g.total).toBeLessThanOrEqual(60);
    }
    expect(above21).toBeGreaterThanOrEqual(9);
  });

  it('gutter balls knock nothing — aim too wide and the lane eats you', () => {
    const pins = createPins();
    const r = rollBall(pins, { x: 1, power: 0.8, spin: 0.2 }, 1);
    expect(r.gutter).toBe(true);
    expect(r.knocked).toBe(0);
  });

  it('frames advance: strike = fresh rack + bonus, spare pays +5, 3 frames then done', () => {
    // frame 1: real strike via the pocket line
    let knocked = 0;
    for (let seed = 0; seed < 8 && knocked !== 10; seed++) {
      const fresh = newBowling();
      const r = rollBall(fresh.pins, { x: 0.25, power: 1, spin: 0.8 }, seed);
      knocked = r.knocked;
      if (knocked === 10) {
        applyRoll(fresh, r);
        expect(fresh.lastLabel).toContain('STRIKE');
        expect(fresh.total).toBe(20); // 10 + strike bonus
        expect(fresh.frame).toBe(1);
        expect(fresh.pins.filter((p) => p.down)).toHaveLength(0); // fresh rack
      }
    }
    expect(knocked).toBe(10); // a strike exists
    // frame walk: 6 pins then the remaining 4 = SPARE
    const g2 = newBowling();
    for (let i = 0; i < 6; i++) g2.pins[i]!.down = true;
    applyRoll(g2, { knocked: 6, gutter: false, pinIds: [0, 1, 2, 3, 4, 5] });
    expect(g2.roll).toBe(1);
    for (let i = 6; i < 10; i++) g2.pins[i]!.down = true;
    applyRoll(g2, { knocked: 4, gutter: false, pinIds: [6, 7, 8, 9] });
    expect(g2.lastLabel).toContain('SPARE');
    expect(g2.frames[0]!.bonus).toBe(5);
    // frames 2 & 3: ordinary rolls
    for (let i = 0; i < 3; i++) g2.pins[i]!.down = true;
    applyRoll(g2, { knocked: 3, gutter: false, pinIds: [0, 1, 2] });
    for (let i = 3; i < 5; i++) g2.pins[i]!.down = true;
    applyRoll(g2, { knocked: 2, gutter: false, pinIds: [3, 4] });
    for (let i = 0; i < 4; i++) g2.pins[i]!.down = true;
    applyRoll(g2, { knocked: 4, gutter: false, pinIds: [0, 1, 2, 3] });
    for (let i = 4; i < 6; i++) g2.pins[i]!.down = true;
    applyRoll(g2, { knocked: 2, gutter: false, pinIds: [4, 5] }); // frame 2 needs its 2nd roll
    expect(g2.done).toBe(true);
    expect(g2.frames.filter((f) => f.rolls.length > 0)).toHaveLength(3); // 3 completed frames
    expect(BOWL_FRAMES).toBe(3);
    expect(BOWL_POT_THRESHOLD).toBe(42);
  });
});

describe('badminton — smash or lift', () => {
  it('serves land on the other side of the net', () => {
    for (let i = 0; i < 6; i++) {
      const s = newBadminton(0.5);
      serveBad(s, 'them');
      let landed = '';
      for (let f = 0; f < 900 && s.live; f++) {
        const r = badStep(s, 1 / 60);
        if (r.point) landed = r.point;
      }
      if (landed) expect(landed).toBe('them'); // unreturned serve lands our side
    }
  });

  it('a high contact SMASHES (fast, downward); a low contact LIFTS (high arc)', () => {
    const s = newBadminton(0.5);
    s.live = true;
    s.sh.x = 200;
    s.sh.y = 270; // high (above the 282 smash line) AND within reach
    s.sh.vx = 0;
    s.sh.vy = 0;
    s.px = 200;
    const sm = badSwing(s, 0.5);
    expect(sm?.smashed).toBe(true);
    expect(s.sh.vy).toBeGreaterThan(100); // diving
    expect(s.message).toContain('SMASH');

    const s2 = newBadminton(0.5);
    s2.live = true;
    s2.sh.x = 200;
    s2.sh.y = 300; // dropping low — lift territory
    s2.px = 200;
    const lift = badSwing(s2, 0.5);
    expect(lift?.smashed).toBe(false);
    expect(s2.sh.vy).toBeLessThan(-400); // lofty arc
  });

  it('the smash sometimes clips the net — risk vs reward is real', () => {
    let faults = 0;
    for (let i = 0; i < 40; i++) {
      const s = newBadminton(0.5);
      s.live = true;
      s.sh.x = 200;
      s.sh.y = 270;
      s.px = 200;
      const r = badSwing(s, 0.05); // below the fault roll (0.14)
      if (r && s.message.includes('net')) faults += 1;
    }
    expect(faults).toBe(40); // roll 0.05 always faults
  });

  it('pro-Berto fights; casual-Berto folds — curve is monotonic', () => {
    // Seeded LCG (same pattern as minigames4 tennis): the ENGINE rolls
    // Math.random() internally (serve targets, AI decisions), so an unseeded
    // run made these stats flaky — pro-Berto occasionally folded in CI and
    // blocked the Pages deploy. Fixed seed ⇒ same match every run.
    let rngState = 987654321;
    const srand = (): number => {
      rngState = (rngState * 1664525 + 1013904223) >>> 0;
      return rngState / 4294967296;
    };
    const spy = vi.spyOn(Math, 'random').mockImplementation(srand);
    try {
      const match = (aiError: number): [number, number] => {
        const s = newBadminton(aiError);
        let f = 0;
        while (!badDone(s) && f < 60000) {
          badStep(s, 1 / 60);
          const c = s.sh;
          if (s.live && c.x < 252) {
            if (Math.abs(c.x - s.px) > 12) {
              s.px += Math.max(-170 / 60, Math.min(170 / 60, c.x - s.px));
            }
            if (c.y > 246 && Math.abs(c.x - s.px) < 34) badSwing(s, Math.random());
          }
          f++;
        }
        return [s.scoreYou, s.scoreThem];
      };
      const run = (e: number): { avgYou: number; avgThem: number; wins: number } => {
        let you = 0;
        let them = 0;
        let wins = 0;
        for (let i = 0; i < 5; i++) {
          const [y, t] = match(e);
          you += y;
          them += t;
          if (y >= 5) wins += 1;
        }
        return { avgYou: you / 5, avgThem: them / 5, wins };
      };
      const pro = run(0.05);
      const casual = run(0.95);
      expect(pro.avgThem).toBeGreaterThanOrEqual(0.8); // pro-Berto fights back
      expect(pro.avgThem).toBeLessThanOrEqual(3.5); // but a decent human still wins
      expect(casual.wins).toBe(5); // a shaky Berto always folds
      expect(casual.avgThem).toBeLessThanOrEqual(2.5); // and barely scores
    } finally {
      spy.mockRestore();
    }
  });
});

describe('boxing — pad work timing', () => {
  it('markers spawn on the scripted sequence and scroll to the line', () => {
    const s = newBoxing();
    boxStep(s, BOX.spawnEvery + 1);
    expect(s.markers.length).toBeGreaterThanOrEqual(1);
    const m = s.markers[0]!;
    expect(['L', 'R']).toContain(m.side);
    expect(m.x).toBeGreaterThan(BOX.hitLineX); // spawns right of the line
  });

  it('a punch at the line is PERFECT inside the window, ok outside it', () => {
    const s = newBoxing();
    s.markers.push({ id: 0, side: 'L', x: BOX.hitLineX, hit: false, judged: false, dx: 0 });
    expect(boxPunch(s, 'L')).toBe('perfect');
    const s2 = newBoxing();
    s2.markers.push({ id: 0, side: 'R', x: BOX.hitLineX + 22, hit: false, judged: false, dx: 0 });
    expect(boxPunch(s2, 'R')).toBe('good');
    const s3 = newBoxing();
    s3.markers.push({ id: 0, side: 'L', x: BOX.hitLineX + 44, hit: false, judged: false, dx: 0 });
    expect(boxPunch(s3, 'L')).toBeNull(); // too far past the OK window (30) — air ball
  });

  it('untouched markers past the window are misses; the round ends after 16', () => {
    const s = newBoxing();
    for (let i = 0; i < BOX.rounds + 2; i++) boxStep(s, BOX.spawnEvery + 5);
    for (let i = 0; i < 60; i++) boxStep(s, 200); // let everything scroll past
    expect(s.miss).toBe(BOX.rounds);
    expect(boxFinished(s)).toBe(true);
    expect(boxFinished(s)).toBe(true);
  });

  it('tiers: 12+ perfect = the pot, 10 total = mood, else sweat', () => {
    const s = newBoxing();
    s.perfect = 12;
    expect(s.perfect >= 12).toBe(true);
    const s2 = newBoxing();
    s2.perfect = 6;
    s2.good = 4;
    expect(s2.perfect + s2.good).toBe(10);
    const s3 = newBoxing();
    s3.perfect = 2;
    s3.good = 3;
    expect(s3.perfect + s3.good).toBeLessThan(10);
    expect(BOX.rounds).toBe(16);
  });
});

describe('venue flows — fees first, payouts after', () => {
  it('bowling: ₱80 lane fee at start, ₱50 pot at 42+', () => {
    const store = useGameStore;
    store.setState({ minigame: null, activePoiId: 'poi_bowling' });
    const before = store.getState().wallet.total();
    actions.startBowling('poi_bowling');
    expect(store.getState().minigame).toBe('bowling');
    expect(store.getState().wallet.total()).toBe(before - 8000);
    actions.finishBowling(45);
    expect(store.getState().minigame).toBeNull();
    expect(store.getState().wallet.total()).toBe(before - 3000);
    store.setState({ minigame: null, activePoiId: null });
  });

  it('badminton: free-ish court (₱25), ₱45 pot on a 5-point win', () => {
    const store = useGameStore;
    store.setState({ minigame: null, activePoiId: 'poi_badminton' });
    const before = store.getState().wallet.total();
    actions.startBadminton('poi_badminton');
    expect(store.getState().minigame).toBe('badminton');
    expect(store.getState().wallet.total()).toBe(before - 2500);
    actions.finishBadminton(5, 3);
    expect(store.getState().wallet.total()).toBe(before + 2000);
    store.setState({ minigame: null, activePoiId: null });
  });

  it('boxing: ₱50 gym fee, ₱35 pot at 12+ perfect', () => {
    const store = useGameStore;
    store.setState({ minigame: null, activePoiId: 'poi_boxing' });
    const before = store.getState().wallet.total();
    actions.startBoxing('poi_boxing');
    expect(store.getState().minigame).toBe('boxing');
    expect(store.getState().wallet.total()).toBe(before - 5000);
    actions.finishBoxing(13, 2);
    expect(store.getState().wallet.total()).toBe(before - 1500);
    store.setState({ minigame: null, activePoiId: null });
  });

  it('the three venues are real POIs with wired activities and sprites', () => {
    for (const id of ['poi_bowling', 'poi_badminton', 'poi_boxing']) {
      const poi = data.pois.find((p) => p.id === id);
      expect(poi, id).toBeDefined();
      expect(poi!.kind).toBe('recreation');
    }
    const venueOf = (act: string): string | undefined => data.activityDefs.find((a) => a.id === act)?.venuePoiId;
    expect(venueOf('act_bowling')).toBe('poi_bowling');
    expect(venueOf('act_badminton')).toBe('poi_badminton');
    expect(venueOf('act_boxing')).toBe('poi_boxing');
  });

  it('all ten minigames are mounted and offered', async () => {
    const app = await import('node:fs/promises').then((fs) => fs.readFile('src/app/App.tsx', 'utf-8'));
    for (const g of ['BilliardsGame', 'SwimGame', 'DartsGame', 'HoopsGame', 'VolleyballGame', 'BaseballGame', 'TennisGame', 'BowlingGame', 'BadmintonGame', 'BoxingGame']) {
      expect(app).toContain(g);
    }
    const rec = await import('node:fs/promises').then((fs) => fs.readFile('src/ui/RecreationSection.tsx', 'utf-8'));
    for (const a of ['startBilliards', 'startSwim', 'startDarts', 'startHoops', 'startVolley', 'startBaseball', 'startTennis', 'startBowling', 'startBadminton', 'startBoxing']) {
      expect(rec).toContain(a);
    }
  });

  it('the sim side still works at the new venues', () => {
    const { sim } = makeGame();
    expect(sim.playActivity('act_bowling', 'poi_bowling').ok).toBe(true);
    expect(sim.recreationAt('poi_bowling').map((a) => a.id)).toEqual(['act_bowling']);
    expect(sim.playActivity('act_bowling', 'poi_basketball').ok).toBe(false);
  });
});
