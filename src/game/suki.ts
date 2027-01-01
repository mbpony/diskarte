// Suki at Pasalubong — how friendship spills into the barangay economy.
// Sits on top of the Kaibigan friendship map (src/game/friends.ts): close
// friends give a shop discount at their workplace, and send feeds overnight
// for the bakuran. Pure + deterministic, no Phaser/store imports.
import type { FriendshipMap } from './friends';

export const SUKI_POINTS = 60; // "Malapit na Kaibigan" tier
export const SUKI_DISCOUNT_BPS = 1000; // 10% off
export const PASALUBONG_POINTS = 60;
export const PASALUBONG_EVERY_DAYS = 4;

export function pointsOf(map: FriendshipMap, npcId: string): number {
  return map[npcId]?.points ?? 0;
}

/** 10% discount when a close friend works at this POI. */
export function sukiDiscountBps(map: FriendshipMap, npcIds: string[]): number {
  return npcIds.some((id) => pointsOf(map, id) >= SUKI_POINTS) ? SUKI_DISCOUNT_BPS : 0;
}

export function sukiCount(map: FriendshipMap, npcIds: string[]): number {
  return npcIds.filter((id) => pointsOf(map, id) >= SUKI_POINTS).length;
}

/** Close friends drop off one pack of feeds every 4 days (max 2 per night). */
export function pasalubongSenders(map: FriendshipMap, day: number, npcIds: string[]): string[] {
  return npcIds
    .filter((id, i) => pointsOf(map, id) >= PASALUBONG_POINTS && (day + i) % PASALUBONG_EVERY_DAYS === 0)
    .slice(0, 2);
}
