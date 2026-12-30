import { ok, err, type Result } from '../../types/result';
export class Inventory {
  private items = new Map<string, number>();
  add(itemId: string, qty = 1): Result<void> {
    if (qty <= 0) return err('Qty must be positive');
    this.items.set(itemId, (this.items.get(itemId) ?? 0) + qty);
    return ok(undefined);
  }
  remove(itemId: string, qty = 1): Result<void> {
    const have = this.items.get(itemId) ?? 0;
    if (have < qty) return err(`Not enough ${itemId}`);
    const remaining = have - qty;
    if (remaining === 0) this.items.delete(itemId);
    else this.items.set(itemId, remaining);
    return ok(undefined);
  }
  has(itemId: string, qty = 1): boolean { return (this.items.get(itemId) ?? 0) >= qty; }
  count(itemId: string): number { return this.items.get(itemId) ?? 0; }
  snapshot(): [string, number][] { return [...this.items.entries()]; }
  restore(pairs: [string, number][]): void { this.items = new Map(pairs); }
}
