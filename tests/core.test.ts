import { describe, expect, it } from 'vitest';
import { formatPeso, pesosToCentavos, toCentavos } from '../src/types/money';
import { evaluateHiring } from '../src/core/career/hiring';
import { Wallet } from '../src/core/finance/wallet';
import { Ledger } from '../src/core/finance/ledger';
import { TransactionService } from '../src/core/finance/transaction';
import { Inventory } from '../src/core/inventory/inventory';
import { Needs } from '../src/core/needs/needs';
import { Clock } from '../src/core/time/clock';
import { Rng } from '../src/core/rng/rng';
import { PriceEngine } from '../src/core/economy/priceEngine';
import { Scheduler } from '../src/core/npc/scheduler';

describe('money', () => {
  it('stores integer centavos and rejects fractions', () => {
    expect(pesosToCentavos(5000)).toBe(500000);
    expect(toCentavos(123)).toBe(123);
    expect(() => toCentavos(12.34)).toThrow();
  });
  it('formats as Philippine peso', () => {
    expect(formatPeso(toCentavos(500000))).toBe('₱5,000.00');
  });
});

describe('wallet + ledger + transactions', () => {
  it('starts with ₱5,000 and debits atomically', () => {
    const w = new Wallet();
    expect(w.balance().cash).toBe(500000);
    const l = new Ledger();
    const tx = new TransactionService(w, l);
    expect(tx.purchase(pesosToCentavos(1000), 'Rent').ok).toBe(true);
    expect(w.balance().cash).toBe(400000);
    expect(l.query()[0]?.reason).toBe('Rent');
  });
  it('rejects overspend and records salary in bank', () => {
    const w = new Wallet();
    const l = new Ledger();
    const tx = new TransactionService(w, l);
    expect(tx.purchase(pesosToCentavos(6000), 'Too much').ok).toBe(false);
    expect(tx.salary(pesosToCentavos(750), 'Day wage').ok).toBe(true);
    expect(w.balance().bank).toBe(75000);
  });
});

describe('needs, inventory, clock, rng', () => {
  it('decays needs and clamps at 0', () => {
    const n = new Needs();
    n.decay(10);
    expect(n.get().hunger).toBe(0);
    expect(n.get().energy).toBe(0);
  });
  it('tracks inventory', () => {
    const inv = new Inventory();
    inv.add('item_pandesal', 2);
    expect(inv.has('item_pandesal', 2)).toBe(true);
    expect(inv.remove('item_pandesal', 3).ok).toBe(false);
  });
  it('advances the clock 15 min per real minute', () => {
    const c = new Clock();
    c.tick(60_000);
    expect(c.now().minutes).toBe(6 * 60 + 15);
  });
  it('is deterministic for a seed', () => {
    expect(new Rng(42).int(1, 100)).toBe(new Rng(42).int(1, 100));
  });
});

describe('economy + npc', () => {
  it('drifts prices within ±8%', () => {
    const p = new PriceEngine(7);
    p.setBase('item_pandesal', toCentavos(1500));
    const before = p.priceOf('item_pandesal');
    p.applyWeeklyDrift(7);
    const after = p.priceOf('item_pandesal');
    expect(Math.abs(after - before) / before).toBeLessThanOrEqual(0.08);
  });
  it('resolves NPC location by hour', () => {
    const s = new Scheduler([{ npcId: 'npc_aling_rosa', role: 'owner', startHour: 6, endHour: 21, poiId: 'poi_sari_sari' }]);
    expect(s.whereIs('npc_aling_rosa', 12)).toBe('poi_sari_sari');
    expect(s.whereIs('npc_aling_rosa', 23)).toBeNull();
  });
});

describe('hiring odds', () => {
  it('accepts a well-qualified applicant', () => {
    const r = evaluateHiring({ skillMatch: 0.9, communication: 0.8, experience: 0.6, documentCompleteness: 1, reputation: 0.7 });
    expect(r.accepted).toBe(true);
    expect(r.score).toBeGreaterThanOrEqual(0.55);
  });
  it('rejects a missing-document applicant with an actionable reason', () => {
    // GDD §12.6: 0.35×0.7 + 0.25×0.6 + 0.20×0.3 + 0.10×0 + 0.10×0.5 = 0.505 < 0.55
    const r = evaluateHiring({ skillMatch: 0.7, communication: 0.6, experience: 0.3, documentCompleteness: 0, reputation: 0.5 });
    expect(r.accepted).toBe(false);
    expect(r.reason).toMatch(/documents/i);
  });
});
