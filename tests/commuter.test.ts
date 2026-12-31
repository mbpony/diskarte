import { describe, expect, it } from 'vitest';
import { COMMUTER, commuterTrainsAt } from '../src/game/metro';
import { actions, useGameStore } from '../src/state/store';
import { data, makeGame } from './helpers';

describe('Bituin Commuter — the visible line through Sta. Elena', () => {
  it('two trains staggered half a cycle apart — they pass each other on the double track', () => {
    for (const t of [0, 6000, 15000, 22000, 38000]) {
      const trains = commuterTrainsAt(t);
      expect(trains).toHaveLength(2);
      expect(Math.abs(trains[0]!.x - trains[1]!.x)).toBeGreaterThan(300); // never stacked
    }
    // at some instants one dwells while the other runs
    const phases = new Set<string>();
    for (let t = 0; t < 30400; t += 800) {
      const trains = commuterTrainsAt(t);
      phases.add(trains.map((tr) => tr.phase).sort().join('+'));
    }
    expect(phases.has('dwell+run')).toBe(true);
    expect(phases.has('run+run')).toBe(true);
  });

  it('dwell at the stations (doors open), smoothstep run between, reverse at the ends', () => {
    const atHome = commuterTrainsAt(100)[0]!;
    expect(atHome.phase).toBe('dwell');
    expect(atHome.doorOpen).toBe(true);
    expect(atHome.x).toBe(COMMUTER.stationXs[0]);
    const mid = commuterTrainsAt(COMMUTER.dwellMs + COMMUTER.runMs / 2)[0]!;
    expect(mid.x).toBeGreaterThan(COMMUTER.stationXs[0]! + 1200);
    expect(mid.x).toBeLessThan(COMMUTER.stationXs[1]! - 1200);
    const arrived = commuterTrainsAt(COMMUTER.dwellMs + COMMUTER.runMs + 40)[0]!;
    expect(arrived.x).toBe(COMMUTER.stationXs[1]);
    const returning = commuterTrainsAt(COMMUTER.dwellMs + COMMUTER.runMs + COMMUTER.dwellMs + COMMUTER.runMs / 2)[0]!;
    expect(returning.dir).toBe(-1);
  });

  it('passenger heads stay 3–8 and swap between cycles (the train is alive)', () => {
    let changed = false;
    for (let c = 1; c < 24; c++) {
      const a = commuterTrainsAt(c * COMMUTER.dwellMs)[0]!.heads;
      const b = commuterTrainsAt((c + 1) * COMMUTER.dwellMs)[0]!.heads;
      for (const h of a) {
        expect(h).toBeGreaterThanOrEqual(3);
        expect(h).toBeLessThanOrEqual(COMMUTER.maxHeads);
      }
      if (a.join() !== b.join()) changed = true;
    }
    expect(changed).toBe(true);
  });
});

describe('commuter rides — ₱40, 18 minutes, station-only', () => {
  it('the data contract + the stations exist in the barangay (travel kind)', () => {
    expect(data.transport.commuter).toEqual({ fareCentavos: 4000, minutes: 18, startHour: 5, endHour: 22 });
    for (const id of ['poi_commuter_san_isidro', 'poi_commuter_sta_elena']) {
      expect(data.pois.find((p) => p.id === id)?.kind, id).toBe('travel');
    }
  });

  it('rides only between the two stations at service hours, exact fare', () => {
    const { sim, wallet, ledger } = makeGame();
    expect(sim.rideCommuter('poi_jeepney_terminal').ok).toBe(false);
    const r = sim.rideCommuter('poi_commuter_san_isidro');
    expect(r.ok).toBe(true);
    expect(wallet.total()).toBe(500000 - 4000);
    expect(ledger.query().some((e) => e.reason === 'Commuter fare')).toBe(true);
    if (r.ok) expect(r.value.toPoiId).toBe('poi_commuter_sta_elena');
    const night = makeGame();
    night.sim.advanceMinutes(17 * 60); // 23:00
    expect(night.sim.rideCommuter('poi_commuter_sta_elena').ok).toBe(false);
  });

  it('the store books the ride; BarangayScene carries the cinematic (no district flip)', () => {
    const store = useGameStore;
    makeGame();
    store.setState({ activePoiId: 'poi_commuter_san_isidro', district: 'san_isidro', activeRide: null });
    actions.rideCommuter();
    expect(store.getState().activeRide?.vehicle).toBe('commuter');
    expect(store.getState().activeRide?.fromPoiId).toBe('poi_commuter_san_isidro');
    expect(store.getState().activeRide?.toPoiId).toBe('poi_commuter_sta_elena');
    expect(store.getState().district).toBe('san_isidro'); // same district — the train carries you
    actions.finishRailCine(); // BarangayScene clears it at disembark
    expect(store.getState().activeRide).toBeNull();
    store.setState({ activeRide: null, activePoiId: null });
  });

  it('scene wiring: the elevated line is drawn and the train texture exists', async () => {
    const scene = await import('node:fs/promises').then((fs) => fs.readFile('src/game/scenes/BarangayScene.ts', 'utf-8'));
    expect(scene).toContain('drawCommuterLine'); // deck, ballast, sleepers, catenary
    expect(scene).toContain('drawCommuterTrains'); // ambient trains every frame
    expect(scene).toContain("'commuter_train'"); // ride vehicle texture
    expect(scene).toContain("vehicle === 'commuter'"); // beginRide branch
    expect(scene).toContain('commuterTrainsAt'); // pure module drives the ambience
    const modal = await import('node:fs/promises').then((fs) => fs.readFile('src/ui/InteractionModal.tsx', 'utf-8'));
    expect(modal).toContain('rideCommuter');
  });
});

describe('Unibersidad ng Metropolis — the fast road up the ladder', () => {
  it('the university POI + its short course are wired (metro district, kind school)', () => {
    const uni = data.pois.find((p) => p.id === 'poi_metro_university');
    expect(uni).toBeDefined();
    expect(uni!.kind).toBe('school');
    expect(uni!.id.startsWith('poi_metro_')).toBe(true); // renders in MetroScene only
    const course = data.training.find((t) => t.id === 'train_university');
    expect(course).toBeDefined();
    expect(course!.poiId).toBe('poi_metro_university');
    expect(course!.grantsEducationProgress).toBe(true);
    expect(course!.skill).toBe('intelligence');
    expect(course!.costCentavos).toBe(12000);
  });

  it('training at the university raises intelligence AND education progress', () => {
    const { sim, career, wallet } = makeGame();
    const intelBefore = career.skills.intelligence;
    const eduBefore = career.skills.educationTier;
    const progressBefore = career.educationProgress;
    const r = sim.train('train_university', 'poi_metro_university');
    expect(r.ok).toBe(true);
    expect(wallet.total()).toBeLessThan(500000); // ₱120 course fee consumed
    expect(career.skills.intelligence).toBeGreaterThan(intelBefore);
    expect(career.educationProgress).toBe(progressBefore + 1);
    expect(career.skills.educationTier).toBe(eduBefore); // tier needs 3 sessions
  });

  it('the wrong venue refuses the university course', () => {
    const { sim } = makeGame();
    expect(sim.train('train_university', 'poi_metro_office').ok).toBe(false);
    expect(sim.train('train_equivalency', 'poi_metro_university').ok).toBe(false);
  });
});
