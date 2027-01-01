import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { toCentavos } from '../src/types/money';
import { saveDataSchema } from '../src/persistence/saveSchema';

const MALL = data.pois.find((p) => p.id === 'poi_mall')!;

describe('the mall — Sta. Elena Galleria (§17.3 shopping hub)', () => {
  it('exists east of Sta. Elena with four departments wired as vendors', () => {
    expect(MALL.kind).toBe('mall');
    expect(MALL.x).toBeGreaterThan(4600); // east end of Sta. Elena (r42 layout)
    expect(MALL.vendorIds).toEqual([
      'shop_mall_electronics', 'shop_mall_fashion', 'shop_mall_jewelry', 'shop_mall_grocery',
    ]);
  });

  it('the Sta. Elena line stops at the mall — and boarding works from San Isidro', () => {
    const line = data.transport.jeepneyRoutes.find((r) => r.id === 'route_sta_elena_line')!;
    expect(line.stopPoiIds).toContain('poi_mall');
    const { sim } = makeGame();
    expect(sim.boardJeepney('poi_mall', 'poi_jeepney_terminal').ok).toBe(true);
  });

  it('carries the wishlist: cellphone, laptop, bag, shoes, watch, jewelry', () => {
    const names = data.items.filter((i) => MALL.vendorIds.some((v) => i.vendors.includes(v))).map((i) => i.id);
    for (const id of [
      'item_cellphone', 'item_laptop', 'item_earbuds', 'item_powerbank',
      'item_sneakers', 'item_leather_bag', 'item_hoodie', 'item_perfume',
      'item_wristwatch', 'item_necklace', 'item_earrings', 'item_grocery_bundle',
    ]) {
      expect(names).toContain(id);
    }
    // price ordering sanity: groceries ≪ laptop
    const price = (id: string): number =>
      data.items.find((i) => i.id === id)!.basePriceCentavos;
    expect(price('item_grocery_bundle')).toBeLessThan(price('item_cellphone'));
    expect(price('item_cellphone')).toBeLessThan(price('item_laptop'));
  });

  it('an expensive purchase drains cash first, then pulls the rest from the bank', () => {
    const { sim, wallet, ledger } = makeGame();
    // ₱3,000 cash in pocket, the rest in savings — the smartphone is ₱5,000
    wallet.restore({ cash: toCentavos(300000), bank: toCentavos(400000) });
    const before = wallet.total();
    const r = sim.buyItem('item_cellphone', 'poi_mall');
    expect(r.ok).toBe(true);
    expect(wallet.balance().cash).toBe(toCentavos(0));
    expect(wallet.balance().bank).toBe(toCentavos(200000));
    expect(wallet.total()).toBe(before - 500000);
    // exactly one ledger row (§9.8 invariant 3+4)
    const rows = ledger.query().filter((e) => e.reason.includes('Smartphone'));
    expect(rows).toHaveLength(1);
  });

  it('consuming luxuries lifts mood hard (that is their mechanic)', () => {
    const { sim, needs, wallet } = makeGame();
    wallet.credit(toCentavos(1000000), 'bank'); // afford the good life
    sim.buyItem('item_wristwatch', 'poi_mall');
    const before = needs.get().mood;
    sim.consumeItem('item_wristwatch');
    expect(needs.get().mood).toBeGreaterThanOrEqual(before + 15);
  });

  it('mall rides end at the doorstep (scene drop math mirrors the stop)', () => {
    // engine-side: the trip costs the Sta. Elena line fare
    const { sim, wallet } = makeGame();
    const fare = wallet.total();
    sim.boardJeepney('poi_mall', 'poi_jeepney_terminal');
    expect(wallet.total()).toBe(fare - 1800);
    expect(saveDataSchema.safeParse(sim.exportSave()).success).toBe(true);
  });
});
