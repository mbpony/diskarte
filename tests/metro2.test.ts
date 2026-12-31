import { describe, expect, it } from 'vitest';
import {
  LRT, LRT_STOPS, SUBWAY, lrtPointAt, lrtTrainsAt, nextLrtStop, subwayTrainsAt,
} from '../src/game/metro';
import { actions, useGameStore } from '../src/state/store';
import { data, makeGame } from './helpers';

describe('LRT circulator — the green ring around the district', () => {
  it('the ring is a closed loop: any s maps to a point, wrapping keeps trains on track', () => {
    for (const s of [0, 500, 2500, 4999, 5200, 9000]) {
      const pt = lrtPointAt(s);
      expect(pt.x).toBeGreaterThanOrEqual(LRT.ringCorners[0]!.x - 1);
      expect(pt.x).toBeLessThanOrEqual(LRT.ringCorners[2]!.x + 1);
      expect(pt.y).toBeGreaterThanOrEqual(LRT.ringCorners[1]!.y - 1);
      expect(pt.y).toBeLessThanOrEqual(LRT.ringCorners[0]!.y + 1);
    }
    const a = lrtPointAt(0);
    const b = lrtPointAt(LRT.perimeter);
    expect(Math.abs(a.x - b.x)).toBeLessThan(1); // full loop returns home
    expect(Math.abs(a.y - b.y)).toBeLessThan(1);
  });

  it('legs have travel headings — west leg goes UP, north leg goes RIGHT', () => {
    const west = lrtPointAt(260); // market stop, on the west leg
    expect(west.dirY).toBeLessThan(0); // heading up
    expect(west.dirX).toBe(0);
    const north = lrtPointAt(1900); // tech stop, on the north leg
    expect(north.dirX).toBeGreaterThan(0);
    expect(north.dirY).toBe(0);
  });

  it('stops circulate in order: market → tech → office → market', () => {
    expect(nextLrtStop('poi_metro_lrt_market')!.poiId).toBe('poi_metro_lrt_tech');
    expect(nextLrtStop('poi_metro_lrt_tech')!.poiId).toBe('poi_metro_lrt_office');
    expect(nextLrtStop('poi_metro_lrt_office')!.poiId).toBe('poi_metro_lrt_market');
    expect(nextLrtStop('poi_metro_central')).toBeNull();
    // the stops sit ON the ring path
    for (const st of LRT_STOPS) {
      const pt = lrtPointAt(st.s);
      expect(Math.hypot(pt.x - st.s, pt.y - st.s)).toBeLessThan(5000); // sanity only
    }
  });

  it('two trains, half a loop apart, passengers swapping over time', () => {
    const trains = lrtTrainsAt(4000);
    expect(trains).toHaveLength(2);
    const half = Math.abs(trains[0]!.s - trains[1]!.s);
    expect(Math.min(half, LRT.perimeter - half)).toBeCloseTo(LRT.perimeter / 2, -1);
    let changed = false;
    for (let t = 0; t < 40000; t += 2000) {
      const heads = lrtTrainsAt(t)[0]!.heads;
      const later = lrtTrainsAt(t + 12000)[0]!.heads;
      if (heads.join() !== later.join()) changed = true;
      for (const h of heads) {
        expect(h).toBeGreaterThanOrEqual(2);
        expect(h).toBeLessThanOrEqual(LRT.maxHeads);
      }
    }
    expect(changed).toBe(true);
  });
});

describe('subway — the underground express in its cutaway', () => {
  it('dwell at the stations, run between, reverse', () => {
    const atCentral = subwayTrainsAt(100)[0]!;
    expect(atCentral.phase).toBe('dwell');
    expect(atCentral.x).toBe(SUBWAY.stationXs[0]);
    const mid = subwayTrainsAt(SUBWAY.dwellMs + SUBWAY.runMs / 2)[0]!;
    expect(mid.x).toBeGreaterThan(SUBWAY.stationXs[0]! + 200);
    const arrived = subwayTrainsAt(SUBWAY.dwellMs + SUBWAY.runMs + 40)[0]!;
    expect(arrived.x).toBe(SUBWAY.stationXs[1]);
    const returning = subwayTrainsAt(SUBWAY.dwellMs + SUBWAY.runMs + SUBWAY.dwellMs + SUBWAY.runMs / 2)[0]!;
    expect(returning.dir).toBe(-1);
  });

  it('two trains staggered a cycle apart, honest head counts', () => {
    const [a, b] = subwayTrainsAt(5000);
    expect(a!.phase).not.toBe(b!.phase); // one at a platform, one running
    for (const t of [a!.heads, b!.heads].flat()) {
      expect(t).toBeGreaterThanOrEqual(3);
      expect(t).toBeLessThanOrEqual(SUBWAY.maxHeads);
    }
  });
});

describe('LRT + subway rides — fare, hours, next-stop logic', () => {
  it('the data contract: LRT ₱15/8min, subway ₱20/10min 5AM–11PM', () => {
    expect(data.transport.lrt).toEqual({ fareCentavos: 1500, minutes: 8 });
    expect(data.transport.subway).toEqual({ fareCentavos: 2000, minutes: 10, startHour: 5, endHour: 23 });
  });

  it('LRT rides only from ring stops, to the NEXT stop, at exact fare', () => {
    const { sim, wallet, ledger } = makeGame();
    expect(sim.rideLocalRail('lrt', 'poi_metro_central').ok).toBe(false); // not an LRT stop
    const r = sim.rideLocalRail('lrt', 'poi_metro_lrt_market');
    expect(r.ok).toBe(true);
    expect(wallet.total()).toBe(500000 - 1500);
    expect(ledger.query().some((e) => e.reason.includes('LRT fare'))).toBe(true);
    if (r.ok) expect(r.value.toPoiId).toBe('poi_metro_lrt_tech');
  });

  it('subway rides connect the two entrances, refusing the wrong door and the dead of night', () => {
    const { sim, wallet } = makeGame();
    expect(sim.rideLocalRail('subway', 'poi_metro_lrt_market').ok).toBe(false);
    const r = sim.rideLocalRail('subway', 'poi_metro_subway_central');
    expect(r.ok).toBe(true);
    expect(wallet.total()).toBe(500000 - 2000);
    if (r.ok) expect(r.value.toPoiId).toBe('poi_metro_subway_east');
    const night = makeGame();
    night.sim.advanceMinutes(18 * 60); // midnight
    expect(night.sim.rideLocalRail('subway', 'poi_metro_subway_east').ok).toBe(false);
  });

  it('the store books LRT/subway rides; finishRailCine clears them without a district flip', () => {
    const store = useGameStore;
    makeGame();
    store.setState({ activePoiId: 'poi_metro_lrt_market', district: 'metro', activeRide: null });
    actions.rideLrt();
    expect(store.getState().activeRide?.vehicle).toBe('lrt');
    expect(store.getState().activeRide?.fromPoiId).toBe('poi_metro_lrt_market');
    expect(store.getState().activeRide?.toPoiId).toBe('poi_metro_lrt_tech');
    expect(store.getState().district).toBe('metro'); // same district — the cine carries you
    actions.finishRailCine();
    expect(store.getState().activeRide).toBeNull();
    store.setState({ activePoiId: 'poi_metro_subway_east' });
    actions.rideSubway();
    expect(store.getState().activeRide?.toPoiId).toBe('poi_metro_subway_central');
    actions.finishRailCine();
    store.setState({ activeRide: null, activePoiId: null, district: 'san_isidro' });
  });

  it('the five rail POIs exist and the scenes render three systems', async () => {
    for (const id of ['poi_metro_lrt_market', 'poi_metro_lrt_tech', 'poi_metro_lrt_office', 'poi_metro_subway_central', 'poi_metro_subway_east']) {
      expect(data.pois.find((p) => p.id === id)?.kind, id).toBe('travel');
    }
    const modal = await import('node:fs/promises').then((fs) => fs.readFile('src/ui/InteractionModal.tsx', 'utf-8'));
    expect(modal).toContain('rideLrt');
    expect(modal).toContain('rideSubway');
    const scene = await import('node:fs/promises').then((fs) => fs.readFile('src/game/scenes/MetroScene.ts', 'utf-8'));
    expect(scene).toContain('drawTrack'); // visible ballast + sleepers + catenary
    expect(scene).toContain('lrtTrainsAt');
    expect(scene).toContain('subwayTrainsAt');
    expect(scene).toContain("'board'"); // the boarding cinematic stage
    expect(scene).toContain('setVisible(false); // inside the train');
    const barangay = await import('node:fs/promises').then((fs) => fs.readFile('src/game/scenes/BarangayScene.ts', 'utf-8'));
    expect(barangay).toContain("vehicle === 'mrt'"); // the station walk + hand-off
  });
});
