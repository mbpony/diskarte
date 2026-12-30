import type { ItemData, PoiData } from '../../data/types';

// Items sold at a POI: the intersection of the item's vendors and the POI's vendor slots.
export function catalogForPoi(poi: PoiData, items: ItemData[]): ItemData[] {
  return items.filter((i) => i.vendors.some((v) => poi.vendorIds.includes(v)));
}

export function poiById(pois: PoiData[], id: string): PoiData | undefined {
  return pois.find((p) => p.id === id);
}
