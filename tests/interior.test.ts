import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { INTERIORS } from '../src/game/interiors';
import { useGameStore, actions } from '../src/state/store';

describe('interiors — the door is real (§17.2 instances)', () => {
  it('three venues have rooms: both chapels + the rec hall, all real POIs', () => {
    expect(Object.keys(INTERIORS).sort()).toEqual(['poi_chapel', 'poi_rec_hall', 'poi_se_chapel']);
    for (const cfg of Object.values(INTERIORS)) {
      expect(data.pois.find((p) => p.id === cfg.poiId), cfg.poiId).toBeDefined();
      expect(cfg.door.x).toBeGreaterThan(0);
      expect(cfg.door.y).toBeLessThanOrEqual(cfg.height);
    }
  });

  it('the chapel room: altar, flanking candlestands, and two pew columns', () => {
    const chapel = INTERIORS['poi_chapel']!;
    const kinds = chapel.props.map((p) => p.kind);
    expect(kinds.filter((k) => k === 'pew').length).toBeGreaterThanOrEqual(6);
    expect(kinds.filter((k) => k === 'candlestand').length).toBe(2);
    expect(kinds).toContain('altar');
    // interactive props all carry prompt labels
    for (const p of chapel.props) {
      if (['altar', 'candlestand'].includes(p.kind)) expect(p.label, p.kind).toBeTruthy();
    }
  });

  it('the rec hall room: two billiard tables and a dartboard on the wall', () => {
    const hall = INTERIORS['poi_rec_hall']!;
    const kinds = hall.props.map((p) => p.kind);
    expect(kinds.filter((k) => k === 'billiard').length).toBe(2);
    expect(kinds).toContain('dartboard');
    for (const p of hall.props) {
      if (['billiard', 'dartboard'].includes(p.kind)) expect(p.label, p.kind).toBeTruthy();
    }
  });

  it('entering closes the POI dialog and swaps in the room; exit drops you at the doorstep', () => {
    const store = useGameStore;
    store.setState({ activePoiId: 'poi_chapel', interiorPoiId: null, interiorPrompt: null });
    actions.enterInterior('poi_chapel');
    expect(store.getState().interiorPoiId).toBe('poi_chapel');
    expect(store.getState().activePoiId).toBeNull();
    expect(store.getState().toast).toContain('Pumasok');
    actions.exitInterior();
    expect(store.getState().interiorPoiId).toBeNull();
    expect(store.getState().pendingTeleportPoiId).toBe('poi_chapel');
    expect(store.getState().toast).toContain('Lumabas');
    store.setState({ pendingTeleportPoiId: null });
  });

  it('interiorActivate: prop prompts open the venue dialog, the door prompt exits', () => {
    const store = useGameStore;
    store.setState({ interiorPoiId: 'poi_rec_hall', interiorPrompt: { poiId: 'poi_rec_hall', label: 'Billiard table', kind: 'prop' } });
    actions.interiorActivate();
    expect(store.getState().activePoiId).toBe('poi_rec_hall'); // sections render over the room
    store.setState({ activePoiId: null, interiorPrompt: { poiId: 'poi_rec_hall', label: 'Lumabas', kind: 'door' } });
    actions.interiorActivate();
    expect(store.getState().interiorPoiId).toBeNull();
    store.setState({ pendingTeleportPoiId: null });
  });

  it('scene + UI wiring exists (rendering is browser-side; the contract is compile-level)', async () => {
    const read = (path: string): Promise<string> => import('node:fs/promises').then((fs) => fs.readFile(path, 'utf-8'));
    const scene = await read('src/game/scenes/InteriorScene.ts');
    expect(scene).toContain("super('Interior')");
    expect(scene).toContain('setZoom'); // zoomed top-down perspective
    expect(scene).toContain("scene.resume('Barangay')")
    const barangay = await read('src/game/scenes/BarangayScene.ts');
    expect(barangay).toContain("this.scene.launch('Interior')");
    expect(barangay).toContain('pendingTeleportPoiId'); // doorstep drop on exit
    const canvas = await read('src/ui/GameCanvas.tsx');
    expect(canvas).toContain('InteriorScene');
    const modal = await read('src/ui/InteractionModal.tsx');
    expect(modal).toContain('Pumasok');
    const touch = await read('src/ui/TouchControls.tsx');
    expect(touch).toContain('interiorActivate');
  });

  it('actions inside the room still work — candle light at the in-room altar', () => {
    // InteriorScene opens the venue dialog; the sim methods are POI-driven, so
    // the interior experience reuses the tested core: prove the loop end-to-end.
    const { sim } = makeGame();
    expect(sim.lightCandle('poi_chapel').ok).toBe(true);
    const { sim: sim2 } = makeGame();
    expect(sim2.playActivity('act_billiards', 'poi_rec_hall').ok).toBe(true);
  });
});
