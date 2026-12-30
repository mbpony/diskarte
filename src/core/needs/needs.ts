export interface NeedsState { hunger: number; energy: number; mood: number; }
export class Needs {
  private state: NeedsState = { hunger: 40, energy: 100, mood: 70 };
  get(): NeedsState { return { ...this.state }; }
  restore(state: NeedsState): void { this.state = { ...state }; }
  apply(effects: { hunger?: number | undefined; energy?: number | undefined; mood?: number | undefined }): void {
    this.state = {
      hunger: clamp(this.state.hunger + (effects.hunger ?? 0)),
      energy: clamp(this.state.energy + (effects.energy ?? 0)),
      mood: clamp(this.state.mood + (effects.mood ?? 0)),
    };
  }
  decay(hours: number): void {
    // Apply hunger first: a starving player then drains energy faster (GDD §9.6).
    this.apply({ hunger: -8 * hours });
    const starving = this.state.hunger <= 0;
    this.apply({ energy: -(starving ? 12 : 6) * hours, mood: -3 * hours });
  }
}
const clamp = (n: number) => Math.max(0, Math.min(100, n));
