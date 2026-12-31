import type { Centavos } from '../../types/money';
export interface LedgerEntry {
  id: string; ts: number; kind: string; amount: Centavos;
  balanceAfter: Centavos; reason: string; refId?: string;
}
export class Ledger {
  private entries: LedgerEntry[] = [];
  private seq = 0;
  // Optional observer (used by the Simulation's day-summary tracker).
  onRecord: ((entry: LedgerEntry) => void) | null = null;
  record(kind: string, amount: Centavos, balanceAfter: Centavos, reason: string, refId?: string): LedgerEntry {
    const entry: LedgerEntry = { id: `led_${++this.seq}`, ts: Date.now(), kind, amount, balanceAfter, reason, ...(refId ? { refId } : {}) };
    this.entries.push(entry);
    this.onRecord?.(entry);
    return entry;
  }
  query(filter?: { kind?: string }): LedgerEntry[] {
    return filter?.kind ? this.entries.filter((e) => e.kind === filter.kind) : [...this.entries];
  }
  get size(): number { return this.entries.length; }
  snapshot(limit = 30): LedgerEntry[] { return this.entries.slice(-limit); }
  restore(entries: LedgerEntry[]): void {
    this.entries = entries.map((e) => ({ ...e }));
    this.seq = entries.length;
  }
}
