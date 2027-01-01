// Kaibigan — NPC friendship + gifting, pure + deterministic (Stardew social layer).
// Gifts of your own harvest build friendship; each NPC loves particular things.
// Small talk feeds the same meter (+1/day). Crossing a tier pays a one-time
// "regalo" back — the barangay takes care of its own.
import type { ItemData } from '../data/types';

export const FRIENDSHIP_MAX = 100;

export interface FriendTier {
  name: string;
  min: number;
  /** One-time cash regalo (centavos) when this tier is first reached. */
  rewardCentavos: number;
  rewardMood: number;
}

export const TIERS: FriendTier[] = [
  { name: 'Kakilala', min: 0, rewardCentavos: 0, rewardMood: 0 },
  { name: 'Kaibigan', min: 30, rewardCentavos: 10000, rewardMood: 3 }, // ₱100
  { name: 'Malapit na Kaibigan', min: 60, rewardCentavos: 25000, rewardMood: 3 }, // ₱250
  { name: 'Ka-pamilya', min: 100, rewardCentavos: 50000, rewardMood: 5 }, // ₱500
];

export function tierFor(points: number): { tier: FriendTier; index: number } {
  let index = 0;
  for (let i = 0; i < TIERS.length; i++) if (points >= TIERS[i]!.min) index = i;
  return { tier: TIERS[index]!, index };
}

// What each NPC loves — mostly farm produce, so the bukid feeds friendships.
export const LOVED: Record<string, string[]> = {
  npc_aling_rosa: ['item_kamatis', 'item_itlog'],
  npc_mang_domeng: ['item_kamote', 'item_mais'],
  npc_ate_liza: ['item_itlog', 'item_kamatis'],
  npc_dr_cruz: ['item_kangkong', 'item_kamote'],
  npc_kuya_ben: ['item_kangkong', 'item_sitaw'],
  npc_mang_berto: ['item_mais', 'item_kamote'],
  npc_torre_hr: ['item_kamote', 'item_kangkong'],
  npc_tala_cto: ['item_mais', 'item_kamatis'],
  npc_dalena: ['item_kamatis', 'item_sitaw'],
};

export const PRODUCE_IDS = [
  'item_kangkong', 'item_sitaw', 'item_kamote', 'item_kamatis', 'item_mais', 'item_itlog',
];

export type GiftGrade = 'loved' | 'produce' | 'food' | 'other';

export const GIFT_POINTS: Record<GiftGrade, number> = { loved: 8, produce: 5, food: 3, other: 1 };

export function gradeGift(npcId: string, item: ItemData): GiftGrade {
  if ((LOVED[npcId] ?? []).includes(item.id)) return 'loved';
  if (PRODUCE_IDS.includes(item.id)) return 'produce';
  if (item.category === 'food') return 'food';
  return 'other';
}

export const REACTIONS: Record<GiftGrade, string[]> = {
  loved: [
    'Naku, paborito ko ito! Salamat talaga, anak.',
    'Hala, itinabi mo pa ito para sa akin? utang na loob ko ito.',
    'Ito ang hinahanap ko kaninang umaga! Buti ka pa.',
  ],
  produce: [
    'Sariwa pa! Galing sa bukid mo, no? Masarap ito sa sinigang.',
    'Salamat sa ani — respeto ko sa mga nagbubukid.',
    'Ayan, pang-gising sa umaga. Mabuti ka.',
  ],
  food: [
    'Kain tayo! Salamat sa binigay.',
    'Busog na ako, pero itatabi ko ito para sa bahay.',
    'Salamat ha — hindi lahat nag-aalok ng ganito.',
  ],
  other: [
    'Eto… para sa akin? Sige, tinatanggap ko. Salamat.',
    'Hindi ko alam kung ano gagawin ko dito, pero salamat pa rin.',
    'Ang puso mo, salamat.',
  ],
};

export interface FriendshipRecord {
  points: number;
  /** Day the last gift was given (one gift per NPC per day). */
  giftedDay: number;
  /** Highest tier index already rewarded (0 = none). */
  rewarded: number;
}

export type FriendshipMap = Record<string, FriendshipRecord>;

export const newFriendship = (): FriendshipRecord => ({ points: 0, giftedDay: 0, rewarded: 0 });

export interface GiftOutcome {
  grade: GiftGrade;
  pts: number;
  points: number;
  reaction: string;
  /** Tiers newly crossed by this gift (rewarded once each). */
  newTiers: FriendTier[];
  newRewarded: number;
}

// Deterministic reaction pick from the day so tests/reloads agree.
export function applyGift(
  rec: FriendshipRecord,
  npcId: string,
  item: ItemData,
  day: number,
): GiftOutcome {
  const grade = gradeGift(npcId, item);
  const pts = GIFT_POINTS[grade];
  const points = Math.min(FRIENDSHIP_MAX, rec.points + pts);
  const reaction = REACTIONS[grade][(day + rec.points) % REACTIONS[grade].length]!;
  rec.points = points;
  rec.giftedDay = day;
  const { index } = tierFor(points);
  const newTiers: FriendTier[] = [];
  for (let i = rec.rewarded + 1; i <= index; i++) {
    if (TIERS[i]!.rewardCentavos > 0) newTiers.push(TIERS[i]!);
  }
  rec.rewarded = Math.max(rec.rewarded, index);
  return { grade, pts, points, reaction, newTiers, newRewarded: rec.rewarded };
}

// Small talk feeds the meter too — the cheapest friendship there is.
export function applySmallTalk(rec: FriendshipRecord): number {
  const before = rec.points;
  rec.points = Math.min(FRIENDSHIP_MAX, rec.points + 1);
  return rec.points - before;
}
