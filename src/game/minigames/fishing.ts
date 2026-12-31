// Fishing sa bangka (pure engine): rent a bangka at the fish port, cast into
// the deep, wait for the kagat, hook it, then REEL with feel — hold to pull,
// release when the fish surges ("HUMUHUGOT!") or the lanya snaps. 3 casts,
// the haul sells at the port. Far casts = bigger, rarer fish (tuna country).
export const FISHING = {
  casts: 3,
  castMs: 780, // power meter period
  waitBase: 800, // ms before the kagat
  waitRange: 2000,
  farPenalty: 500, // far casts need more patience
  hookBase: 560, // bite window ms — strong fish give you less
  hookPerStrength: 2.4,
  tensionMax: 100,
  progressMax: 100,
  holdTension: 48, // tension/s while pulling
  releaseTension: 46, // tension/s while letting go
  reelRate: 26, // progress/s while pulling clean
  driftRate: 3, // progress/s while resting
  caughtPause: 1600, // ms showing the catch card
  lostPause: 1200,
} as const;

export interface FishSpecies {
  id: string;
  label: string;
  emoji: string;
  value: number; // centavos, sold at the port
  minKg: number;
  maxKg: number;
  strength: number; // drives pull + bite window
  surge: number; // how violently it runs
}

// Filipino catch — from hipon to the tuna that pays the week's rent.
export const SPECIES: FishSpecies[] = [
  { id: 'sapatos', label: 'Lumang sapatos', emoji: '👟', value: 500, minKg: 1, maxKg: 1.4, strength: 6, surge: 0.2 },
  { id: 'hipon', label: 'Hipon', emoji: '🦐', value: 1200, minKg: 0.2, maxKg: 0.4, strength: 9, surge: 0.3 },
  { id: 'tilapia', label: 'Tilapia', emoji: '🐟', value: 2500, minKg: 0.5, maxKg: 1.1, strength: 16, surge: 0.6 },
  { id: 'galunggong', label: 'Galunggong', emoji: '🐟', value: 4000, minKg: 0.8, maxKg: 1.6, strength: 22, surge: 0.8 },
  { id: 'bangus', label: 'Bangus', emoji: '🐟', value: 6000, minKg: 1.5, maxKg: 2.8, strength: 28, surge: 1 },
  { id: 'alimango', label: 'Alimango', emoji: '🦀', value: 10000, minKg: 1, maxKg: 2, strength: 36, surge: 1.4 },
  { id: 'tuna', label: 'Tuna', emoji: '🐟', value: 12000, minKg: 8, maxKg: 22, strength: 46, surge: 1.8 },
];

// Weighted pick by cast power: far casts shift toward bangus/alimango/tuna.
export function speciesFor(power: number, roll: number): FishSpecies {
  const p = Math.max(0, Math.min(1, power));
  const weights = [
    7,
    Math.max(14, 34 - 20 * p), // hipon
    26, // tilapia
    Math.max(10, 14 + 8 * p), // galunggong
    Math.max(5, 8 + 10 * p), // bangus
    2 + 7 * p, // alimango
    0.5 + 9 * p, // tuna
  ];
  const total = weights.reduce((a, w) => a + w, 0);
  let t = roll * total;
  for (let i = 0; i < SPECIES.length; i++) {
    t -= weights[i]!;
    if (t <= 0) return SPECIES[i]!;
  }
  return SPECIES[1]!; // hipon fallback
}

export type FishingPhase = 'cast' | 'wait' | 'bite' | 'reel' | 'caught' | 'lost' | 'done';

export interface HaulEntry { label: string; emoji: string; kg: number; value: number }

export interface FishingState {
  phase: FishingPhase;
  cast: number; // casts used
  power: number; // oscillating cast meter (cast phase)
  elapsed: number; // ms in current cast phase
  species: FishSpecies | null;
  kg: number;
  hookLeft: number; // bite window remaining
  biteIn: number; // ms until the kagat
  bobberX: number; // visual distance from the bangka
  shadowX: number;
  holding: boolean; // reel input (set per frame by the UI)
  tension: number;
  progress: number;
  surging: boolean;
  phaseLeft: number; // surge/calm/caught/lost countdown
  total: number; // haul value, centavos
  caughtCount: number;
  haul: HaulEntry[];
  message: string;
  done: boolean;
}

export function newFishing(): FishingState {
  return {
    phase: 'cast',
    cast: 0,
    power: 0,
    elapsed: 0,
    species: null,
    kg: 0,
    hookLeft: 0,
    biteIn: 0,
    bobberX: 0,
    shadowX: 0,
    holding: false,
    tension: 0,
    progress: 0,
    surging: false,
    phaseLeft: 0,
    total: 0,
    caughtCount: 0,
    haul: [],
    message: 'Umakay sa bangka — TAP para ihagis ang lanya! Malayo = malaki ang isda.',
    done: false,
  };
}

function consumeCast(s: FishingState, message: string): void {
  s.cast += 1;
  s.message = message;
  if (s.cast >= FISHING.casts) {
    s.phase = 'done';
    s.done = true;
  } else {
    s.phase = 'lost';
    s.phaseLeft = FISHING.lostPause;
  }
}

// Tap during the cast meter: lock the power and throw the line.
export function castLine(s: FishingState, roll?: number): void {
  if (s.phase !== 'cast') return;
  const r = roll ?? Math.random();
  const species = speciesFor(s.power, r);
  s.species = species;
  s.bobberX = 120 + s.power * 360;
  s.shadowX = s.bobberX + 160;
  s.biteIn = FISHING.waitBase + Math.random() * FISHING.waitRange + (1 - s.power) * FISHING.farPenalty;
  s.phase = 'wait';
  s.elapsed = 0;
  s.message = `Nakahain… hintayin ang kagat. (${species.emoji} may kumikilos sa ilalim)`;
}

// Tap during the bite window: set the hook — or too early/late and it's gone.
export function hookFish(s: FishingState): 'hooked' | 'missed' | null {
  if (s.phase === 'bite') {
    s.phase = 'reel';
    s.tension = 34;
    s.progress = 0;
    s.surging = false;
    s.phaseLeft = 700 + Math.random() * 900; // calm first
    s.message = 'NAKAKAWIT! Hila — pero bitawan kapag HUMUHUGOT!';
    return 'hooked';
  }
  return null;
}

// Advance the world. `holding` = player pulling the line right now.
export function fishStep(s: FishingState, dtMs: number, holding = false): void {
  if (s.done) return;
  s.holding = holding;
  const dt = dtMs / 1000;

  if (s.phase === 'cast') {
    s.elapsed += dtMs;
    s.power = Math.abs(Math.sin((Math.PI * s.elapsed) / FISHING.castMs));
    return;
  }

  if (s.phase === 'wait') {
    s.elapsed += dtMs;
    s.biteIn -= dtMs;
    // the shadow glides toward the bobber
    s.shadowX += (s.bobberX + 6 - s.shadowX) * Math.min(1, dt * 2.2);
    if (s.biteIn <= 0) {
      s.phase = 'bite';
      const sp = s.species!;
      s.hookLeft = Math.max(380, FISHING.hookBase - sp.strength * FISHING.hookPerStrength);
      s.message = 'KAGAT!!! TAP NGAYON!';
    }
    return;
  }

  if (s.phase === 'bite') {
    s.hookLeft -= dtMs;
    if (s.hookLeft <= 0) {
      consumeCast(s, 'Kagat na sana… huli ka na sa tap. Lumangoy ang isda. 🫠');
    }
    return;
  }

  if (s.phase === 'reel') {
    const sp = s.species!;
    // surge machine: calm runs, then it RUNS — watch for the cue
    s.phaseLeft -= dtMs;
    if (s.phaseLeft <= 0) {
      if (s.surging) {
        s.surging = false;
        s.phaseLeft = 700 + Math.random() * 900;
      } else {
        s.surging = true;
        s.phaseLeft = Math.max(420, 500 + Math.random() * 450 * Math.min(1.4, Math.max(0.7, sp.surge)));
        s.message = 'HUMUHUGOT! Bitawan muna!';
      }
    }
    const pull = sp.strength * (s.surging ? 0.8 + 0.35 * sp.surge : 0.35);
    // releasing gives line — slack absorbs ~half the pull; holding fights it head-on
    const rate = holding ? FISHING.holdTension + pull : pull * 0.45 - FISHING.releaseTension;
    s.tension += rate * dt;
    s.tension = Math.max(0, Math.min(FISHING.tensionMax, s.tension));
    s.progress += (holding && s.tension < 90 ? FISHING.reelRate : FISHING.driftRate) * dt;
    // the fish tires toward the bangka as you gain
    s.shadowX += (s.bobberX - 30 - s.shadowX) * Math.min(1, dt * (s.surging ? 0.3 : 1.1));
    if (s.tension >= FISHING.tensionMax) {
      consumeCast(s, 'PUTOL ANG LANYA!! Naputol — ang lakas ng isda. 🎣💔');
      return;
    }
    if (s.progress >= FISHING.progressMax) {
      s.cast += 1; // a landed fish consumes the cast too
      s.kg = sp.minKg + Math.random() * (sp.maxKg - sp.minKg);
      s.haul.push({ label: sp.label, emoji: sp.emoji, kg: Math.round(s.kg * 10) / 10, value: sp.value });
      s.total += sp.value;
      s.caughtCount += 1;
      s.phase = 'caught';
      s.phaseLeft = FISHING.caughtPause;
      s.message = `${sp.emoji} ${sp.label.toUpperCase()} ${Math.round(s.kg * 10) / 10}kg! Benta: ₱${(sp.value / 100).toFixed(0)}!`;
    }
    return;
  }

  if (s.phase === 'caught' || s.phase === 'lost') {
    s.phaseLeft -= dtMs;
    if (s.phaseLeft <= 0) {
      if (s.cast >= FISHING.casts) {
        s.phase = 'done';
        s.done = true;
      } else {
        s.phase = 'cast';
        s.elapsed = 0;
        s.power = 0;
        s.species = null;
        s.message = 'Cast ulit — TAP sa tamang lakas!';
      }
    }
  }
}

export const fishingDone = (s: FishingState): boolean => s.done;
