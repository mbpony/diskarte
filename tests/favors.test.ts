import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { FavorsService } from '../src/core/social/favors';
import { saveDataSchema } from '../src/persistence/saveSchema';

describe('FavorsService', () => {
  it('available → active → done → available after cooldown', () => {
    const f = new FavorsService();
    expect(f.isAvailable('fav_x', 1)).toBe(true);
    f.accept('fav_x');
    expect(f.isActive('fav_x')).toBe(true);
    expect(f.isAvailable('fav_x', 1)).toBe(false);
    f.complete('fav_x', 3, 4);
    expect(f.isActive('fav_x')).toBe(false);
    expect(f.cooldownReadyDay('fav_x')).toBe(7);
    expect(f.isAvailable('fav_x', 6)).toBe(false);
    expect(f.isAvailable('fav_x', 7)).toBe(true);
  });

  it('snapshots and restores', () => {
    const f = new FavorsService();
    f.accept('a');
    f.complete('b', 2, 3);
    const restored = new FavorsService();
    restored.restore(f.snapshot());
    expect(restored.isActive('a')).toBe(true);
    expect(restored.cooldownReadyDay('b')).toBe(5);
  });
});

describe('favors in the simulation (GDD §15.1)', () => {
  it('item favor: accept → requires the item → buy it → complete pays back with tip', () => {
    const { sim, wallet, career, inventory, ledger } = makeGame();
    // Rosa is on duty 6:00–21:00 at the sari-sari store; clock starts at 6:00 AM.
    expect(sim.acceptFavor('fav_rosa_load', 'poi_sari_sari').ok).toBe(true);
    expect(sim.completeFavor('fav_rosa_load', 'poi_sari_sari').ok).toBe(false); // no load yet
    expect(sim.buyItem('item_load_50', 'poi_sari_sari').ok).toBe(true); // −₱50
    expect(sim.completeFavor('fav_rosa_load', 'poi_sari_sari').ok).toBe(true); // +₱55 back
    expect(inventory.count('item_load_50')).toBe(0);
    expect(wallet.balance().cash).toBe(500000 - 5000 + 5500);
    expect(career.skills.reputation).toBeCloseTo(0.56);
    expect(ledger.query().some((e) => e.kind === 'event' && e.amount === 5500)).toBe(true);
  });

  it('errand favor: costs time and energy, feeds you at the karinderya', () => {
    const { sim, career, needs, clock } = makeGame();
    expect(sim.acceptFavor('fav_ben_kaldero', 'poi_karinderya').ok).toBe(true);
    const beforeMinutes = clock.now().minutes;
    expect(sim.completeFavor('fav_ben_kaldero', 'poi_karinderya').ok).toBe(true);
    expect(clock.now().minutes - beforeMinutes).toBe(40);
    expect(needs.get().hunger).toBeGreaterThan(40); // free meal
    expect(career.skills.reputation).toBeCloseTo(0.56);
    expect(career.skills.experience).toBeCloseTo(0.2); // errands don't build experience
  });

  it('respects cooldowns per favor', () => {
    const { sim } = makeGame();
    sim.acceptFavor('fav_domeng_tricycle', 'poi_tricycle_terminal');
    sim.completeFavor('fav_domeng_tricycle', 'poi_tricycle_terminal');
    // 2-day cooldown
    expect(sim.acceptFavor('fav_domeng_tricycle', 'poi_tricycle_terminal').ok).toBe(false);
    sim.advanceMinutes(2 * 1440);
    expect(sim.acceptFavor('fav_domeng_tricycle', 'poi_tricycle_terminal').ok).toBe(true);
  });

  it('enforces NPC duty hours and location', () => {
    const { sim, clock } = makeGame();
    expect(sim.acceptFavor('fav_rosa_load', 'poi_bakery').ok).toBe(false); // wrong POI
    clock.restore({ day: 1, minutes: 23 * 60, speed: 1 }); // 11 PM — everyone asleep
    expect(sim.acceptFavor('fav_rosa_load', 'poi_sari_sari').ok).toBe(false);
  });

  it('rejects completing a favor never accepted', () => {
    const { sim } = makeGame();
    expect(sim.completeFavor('fav_liza_sorting', 'poi_employment_center').ok).toBe(false);
  });

  it('blocks errands when exhausted', () => {
    const { sim, needs } = makeGame();
    sim.acceptFavor('fav_domeng_tricycle', 'poi_tricycle_terminal');
    needs.apply({ energy: -100 });
    expect(sim.completeFavor('fav_domeng_tricycle', 'poi_tricycle_terminal').ok).toBe(false);
  });

  it('favors survive a save/load roundtrip', () => {
    const { sim, favors } = makeGame();
    sim.acceptFavor('fav_cruz_meds', 'poi_clinic');
    sim.completeFavor('fav_cruz_meds', 'poi_clinic');
    const save = sim.exportSave();
    expect(saveDataSchema.safeParse(save).success).toBe(true);
    const restored = makeGame();
    restored.sim.applySave(save);
    expect(restored.favors.cooldownReadyDay('fav_cruz_meds')).toBe(favors.cooldownReadyDay('fav_cruz_meds'));
    expect(restored.favors.isActive('fav_cruz_meds')).toBe(false);
  });

  it('every favor references a real NPC on duty at its own POI', () => {
    const { scheduler } = makeGame();
    for (const fav of data.favors) {
      expect(data.npcs.some((n) => n.id === fav.npcId)).toBe(true);
      expect(data.npcs.find((n) => n.id === fav.npcId)?.poiId).toBe(fav.poiId);
      expect(scheduler.atPoi(fav.poiId, 10).includes(fav.npcId)).toBe(true);
    }
  });

  it('reputation from favors moves the hiring needle', () => {
    const { sim, career } = makeGame();
    const repBefore = career.skills.reputation;
    for (const favId of ['fav_domeng_tricycle', 'fav_ben_kaldero']) {
      sim.acceptFavor(favId, favId === 'fav_ben_kaldero' ? 'poi_karinderya' : 'poi_tricycle_terminal');
      expect(sim.completeFavor(
        favId,
        favId === 'fav_ben_kaldero' ? 'poi_karinderya' : 'poi_tricycle_terminal',
      ).ok).toBe(true);
    }
    expect(career.skills.reputation).toBeGreaterThan(repBefore + 0.1);
  });
});
