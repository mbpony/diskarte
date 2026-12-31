// §17.4: touch input — shared joystick state + pure vector math (unit-tested).
export const JOYSTICK_RADIUS = 48;
export const JOYSTICK_DEAD_ZONE = 0.18;

// Written by the DOM joystick (TouchControls), read every frame by BarangayScene.
export const touchVector = { x: 0, y: 0 };

export function resetTouchVector(): void {
  touchVector.x = 0;
  touchVector.y = 0;
}

// Raw screen offset → normalized movement vector: dead zone at the center,
// magnitude clamped to 1 at the rim, diagonal preserved.
export function computeJoystickVector(
  centerX: number,
  centerY: number,
  pointerX: number,
  pointerY: number,
  radius: number = JOYSTICK_RADIUS,
  deadZone: number = JOYSTICK_DEAD_ZONE,
): { x: number; y: number } {
  const dx = (pointerX - centerX) / radius;
  const dy = (pointerY - centerY) / radius;
  const mag = Math.hypot(dx, dy);
  if (mag < deadZone) return { x: 0, y: 0 };
  const clamped = Math.min(1, mag);
  return { x: (dx / mag) * clamped, y: (dy / mag) * clamped };
}
