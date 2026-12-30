import type { ClockState } from '../core/time/clock';
import type { WalletState } from '../core/finance/wallet';
import type { NeedsState } from '../core/needs/needs';

export interface SaveData {
  version: 1;
  clock: ClockState;
  wallet: WalletState;
  needs: NeedsState;
}
const KEY = 'diskarte.save.v1';
export const saveGame = (data: SaveData): void => {
  localStorage.setItem(KEY, JSON.stringify(data));
};
export const loadGame = (): SaveData | null => {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try { return JSON.parse(raw) as SaveData; } catch { return null; }
};
export const clearSave = (): void => { localStorage.removeItem(KEY); };
