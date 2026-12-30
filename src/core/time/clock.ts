import { ok, type Result } from '../../types/result';

// 1 real minute = 15 in-game minutes at 1x. Tick = 250ms real = 3.75 in-game min.
export type Speed = 0 | 1 | 2 | 4;
export interface ClockState { day: number; minutes: number; speed: Speed; }
export class Clock {
  private state: ClockState = { day: 1, minutes: 6 * 60, speed: 1 };
  tick(realMs: number): void {
    if (this.state.speed === 0) return;
    const inGameMinutes = (realMs / 1000 / 60) * 15 * this.state.speed;
    this.skip(inGameMinutes);
  }
  skip(minutes: number): Result<void> {
    if (minutes < 0) return { ok: false, error: 'Cannot skip negative time' };
    let m = this.state.minutes + minutes;
    let d = this.state.day;
    while (m >= 24 * 60) { m -= 24 * 60; d += 1; }
    this.state = { ...this.state, day: d, minutes: m };
    return ok(undefined);
  }
  sleep(): Result<void> { return this.skip(8 * 60); }
  setSpeed(s: Speed): void { this.state = { ...this.state, speed: s }; }
  now(): ClockState { return { ...this.state }; }
  restore(state: ClockState): void { this.state = { ...state, speed: 1 }; }
  format(): string {
    const h = Math.floor(this.state.minutes / 60);
    const m = Math.floor(this.state.minutes % 60);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hh = h % 12 === 0 ? 12 : h % 12;
    return `Day ${this.state.day}, ${hh}:${String(m).padStart(2, '0')} ${ampm}`;
  }
}
