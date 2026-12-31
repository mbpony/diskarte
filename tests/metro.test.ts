import { describe, expect, it } from 'vitest';
import { METRO, isMetroPoi, trainsAt } from '../src/game/metro';
import { actions, useGameStore } from '../src/state/store';
import { data, makeGame } from './helpers';
import { evaluateHiring } from '../src/core/career/hiring';

describe('metro rail — trains are a pure function of time', () => {
  it('two trains, half a cycle apart — one always visible', () => {
    for (const t of [0, 5000, 12000, 20000, 33333]) {
      const trains = trainsAt(t);
      expect(trains).toHaveLength(2);
      expect(trains[0]!.id).toBe(0);
      expect(trains[1]!.id).toBe(1);
    }
  });

  it('dwell: doors open AT the station platform (deterministic x)', () => {
    const t0 = trainsAt(100); // inside the first dwell
    expect(t0[0]!.phase).toBe('dwell');
    expect(t0[0]!.doorOpen).toBe(true);
    expect(t0[0]!.x).toBe(METRO.stationXs[0]);
    expect(t0[0]!.atStation).toBe(0);
    // the same instant always returns the same world
    expect(trainsAt(100)[0]!.x).toBe(t0[0]!.x);
    expect(trainsAt(100)[1]!.heads).toEqual(t0[1]!.heads);
  });

  it('run: the train actually travels west→east, then reverses', () => {
    const mid = trainsAt(METRO.dwellMs + METRO.runMs / 2)[0]!;
    expect(mid.phase).toBe('run');
    expect(mid.doorOpen).toBe(false);
    expect(mid.x).toBeGreaterThan(METRO.stationXs[0]! + 100);
    expect(mid.x).toBeLessThan(METRO.stationXs[1]! - 100);
    const arrived = trainsAt(METRO.dwellMs + METRO.runMs + 50)[0]!;
    expect(arrived.x).toBe(METRO.stationXs[1]);
    expect(arrived.atStation).toBe(1);
    const returning = trainsAt(METRO.dwellMs + METRO.runMs + METRO.dwellMs + METRO.runMs / 2)[0]!;
    expect(returning.dir).toBe(-1);
    expect(returning.x).toBeLessThan(METRO.stationXs[1]! - 100);
  });

  it('passenger heads change between cycles (boarding, alighting) and stay 3–8', () => {
    let changed = false;
    for (let cycle = 1; cycle < 30; cycle++) {
      for (const car of [0, 1, 2]) {
        const a = trainsAt(cycle * METRO.dwellMs)[0]!.heads[car]!;
        const b = trainsAt((cycle + 1) * METRO.dwellMs)[0]!.heads[car]!;
        expect(a).toBeGreaterThanOrEqual(3);
        expect(a).toBeLessThanOrEqual(METRO.maxHeads);
        if (a !== b) changed = true;
      }
    }
    expect(changed).toBe(true); // the train is alive, not a static prop
  });
});

describe('MRT rides — fare, hours, direction', () => {
  it('₱35 fare, 14 minutes, 5AM–10PM — the data contract', () => {
    expect(data.transport.mrt).toEqual({ fareCentavos: 3500, minutes: 14, startHour: 5, endHour: 22 });
  });

  it('rides only between the two stations, at service hours, at exact fare', () => {
    const { sim, wallet, ledger } = makeGame();
    expect(sim.rideMrt('poi_jeepney_terminal').ok).toBe(false); // not a station
    const r = sim.rideMrt('poi_mrt_san_isidro');
    expect(r.ok).toBe(true);
    expect(wallet.total()).toBe(500000 - 3500);
    expect(ledger.query().some((e) => e.reason.includes('MRT fare'))).toBe(true);
    const fresh = makeGame();
    fresh.sim.advanceMinutes(17 * 60); // 23:00 — sarado na (day starts 6AM)
    expect(fresh.sim.rideMrt('poi_mrt_san_isidro').ok).toBe(false);
  });

  it('rideMrt books the ride; finishRailCine flips the district (cinematic hand-off)', () => {
    const store = useGameStore;
    makeGame();
    store.setState({ activePoiId: 'poi_mrt_san_isidro', district: 'san_isidro', activeRide: null });
    actions.rideMrt();
    // the cinematic owns the flip: the ride is booked, the district waits
    expect(store.getState().activeRide?.vehicle).toBe('mrt');
    expect(store.getState().activeRide?.targetDistrict).toBe('metro');
    expect(store.getState().activeRide?.fromPoiId).toBe('poi_mrt_san_isidro');
    expect(store.getState().district).toBe('san_isidro');
    expect(store.getState().activePoiId).toBeNull();
    actions.finishRailCine(); // the scene calls this at the end of the ride
    expect(store.getState().district).toBe('metro');
    expect(store.getState().pendingTeleportPoiId).toBe('poi_metro_central');
    expect(store.getState().activeRide).toBeNull();
    // and back home
    store.setState({ activePoiId: 'poi_metro_central', pendingTeleportPoiId: null });
    actions.rideMrt();
    expect(store.getState().activeRide?.targetDistrict).toBe('san_isidro');
    actions.finishRailCine();
    expect(store.getState().district).toBe('san_isidro');
    expect(store.getState().pendingTeleportPoiId).toBe('poi_mrt_san_isidro');
    store.setState({ activePoiId: null, pendingTeleportPoiId: null, district: 'san_isidro', activeRide: null });
  });
});

describe('the Metropolis — real places, real jobs', () => {
  it('five metro POIs + the San Isidro terminal, all wired to the right kinds', () => {
    const kinds: Record<string, string> = {
      poi_mrt_san_isidro: 'travel',
      poi_metro_central: 'travel',
      poi_metro_east: 'travel',
      poi_metro_office: 'job_board',
      poi_metro_tech: 'job_board',
      poi_metro_market: 'market',
      poi_metro_plaza: 'park',
    };
    for (const [id, kind] of Object.entries(kinds)) {
      const poi = data.pois.find((p) => p.id === id);
      expect(poi, id).toBeDefined();
      expect(poi!.kind, id).toBe(kind);
    }
    // the market vendor survives the vendor diff
    const market = data.pois.find((p) => p.id === 'poi_metro_market')!;
    expect(market.vendorIds).toEqual(['shop_metro_lugawan']);
    expect(data.items.some((i) => i.vendors.includes('shop_metro_lugawan'))).toBe(true);
  });

  it('the district split: metro POIs never render in the barangay scene', () => {
    expect(isMetroPoi('poi_metro_office')).toBe(true);
    expect(isMetroPoi('poi_mrt_san_isidro')).toBe(false);
    const barangayCount = data.pois.filter((p) => !isMetroPoi(p.id)).length;
    expect(barangayCount).toBe(data.pois.length - 14); // 6 metro POIs + 3 LRT + 2 subway + seaport + airport + university
    expect(data.pois.filter((p) => isMetroPoi(p.id)).map((p) => p.id)).toEqual([
      'poi_metro_central', 'poi_metro_east', 'poi_metro_office', 'poi_metro_tech', 'poi_metro_market', 'poi_metro_plaza',
      'poi_metro_lrt_market', 'poi_metro_lrt_tech', 'poi_metro_lrt_office', 'poi_metro_subway_central', 'poi_metro_subway_east',
      'poi_metro_seaport', 'poi_metro_airport', 'poi_metro_university',
    ]);
  });

  it('corporate + tech jobs live in the metropolis with real gates', () => {
    const corp = data.jobs.find((j) => j.id === 'job_corporate_staff');
    expect(corp).toBeDefined();
    expect(corp!.locationId).toBe('poi_metro_office');
    expect(corp!.requires.educationTier).toBe(2);
    expect(corp!.requires.documents).toContain('doc_nbi');
    expect(corp!.skillMatch).toBe('intelligence');
    expect(corp!.promotion!.skills).toEqual({ intelligence: 0.8 });
    const tech = data.jobs.find((j) => j.id === 'job_tech_support');
    expect(tech!.locationId).toBe('poi_metro_tech');
    expect(tech!.skillMatch).toBe('technical');
    // employers exist and clock in at their POIs
    const hr = data.npcs.find((n) => n.id === 'npc_torre_hr');
    expect(hr!.poiId).toBe('poi_metro_office');
    const cto = data.npcs.find((n) => n.id === 'npc_tala_cto');
    expect(cto!.poiId).toBe('poi_metro_tech');
  });

  it('hiring math: a trained applicant passes, an untrained one fails', () => {
    // untrained: intelligence 0.5 (fresh start) vs the corporate ladder
    const weak = evaluateHiring({ skillMatch: 0.5, communication: 0.65, experience: 0.2, documentCompleteness: 1, reputation: 0.5 });
    expect(weak.accepted).toBe(false);
    // after study sessions push intelligence past 0.8
    const strong = evaluateHiring({ skillMatch: 0.85, communication: 0.65, experience: 0.45, documentCompleteness: 1, reputation: 0.5 });
    expect(strong.accepted).toBe(true);
  });

  it('scene wiring: BarangayScene filters metro POIs and MetroScene exists', async () => {
    const fs = import('node:fs/promises').then((fs) => fs);
    const barangay = await import('node:fs/promises').then((f) => f.readFile('src/game/scenes/BarangayScene.ts', 'utf-8'));
    expect(barangay).toContain("isMetroPoi(p.id)");
    expect(barangay).toContain("state.district === 'metro'");
    const canvas = await import('node:fs/promises').then((f) => f.readFile('src/ui/GameCanvas.tsx', 'utf-8'));
    expect(canvas).toContain('MetroScene');
    const modal = await import('node:fs/promises').then((f) => f.readFile('src/ui/InteractionModal.tsx', 'utf-8'));
    expect(modal).toContain('rideMrt');
    expect(await fs.then((f) => f.access('src/game/scenes/MetroScene.ts').then(() => 'ok')).catch(() => 'missing')).toBe('ok');
  });
});
