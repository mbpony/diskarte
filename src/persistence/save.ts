import { saveDataSchema, type SaveDataV1 } from './saveSchema';

const KEY = 'diskarte.save.v1';

// The preview iframe may block localStorage — fall back to in-memory so the
// session still works (GDD §18: autosave must never crash the game).
let memoryFallback: string | null = null;
let memoryAvailable = (() => {
  try {
    const k = '__diskarte_probe__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
})();

export function storageMode(): 'localStorage' | 'memory' {
  return memoryAvailable ? 'localStorage' : 'memory';
}

export function saveGame(data: SaveDataV1): boolean {
  const raw = JSON.stringify(data);
  if (!memoryAvailable) {
    memoryFallback = raw;
    return true;
  }
  try {
    window.localStorage.setItem(KEY, raw);
    return true;
  } catch {
    memoryAvailable = false;
    memoryFallback = raw;
    return false;
  }
}

export function loadGame(): SaveDataV1 | null {
  const raw = memoryAvailable ? window.localStorage.getItem(KEY) : memoryFallback;
  if (!raw) return null;
  try {
    const parsed = saveDataSchema.safeParse(JSON.parse(raw) as unknown);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  memoryFallback = null;
  if (memoryAvailable) {
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }
}
