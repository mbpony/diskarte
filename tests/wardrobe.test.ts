import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { WEARABLES, SLOT_LABELS } from '../src/core/wardrobe';
import { saveDataSchema } from '../src/persistence/saveSchema';
import { toCentavos } from '../src/types/money';

describe('wardrobe — wear what you earn', () => {
  it('the closet map covers tops, footwear, bags, and jewelry slots', () => {
    expect(WEARABLES['item_hoodie']?.slot).toBe('torso');
    expect(WEARABLES['item_ukay_hoodie']?.slot).toBe('torso');
    expect(WEARABLES['item_sneakers']?.slot).toBe('feet');
    expect(WEARABLES['item_ukay_sneakers']?.slot).toBe('feet');
    expect(WEARABLES['item_leather_bag']?.slot).toBe('bag');
    expect(WEARABLES['item_wristwatch']?.slot).toBe('wrist');
    expect(WEARABLES['item_necklace']?.slot).toBe('neck');
    expect(WEARABLES['item_earrings']?.slot).toBe('ears');
    expect(Object.keys(SLOT_LABELS)).toHaveLength(7); // torso, feet, bag, wrist, neck, ears, hand
  });

  it('you cannot wear what you do not own', () => {
    const { sim } = makeGame();
    expect(sim.equipItem('item_hoodie').ok).toBe(false);
    expect(sim.unequipItem('item_hoodie').ok).toBe(false);
  });

  it('buy ukay, wear ukay — the ₱80 starter fit from the palengke', () => {
    const { sim } = makeGame();
    expect(sim.buyItem('item_ukay_hoodie', 'poi_public_market').ok).toBe(true);
    expect(sim.buyItem('item_ukay_sneakers', 'poi_public_market').ok).toBe(true);
    expect(sim.equipItem('item_ukay_hoodie').ok).toBe(true);
    expect(sim.equipItem('item_ukay_sneakers').ok).toBe(true);
    expect(sim.equippedIds()).toHaveLength(2); // different slots stack
    const owned = sim.wearablesOwned();
    expect(owned.find((w) => w.itemId === 'item_ukay_hoodie')?.worn).toBe(true);
    expect(owned.find((w) => w.itemId === 'item_ukay_sneakers')?.worn).toBe(true);
  });

  it('one top at a time — equipping swaps, the old one goes back to the closet', () => {
    const { sim, wallet } = makeGame();
    wallet.credit(toCentavos(500000), 'cash');
    sim.buyItem('item_ukay_hoodie', 'poi_public_market');
    sim.buyItem('item_hoodie', 'poi_mall');
    sim.equipItem('item_ukay_hoodie');
    const r = sim.equipItem('item_hoodie');
    if (!r.ok) throw new Error(r.error);
    expect(r.value).toContain('Changed into');
    expect(sim.equippedIds()).toEqual(['item_hoodie']);
  });

  it('luxury accessories stack — watch, necklace, earrings, all at once', () => {
    const { sim, wallet } = makeGame();
    wallet.credit(toCentavos(3000000), 'bank');
    for (const id of ['item_wristwatch', 'item_necklace', 'item_earrings']) {
      expect(sim.buyItem(id, 'poi_mall').ok).toBe(true);
      expect(sim.equipItem(id).ok).toBe(true);
    }
    expect(sim.equippedIds()).toHaveLength(3);
    expect(sim.unequipItem('item_wristwatch').ok).toBe(true);
    expect(sim.equippedIds()).not.toContain('item_wristwatch');
    expect(sim.equipItem('item_wristwatch').ok).toBe(true); // and back on
  });

  it('equipped clothes ride the save file — and a forged save drops unowned items', () => {
    const { sim, wallet } = makeGame();
    wallet.credit(toCentavos(600000), 'cash');
    sim.buyItem('item_ukay_hoodie', 'poi_public_market');
    sim.buyItem('item_ukay_sneakers', 'poi_public_market');
    sim.equipItem('item_ukay_hoodie');
    const save = sim.exportSave();
    expect(save.equipped).toEqual(['item_ukay_hoodie']);
    expect(saveDataSchema.safeParse(save).success).toBe(true);

    const fresh = makeGame();
    fresh.sim.applySave(JSON.parse(JSON.stringify(save)));
    expect(fresh.sim.equippedIds()).toEqual(['item_ukay_hoodie']);

    const forged = { ...JSON.parse(JSON.stringify(save)), equipped: ['item_necklace'] };
    const fresh2 = makeGame();
    fresh2.sim.applySave(forged);
    expect(fresh2.sim.equippedIds()).toEqual([]); // never owned a necklace
  });

  it('using up the last worn item unequips it first', () => {
    const { sim } = makeGame();
    sim.buyItem('item_ukay_hoodie', 'poi_public_market');
    sim.equipItem('item_ukay_hoodie');
    expect(sim.consumeItem('item_ukay_hoodie').ok).toBe(true);
    expect(sim.equippedIds()).toEqual([]);
  });

  it('ukay fits are market-stall cheap — the mall is the premium option', () => {
    const ukayHoodie = data.items.find((i) => i.id === 'item_ukay_hoodie')!;
    const mallHoodie = data.items.find((i) => i.id === 'item_hoodie')!;
    expect(ukayHoodie.vendors).toContain('shop_public_market');
    expect(mallHoodie.vendors).toContain('shop_mall_fashion');
    expect(ukayHoodie.basePriceCentavos).toBeLessThan(mallHoodie.basePriceCentavos / 10);
    expect(ukayHoodie.basePriceCentavos).toBeGreaterThanOrEqual(8000);
  });
});
