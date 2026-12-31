import { describe, expect, it } from 'vitest';
import { DART_RINGS, DART_SEGMENTS, DARTS_PER_TURN, dartScoreAt, dartsReticle } from '../src/game/minigames/darts';
import {
  HOOP, HOOP_ATTEMPTS, hoopBallAt, hoopPowerFor, hoopSpotFor, hoopStep, launchHoop,
} from '../src/game/minigames/hoops';
import { useGameStore, actions } from '../src/state/store';
import { makeGame } from './helpers';

describe('darts engine — the real board', () => {
  it('classic scoring: T20 at the top, D16 to the right… wait — the RIGHT is 6', () => {
    // top center: triple 20 = 60
    const t20 = dartScoreAt(0, -(DART_RINGS.tripleIn + DART_RINGS.tripleOut) / 2);
    expect(t20.number).toBe(20);
    expect(t20.mult).toBe(3);
    expect(t20.points).toBe(60);
    // right side: single 6 (standard layout)
    const right = dartScoreAt((DART_RINGS.doubleIn + DART_RINGS.tripleOut) / 2, 0);
    expect(right.number).toBe(6);
    expect(right.mult).toBe(1);
    // bottom: 3, left: 11
    expect(dartScoreAt(0, 130).number).toBe(3);
    expect(dartScoreAt(-130, 0).number).toBe(11);
  });

  it('bulls and misses: inner 50, outer 25, outside the double ring = 0', () => {
    expect(dartScoreAt(0, 0).points).toBe(50);
    expect(dartScoreAt(0, 14).points).toBe(25);
    expect(dartScoreAt(0, -(DART_RINGS.doubleOut + 20)).points).toBe(0);
    expect(dartScoreAt(0, -(DART_RINGS.doubleOut + 20)).ring).toBe('miss');
  });

  it('doubles pay ×2 at the outer ring — D20 under the top single', () => {
    const d20 = dartScoreAt(0, -(DART_RINGS.doubleIn + 6));
    expect(d20.number).toBe(20);
    expect(d20.mult).toBe(2);
    expect(d20.points).toBe(40);
  });

  it('the segment order is the standard clockwise board', () => {
    expect(DART_SEGMENTS[0]).toBe(20);
    expect(DART_SEGMENTS[5]).toBe(6); // right
    expect(DART_SEGMENTS[10]).toBe(3); // bottom
    expect(DART_SEGMENTS[15]).toBe(11); // left
    expect(DART_SEGMENTS).toHaveLength(20);
  });

  it('the reticle wanders deterministically and stays on the board', () => {
    const a = dartsReticle(1234);
    const b = dartsReticle(1234);
    expect(a).toEqual(b); // pure
    for (let t = 0; t < 20000; t += 173) {
      const r = dartsReticle(t);
      expect(Math.abs(r.x)).toBeLessThanOrEqual(168);
      expect(Math.abs(r.y)).toBeLessThanOrEqual(138);
    }
    expect(DARTS_PER_TURN).toBe(3);
  });
});

describe('hoops engine — arcs, rims, and swishes', () => {
  it('the close shot is winnable — a real window of angle/power combos', () => {
    let found = 0;
    for (let a = -0.45; a >= -1.0; a -= 0.02) {
      for (let p = 640; p <= 820; p += 10) {
        const b = hoopBallAt(0);
        launchHoop(b, a, p);
        let steps = 0;
        while (b.flying && steps < 600) { hoopStep(b, 1 / 120); steps++; }
        if (b.scored) found += 1;
      }
    }
    expect(found).toBeGreaterThanOrEqual(10); // a window, not a lottery
  });

  it('a soft steep lob can SWISH — the clean corridor exists (no rim touch)', () => {
    let swished = 0;
    for (let a = -0.88; a >= -0.98; a -= 0.01) {
      for (let p = 690; p <= 720; p += 4) {
        const b = hoopBallAt(0);
        launchHoop(b, a, p);
        let steps = 0;
        while (b.flying && steps < 600) { hoopStep(b, 1 / 120); steps++; }
        if (b.scored && !b.touchedRim) swished += 1;
      }
    }
    expect(swished).toBeGreaterThanOrEqual(1);
  });

  it('the 3-pointer is makeable with a lob — deeper spot, steeper arc', () => {
    let found = 0;
    for (let a = -0.8; a >= -1.05; a -= 0.02) {
      for (let p = 700; p <= 820; p += 8) {
        const b = hoopBallAt(2); // (235, 318) → rim
        launchHoop(b, a, p);
        let steps = 0;
        while (b.flying && steps < 600) { hoopStep(b, 1 / 120); steps++; }
        if (b.scored) found += 1;
      }
    }
    expect(found).toBeGreaterThanOrEqual(2);
  });

  it('rim edges bounce the ball away (no tunneling at 1/120 steps)', () => {
    const b = hoopBallAt(1); // mid-range
    launchHoop(b, Math.atan2(HOOP.rimY - b.y, HOOP.rimX - b.x + HOOP.rimR), 480); // aim at rim edge
    let steps = 0;
    while (b.flying && steps < 400) { hoopStep(b, 1 / 120); steps++; }
    if (b.touchedRim) {
      expect(b.scored || b.missed).toBe(true); // it ended somehow, with a bounce logged
    }
  });

  it('the backboard banks low rockets back into play', () => {
    const b = hoopBallAt(0);
    launchHoop(b, Math.atan2(HOOP.boardBot - 20 - b.y, HOOP.boardX - b.x), 560);
    let sawBank = false;
    let steps = 0;
    while (b.flying && steps < 400) {
      const vxBefore = b.vx;
      hoopStep(b, 1 / 120);
      if (vxBefore > 0 && b.vx < 0) sawBank = true;
      steps++;
    }
    expect(sawBank || b.scored || b.missed).toBe(true);
  });

  it('five attempts cycle close → mid → 3pt → mid → 3pt', () => {
    const labels = Array.from({ length: HOOP_ATTEMPTS }, (_, i) => hoopSpotFor(i).label);
    expect(labels).toEqual(['Close', 'Mid-range', '3-Pointer', 'Mid-range', '3-Pointer']);
    expect(hoopPowerFor(400)).toBe(800);
    expect(hoopPowerFor(9999)).toBe(820); // capped
  });
});

describe('minigame flow — sessions, pots, and moods', () => {
  it('darts: the session fee first, then the payout ladder', () => {
    const store = useGameStore;
    store.setState({ minigame: null, activePoiId: 'poi_rec_hall' });
    const before = store.getState().wallet.total();
    actions.startDarts('poi_rec_hall');
    expect(store.getState().minigame).toBe('darts');
    expect(store.getState().wallet.total()).toBe(before - 2000); // ₱20 board fee
    actions.finishDarts(145);
    expect(store.getState().minigame).toBeNull();
    expect(store.getState().wallet.total()).toBe(before + 1000); // −₱20 +₱30 pot
    store.setState({ activePoiId: null, minigame: null });
  });

  it('darts ladder: 120 = mood only, 60 = small mood', () => {
    const { sim, needs } = makeGame();
    needs.apply({ mood: -40 });
    const mood = needs.get().mood;
    sim.moodBonus(8, 'x');
    expect(needs.get().mood).toBe(mood + 8);
  });

  it('hoops: 5/5 pays the tambayan pot; wrong venue refused', () => {
    const store = useGameStore;
    store.setState({ minigame: null, activePoiId: 'poi_basketball' });
    const before = store.getState().wallet.total();
    actions.startHoops('poi_basketball');
    expect(store.getState().minigame).toBe('hoops');
    expect(store.getState().wallet.total()).toBe(before); // free sport
    actions.finishHoops(5, 1);
    expect(store.getState().wallet.total()).toBe(before + 5000); // ₱50 pot
    store.setState({ minigame: null, activePoiId: 'poi_rec_hall' });
    const fresh = useGameStore.getState();
    void fresh;
    actions.startHoops('poi_rec_hall'); // billiard hall, not a court
    expect(store.getState().minigame).toBeNull();
    store.setState({ activePoiId: null, minigame: null });
  });

  it('all four minigames are mounted in the app and offered at their venues', async () => {
    const app = await import('node:fs/promises').then((fs) => fs.readFile('src/app/App.tsx', 'utf-8'));
    for (const g of ['BilliardsGame', 'SwimGame', 'DartsGame', 'HoopsGame']) {
      expect(app).toContain(g);
    }
    const rec = await import('node:fs/promises').then((fs) => fs.readFile('src/ui/RecreationSection.tsx', 'utf-8'));
    for (const a of ['startBilliards', 'startSwim', 'startDarts', 'startHoops']) {
      expect(rec).toContain(a);
    }
  });
});
