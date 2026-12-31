import { toCentavos, type Centavos } from '../../types/money';
import { Rng } from '../rng/rng';

// §9.7: "Every price change has a logged cause shown in the market info panel."
export interface PriceChange {
  itemId: string;
  day: number;
  from: Centavos;
  to: Centavos;
  cause: string;
}

const CHANGE_LOG_CAP = 64; // ≥ item count (38) so day-7 drift never evicts

// Bounded price movement: ±8% per week, regional multiplier 0.75–1.35 (GDD §9.7).
export class PriceEngine {
  private prices = new Map<string, Centavos>();
  private changeLog: PriceChange[] = [];
  private rng: Rng;
  constructor(seed = 42) { this.rng = new Rng(seed); }
  setBase(itemId: string, base: Centavos): void { this.prices.set(itemId, base); }
  priceOf(itemId: string): Centavos {
    const p = this.prices.get(itemId);
    if (!p) throw new Error(`Unknown item: ${itemId}`);
    return p;
  }
  changes(): PriceChange[] { return [...this.changeLog]; }

  snapshot(): [string, number][] { return [...this.prices.entries()].map(([id, c]) => [id, c]); }
  changesSnapshot(): PriceChange[] { return this.changeLog.map((c) => ({ ...c })); }
  restore(pairs: [string, number][], changes?: PriceChange[]): void {
    this.prices = new Map(pairs.map(([id, n]) => [id, toCentavos(n)]));
    this.changeLog = (changes ?? []).map((c) => ({ ...c }));
  }

  applyWeeklyDrift(day: number, cause = 'Weekly market drift'): void {
    for (const [id, price] of this.prices) {
      const drift = (this.rng.next() - 0.5) * 0.16; // ±8%
      const next = Math.max(100, Math.round(price * (1 + drift)));
      if (next === price) continue;
      this.prices.set(id, toCentavos(next));
      this.changeLog.unshift({ itemId: id, day, from: price, to: toCentavos(next), cause });
      if (this.changeLog.length > CHANGE_LOG_CAP) this.changeLog.pop();
    }
  }
}
