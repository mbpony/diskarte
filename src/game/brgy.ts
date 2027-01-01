// ── Barangay zones (r42) ─────────────────────────────────────────────────────
// The barangay scene hosts THREE distinct barangays across one world map.
// Each has its own band of x-coordinates, its own jeepney stops, and its own
// character. Pure data + pure helpers — no Phaser, no store.

export type BrgyId = 'san_isidro' | 'bagong_silang' | 'sta_elena';

export interface BarangayDef {
  id: BrgyId;
  name: string;
  short: string;
  tagline: string;
  /** Inclusive left edge of the zone on the world map. */
  xMin: number;
  /** Exclusive right edge of the zone on the world map. */
  xMax: number;
  /** POI where the jeepney drops you off when arriving. */
  anchorPoiId: string;
}

export const BARANGAYS: BarangayDef[] = [
  {
    id: 'san_isidro',
    name: 'Barangay San Isidro',
    short: 'San Isidro',
    tagline: 'Ang sentro — tahanan, palengke, simbahan, at sentro ng lahat.',
    xMin: 0,
    xMax: 2280,
    anchorPoiId: 'poi_jeepney_terminal',
  },
  {
    id: 'bagong_silang',
    name: 'Barangay Bagong Silang',
    short: 'Bagong Silang',
    tagline: 'Uptown — parke, court, at serbisyo sa tabi ng highway.',
    xMin: 2280,
    xMax: 3560,
    anchorPoiId: 'poi_silang_terminal',
  },
  {
    id: 'sta_elena',
    name: 'Barangay Sta. Elena',
    short: 'Sta. Elena',
    tagline: 'Kabilang-ilog — palengke, galleria, at fish port.',
    xMin: 3560,
    xMax: Number.MAX_SAFE_INTEGER,
    anchorPoiId: 'poi_se_terminal',
  },
];

export const BRGY_IDS: BrgyId[] = BARANGAYS.map((b) => b.id);

export function barangayById(id: string): BarangayDef | undefined {
  return BARANGAYS.find((b) => b.id === id);
}

/** Which barangay owns this world-map x coordinate. */
export function barangayAtX(x: number): BarangayDef {
  for (const b of BARANGAYS) {
    if (x >= b.xMin && x < b.xMax) return b;
  }
  return BARANGAYS[0]!;
}

/** Mid-point of a zone — used for the welcome toast / map pin. */
export function zoneCenterX(b: BarangayDef): number {
  if (b.xMax === Number.MAX_SAFE_INTEGER) return b.xMin + 1400;
  return Math.floor((b.xMin + b.xMax) / 2);
}
