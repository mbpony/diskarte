import { Rng } from '../rng/rng';
import type { EventData } from '../../data/types';

export interface ActiveEvent { id: string; startedDay: number; durationDays: number; }

const NEUTRAL_WEIGHT = 8; // quiet days happen too

// Weighted daily barangay events (GDD §15: one recurring festival + random texture).
export class EventEngine {
  private rng: Rng;
  private active: ActiveEvent[] = [];
  private lastRolledDay = 0;

  constructor(seed: number, private defs: EventData[]) {
    this.rng = new Rng(seed);
  }

  // Rolls at most once per in-game day. Recurring events (fiesta) always fire on schedule.
  rollForDay(day: number): EventData | null {
    if (day <= this.lastRolledDay) return this.active.find((a) => a.startedDay === day) ? this.defById(this.active.find((a) => a.startedDay === day)!.id) ?? null : null;
    this.lastRolledDay = day;
    this.expire(day);

    const recurring = this.defs.find((d) => d.recurring && d.recurringEvery !== undefined && day % d.recurringEvery === 0);
    if (recurring) {
      this.start(recurring.id, day, recurring.durationDays);
      return recurring;
    }

    const total = this.defs.reduce((s, d) => s + d.weight, 0) + NEUTRAL_WEIGHT;
    let roll = this.rng.next() * total;
    for (const def of this.defs) {
      roll -= def.weight;
      if (roll <= 0) {
        if (def.durationDays > 0) this.start(def.id, day, def.durationDays);
        return def;
      }
    }
    return null; // quiet day
  }

  // Debug/tooling hook (GDD §19.6 debug flags) — also drives deterministic tests.
  force(eventId: string, day: number): EventData | null {
    const def = this.defById(eventId);
    if (!def) return null;
    this.lastRolledDay = Math.max(this.lastRolledDay, day);
    if (def.durationDays > 0) {
      this.active = this.active.filter((a) => a.id !== eventId);
      this.start(eventId, day, def.durationDays);
    }
    return def;
  }

  private start(id: string, day: number, durationDays: number): void {
    this.active.push({ id, startedDay: day, durationDays });
  }

  private expire(today: number): void {
    this.active = this.active.filter((a) => a.startedDay + a.durationDays > today);
  }

  private defById(id: string): EventData | undefined {
    return this.defs.find((d) => d.id === id);
  }

  activeEvents(today: number): EventData[] {
    this.expire(today);
    return this.active.map((a) => ({ ...this.defById(a.id)!, startedDay: a.startedDay, durationDays: a.durationDays })) as EventData[];
  }

  // Multiplier applied to a category's prices while matching events are active.
  categoryMultiplier(category: string, today: number): number {
    let m = 1;
    for (const def of this.activeEvents(today)) {
      if (def.targetCategory === category) m *= def.priceMultiplier;
    }
    return m;
  }

  snapshot(): { active: ActiveEvent[]; lastRolledDay: number } {
    return { active: this.active.map((a) => ({ ...a })), lastRolledDay: this.lastRolledDay };
  }

  restore(state: { active: ActiveEvent[]; lastRolledDay: number }): void {
    this.active = state.active.map((a) => ({ ...a }));
    this.lastRolledDay = state.lastRolledDay;
  }
}
