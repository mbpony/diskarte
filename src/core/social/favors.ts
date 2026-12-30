export type FavorStatus = 'active' | 'done';
export interface FavorEntry { status: FavorStatus; readyDay: number; }

// Favors available/accepted/cooldown per NPC (GDD §15.1: favor system, 5 NPCs).
// Availability is lazy: a completed favor returns to available once readyDay passes.
export class FavorsService {
  private state = new Map<string, FavorEntry>();

  isActive(id: string): boolean { return this.state.get(id)?.status === 'active'; }

  isAvailable(id: string, today: number): boolean {
    const e = this.state.get(id);
    return !e || (e.status === 'done' && e.readyDay <= today);
  }

  cooldownReadyDay(id: string): number | null {
    const e = this.state.get(id);
    return e?.status === 'done' ? e.readyDay : null;
  }

  accept(id: string): void { this.state.set(id, { status: 'active', readyDay: 0 }); }

  complete(id: string, today: number, cooldownDays: number): void {
    this.state.set(id, { status: 'done', readyDay: today + cooldownDays });
  }

  snapshot(): [string, FavorEntry][] {
    return [...this.state.entries()].map(([id, e]) => [id, { ...e }]);
  }

  restore(entries: [string, FavorEntry][]): void {
    this.state = new Map(entries.map(([id, e]) => [id, { ...e }]));
  }
}
