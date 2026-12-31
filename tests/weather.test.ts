import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { WEARABLES, SLOT_LABELS } from '../src/core/wardrobe';
import { saveDataSchema } from '../src/persistence/saveSchema';

describe('bagyo — the rain has teeth', () => {
  it('the payong is a sari-sari store staple — ₱120 in both barangays', () => {
    const item = data.items.find((i) => i.id === 'item_umbrella')!;
    expect(item.basePriceCentavos).toBe(12000);
    for (const v of ['shop_sari_sari', 'shop_convenience', 'shop_se_sari']) {
      expect(item.vendors).toContain(v);
    }
    const { sim } = makeGame();
    expect(sim.buyItem('item_umbrella', 'poi_sari_sari').ok).toBe(true);
  });

  it('a bagyo slows you down — until the payong is in hand', () => {
    const { sim } = makeGame();
    expect(sim.rainSlowdown()).toBe(false); // sunny day
    expect(sim.debugTriggerEvent('evt_bagyo')).toBe(true);
    expect(sim.rainSlowdown()).toBe(true); // soaked
    sim.equipItem('item_umbrella'); // not owned yet — no-op
    expect(sim.rainSlowdown()).toBe(true);
    sim.buyItem('item_umbrella', 'poi_sari_sari');
    sim.equipItem('item_umbrella');
    expect(sim.rainSlowdown()).toBe(false); // dry and moving
    sim.unequipItem('item_umbrella');
    expect(sim.rainSlowdown()).toBe(true); // holding it in the bag doesn't count — WEAR it
  });

  it('tricycles charge a tag-ulan surcharge — and the message says why', () => {
    const { sim, wallet, ledger } = makeGame();
    const r = sim.tricycleHop('poi_tricycle_terminal', 'poi_public_market');
    if (!r.ok) throw new Error(r.error);
    expect(r.value).toContain('₱15');
    expect(wallet.total()).toBe(498500); // ₱5,000 − ₱15

    sim.debugTriggerEvent('evt_bagyo');
    const rainy = sim.tricycleHop('poi_tricycle_terminal', 'poi_public_market');
    if (!rainy.ok) throw new Error(rainy.error);
    expect(rainy.value).toContain('tag-ulan surcharge');
    expect(wallet.total()).toBe(496000); // −₱25
    expect(ledger.query().some((e) => e.reason.includes('tag-ulan'))).toBe(true);
  });

  it('the jeepney fare is fixed — rain or shine, ₱12 to the market', () => {
    const { sim, wallet } = makeGame();
    sim.boardJeepney('poi_public_market', 'poi_jeepney_terminal');
    expect(wallet.total()).toBe(498800); // −₱12
    sim.debugTriggerEvent('evt_bagyo');
    sim.boardJeepney('poi_public_market', 'poi_jeepney_terminal');
    expect(wallet.total()).toBe(497600); // still ₱12 — fixed fare
  });

  it('the payong rides the wardrobe — hand slot, save-safe', () => {
    const { sim, wallet } = makeGame();
    expect(WEARABLES['item_umbrella']?.slot).toBe('hand');
    expect(SLOT_LABELS['hand']).toBe('Hand');
    sim.buyItem('item_umbrella', 'poi_sari_sari');
    sim.equipItem('item_umbrella');
    const save = sim.exportSave();
    expect(save.equipped).toContain('item_umbrella');
    expect(saveDataSchema.safeParse(save).success).toBe(true);
    const fresh = makeGame();
    fresh.sim.applySave(JSON.parse(JSON.stringify(save)));
    expect(fresh.sim.equippedIds()).toContain('item_umbrella');
    // ₱5,000 − ₱120 payong: the wardrobe pays for itself in saved surcharges
    expect(wallet.total()).toBe(488000);
  });
});
