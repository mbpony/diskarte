import { describe, expect, it } from 'vitest';
import { data, makeGame } from './helpers';
import { BARANGAYS, barangayAtX, barangayById, zoneCenterX } from '../src/game/brgy';
import { actions, useGameStore } from '../src/state/store';
import { saveDataSchema } from '../src/persistence/saveSchema';

// r42: the world map hosts three named barangays — each POI belongs to one,
// each zone owns a band of the map, and the jeepney network connects them.

const ZONE_POIS = (id: string): typeof data.pois =>
  data.pois.filter((p) => p.brgy === id);

describe('barangay zones (r42)', () => {
  it('every POI declares a barangay from the official set', () => {
    for (const p of data.pois) {
      expect(['san_isidro', 'bagong_silang', 'sta_elena', 'metropolis', 'isla_bituin'], `${p.id} brgy=${p.brgy}`).toContain(p.brgy);
    }
  });

  it('the three land barangays have real establishments, spread across the map', () => {
    const si = ZONE_POIS('san_isidro');
    const bs = ZONE_POIS('bagong_silang');
    const se = ZONE_POIS('sta_elena');
    expect(si.length).toBeGreaterThanOrEqual(20); // the town proper
    expect(bs.length).toBeGreaterThanOrEqual(8); // uptown amenities
    expect(se.length).toBeGreaterThanOrEqual(12); // across the river
    // metro + island POIs keep their own scenes' tags
    expect(ZONE_POIS('metropolis').length).toBe(14);
    expect(ZONE_POIS('isla_bituin').length).toBe(6);
    // establishments are NOT lumped in one spot: the three zones sit in
    // disjoint x-bands with real distance between them
    const band = (id: string): [number, number] => {
      const xs = ZONE_POIS(id).map((p) => p.x);
      return [Math.min(...xs), Math.max(...xs)];
    };
    const [, siMax] = band('san_isidro');
    const [bsMin, bsMax] = band('bagong_silang');
    const [seMin, seMax] = band('sta_elena');
    expect(siMax).toBeLessThan(bsMin);
    expect(bsMax).toBeLessThan(seMin);
    expect(seMax - seMin).toBeGreaterThan(800); // Sta. Elena is its own town
  });

  it('zone metadata: anchors, boundaries, and lookup helpers', () => {
    expect(BARANGAYS.map((b) => b.id)).toEqual(['san_isidro', 'bagong_silang', 'sta_elena']);
    for (const b of BARANGAYS) {
      expect(data.pois.some((p) => p.id === b.anchorPoiId)).toBe(true);
      expect(b.name.length).toBeGreaterThan(5);
      expect(zoneCenterX(b)).toBeGreaterThan(b.xMin);
    }
    expect(barangayAtX(100).id).toBe('san_isidro');
    expect(barangayAtX(2279).id).toBe('san_isidro');
    expect(barangayAtX(2280).id).toBe('bagong_silang');
    expect(barangayAtX(3450).id).toBe('bagong_silang');
    expect(barangayAtX(3560).id).toBe('sta_elena');
    expect(barangayById('sta_elena')?.short).toBe('Sta. Elena');
    expect(barangayById('nope')).toBeUndefined();
  });

  it('the jeepney network reaches all three barangays (transfer at the terminal)', () => {
    const routes = data.transport.jeepneyRoutes;
    const serves = (poiId: string): string[] =>
      routes.filter((r) => r.stopPoiIds.includes(poiId)).map((r) => r.id);
    // zone anchors are all on some route
    for (const b of BARANGAYS) expect(serves(b.anchorPoiId).length).toBeGreaterThan(0);
    // the Bagong Silang loop shares a stop with the San Isidro network, and
    // the Sta. Elena line shares one too — so transfers exist
    const silang = routes.find((r) => r.id === 'route_silang_loop')!;
    const siNet = routes.filter((r) => r.id !== 'route_silang_loop');
    const shared = silang.stopPoiIds.filter((s) =>
      siNet.some((r) => r.stopPoiIds.includes(s)),
    );
    expect(shared.length).toBeGreaterThan(0);
    // no single route lumps every barangay together — you must ride, transfer,
    // ride again (that's the point of having barangays)
    for (const r of routes) {
      const zones = new Set(r.stopPoiIds.map((s) => data.pois.find((p) => p.id === s)?.brgy));
      expect(zones.size).toBeLessThanOrEqual(2);
    }
  });

  it('enterBarangay announces the crossing once; same-zone calls are silent', () => {
    const store = useGameStore;
    makeGame();
    store.setState({ barangay: 'san_isidro', toast: null });
    actions.enterBarangay('san_isidro');
    expect(store.getState().toast).toBeNull(); // no-op
    actions.enterBarangay('bagong_silang');
    expect(store.getState().barangay).toBe('bagong_silang');
    expect(store.getState().toast).toContain('Bagong Silang');
    actions.enterBarangay('bagong_silang');
    expect(store.getState().toast).toContain('Bagong Silang'); // unchanged toast
    store.setState({ barangay: 'san_isidro', toast: null });
  });

  it('the side rail opens and closes panels (and Escape dismisses them)', () => {
    const store = useGameStore;
    makeGame();
    store.setState({ sidePanel: null, activePoiId: 'poi_home', phoneOpen: false });
    actions.openSidePanel('bag');
    expect(store.getState().sidePanel).toBe('bag');
    expect(store.getState().activePoiId).toBeNull(); // panel takes over
    actions.openSidePanel('bag');
    expect(store.getState().sidePanel).toBeNull(); // toggle
    actions.openSidePanel('menu');
    actions.openSettings();
    actions.escapeTopModal();
    expect(store.getState().settingsOpen).toBe(false);
    actions.escapeTopModal();
    expect(store.getState().sidePanel).toBeNull();
    store.setState({ sidePanel: null, activePoiId: null });
  });

  it('barangay survives the save → load round trip (and old saves default home)', () => {
    const parsed = saveDataSchema.safeParse({
      ...makeGame().sim.exportSave(),
      barangay: 'sta_elena',
    });
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.barangay).toBe('sta_elena');
    const legacy = saveDataSchema.safeParse(makeGame().sim.exportSave());
    expect(legacy.success).toBe(true); // barangay optional — pre-r42 saves load
  });

  it('wiring: the HUD, rail and parchment theme are actually mounted', async () => {
    const fs = await import('node:fs/promises');
    const app = await fs.readFile('src/app/App.tsx', 'utf-8');
    expect(app).toContain('<HudCards />');
    expect(app).toContain('<RightRail />');
    expect(app).toContain('<SidePanels />');
    expect(app).not.toContain('<aside'); // panels live behind the rail now
    const hud = await fs.readFile('src/ui/HudCards.tsx', 'utf-8');
    expect(hud).toContain('Food');
    expect(hud).toContain('in the bank');
    const css = await fs.readFile('src/ui/styles.css', 'utf-8');
    expect(css).toContain('.pix-panel');
    expect(css).toContain('Pixelify Sans');
    const rail = await fs.readFile('src/ui/RightRail.tsx', 'utf-8');
    for (const label of ['Bag', 'Outfit', 'Phone', 'Goals', 'Menu']) expect(rail).toContain(label);
    const scene = await fs.readFile('src/game/scenes/BarangayScene.ts', 'utf-8');
    expect(scene).toContain('drawZoneArches');
    expect(scene).toContain('enterBarangay');
    // the pixel hero sprites exist for the key storefronts
    for (const tex of ['rentals', 'sari_sari', 'chapel', 'plaza', 'school', 'public_market', 'karinderya', 'bank']) {
      await fs.access(`public/game/${tex}.png`);
    }
    for (const tex of ['banana', 'bush', 'lamp', 'waiting_shed']) {
      await fs.access(`public/game/${tex}.png`);
    }
  });
});
