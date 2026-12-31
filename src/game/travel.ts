// Inter-island travel (pure): scheduled departures for the barko (ferry) and
// the eroplano (plane) linking the Metropolis to Isla Bituin. The sim gates
// on service hours; the schedule gives terminals a visible "next departure"
// clock. Everything is a pure function of minutes-of-day.
export const FERRY = {
  fareCentavos: 15000, // ₱150
  minutes: 45,
  startHour: 5,
  endHour: 21,
  slotEveryMin: 90, // departs 5:00, 6:30, 8:00, …
  pierX: 2320,
} as const;

export const PLANE = {
  fareCentavos: 80000, // ₱800
  minutes: 25,
  startHour: 6,
  endHour: 20,
  slotEveryMin: 120, // departs 6:00, 8:00, 10:00, …
} as const;

export interface Departure { slotMin: number; waitMin: number }

// The next scheduled departure at or after `nowMin` inside service hours;
// null when the terminal is closed for the day (or already past the last slot).
export function nextDeparture(nowMin: number, startHour: number, endHour: number, slotEveryMin: number): Departure | null {
  const open = startHour * 60;
  const close = endHour * 60;
  if (nowMin < open || nowMin >= close) return null;
  const k = Math.ceil((nowMin - open) / slotEveryMin);
  const slotMin = open + k * slotEveryMin;
  if (slotMin > close) return null; // past the last slot
  return { slotMin, waitMin: slotMin - nowMin };
}

export function formatSlot(slotMin: number): string {
  const h = Math.floor(slotMin / 60);
  const m = slotMin % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m.toString().padStart(2, '0')} ${ampm}`;
}

// District split: island POIs live in their own scene (IslaScene); the
// barangay and the metro scene both filter them out.
export const isIslaPoi = (id: string): boolean => id.startsWith('poi_isla_');

// Terminal pairing: from which POI to which POI each vehicle runs.
export const FERRY_PORTS = { metro: 'poi_metro_seaport', isla: 'poi_isla_ferry' } as const;
export const PLANE_PORTS = { metro: 'poi_metro_airport', isla: 'poi_isla_airstrip' } as const;
