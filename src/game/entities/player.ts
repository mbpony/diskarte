import { COLORS } from '../config';
export interface PlayerEntity {
  id: 'player'; name: string; color: number; x: number; y: number;
}
export const createPlayer = (): PlayerEntity => ({ id: 'player', name: 'You', color: COLORS.accent, x: 0, y: 0 });
