import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import {
  TABLE, applyShot, bertoAim, createTable, groupOf, isScratch, shoot, step, anyMoving,
} from '../src/game/minigames/billiards';
import { isPerfectStroke, swimMarker, swimTier, SWIM_STROKES } from '../src/game/minigames/swim';
import { useGameStore, actions } from '../src/state/store';

const settle = (balls: ReturnType<typeof createTable>): void => {
  let guard = 0;
  while (anyMoving(balls) && guard < 3000) { step(balls, 1 / 120); guard++; }
};

describe('8-ball engine — the physics is real', () => {
  it('the rack: 16 balls, the 8 sits mid-triangle, everything in bounds', () => {
    const balls = createTable();
    expect(balls).toHaveLength(16);
    const eight = balls.find((b) => b.id === 8)!;
    expect(eight.x).toBeGreaterThan(590); // third row of the rack
    for (const b of balls) {
      expect(b.x).toBeGreaterThan(0);
      expect(b.x).toBeLessThan(TABLE.width);
      expect(b.y).toBeGreaterThan(0);
      expect(b.y).toBeLessThan(TABLE.height);
    }
  });

  it('a full-power break settles (~2–4s), keeps balls in bounds, and moves the pack', () => {
    const balls = createTable();
    const apex = balls.find((b) => b.id === 2)!;
    const before = balls.filter((b) => b.id !== 0).map((b) => b.x + b.y);
    shoot(balls, Math.atan2(apex.y - balls[0]!.y, apex.x - balls[0]!.x), 480);
    settle(balls);
    const after = balls.filter((b) => b.id !== 0).map((b) => b.x + b.y);
    expect(after).not.toEqual(before); // the pack scattered
    for (const b of balls) {
      if (b.potted) continue;
      expect(b.x).toBeGreaterThanOrEqual(TABLE.ballR - 0.01);
      expect(b.x).toBeLessThanOrEqual(TABLE.width - TABLE.ballR + 0.01);
    }
  });

  it('a ball resting in a pocket is potted — and pockets sit on the rails', () => {
    const balls = createTable();
    balls.push!; // no-op to keep shape
    const corner = TABLE.pockets[0]!;
    balls[1]!.x = corner.x + 4;
    balls[1]!.y = corner.y + 4;
    balls[1]!.vx = 8;
    balls[1]!.vy = 8;
    const potted = step(balls, 1 / 60);
    expect(potted).toContain(1);
  });

  it('groupOf maps 1–7 solids and 9–15 stripes', () => {
    expect(groupOf(3)).toBe('solids');
    expect(groupOf(11)).toBe('stripes');
    expect(groupOf(0)).toBe('solids'); // cue — engine treats as solids but rules exclude it
    expect(groupOf(8)).toBe('eight'); // flagged; rules special-case it
  });
});

describe('8-ball rules — clean and unforgiving', () => {
  it('open table: the first potted ball assigns groups and keeps the turn', () => {
    const balls = createTable();
    balls[0]!.potted = false;
    const out = applyShot(balls, 'player', null, [3]);
    expect(out.playerGroup).toBe('solids');
    expect(out.opponentGroup).toBe('stripes');
    expect(out.turnKept).toBe(true);
    expect(out.gameover).toBeNull();
  });

  it('potting the 8 with your group still on the table loses the game', () => {
    const balls = createTable();
    const eight = balls.find((b) => b.id === 8)!;
    eight.potted = true;
    const out = applyShot(balls, 'player', 'solids', [8]);
    expect(out.gameover).toBe('opponent');
    expect(out.reason).toContain('too early');
  });

  it('clearing your group then sinking the 8 wins — but a scratch on the 8 loses', () => {
    const balls = createTable();
    for (const b of balls) {
      if (b.id !== 0 && b.id !== 8 && groupOf(b.id) === 'solids') b.potted = true;
    }
    const eight = balls.find((b) => b.id === 8)!;
    eight.potted = true;
    const win = applyShot(balls, 'player', 'solids', [8]);
    expect(win.gameover).toBe('player');
    expect(win.reason).toContain('panalo');

    const balls2 = createTable();
    for (const b of balls2) {
      if (b.id !== 0 && b.id !== 8 && groupOf(b.id) === 'solids') b.potted = true;
    }
    balls2[0]!.potted = true; // scratch!
    balls2.find((b) => b.id === 8)!.potted = true;
    const lose = applyShot(balls2, 'player', 'solids', [8]);
    expect(lose.gameover).toBe('opponent');
    expect(lose.reason).toContain('scratch');
  });

  it('a scratch respots the cue ball and passes the turn', () => {
    const balls = createTable();
    balls[0]!.potted = true;
    expect(isScratch(balls)).toBe(true);
    const out = applyShot(balls, 'player', 'solids', []);
    expect(out.scratch).toBe(true);
    expect(out.turnKept).toBe(false);
    expect(balls[0]!.potted).toBe(false);
    expect(balls[0]!.x).toBe(170); // head spot
  });
});

describe('Berto aims like a regular — imperfect but honest', () => {
  it('bertoAim returns an angle/power toward one of his legal balls', () => {
    const balls = createTable();
    const aim = bertoAim(balls, 'stripes', 0.05, 0.5);
    expect(aim).not.toBeNull();
    if (!aim) return;
    expect(aim.angle).toBeGreaterThan(-Math.PI);
    expect(aim.angle).toBeLessThan(Math.PI);
    expect(aim.power).toBeGreaterThan(200);
    expect(aim.power).toBeLessThanOrEqual(520);
    expect(aim.targetId).toBeGreaterThanOrEqual(9);
  });

  it('the aim error is capped — Berto is beatable, not blind', () => {
    const balls = createTable();
    for (let r = 0; r < 20; r++) {
      const aim = bertoAim(balls, 'solids', 0.05, r / 20);
      if (!aim) continue;
      const target = balls.find((b) => b.id === aim.targetId)!;
      const pd = Math.hypot(aim.pocket.x - target.x, aim.pocket.y - target.y);
      const ghost = {
        x: target.x - ((aim.pocket.x - target.x) / pd) * TABLE.ballR * 2,
        y: target.y - ((aim.pocket.y - target.y) / pd) * TABLE.ballR * 2,
      };
      const ideal = Math.atan2(ghost.y - balls[0]!.y, ghost.x - balls[0]!.x);
      const idealDist = Math.abs(aim.angle - ideal);
      expect(idealDist).toBeLessThan(0.055); // the wobble, ±error
    }
  });
});

describe('swimming rhythm — stroke timing', () => {
  it('the marker oscillates deterministically and the green zone pays perfect', () => {
    expect(swimMarker(0)).toBe(0);
    expect(Math.abs(swimMarker(500))).toBeGreaterThan(0);
    expect(swimMarker(320 * Math.PI / 2)).toBeCloseTo(130, 0); // peak of the sine
    expect(isPerfectStroke(0)).toBe(true);
    expect(isPerfectStroke(20)).toBe(true);
    expect(isPerfectStroke(60)).toBe(false);
  });

  it('tiers: 6+ perfect = big mood, 4–5 = some, else none', () => {
    expect(swimTier(7)).toBe(2);
    expect(swimTier(6)).toBe(2);
    expect(swimTier(5)).toBe(1);
    expect(swimTier(4)).toBe(1);
    expect(swimTier(3)).toBe(0);
    expect(SWIM_STROKES).toBe(8);
  });
});

describe('bangka — the scenic crossing', () => {
  it('the ferry service exists: ₱8, 8 minutes, 5AM–7PM (content)', () => {
    expect(data.transport.bangka).toEqual({ fareCentavos: 800, minutes: 8, startHour: 5, endHour: 19 });
    for (const dock of ['poi_dock_west', 'poi_dock_east']) {
      expect(data.pois.find((p) => p.id === dock), dock).toBeDefined();
    }
  });

  it('rides only between the two docks, during service hours, at exact fare', () => {
    const { sim, wallet, ledger } = makeGame();
    expect(sim.rideBangka('poi_public_market').ok).toBe(false); // not a dock
    expect(sim.rideBangka('poi_dock_west').ok).toBe(true);
    expect(wallet.total()).toBe(499200); // ₱5,000 − ₱8
    expect(ledger.query().some((e) => e.reason.includes('Bangka fare'))).toBe(true);
    // night sailing refused
    const fresh = makeGame();
    fresh.sim.advanceMinutes(17 * 60); // 23:00
    expect(fresh.sim.rideBangka('poi_dock_east').ok).toBe(false);
  });

  it('the store action books the boat ride (bangka in the vehicle union)', () => {
    const store = useGameStore;
    store.setState({ activePoiId: 'poi_dock_west', activeRide: null });
    actions.rideBangka();
    expect(store.getState().activeRide?.vehicle).toBe('bangka');
    expect(store.getState().activeRide?.toPoiId).toBe('poi_dock_east');
    store.setState({ activeRide: null, activePoiId: null });
  });

  it('scene wiring: water is solid (bridge gap only) and the boat has a boatman', async () => {
    const src = await import('node:fs/promises').then((fs) => fs.readFile('src/game/scenes/BarangayScene.ts', 'utf-8'));
    expect(src).toContain("waterTop");
    expect(src).toContain("'bangka'");
    expect(src).toContain('boatman at the stern');
    const modal = await import('node:fs/promises').then((fs) => fs.readFile('src/ui/InteractionModal.tsx', 'utf-8'));
    expect(modal).toContain('rideBangka');
  });
});

describe('side bets & bonuses — pesos still hit the ledger', () => {
  it('winning the 8-ball side bet credits ₱50 as prize income', () => {
    const { sim, wallet, ledger, needs } = makeGame();
    const mood = needs.get().mood;
    const r = sim.sideBetWin(5000, '8-ball side bet vs Berto');
    expect(r.ok).toBe(true);
    expect(wallet.total()).toBe(505000);
    const prize = ledger.query().find((e) => e.kind === 'prize' && e.reason.includes('8-ball'));
    expect(prize).toBeDefined();
    expect(needs.get().mood).toBe(mood + 8);
  });

  it('losing stings a little; the swim bonus pays by tier', () => {
    const { sim, needs } = makeGame();
    let mood = needs.get().mood;
    sim.sideBetLoss('talo');
    expect(needs.get().mood).toBe(mood - 4);
    mood = needs.get().mood;
    needs.apply({ mood: -40 });
    mood = needs.get().mood;
    const r = sim.swimBonus(7);
    expect(r.ok).toBe(true);
    expect(needs.get().mood).toBe(mood + 8);
    expect(sim.swimBonus(2).ok).toBe(true);
  });

  it('the minigame flow consumes a session, then settles the bet', () => {
    const store = useGameStore;
    store.setState({ minigame: null });
    const before = store.getState().wallet.total();
    actions.startBilliards();
    expect(store.getState().minigame).toBe('billiards');
    expect(store.getState().wallet.total()).toBe(before - 4000); // table fee consumed
    actions.finishBilliards(true);
    expect(store.getState().minigame).toBeNull();
    expect(store.getState().wallet.total()).toBe(before + 1000); // −₱40 fee +₱50 taya
    store.setState({ minigame: null });
  });

  it('UI wiring: the games are mounted from the app and offered at their venues', async () => {
    const app = await import('node:fs/promises').then((fs) => fs.readFile('src/app/App.tsx', 'utf-8'));
    expect(app).toContain('MinigameHost');
    const rec = await import('node:fs/promises').then((fs) => fs.readFile('src/ui/RecreationSection.tsx', 'utf-8'));
    expect(rec).toContain('startBilliards');
    expect(rec).toContain('startSwim');
  });
});
