// Swimming rhythm minigame (pure): the stroke marker oscillates; tap inside
// the green zone for a perfect stroke. 8 strokes = one fun lap set.
export const SWIM_STROKES = 8;
export const SWIM_ZONE_HALF = 36;

// Marker position along the bar for an elapsed-time, deterministic per tick.
export function swimMarker(elapsedMs: number, range = 130): number {
  return Math.sin(elapsedMs / 320) * range;
}

export function isPerfectStroke(markerX: number, zoneHalf = SWIM_ZONE_HALF): boolean {
  return Math.abs(markerX) <= zoneHalf;
}

// Score → mood bonus tiers (applied by Simulation.swimBonus).
export function swimTier(perfect: number): 0 | 1 | 2 {
  return perfect >= 6 ? 2 : perfect >= 4 ? 1 : 0;
}
