// Bukid (farm) — the Stardew-style crop loop, pure and deterministic.
// Plow → plant → water → day passes (rain waters everything for free) →
// harvest → eat or sell at the palengke. The sim owns one FarmState; every
// mutation goes through these functions so the whole ruleset is headless-testable.
export interface CropDef {
  id: string;
  name: string;
  seedItemId: string;
  produceItemId: string;
  seedCostCentavos: number;
  growDays: number;
  sellCentavos: number;
  color: number; // ripe plant color in the scene
}

// Filipino staples, ordered by investment/duration. Longer grows pay more —
// the classic risk/time tradeoff.
export const CROPS: CropDef[] = [
  { id: 'kangkong', name: 'Kangkong', seedItemId: 'item_binhi_kangkong', produceItemId: 'item_kangkong', seedCostCentavos: 1200, growDays: 2, sellCentavos: 2000, color: 0x6fae4e },
  { id: 'sitaw', name: 'Sitaw', seedItemId: 'item_binhi_sitaw', produceItemId: 'item_sitaw', seedCostCentavos: 1800, growDays: 3, sellCentavos: 3800, color: 0x8fc46a },
  { id: 'kamote', name: 'Kamote', seedItemId: 'item_binhi_kamote', produceItemId: 'item_kamote', seedCostCentavos: 2500, growDays: 4, sellCentavos: 5800, color: 0x4f8f3f },
  { id: 'kamatis', name: 'Kamatis', seedItemId: 'item_binhi_kamatis', produceItemId: 'item_kamatis', seedCostCentavos: 3500, growDays: 5, sellCentavos: 9000, color: 0xd64541 },
  { id: 'mais', name: 'Mais', seedItemId: 'item_binhi_mais', produceItemId: 'item_mais', seedCostCentavos: 4500, growDays: 6, sellCentavos: 13000, color: 0xe8c14e },
];

export const cropById = (id: string): CropDef | undefined => CROPS.find((c) => c.id === id);

export const PRODUCE_ITEM_IDS = CROPS.map((c) => c.produceItemId);

export const PLOT_COUNT = 8;

export type PlotTier = 'grass' | 'tilled' | 'planted';

export interface FarmPlot {
  t: PlotTier;
  cropId: string | null;
  growth: number; // days of growth accumulated
  watered: boolean;
}

export type FarmState = FarmPlot[];

export const newFarm = (): FarmState =>
  Array.from({ length: PLOT_COUNT }, () => ({ t: 'grass' as const, cropId: null, growth: 0, watered: false }));

export const isGrown = (p: FarmPlot): boolean => {
  if (p.t !== 'planted' || !p.cropId) return false;
  const c = cropById(p.cropId);
  return c != null && p.growth >= c.growDays;
};

export function tillPlot(farm: FarmState, i: number): boolean {
  const p = farm[i];
  if (!p || p.t !== 'grass') return false;
  p.t = 'tilled';
  return true;
}

export function plantPlot(farm: FarmState, i: number, cropId: string): boolean {
  const c = cropById(cropId);
  const p = farm[i];
  if (!c || !p || p.t !== 'tilled') return false;
  p.t = 'planted';
  p.cropId = cropId;
  p.growth = 0;
  p.watered = false;
  return true;
}

export function waterPlot(farm: FarmState, i: number): boolean {
  const p = farm[i];
  if (!p || p.t !== 'planted' || p.watered) return false;
  p.watered = true;
  return true;
}

// Returns the crop id when a ripe plot is harvested (plot reverts to tilled
// soil, ready for the next seeding — Stardew convention), else null.
export function harvestPlot(farm: FarmState, i: number): string | null {
  const p = farm[i];
  if (!p || !isGrown(p)) return null;
  const cropId = p.cropId!;
  p.t = 'tilled';
  p.cropId = null;
  p.growth = 0;
  p.watered = false;
  return cropId;
}

// One night passes. Rain waters every planted plot for free (bagyo has a
// silver lining). Watered plots grow; dry ones stall but never die — this is
// a kind barangay. Returns notices for the day summary.
export function advanceFarmDay(farm: FarmState, raining: boolean): string[] {
  const notices: string[] = [];
  let ready = 0;
  for (const p of farm) {
    if (p.t !== 'planted') continue;
    if (raining || p.watered) {
      p.growth += 1;
      if (isGrown(p)) ready += 1;
    }
    p.watered = false;
  }
  if (raining) notices.push('Bagyo kagabi — libreng dilig sa bukid.');
  if (ready > 0) notices.push(`May ${ready} lote na handa nang anihin sa bukid!`);
  return notices;
}
