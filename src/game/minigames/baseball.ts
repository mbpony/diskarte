// Baseball batting engine (pure): deterministic pitches, timing-based contact,
// distance tiers with a fielding roll. 5 pitches — fill your hit counter.
export interface Pitch {
  x0: number;
  y0: number;
  vx: number;
  vy: number;
  curve: number;
}

export const BAT = {
  width: 520,
  height: 360,
  plateX: 170,
  plateHalf: 26,
  sweetY: 235,
  bandHalf: 40,
  flightSeconds: 1.05,
} as const;

export function makePitch(roll: number): Pitch {
  const speed = 300 + roll * 120; // 300–420 px/s
  return {
    x0: 470,
    y0: 130 + ((roll * 7919) % 1) * 22,
    vx: -speed,
    vy: 46 + roll * 30,
    curve: 26 + roll * 22,
  };
}

export const pitchAt = (p: Pitch, t: number): { x: number; y: number } => ({
  x: p.x0 + p.vx * t,
  y: p.y0 + p.vy * t + p.curve * t * t,
});

export type BatOutcome = 'homerun' | 'hit' | 'flyout' | 'groundout' | 'whiff';

export interface BatResult { outcome: BatOutcome; quality: number; distance: number }

// Swing at time t (seconds since the pitch). Timing decides everything.
export function swing(p: Pitch, t: number, roll: number): BatResult {
  const b = pitchAt(p, t);
  const offPlate = Math.abs(b.x - BAT.plateX) > BAT.plateHalf;
  const offBand = Math.abs(b.y - BAT.sweetY) > BAT.bandHalf;
  if (offPlate || offBand) return { outcome: 'whiff', quality: 0, distance: 0 };
  const quality = Math.max(0, 1 - Math.abs(b.y - BAT.sweetY) / BAT.bandHalf);
  const distance = 160 + quality * 320;
  if (distance >= 430) return { outcome: 'homerun', quality, distance };
  if (distance >= 330) return { outcome: roll < 0.9 ? 'hit' : 'flyout', quality, distance };
  if (distance >= 240) return { outcome: roll < 0.55 ? 'hit' : roll < 0.8 ? 'flyout' : 'groundout', quality, distance };
  return { outcome: roll < 0.3 ? 'hit' : roll < 0.65 ? 'groundout' : 'flyout', quality, distance };
}

export const BAT_PITCHES = 5;
export const BAT_POT_HITS = 4; // 4+/5 hits wins the tambayan pot
export const BAT_POT = 4000;
