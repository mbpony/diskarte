import { describe, expect, it } from 'vitest';
import {
  computeJoystickVector,
  JOYSTICK_DEAD_ZONE,
  JOYSTICK_RADIUS,
  resetTouchVector,
  touchVector,
} from '../src/game/touchInput';

describe('virtual stick vector math (GDD §17.4)', () => {
  it('reads zero at the center', () => {
    const v = computeJoystickVector(100, 100, 100, 100);
    expect(v).toEqual({ x: 0, y: 0 });
  });

  it('stays zero inside the dead zone', () => {
    const r = JOYSTICK_RADIUS * JOYSTICK_DEAD_ZONE * 0.9; // just inside the zone
    const v = computeJoystickVector(100, 100, 100 + r, 100);
    expect(v).toEqual({ x: 0, y: 0 });
  });

  it('reaches full magnitude (1) at the rim and clamps beyond it', () => {
    const atRim = computeJoystickVector(0, 0, JOYSTICK_RADIUS, 0);
    expect(atRim.x).toBeCloseTo(1);
    const beyond = computeJoystickVector(0, 0, JOYSTICK_RADIUS * 3, 0);
    expect(beyond.x).toBeCloseTo(1);
    expect(Math.hypot(beyond.x, beyond.y)).toBeLessThanOrEqual(1);
  });

  it('preserves direction on diagonals (normalized, not squared)', () => {
    const v = computeJoystickVector(0, 0, JOYSTICK_RADIUS, JOYSTICK_RADIUS);
    expect(v.x).toBeCloseTo(Math.SQRT1_2);
    expect(v.y).toBeCloseTo(Math.SQRT1_2);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1);
  });

  it('partial deflection yields proportional speed', () => {
    const half = JOYSTICK_RADIUS / 2;
    const v = computeJoystickVector(0, 0, half, 0);
    expect(v.x).toBeGreaterThan(JOYSTICK_DEAD_ZONE);
    expect(v.x).toBeLessThan(1);
  });

  it('resetTouchVector clears the shared state', () => {
    touchVector.x = 0.7;
    touchVector.y = -0.3;
    resetTouchVector();
    expect(touchVector).toEqual({ x: 0, y: 0 });
  });
});
