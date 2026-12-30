import { create } from 'zustand';
import { Clock } from '../core/time/clock';
import { Wallet } from '../core/finance/wallet';
import { Ledger } from '../core/finance/ledger';
import { Needs } from '../core/needs/needs';
import { Inventory } from '../core/inventory/inventory';

export interface GameState {
  clock: Clock;
  wallet: Wallet;
  ledger: Ledger;
  needs: Needs;
  inventory: Inventory;
}
export const useGameStore = create<GameState>(() => ({
  clock: new Clock(),
  wallet: new Wallet(),
  ledger: new Ledger(),
  needs: new Needs(),
  inventory: new Inventory(),
}));
