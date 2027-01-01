import { describe, expect, it } from 'vitest';
import { bulkTotal, BULK_MIN_QTY, MARKET_CLOSE_HOUR } from '../src/core/simulation';
import { makeGame, data } from './helpers';
import { toCentavos } from '../src/types/money';

const FISH = 'item_market_fish'; // ₱35, 15-min shop time

describe('§10.1 morning-only market stock', () => {
  it('sells in the morning, refuses after 12:00', () => {
    const { sim } = makeGame();
    sim.advanceMinutes(300); // 6:00 → 11:00 AM
    expect(sim.buyItem(FISH, 'poi_public_market').ok).toBe(true);

    sim.advanceMinutes(120); // 13:00 — past MARKET_CLOSE_HOUR
    const r = sim.buyItem(FISH, 'poi_public_market');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toMatch(/packed up/);
      expect(r.error).toMatch(/mornings only/);
      expect(r.error).toMatch(new RegExp(`before ${MARKET_CLOSE_HOUR}:00`));
    }
  });

  it('sells right up to the boundary and other stores are unaffected', () => {
    const { sim } = makeGame();
    sim.advanceMinutes(MARKET_CLOSE_HOUR * 60 - 360 - 1); // 11:59 AM
    expect(sim.buyItem(FISH, 'poi_public_market').ok).toBe(true);

    sim.advanceMinutes(121); // ~14:00 next activity
    expect(sim.buyItem('item_pandesal', 'poi_bakery').ok).toBe(true);
    expect(sim.buyItem('item_silog', 'poi_karinderya').ok).toBe(true);
  });
});

describe('§10.1 bulk pricing', () => {
  it('pure math: 10% off per unit at ×5, never before ×5', () => {
    expect(bulkTotal(toCentavos(3500), 5)).toBe(15750); // ceil(3500×5×0.9)
    expect(bulkTotal(toCentavos(1800), 7)).toBe(11340);
    expect(bulkTotal(toCentavos(1800), BULK_MIN_QTY - 1)).toBeNull();
    expect(bulkTotal(toCentavos(1800), 0)).toBeNull();
  });

  it('×5 buy: one transaction, one ledger row, stacked inventory, scaled time', () => {
    const { sim, inventory, ledger, clock } = makeGame();
    const r = sim.buyItemBulk(FISH, 'poi_public_market', 5);
    expect(r.ok).toBe(true);
    expect(inventory.count(FISH)).toBe(5);

    const rows = ledger.query().filter((e) => e.reason.includes('Fresh Tilapia ×5'));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.amount).toBe(15750);

    // 30 min per unit × 5
    expect(clock.now().minutes % 1440).toBe(360 + 150);

    if (r.ok) expect(r.value).toMatch(/bulk discount/);
  });

  it('rejects small quantities and non-market bulk', () => {
    const { sim } = makeGame();
    const small = sim.buyItemBulk(FISH, 'poi_public_market', 4);
    expect(small.ok).toBe(false);
    if (!small.ok) expect(small.error).toMatch(/at least 5/);

    const elsewhere = sim.buyItemBulk('item_pandesal', 'poi_bakery', 5);
    expect(elsewhere.ok).toBe(false);
    if (!elsewhere.ok) expect(elsewhere.error).toMatch(/one at a time/);
  });

  it('bulk failures speak the §17.5 error format', () => {
    const { sim, wallet } = makeGame();
    wallet.debit(toCentavos(490000)); // ₱10 left
    const r = sim.buyItemBulk(FISH, 'poi_public_market', 5); // needs ₱157.50
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toMatch(/need ₱157\.50/);
      expect(r.error).toMatch(/have ₱10/);
    }
  });

  it('morning gate applies to bulk too', () => {
    const { sim } = makeGame();
    sim.advanceMinutes(400); // 12:40 PM
    const r = sim.buyItemBulk(FISH, 'poi_public_market', 5);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/packed up/);
  });

  it('every market item is vendor-correct', () => {
    const market = data.pois.find((p) => p.id === 'poi_public_market')!;
    const catalog = data.items.filter((i) => i.vendors.some((v) => market.vendorIds.includes(v)));
    expect(catalog.map((i) => i.id)).toEqual([
      'item_market_fish', 'item_market_veg', 'item_market_fruit', 'item_ukay_hoodie', 'item_ukay_sneakers',
      // bukid seeds joined the palengke (bulk seed runs, qty ≥ 5, mornings)
      'item_binhi_kangkong', 'item_binhi_sitaw', 'item_binhi_kamote', 'item_binhi_kamatis', 'item_binhi_mais',
      'item_feeds', // bakuran feed runs — bulk at the palengke
    ]);
  });
});
