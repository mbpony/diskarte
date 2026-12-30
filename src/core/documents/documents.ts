import { ok, err, type Result } from '../../types/result';

export interface PendingDocument { documentId: string; readyDay: number; }

// Tracks which documents the player owns and which are still being processed (GDD §12.4).
export class DocumentsService {
  private owned = new Set<string>();
  private pending: PendingDocument[] = [];

  isOwned(id: string): boolean { return this.owned.has(id); }
  isPending(id: string): boolean { return this.pending.some((p) => p.documentId === id); }
  canAcquire(id: string): boolean { return !this.isOwned(id) && !this.isPending(id); }
  ownedList(): string[] { return [...this.owned]; }
  pendingList(): PendingDocument[] { return [...this.pending]; }
  restore(owned: string[], pending: PendingDocument[]): void {
    this.owned = new Set(owned);
    this.pending = pending.map((p) => ({ ...p }));
  }

  acquire(id: string, day: number, waitDays: number): Result<void> {
    if (!this.canAcquire(id)) return err('Already owned or in progress');
    if (waitDays <= 0) {
      this.owned.add(id);
      return ok(undefined);
    }
    this.pending.push({ documentId: id, readyDay: day + waitDays });
    return ok(undefined);
  }

  // Called when a new day begins; returns ids that became ready.
  tickDay(day: number): string[] {
    const ready = this.pending.filter((p) => p.readyDay <= day).map((p) => p.documentId);
    this.pending = this.pending.filter((p) => p.readyDay > day);
    for (const id of ready) this.owned.add(id);
    return ready;
  }
}
