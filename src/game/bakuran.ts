// Bakuran (backyard animals) — the Stardew coop/barn loop, pure + deterministic.
// Manok lay eggs daily when fed; baboy gain weight for six fed days and are
// then sent to the bilihan for a lump sum. Feeding prefers commercial feeds
// and falls back to harvest produce — the farm feeds the farm. Nobody dies:
// an unfed animal just produces nothing (kind barangay rule).
export const MANOK_PRICE = 8000; // ₱80
export const BABOY_PRICE = 35000; // ₱350
export const MANOK_CAP = 4;
export const BABOY_CAP = 2;
export const MANOK_EGG_VALUE = 1200; // itlog, ₱12
export const BABOY_READY_DAYS = 6;
export const BABOY_SELL_PRICE = 55000; // ₱550

export interface BakuranState {
  manok: number;
  manokFed: boolean;
  baboy: { weight: number; fedToday: boolean }[];
}

export const newBakuran = (): BakuranState => ({ manok: 0, manokFed: false, baboy: [] });

// What one "Pakain" tap consumes, in strict preference order.
export const FEED_PRIORITY = [
  'item_feeds', // commercial feeds — cheapest per feeding
  'item_kangkong', 'item_kamote', 'item_mais', // the herd's favorites
];

export function feedItemId(invCount: (id: string) => number): string | null {
  for (const id of FEED_PRIORITY) if (invCount(id) > 0) return id;
  return null;
}

export function buyManok(b: BakuranState): boolean {
  if (b.manok >= MANOK_CAP) return false;
  b.manok += 1;
  return true;
}

export function buyBaboy(b: BakuranState): boolean {
  if (b.baboy.length >= BABOY_CAP) return false;
  b.baboy.push({ weight: 0, fedToday: false });
  return true;
}

export function feedManok(b: BakuranState): boolean {
  if (b.manok === 0 || b.manokFed) return false;
  b.manokFed = true;
  return true;
}

export function feedBaboy(b: BakuranState, i: number): boolean {
  const pig = b.baboy[i];
  if (!pig || pig.fedToday || pig.weight >= BABOY_READY_DAYS) return false;
  pig.fedToday = true;
  return true;
}

// One night passes (called by the sim's endOfDay, alongside the farm day).
// Returns notices + the number of eggs laid (eggs go to the backpack).
export function advanceBakuranDay(
  b: BakuranState,
): { notices: string[]; eggs: number } {
  const notices: string[] = [];
  let eggs = 0;
  if (b.manok > 0) {
    if (b.manokFed) {
      eggs = b.manok;
      notices.push(`Nangingitlog ang manok — ${eggs} itlog sa backpack.`);
    } else {
      notices.push('Gutom ang manok kagabi — walang itlog. Pakainin bukas.');
    }
    b.manokFed = false;
  }
  let ready = 0;
  for (const pig of b.baboy) {
    if (pig.fedToday) {
      pig.weight += 1;
      if (pig.weight >= BABOY_READY_DAYS && pig.weight - 1 < BABOY_READY_DAYS) ready += 1;
    }
    pig.fedToday = false;
  }
  if (ready > 0) notices.push(`May baboy na handa nang ipadala sa bilihan!`);
  return { notices, eggs };
}

// Sending a pig off: only fully-grown ones go; returns how many were sent.
export function sendBaboy(b: BakuranState, i: number): boolean {
  const pig = b.baboy[i];
  if (!pig || pig.weight < BABOY_READY_DAYS) return false;
  b.baboy.splice(i, 1);
  return true;
}
