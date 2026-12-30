import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { Rng } from '../src/core/rng/rng';
import { toCentavos } from '../src/types/money';

// §26 property tests: random transaction sequences never produce negative
// balances or an unbalanced ledger — every centavo stays accounted for.
describe('money conservation under random play (GDD §25.13, §26)', () => {
  const START_CASH = 500000;

  function invariants(tag: string, g: ReturnType<typeof makeGame>, it_: number, step: number): void {
    const { wallet, ledger, needs, clock, sim } = g;
    const balance = wallet.balance();
    expect(balance.cash, `${tag} cash≥0 i${it_} s${step}`).toBeGreaterThanOrEqual(0);
    expect(balance.bank, `${tag} bank≥0 i${it_} s${step}`).toBeGreaterThanOrEqual(0);
    const total = wallet.total();
    // Ledger amounts are absolute; the sign comes from the kind
    // (salary inflow, event either way, purchase/contribution/tax outflow).
    // balanceAfter is the authoritative chain.
    const signed = (e: { kind: string; amount: number }): number =>
      e.kind === 'salary' || (e.kind === 'event' && e.amount >= 0)
        ? e.amount
        : e.kind === 'event'
          ? e.amount
          : -e.amount;
    const ledgerSum = ledger.query().reduce((s, e) => s + signed(e), 0);
    expect(total, `${tag} conservation i${it_} s${step}`).toBe(START_CASH + ledgerSum);
    const entries = ledger.query();
    const last = entries.length > 0 ? entries[entries.length - 1] : undefined;
    if (last) expect(last.balanceAfter, `${tag} balanceAfter i${it_} s${step}`).toBe(total);
    const needsState = needs.get();
    for (const v of [needsState.hunger, needsState.energy, needsState.mood]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
    const now = clock.now();
    expect(now.day).toBeGreaterThanOrEqual(1);
    expect(now.minutes).toBeGreaterThanOrEqual(0);
    expect(now.minutes).toBeLessThan(1440);
    // prices stay integer centavos with a floor
    const p = sim.priceOf('item_pandesal');
    expect(Number.isInteger(p)).toBe(true);
    expect(p).toBeGreaterThanOrEqual(100);
  }

  it('300 random 40-step sequences keep the ledger balanced', () => {
    const vendorPois = data.pois.filter((p) => p.vendorIds.length > 0).map((p) => p.id);
    const stopPois = data.transport.jeepneyRoutes[0]!.stopPoiIds;
    for (let i = 0; i < 300; i++) {
      const g = makeGame(i);
      const rng = new Rng(i * 7919);
      const jobApplied = { done: false };
      for (let step = 0; step < 40; step++) {
        const roll = rng.next();
        const { sim, documents } = g;
        if (roll < 0.18) {
          sim.buyItem(data.items[rng.int(0, data.items.length - 1)]!.id, vendorPois[rng.int(0, vendorPois.length - 1)]!);
        } else if (roll < 0.32) {
          const held = data.items.find((it) => g.inventory.count(it.id) > 0);
          if (held) sim.consumeItem(held.id);
        } else if (roll < 0.42) {
          sim.advanceMinutes(rng.int(15, 600));
        } else if (roll < 0.5) {
          if (rng.next() < 0.3) sim.acquireDocument(data.documents[rng.int(0, data.documents.length - 1)]!.id);
          void documents;
        } else if (roll < 0.58) {
          if (!jobApplied.done) {
            jobApplied.done = true;
            sim.acquireDocument('doc_barangay_clearance');
            sim.acquireDocument('doc_resume');
          }
          sim.applyToJob(data.jobs[rng.int(0, data.jobs.length - 1)]!.id);
        } else if (roll < 0.66) {
          sim.workShift('poi_sari_sari');
        } else if (roll < 0.72) {
          sim.sleep();
        } else if (roll < 0.8) {
          sim.boardJeepney(stopPois[rng.int(0, stopPois.length - 1)]!, stopPois[rng.int(0, stopPois.length - 1)]!);
        } else if (roll < 0.86) {
          sim.tricycleHop('poi_tricycle_terminal', data.pois[rng.int(0, data.pois.length - 1)]!.id);
        } else if (roll < 0.92) {
          const favor = data.favors[rng.int(0, data.favors.length - 1)]!;
          if (rng.next() < 0.5) sim.acceptFavor(favor.id, favor.poiId);
          else sim.completeFavor(favor.id, favor.poiId);
        } else if (roll < 0.96) {
          g.tx.salary(toCentavos(rng.int(100, 50000)), 'random windfall');
        } else {
          sim.train(data.training[rng.int(0, data.training.length - 1)]!.id, 'poi_employment_center');
        }
        invariants(`seed${i}`, g, i, step);
      }
    }
  });

  it('rejections never move money', () => {
    const { sim, wallet } = makeGame(3);
    wallet.debit(toCentavos(499000)); // leave ₱10
    const before = wallet.total();
    expect(sim.buyItem('item_silog', 'poi_karinderya').ok).toBe(false);
    expect(sim.acquireDocument('doc_medical').ok).toBe(false);
    expect(sim.train('train_communication', 'poi_employment_center').ok).toBe(false);
    expect(wallet.total()).toBe(before);
  });
});
