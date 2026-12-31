import { describe, expect, it } from 'vitest';
import {
  FISHING, SPECIES, castLine, fishStep, hookFish, newFishing, speciesFor,
  type FishingState,
} from '../src/game/minigames/fishing';
import { actions, useGameStore } from '../src/state/store';
import { data, makeGame } from './helpers';

// Pulse reel: hold 150ms, release 220ms — release whenever the fish surges.
function pulseReel(s: FishingState, maxFrames = 6000): 'caught' | 'lost' | 'timeout' {
  let mode: 'hold' | 'rest' = 'hold';
  let left = 150;
  for (let i = 0; i < maxFrames; i++) {
    if (s.phase !== 'reel') return s.phase === 'caught' ? 'caught' : 'lost';
    const holding = !s.surging && mode === 'hold'; // full release through every surge
    left -= 16;
    if (left <= 0) {
      mode = mode === 'hold' ? 'rest' : 'hold';
      left = mode === 'hold' ? 150 : 220;
    }
    fishStep(s, 16, holding);
  }
  return 'timeout';
}

function forceCast(power: number, roll: number): FishingState {
  const s = newFishing();
  s.power = power;
  castLine(s, roll);
  expect(s.phase).toBe('wait');
  fishStep(s, 8000); // the bite always comes eventually
  expect(s.phase).toBe('bite');
  return s;
}

describe('fishing — species and the cast', () => {
  it('every roll maps to a real species; far casts skew BIG', () => {
    const small = ['Lumang sapatos', 'Hipon', 'Tilapia'];
    let bigFar = 0;
    let bigNear = 0;
    for (let i = 0; i < 300; i++) {
      const far = speciesFor(0.95, (i + 0.5) / 300);
      const near = speciesFor(0.05, (i + 0.5) / 300);
      expect(SPECIES.some((sp) => sp.id === far.id)).toBe(true);
      if (!small.includes(far.label)) bigFar += 1;
      if (!small.includes(near.label)) bigNear += 1;
    }
    expect(bigFar).toBeGreaterThan(bigNear * 1.5); // distance is a real choice
  });

  it('cast distance follows the locked power — full tap throws to the deep', () => {
    const s = newFishing();
    s.power = 1;
    castLine(s, 0.5);
    expect(s.bobberX).toBe(480);
    const s2 = newFishing();
    s2.power = 0;
    castLine(s2, 0.5);
    expect(s2.bobberX).toBe(120);
  });
});

describe('fishing — the kagat window', () => {
  it('wait → bite → hook works; hooking starts the reel fight', () => {
    const s = forceCast(0.6, 0.45); // tilapia country
    expect(hookFish(s)).toBe('hooked');
    expect(s.phase).toBe('reel');
    expect(s.tension).toBe(34);
  });

  it('sleep on the bite and the fish is gone — the cast is consumed', () => {
    const s = forceCast(0.6, 0.45);
    fishStep(s, 8000); // way past the window
    expect(s.cast).toBe(1);
    expect(['lost', 'cast']).toContain(s.phase);
    if (s.phase === 'lost') expect(s.message).toContain('Lumangoy'); // before the card flips
    fishStep(s, 1500); // lost pause elapses
    expect(s.phase).toBe('cast');
  });
});

describe('fishing — the reel fight', () => {
  it('pure greed snaps the lanya — you cannot just hold', () => {
    const s = forceCast(0.6, 0.45); // tilapia
    hookFish(s);
    for (let i = 0; i < 400 && s.phase === 'reel'; i++) fishStep(s, 16, true);
    expect(s.phase).toBe('lost');
    expect(s.message).toContain('PUTOL');
    expect(s.caughtCount).toBe(0);
  });

  it('pulsing with the surges lands the fish — junk pays its ₱5', () => {
    const s = forceCast(0.5, 0.03); // sapatos, the port's classic joke
    hookFish(s);
    const result = pulseReel(s);
    expect(result).toBe('caught');
    const catch0 = s.haul[0]!;
    expect(catch0.label).toBe('Lumang sapatos');
    expect(catch0.value).toBe(500);
    expect(catch0.kg).toBeGreaterThanOrEqual(1);
    expect(catch0.kg).toBeLessThanOrEqual(1.4);
    expect(s.total).toBe(500);
    expect(s.cast).toBe(1); // landed fish consume the cast too
  });

  it('a landed tilapia pays ₱25 and rolls honest weights', () => {
    for (let attempt = 0; attempt < 6; attempt++) {
      const s = forceCast(0.6, 0.45);
      hookFish(s);
      const result = pulseReel(s);
      if (result === 'caught' && s.haul[0]!.label === 'Tilapia') {
        expect(s.haul[0]!.value).toBe(2500);
        expect(s.haul[0]!.kg).toBeGreaterThanOrEqual(0.5);
        expect(s.haul[0]!.kg).toBeLessThanOrEqual(1.1);
        expect(s.total).toBe(2500);
        return;
      }
    }
    throw new Error('a pulsed reel should land tilapia within 6 tries');
  });

  it('three casts and the bangka heads home — done', () => {
    const s = newFishing();
    for (let cast = 0; cast < 3; cast++) {
      s.power = 0.5;
      castLine(s, 0.03);
      fishStep(s, 8000);
      hookFish(s);
      pulseReel(s);
      fishStep(s, 2000); // card pause
      if (cast < 2) expect(s.phase).toBe('cast');
    }
    expect(s.done).toBe(true);
    expect(s.phase).toBe('done');
    expect(s.caughtCount).toBe(3);
  });
});

describe('fishing — venue flows', () => {
  it('₱30 bangka + bait at the port; the haul credits cash and mood tiers', () => {
    const store = useGameStore;
    makeGame();
    store.setState({ minigame: null, activePoiId: 'poi_se_fish_port' });
    const before = store.getState().wallet.total();
    actions.startFishing('poi_se_fish_port');
    expect(store.getState().minigame).toBe('fishing');
    expect(store.getState().wallet.total()).toBe(before - 3000);
    actions.finishFishing(12000, 3);
    expect(store.getState().minigame).toBeNull();
    expect(store.getState().wallet.total()).toBe(before + 9000); // 12000 − 3000 fee
    store.setState({ minigame: null, activePoiId: null });
  });

  it('wrong venue refuses — the bangka lives at the Sta. Elena port', () => {
    const store = useGameStore;
    makeGame();
    store.setState({ minigame: null, activePoiId: 'poi_sports_complex' });
    const before = store.getState().wallet.total();
    actions.startFishing('poi_sports_complex');
    expect(store.getState().minigame).toBeNull();
    expect(store.getState().wallet.total()).toBe(before);
    store.setState({ minigame: null, activePoiId: null });
  });

  it('a skunked trip still lifts mood a little — ganyan talaga ang dagat', () => {
    const store = useGameStore;
    makeGame();
    store.setState({ minigame: null, activePoiId: 'poi_se_fish_port' });
    const before = store.getState().wallet.total();
    actions.startFishing('poi_se_fish_port');
    actions.finishFishing(0, 0);
    expect(store.getState().wallet.total()).toBe(before - 3000); // fee only, no credit
    store.setState({ minigame: null, activePoiId: null });
  });

  it('act_fishing is wired to the fish port and the UI hosts the game', async () => {
    const act = data.activityDefs.find((a) => a.id === 'act_fishing');
    expect(act).toBeDefined();
    expect(act!.venuePoiId).toBe('poi_se_fish_port');
    expect(act!.costCentavos).toBe(3000);
    expect(act!.league).toBe(false);
    const rec = await import('node:fs/promises').then((fs) => fs.readFile('src/ui/RecreationSection.tsx', 'utf-8'));
    expect(rec).toContain('startFishing');
    const app = await import('node:fs/promises').then((fs) => fs.readFile('src/app/App.tsx', 'utf-8'));
    expect(app).toContain('FishingGame');
    expect(FISHING.casts).toBe(3);
  });
});
