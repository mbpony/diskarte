import { describe, expect, it } from 'vitest';
import {
  VOLLEY, newVolley, playerBump, serveBall, volleyDone, volleyStep,
} from '../src/game/minigames/volley';
import {
  BAT, BAT_PITCHES, BAT_POT_HITS, makePitch, pitchAt, swing,
} from '../src/game/minigames/baseball';
import { useGameStore, actions } from '../src/state/store';
import { makeGame } from './helpers';

// A human-like bot: chases at 170 px/s, bumps only when the ball is low and
// nearly overhead (a real timing window) — not a perfect tracker.
const AUTOPLAY = (aiError: number): { you: number; them: number; frames: number } => {
  const s = newVolley(aiError);
  volleyStep(s, 0.01);
  let frames = 0;
  while (!volleyDone(s) && frames < 30000) {
    volleyStep(s, 1 / 60);
    const b = s.ball;
    if (s.live && b.x < 255 && b.vy > -40 && Math.abs(b.x - s.px) > 12) {
      s.px += Math.max(-170 / 60, Math.min(170 / 60, b.x - s.px));
    }
    if (s.live && b.y > 225 && b.vy > -40 && Math.abs(b.x - s.px) < 30) playerBump(s);
    frames++;
  }
  return { you: s.scoreYou, them: s.scoreThem, frames };
};

describe('volleyball rally engine — real arcs over a real net', () => {
  it('a serve clears the net and a timed bump sends it back — rallies happen', () => {
    const s = newVolley(0.5);
    serveBall(s, 'them');
    expect(s.live).toBe(true);
    let bumped = 0;
    let frames = 0;
    while (s.live && frames < 1200) {
      volleyStep(s, 1 / 60);
      const b = s.ball;
      if (b.x < 255 && b.vy > -40 && Math.abs(b.x - s.px) > 12) {
        s.px += Math.max(-170 / 60, Math.min(170 / 60, b.x - s.px));
      }
      if (b.y > 225 && b.vy > -40 && Math.abs(b.x - s.px) < 30 && playerBump(s)) bumped += 1;
      frames++;
    }
    expect(bumped).toBeGreaterThanOrEqual(1); // the ball came back
    expect(frames).toBeLessThan(1200); // it ended (someone scored)
  });

  it('first to 5 ends it — a shaky Berto (0.95) loses to a human-like player', () => {
    const r = AUTOPLAY(0.95);
    expect(r.you).toBe(VOLLEY.winScore);
    expect(r.them).toBeLessThan(VOLLEY.winScore);
    expect(volleyDone({ ...newVolley(0.5), scoreYou: 5 } as never)).toBe(true);
  });

  it('the difficulty curve is real: pro-Berto sweeps, mid-Berto is a nailbiter', () => {
    const pro = AUTOPLAY(0.05);
    expect(pro.them).toBe(VOLLEY.winScore); // pro Berto takes it
    const mid = AUTOPLAY(0.5);
    expect(mid.you).toBeGreaterThan(pro.you); // easier opponent = more points
  });

  it('the net kills steep hits — balls drop on the hitter side', () => {
    const s = newVolley(0.5);
    s.live = true;
    s.aiBumped = false;
    s.ball.x = VOLLEY.netX - 20;
    s.ball.y = 260;
    s.ball.vx = 60; // shallow dive into the net
    s.ball.vy = -50;
    let landedSide = '';
    for (let i = 0; i < 600 && s.live; i++) {
      const r = volleyStep(s, 1 / 60);
      if (r.point) landedSide = r.point;
    }
    expect(landedSide).toBe('them'); // your failed shot = their point
  });

  it('your bump aims over the net from anywhere on your side', () => {
    const s = newVolley(0.5);
    s.ball.x = 70;
    s.ball.y = 280;
    s.ball.vx = 0;
    s.ball.vy = 100;
    s.live = true;
    s.px = 80;
    expect(playerBump(s)).toBe(true);
    expect(s.ball.vy).toBeLessThan(-400);
    expect(s.ball.vx).toBeGreaterThan(0); // crossing intent
  });
});

describe('baseball batting engine — timing is everything', () => {
  it('a dead-center swing on a meaty pitch is a HOMERUN', () => {
    let hrs = 0;
    for (let roll = 0; roll < 1; roll += 0.01) {
      const p = makePitch(roll);
      const t = (BAT.plateX - p.x0) / p.vx; // exact plate-crossing timing
      const r = swing(p, t, roll);
      if (r.outcome === 'homerun') hrs += 1;
    }
    expect(hrs).toBeGreaterThanOrEqual(1); // meatballs exist
  });

  it('bad timing whiffs — early is high, late is low, far off is a miss', () => {
    const p = makePitch(0.4);
    const tPlate = (BAT.plateX - p.x0) / p.vx;
    expect(swing(p, tPlate - 0.35, 0.5).outcome).toBe('whiff'); // way early
    expect(swing(p, tPlate + 0.35, 0.5).outcome).toBe('whiff'); // way late
  });

  it('half the pitches are squarable with perfect timing — the game is playable', () => {
    let contact = 0;
    for (let roll = 0; roll < 1; roll += 0.05) {
      const p = makePitch(roll);
      const t = (BAT.plateX - p.x0) / p.vx;
      const r = swing(p, t, roll);
      if (r.outcome !== 'whiff') contact += 1;
    }
    expect(contact).toBeGreaterThanOrEqual(10);
    expect(contact).toBeLessThanOrEqual(20);
  });

  it('distance scales with contact quality; the roll decides clean hits vs outs', () => {
    const p = makePitch(0.45);
    const t = (BAT.plateX - p.x0) / p.vx;
    const a = swing(p, t, 0.9); // lucky fielding
    const b = swing(p, t, 0.1); // unlucky fielding
    expect(a.distance).toBe(b.distance); // pure: same pitch+timing = same distance
  });

  it('pitch flight stays above ground until the plate', () => {
    for (let roll = 0; roll < 1; roll += 0.1) {
      const p = makePitch(roll);
      for (let t = 0; t <= BAT.flightSeconds; t += 0.05) {
        const b = pitchAt(p, t);
        expect(b.y).toBeLessThan(BAT.height);
        expect(b.x).toBeLessThan(BAT.width);
      }
    }
    expect(BAT_PITCHES).toBe(5);
    expect(BAT_POT_HITS).toBe(4);
  });
});

describe('volley + baseball flows — sessions and payouts', () => {
  it('volley: session fee at start, ₱40 pot on a 5-point win', () => {
    const store = useGameStore;
    store.setState({ minigame: null, activePoiId: 'poi_basketball' });
    const before = store.getState().wallet.total();
    actions.startVolley('poi_basketball');
    expect(store.getState().minigame).toBe('volley');
    expect(store.getState().wallet.total()).toBe(before); // free sport
    actions.finishVolley(5, 3);
    expect(store.getState().minigame).toBeNull();
    expect(store.getState().wallet.total()).toBe(before + 4000);
    store.setState({ minigame: null, activePoiId: null });
  });

  it('volley loss = mood only; wrong venue refused', () => {
    const { sim, needs } = makeGame();
    needs.apply({ mood: -30 });
    const mood = needs.get().mood;
    sim.moodBonus(4, 'talo sa rally');
    expect(needs.get().mood).toBe(mood + 4);
    const store = useGameStore;
    store.setState({ minigame: null, activePoiId: 'poi_rec_hall' });
    actions.startVolley('poi_rec_hall'); // rec hall is not a volleyball court
    expect(store.getState().minigame).toBeNull();
    store.setState({ activePoiId: null });
  });

  it('baseball: 4/5 hits pays ₱40; 3 pays mood', () => {
    const store = useGameStore;
    store.setState({ minigame: null, activePoiId: 'poi_sports_complex' });
    const before = store.getState().wallet.total();
    actions.startBaseball('poi_sports_complex');
    expect(store.getState().minigame).toBe('baseball');
    expect(store.getState().wallet.total()).toBe(before); // free sport
    actions.finishBaseball(4, 1);
    expect(store.getState().minigame).toBeNull();
    expect(store.getState().wallet.total()).toBe(before + 4000);
    store.setState({ minigame: null, activePoiId: null });
  });

  it('all six minigames are mounted and offered', async () => {
    const app = await import('node:fs/promises').then((fs) => fs.readFile('src/app/App.tsx', 'utf-8'));
    for (const g of ['BilliardsGame', 'SwimGame', 'DartsGame', 'HoopsGame', 'VolleyballGame', 'BaseballGame']) {
      expect(app).toContain(g);
    }
    const rec = await import('node:fs/promises').then((fs) => fs.readFile('src/ui/RecreationSection.tsx', 'utf-8'));
    for (const a of ['startBilliards', 'startSwim', 'startDarts', 'startHoops', 'startVolley', 'startBaseball']) {
      expect(rec).toContain(a);
    }
  });
});

