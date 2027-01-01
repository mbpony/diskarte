import { describe, expect, it } from 'vitest';
import {
  advanceFarmDay, CROPS, cropById, harvestPlot, isGrown, newFarm,
  PLOT_COUNT, plantPlot, tillPlot, waterPlot, type FarmState,
} from '../src/game/farming';
import { actions, useGameStore } from '../src/state/store';
import { data, makeGame } from './helpers';

const planted = (cropId: string, over: Partial<{ growth: number; watered: boolean }> = {}): FarmState => {
  const f = newFarm();
  tillPlot(f, 0);
  plantPlot(f, 0, cropId);
  if (over.watered) waterPlot(f, 0);
  f[0]!.growth = over.growth ?? 0;
  return f;
};

describe('bukid — pure farming engine', () => {
  it('crop catalog: unique ids, profitable, sane durations', () => {
    expect(CROPS.length).toBeGreaterThanOrEqual(5);
    const ids = new Set(CROPS.map((c) => c.id));
    expect(ids.size).toBe(CROPS.length);
    for (const c of CROPS) {
      expect(c.sellCentavos, c.id).toBeGreaterThan(c.seedCostCentavos);
      expect(c.growDays, c.id).toBeGreaterThanOrEqual(2);
      expect(c.growDays, c.id).toBeLessThanOrEqual(6);
      expect(data.items.find((i) => i.id === c.seedItemId), c.id).toBeDefined();
      expect(data.items.find((i) => i.id === c.produceItemId), c.id).toBeDefined();
    }
  });

  it('full lifecycle: plow → plant → water → days → harvest → tilled again', () => {
    const f = newFarm();
    expect(f).toHaveLength(PLOT_COUNT);
    expect(harvestPlot(f, 0)).toBeNull(); // grass plot yields nothing
    expect(tillPlot(f, 0)).toBe(true);
    expect(tillPlot(f, 0)).toBe(false); // already tilled
    expect(plantPlot(f, 0, 'sitaw')).toBe(true);
    expect(plantPlot(f, 1, 'sitaw')).toBe(false); // not tilled
    expect(waterPlot(f, 0)).toBe(true);
    expect(waterPlot(f, 0)).toBe(false); // already watered
    advanceFarmDay(f, false);
    expect(f[0]!.growth).toBe(1);
    waterPlot(f, 0);
    advanceFarmDay(f, false);
    expect(f[0]!.growth).toBe(2);
    waterPlot(f, 0);
    advanceFarmDay(f, false);
    expect(f[0]!.growth).toBe(3);
    expect(isGrown(f[0]!)).toBe(true);
    expect(harvestPlot(f, 0)).toBe('sitaw');
    expect(f[0]!.t).toBe('tilled'); // Stardew convention: soil stays
    expect(f[0]!.cropId).toBeNull();
    expect(isGrown(f[0]!)).toBe(false);
  });

  it('dry plots stall; rain waters every planted plot for free', () => {
    const dry = planted('kamatis');
    advanceFarmDay(dry, false);
    expect(dry[0]!.growth).toBe(0); // uhaw — walang laki
    const rainy = planted('kamatis');
    tillPlot(rainy, 3);
    plantPlot(rainy, 3, 'mais');
    const notices = advanceFarmDay(rainy, true);
    expect(rainy[0]!.growth).toBe(1);
    expect(rainy[3]!.growth).toBe(1);
    expect(rainy.every((p) => !p.watered)).toBe(true); // consumed nightly
    expect(notices.join(' ')).toContain('libreng dilig');
  });

  it('mais takes six watered days to ripen', () => {
    const f = planted('mais');
    for (let d = 0; d < 6; d++) {
      expect(isGrown(f[0]!)).toBe(false);
      waterPlot(f, 0);
      advanceFarmDay(f, false);
    }
    expect(isGrown(f[0]!)).toBe(true);
    expect(cropById('mais')!.growDays).toBe(6);
  });
});

describe('bukid — sim wiring (seeds, harvest, palengke, sleep, save)', () => {
  it('planting consumes a seed from the backpack; harvest adds produce; palengke pays', () => {
    const { sim, wallet } = makeGame();
    sim.buyItemBulk('item_binhi_kangkong', 'poi_public_market', 5); // palengke, qty ≥ 5
    expect(sim.seedCount('kangkong')).toBe(5);
    expect(sim.farmPlots()[0]!.t).toBe('grass');
    expect(sim.tillPlot(0).ok).toBe(true);
    expect(sim.plantPlot(0, 'kangkong').ok).toBe(true);
    expect(sim.seedCount('kangkong')).toBe(4);
    // force-ripen via the pure engine, then harvest through the sim
    const plots = sim.farmPlots();
    plots[0]!.growth = 2;
    expect(isGrown(plots[0]!)).toBe(true);
    const r = sim.harvestPlot(0);
    expect(r.ok).toBe(true);
    expect(sim.harvestPlot(0).ok).toBe(false); // already harvested
    const cashBefore = wallet.balance().cash;
    const sell = sim.sellProduce();
    expect(sell.ok).toBe(true);
    expect(wallet.balance().cash).toBe(cashBefore + 2000); // kangkong ₱20
    expect(sim.produceCounts()).toHaveLength(0);
    expect(sim.sellProduce().ok).toBe(false); // walang maiibenta
  });

  it('sleeping advances the farm day (watered plots grow overnight)', () => {
    const store = useGameStore;
    store.setState({ phase: 'playing', activePoiId: null, daySummary: null });
    const { sim } = store.getState();
    expect(sim.buyItemBulk('item_binhi_sitaw', 'poi_public_market', 5).ok).toBe(true);
    expect(sim.tillPlot(0).ok).toBe(true);
    expect(sim.plantPlot(0, 'sitaw').ok).toBe(true);
    expect(sim.waterPlot(0).ok).toBe(true);
    actions.sleep();
    expect(sim.farmPlots()[0]!.growth).toBeGreaterThanOrEqual(1); // bagyo rains also count
    store.setState({ phase: 'title' });
  });

  it('save round-trip: farm plots persist and restore', async () => {
    const { sim } = makeGame();
    expect(sim.buyItem('item_binhi_mais', 'poi_sari_sari').ok).toBe(true);
    sim.tillPlot(5);
    sim.plantPlot(5, 'mais');
    sim.waterPlot(5);
    const save = sim.exportSave();
    expect(save.farm).toHaveLength(PLOT_COUNT);
    expect(save.farm![5]).toMatchObject({ t: 'planted', cropId: 'mais', watered: true });
    const { saveDataSchema } = await import('../src/persistence/saveSchema');
    const parsed = saveDataSchema.parse(save);
    const fresh = makeGame();
    fresh.sim.applySave(parsed as typeof save);
    expect(fresh.sim.farmPlots()[5]).toMatchObject({ t: 'planted', cropId: 'mais', growth: 0, watered: true });
    // old saves without a farm field fall back to fresh grass
    const bare = makeGame();
    bare.sim.applySave({ ...parsed, farm: undefined } as typeof save);
    expect(bare.sim.farmPlots()[5]!.t).toBe('grass');
  });
});

describe('bukid — data + wiring', () => {
  it('poi_bukid: farm plot free of overlaps, south of the road, clear of the river', () => {
    const bukid = data.pois.find((p) => p.id === 'poi_bukid')!;
    expect(bukid).toBeDefined();
    expect(bukid.kind).toBe('farm');
    expect(bukid.brgy).toBe('sta_elena'); // r42 design: three-barangay layout
    expect(bukid.y).toBeGreaterThan(1840); // below the south sidewalk
    expect(bukid.x).toBeGreaterThan(3560); // east of the river, in Sta. Elena
    expect(bukid.x + bukid.w).toBeLessThan(5450); // west of the r42 paddy band
    for (const p of data.pois) {
      if (p.id === 'poi_bukid') continue;
      const apart = bukid.x + bukid.w <= p.x || p.x + p.w <= bukid.x || bukid.y + bukid.h <= p.y || p.y + p.h <= bukid.y;
      expect(apart, `overlaps ${p.id}`).toBe(true);
    }
  });

  it('seeds are buyable (sari-sari + palengke); produce matches CROPS sell price', () => {
    for (const c of CROPS) {
      const seed = data.items.find((i) => i.id === c.seedItemId)!;
      expect(seed.vendors).toContain('shop_sari_sari');
      expect(seed.vendors).toContain('shop_public_market'); // bulk seed runs sa palengke
      expect(seed.basePriceCentavos).toBe(c.seedCostCentavos);
      const produce = data.items.find((i) => i.id === c.produceItemId)!;
      expect(produce.category).toBe('food');
      expect(produce.basePriceCentavos).toBe(c.sellCentavos);
      expect(produce.vendors).toHaveLength(0); // galing sa bukid, hindi sa tindahan
    }
  });

  it('scene + modal wiring: plots, atmosphere, farm section, palengke block', async () => {
    const fs = await import('node:fs/promises');
    const scene = await fs.readFile('src/game/scenes/BarangayScene.ts', 'utf-8');
    expect(scene).toContain('refreshFarmPlots');
    expect(scene).toContain('updateLighting');
    expect(scene).toContain('MULTIPLY'); // day/night layer
    expect(scene).toContain('sim.farmPlots()');
    const modal = await fs.readFile('src/ui/InteractionModal.tsx', 'utf-8');
    expect(modal).toContain("poi.id === 'poi_bukid'");
    expect(modal).toContain('FarmSection');
    expect(modal).toContain("poi.id === 'poi_public_market'");
    expect(modal).toContain('sellProduce');
    expect(modal).toContain('forecastTomorrow'); // bagyo = libreng dilig hint
  });
});
