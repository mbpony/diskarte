import { toCentavos, type Centavos } from '../../types/money';
import { Rng } from '../rng/rng';

// Bounded price movement: ±8% per week, regional multiplier 0.75–1.35 (GDD §9.7).
export class PriceEngine {
  private prices = new Map<string, Centavos>();
  private rng: Rng;
  constructor(seed = 42) { this.rng = new Rng(seed); }
  setBase(itemId: string, base: Centavos): void { this.prices.set(itemId, base); }
  priceOf(itemId: string): Centavos {
    const p = this.prices.get(itemId);
    if (!p) throw new Error(`Unknown item: ${itemId}`);
    return p;
  }
  snapshot(): [string, number][] { return [...this.prices.entries()].map(([id, c]) => [id, c]); }
  restore(pairs: [string, number][]): void {
    this.prices = new Map(pairs.map(([id, n]) => [id, toCentavos(n)]));
  }
  applyWeeklyDrift(): void {
    for (const [id, price] of this.prices) {
      const drift = (this.rng.next() - 0.5) * 0.16; // ±8%
      const next = Math.max(100, Math.round(price * (1 + drift)));
      this.prices.set(id, toCentavos(next));
    }
  }
}
