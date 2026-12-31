// Building interiors (§17.2 "instances"): entering a door swaps the world map
// for a dedicated room view — top-down, zoomed, warm. Config-driven so new
// buildings plug in without new scene code.
export type InteriorPropKind = 'pew' | 'altar' | 'candlestand' | 'billiard' | 'dartboard' | 'rug' | 'plant';

export interface InteriorProp {
  kind: InteriorPropKind;
  x: number;
  y: number;
  label?: string; // shown on the [E] prompt for interactive props
}

export interface InteriorConfig {
  poiId: string;
  name: string;
  width: number;
  height: number;
  door: { x: number; y: number };
  props: InteriorProp[];
}

export const INTERIORS: Record<string, InteriorConfig> = {
  poi_chapel: {
    poiId: 'poi_chapel',
    name: 'San Isidro Chapel · loob',
    width: 900,
    height: 560,
    door: { x: 450, y: 540 },
    props: [
      { kind: 'altar', x: 450, y: 96, label: 'Altar — Sunday mass' },
      { kind: 'candlestand', x: 330, y: 110, label: 'Candle altar' },
      { kind: 'candlestand', x: 570, y: 110, label: 'Candle altar' },
      { kind: 'rug', x: 450, y: 300 },
      { kind: 'pew', x: 330, y: 230 }, { kind: 'pew', x: 570, y: 230 },
      { kind: 'pew', x: 330, y: 310 }, { kind: 'pew', x: 570, y: 310 },
      { kind: 'pew', x: 330, y: 390, label: 'Kneeler — sit & pray' }, { kind: 'pew', x: 570, y: 390, label: 'Kneeler — sit & pray' },
      { kind: 'plant', x: 90, y: 120 }, { kind: 'plant', x: 810, y: 120 },
    ],
  },
  poi_se_chapel: {
    poiId: 'poi_se_chapel',
    name: 'Sta. Elena Chapel · loob',
    width: 900,
    height: 560,
    door: { x: 450, y: 540 },
    props: [
      { kind: 'altar', x: 450, y: 96, label: 'Altar — Sunday mass' },
      { kind: 'candlestand', x: 330, y: 110, label: 'Candle altar' },
      { kind: 'candlestand', x: 570, y: 110, label: 'Candle altar' },
      { kind: 'rug', x: 450, y: 300 },
      { kind: 'pew', x: 330, y: 230 }, { kind: 'pew', x: 570, y: 230 },
      { kind: 'pew', x: 330, y: 310 }, { kind: 'pew', x: 570, y: 310 },
      { kind: 'pew', x: 330, y: 390, label: 'Kneeler — sit & pray' }, { kind: 'pew', x: 570, y: 390, label: 'Kneeler — sit & pray' },
      { kind: 'plant', x: 90, y: 120 }, { kind: 'plant', x: 810, y: 120 },
    ],
  },
  poi_rec_hall: {
    poiId: 'poi_rec_hall',
    name: 'Barangay Rec Hall · loob',
    width: 820,
    height: 520,
    door: { x: 410, y: 500 },
    props: [
      { kind: 'billiard', x: 260, y: 200, label: 'Billiard table' },
      { kind: 'billiard', x: 580, y: 200, label: 'Billiard table' },
      { kind: 'dartboard', x: 410, y: 90, label: 'Dartboard' },
      { kind: 'rug', x: 410, y: 360 },
      { kind: 'plant', x: 80, y: 110 }, { kind: 'plant', x: 740, y: 110 },
    ],
  },
};

export function interiorFor(poiId: string): InteriorConfig | null {
  return INTERIORS[poiId] ?? null;
}
