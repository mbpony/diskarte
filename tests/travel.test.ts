import { describe, expect, it } from 'vitest';
import {
  FERRY, PLANE, formatSlot, isIslaPoi, nextDeparture,
} from '../src/game/travel';
import { actions, useGameStore } from '../src/state/store';
import { data, makeGame } from './helpers';

describe('departures — the terminal clock is pure math', () => {
  it('ferry slots run every 90 minutes from 5:00 AM', () => {
    const d = nextDeparture(8 * 60 + 10, FERRY.startHour, FERRY.endHour, FERRY.slotEveryMin);
    expect(d!.slotMin).toBe(9 * 60 + 30); // 9:30 AM — the 8:00 slot already sailed
    expect(d!.waitMin).toBe(80);
    expect(formatSlot(d!.slotMin)).toBe('9:30 AM');
    // catching an exact slot minute rides right away
    const onTime = nextDeparture(8 * 60, FERRY.startHour, FERRY.endHour, FERRY.slotEveryMin);
    expect(onTime!.slotMin).toBe(8 * 60);
    expect(onTime!.waitMin).toBe(0);
  });

  it('closed terminals return null — before opening and after the last slot', () => {
    expect(nextDeparture(4 * 60, FERRY.startHour, FERRY.endHour, FERRY.slotEveryMin)).toBeNull();
    expect(nextDeparture(21 * 60 + 10, FERRY.startHour, FERRY.endHour, FERRY.slotEveryMin)).toBeNull();
    // the slot must not overshoot closing time
    expect(nextDeparture(20 * 60 + 20, FERRY.startHour, FERRY.endHour, FERRY.slotEveryMin)).toBeNull();
  });

  it('plane slots every 2 hours from 6:00', () => {
    const d = nextDeparture(6 * 60 + 1, PLANE.startHour, PLANE.endHour, PLANE.slotEveryMin);
    expect(d!.slotMin).toBe(8 * 60);
    expect(formatSlot(d!.slotMin)).toBe('8:00 AM');
  });
});

describe('inter-island rides — barko at eroplano', () => {
  it('the data contract: ferry ₱150/45min 5–21h, plane ₱800/25min 6–20h', () => {
    expect(data.transport.barko).toEqual({ fareCentavos: 15000, minutes: 45, startHour: 5, endHour: 21 });
    expect(data.transport.eroplano).toEqual({ fareCentavos: 80000, minutes: 25, startHour: 6, endHour: 20 });
  });

  it('ferry: metro seaport → Isla Bituin dock, exact fare, ledger reason', () => {
    const { sim, wallet, ledger } = makeGame();
    expect(sim.rideInterIsland('barko', 'poi_metro_central').ok).toBe(false); // not a ferry terminal
    const r = sim.rideInterIsland('barko', 'poi_metro_seaport');
    expect(r.ok).toBe(true);
    expect(wallet.total()).toBe(500000 - 15000);
    expect(ledger.query().some((e) => e.reason === 'Ferry fare')).toBe(true);
    if (r.ok) {
      expect(r.value.toPoiId).toBe('poi_isla_ferry');
      expect(r.value.district).toBe('isla');
    }
  });

  it('plane: back from the island airstrip → metro airport, exact fare', () => {
    const { sim, wallet } = makeGame();
    const r = sim.rideInterIsland('eroplano', 'poi_isla_airstrip');
    expect(r.ok).toBe(true);
    expect(wallet.total()).toBe(500000 - 80000);
    if (r.ok) {
      expect(r.value.toPoiId).toBe('poi_metro_airport');
      expect(r.value.district).toBe('metro');
    }
    expect(sim.rideInterIsland('eroplano', 'poi_isla_ferry').ok).toBe(false); // plane ≠ dock
  });

  it('both vehicles refuse the dead of night', () => {
    const nightFerry = makeGame();
    nightFerry.sim.advanceMinutes(17 * 60); // 23:00
    expect(nightFerry.sim.rideInterIsland('barko', 'poi_metro_seaport').ok).toBe(false);
    const nightPlane = makeGame();
    nightPlane.sim.advanceMinutes(16 * 60); // 22:00
    expect(nightPlane.sim.rideInterIsland('eroplano', 'poi_metro_airport').ok).toBe(false);
  });
});

describe('island flows — store, districts, the rest of the cove', () => {
  it('rideFerry books the ride; finishRailCine completes the district flip', () => {
    const store = useGameStore;
    makeGame();
    store.setState({ activePoiId: 'poi_metro_seaport', district: 'metro', activeRide: null });
    actions.rideFerry();
    expect(store.getState().activeRide?.vehicle).toBe('barko');
    expect(store.getState().activeRide?.targetDistrict).toBe('isla');
    expect(store.getState().district).toBe('metro'); // the cine owns the flip
    actions.finishRailCine();
    expect(store.getState().district).toBe('isla');
    expect(store.getState().pendingTeleportPoiId).toBe('poi_isla_ferry');
    expect(store.getState().activeRide).toBeNull();
    // the ride home
    store.setState({ activePoiId: 'poi_isla_airstrip', pendingTeleportPoiId: null });
    actions.ridePlane();
    expect(store.getState().activeRide?.targetDistrict).toBe('metro');
    actions.finishRailCine();
    expect(store.getState().district).toBe('metro');
    expect(store.getState().pendingTeleportPoiId).toBe('poi_metro_airport');
    store.setState({ activeRide: null, activePoiId: null, pendingTeleportPoiId: null, district: 'san_isidro' });
  });

  it('the island POIs exist with the right kinds and safe vendors', () => {
    const kinds: Record<string, string> = {
      poi_metro_seaport: 'travel',
      poi_metro_airport: 'travel',
      poi_isla_ferry: 'travel',
      poi_isla_airstrip: 'travel',
      poi_isla_resort: 'job_board',
      poi_isla_canteen: 'shop',
      poi_isla_village: 'market',
      poi_isla_lighthouse: 'park',
    };
    for (const [id, kind] of Object.entries(kinds)) {
      expect(data.pois.find((p) => p.id === id)?.kind, id).toBe(kind);
    }
    expect(data.pois.find((p) => p.id === 'poi_isla_canteen')!.vendorIds).toEqual(['shop_canteen_isla']);
    expect(data.items.some((i) => i.vendors.includes('shop_canteen_isla'))).toBe(true);
    expect(data.items.some((i) => i.vendors.includes('shop_village_isla'))).toBe(true);
  });

  it('the district split: island POIs never render in the barangay or metro scenes', () => {
    expect(isIslaPoi('poi_isla_resort')).toBe(true);
    expect(isIslaPoi('poi_metro_seaport')).toBe(false);
    const barangayCount = data.pois.filter((p) => !isMetroSafe(p.id) && !isIslaPoi(p.id)).length;
    expect(data.pois.filter((p) => isIslaPoi(p.id))).toHaveLength(6);
    function isMetroSafe(id: string): boolean {
      return id.startsWith('poi_metro_');
    }
    // barangay = total − metro POIs − island POIs
    expect(barangayCount).toBe(data.pois.length - 13 - 6); // 13 metro + 6 island POIs
  });

  it('the lighthouse and the metro plaza are rest spots; home still is not', () => {
    const { sim } = makeGame();
    expect(sim.restAtPark('poi_isla_lighthouse').ok).toBe(true);
    expect(sim.restAtPark('poi_metro_plaza').ok).toBe(true);
    expect(sim.restAtPark('poi_home').ok).toBe(false);
  });

  it('the resort job + manager live on the island and are wired everywhere', async () => {
    const job = data.jobs.find((j) => j.id === 'job_resort_guide');
    expect(job!.locationId).toBe('poi_isla_resort');
    expect(job!.requires.documents).toContain('doc_resume');
    expect(job!.promotion!.skills).toEqual({ communication: 0.75 });
    const npc = data.npcs.find((n) => n.id === 'npc_dalena');
    expect(npc!.poiId).toBe('poi_isla_resort');
    const scene = await import('node:fs/promises').then((fs) => fs.readFile('src/game/scenes/IslaScene.ts', 'utf-8'));
    expect(scene).toContain("isIslaPoi(p.id)");
    expect(scene).toContain("'barko'"); // arrival/departure cinematics
    expect(scene).toContain("'eroplano'");
    const metro = await import('node:fs/promises').then((fs) => fs.readFile('src/game/scenes/MetroScene.ts', 'utf-8'));
    expect(metro).toContain('startTerminalCine');
    expect(metro).toContain('startArrivalCine');
    const canvas = await import('node:fs/promises').then((fs) => fs.readFile('src/ui/GameCanvas.tsx', 'utf-8'));
    expect(canvas).toContain('IslaScene');
    const modal = await import('node:fs/promises').then((fs) => fs.readFile('src/ui/InteractionModal.tsx', 'utf-8'));
    expect(modal).toContain('rideFerry');
    expect(modal).toContain('ridePlane');
  });
});
