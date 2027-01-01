import { describe, expect, it } from 'vitest';
import {
  applyGift, applySmallTalk, FRIENDSHIP_MAX, gradeGift, GIFT_POINTS, LOVED,
  newFriendship, PRODUCE_IDS, tierFor, TIERS,
} from '../src/game/friends';
import type { ItemData } from '../src/data/types';
import { makeGame } from './helpers';

const fakeItem = (id: string, category: string): ItemData =>
  ({ id, name: id, category, basePriceCentavos: 100, effects: {}, durationMinutes: 1, vendors: [] }) as ItemData;

describe('kaibigan — pure engine', () => {
  it('tiers: Kakilala → Kaibigan(30) → Malapit(60) → Ka-pamilya(100)', () => {
    expect(tierFor(0).tier.name).toBe('Kakilala');
    expect(tierFor(29).tier.name).toBe('Kakilala');
    expect(tierFor(30).tier.name).toBe('Kaibigan');
    expect(tierFor(59).tier.name).toBe('Kaibigan');
    expect(tierFor(60).tier.name).toBe('Malapit na Kaibigan');
    expect(tierFor(99).tier.name).toBe('Malapit na Kaibigan');
    expect(tierFor(100).tier.name).toBe('Ka-pamilya');
    expect(tierFor(30).index).toBe(1);
  });

  it('grades: loved +8, produce +5, food +3, other +1', () => {
    expect(GIFT_POINTS.loved).toBe(8);
    expect(gradeGift('npc_aling_rosa', fakeItem('item_kamatis', 'food'))).toBe('loved');
    expect(gradeGift('npc_aling_rosa', fakeItem('item_kangkong', 'food'))).toBe('produce');
    expect(gradeGift('npc_aling_rosa', fakeItem('item_tuyo', 'food'))).toBe('food');
    expect(gradeGift('npc_aling_rosa', fakeItem('item_feeds', 'misc'))).toBe('other');
    // every NPC loves only real produce items
    for (const [npcId, ids] of Object.entries(LOVED)) {
      for (const id of ids) expect(PRODUCE_IDS).toContain(id);
      expect(ids.length).toBeGreaterThanOrEqual(2);
      expect(npcId.startsWith('npc_')).toBe(true);
    }
  });

  it('applyGift: points, daily stamp, deterministic reaction, cap at 100', () => {
    const rec = newFriendship();
    const a = applyGift(rec, 'npc_aling_rosa', fakeItem('item_kamatis', 'food'), 3);
    expect(a.grade).toBe('loved');
    expect(a.points).toBe(8);
    expect(rec.giftedDay).toBe(3);
    const b = applyGift(rec, 'npc_aling_rosa', fakeItem('item_kamatis', 'food'), 4);
    expect(b.reaction).toBe(a.reaction); // (day+points)%3 stable pick per state
    rec.points = 97;
    const c = applyGift(rec, 'npc_aling_rosa', fakeItem('item_kamatis', 'food'), 5);
    expect(c.points).toBe(FRIENDSHIP_MAX); // capped
  });

  it('rewards: crossing tiers returns each new tier once; rewarded index advances', () => {
    const rec = newFriendship();
    rec.points = 25;
    const a = applyGift(rec, 'npc_aling_rosa', fakeItem('item_kamatis', 'food'), 1); // 33
    expect(a.newTiers.map((t) => t.name)).toEqual(['Kaibigan']);
    expect(rec.rewarded).toBe(1);
    const b = applyGift(rec, 'npc_aling_rosa', fakeItem('item_kamatis', 'food'), 2); // 41 — no new tier
    expect(b.newTiers).toEqual([]);
    rec.points = 95;
    const c = applyGift(rec, 'npc_aling_rosa', fakeItem('item_kamatis', 'food'), 3); // 100 → crosses 60 AND 100
    expect(c.newTiers.map((t) => t.name)).toEqual(['Malapit na Kaibigan', 'Ka-pamilya']);
    expect(rec.rewarded).toBe(3);
    expect(TIERS[1]!.rewardCentavos).toBe(10000);
    expect(TIERS[2]!.rewardCentavos).toBe(25000);
    expect(TIERS[3]!.rewardCentavos).toBe(50000);
  });

  it('small talk feeds the meter (+1, capped)', () => {
    const rec = newFriendship();
    expect(applySmallTalk(rec)).toBe(1);
    rec.points = FRIENDSHIP_MAX;
    expect(applySmallTalk(rec)).toBe(0);
  });
});

describe('kaibigan — sim wiring', () => {
  it('small talk at the sari-sari raises friendship with Aling Rosa', () => {
    const { sim } = makeGame();
    sim.advanceMinutes(120); // 8:00 AM — duty hours
    expect(sim.friendshipFor('npc_aling_rosa').points).toBe(0);
    expect(sim.smallTalk('npc_aling_rosa', 'poi_sari_sari').ok).toBe(true);
    expect(sim.friendshipFor('npc_aling_rosa').points).toBe(1);
    expect(sim.friendshipFor('npc_aling_rosa').tierName).toBe('Kakilala');
  });

  it('loved gift: consumes the harvest, +8 pts, mood +2, one gift per day, wrong POI refused', () => {
    const { sim, needs } = makeGame();
    sim.advanceMinutes(120); // 8:00 AM
    // harvest kamatis (Aling Rosa's paborito)
    expect(sim.buyItemBulk('item_binhi_kamatis', 'poi_public_market', 5).ok).toBe(true);
    for (let i = 0; i < 2; i++) {
      expect(sim.tillPlot(i).ok).toBe(true);
      expect(sim.plantPlot(i, 'kamatis').ok).toBe(true);
      sim.farmPlots()[i]!.growth = 6; // force-ripe
      expect(sim.harvestPlot(i).ok).toBe(true);
    }
    expect(sim.backpackCount('item_kamatis')).toBe(2);
    const moodBefore = needs.get().mood;
    const r = sim.giveGift('npc_aling_rosa', 'item_kamatis', 'poi_sari_sari');
    expect(r.ok).toBe(true);
    expect((r as { ok: true; value: string }).value).toContain('Aling Rosa'); // reaction line names the NPC
    expect(sim.backpackCount('item_kamatis')).toBe(1);
    expect(needs.get().mood).toBe(moodBefore + 2);
    expect(sim.friendshipFor('npc_aling_rosa')).toMatchObject({ points: 8, giftedToday: true });
    // one gift per NPC per day
    expect(sim.giveGift('npc_aling_rosa', 'item_kamatis', 'poi_sari_sari').ok).toBe(false);
    // wrong POI
    expect(sim.giveGift('npc_kuya_ben', 'item_kamatis', 'poi_sari_sari').ok).toBe(false);
  });

  it('crossing Kaibigan pays a ₱100 regalo (cash) + mood tip', () => {
    const { sim, wallet, needs } = makeGame();
    sim.advanceMinutes(120);
    // restore a save with points just under the tier
    const save = sim.exportSave();
    save.friendships = { npc_aling_rosa: { points: 29, giftedDay: 0, rewarded: 0 } };
    sim.applySave(save);
    expect(sim.friendshipFor('npc_aling_rosa').points).toBe(29);
    sim.buyItem('item_itlog', 'poi_sari_sari'); // itlog: no vendor? fall back to produce harvest
    if (sim.backpackCount('item_itlog') === 0) {
      sim.buyItemBulk('item_binhi_kamatis', 'poi_public_market', 5);
      sim.tillPlot(0);
      sim.plantPlot(0, 'kamatis');
      sim.farmPlots()[0]!.growth = 6;
      sim.harvestPlot(0);
    }
    const cashBefore = wallet.balance().cash;
    const moodBefore = needs.get().mood;
    const r = sim.giveGift('npc_aling_rosa', sim.backpackCount('item_itlog') > 0 ? 'item_itlog' : 'item_kamatis', 'poi_sari_sari');
    expect(r.ok).toBe(true);
    expect((r as { ok: true; value: string }).value).toContain('Kaibigan');
    expect(wallet.balance().cash).toBe(cashBefore + 10000); // ₱100 regalo
    expect(needs.get().mood).toBe(moodBefore + 2 + 3); // gift mood + tier mood
    expect(sim.friendshipFor('npc_aling_rosa').points).toBe(37);
  });

  it('save round-trip: friendships persist; legacy saves fall back clean', async () => {
    const { sim } = makeGame();
    sim.advanceMinutes(120);
    sim.smallTalk('npc_aling_rosa', 'poi_sari_sari');
    const save = sim.exportSave();
    expect(save.friendships?.npc_aling_rosa).toMatchObject({ points: 1, rewarded: 0 });
    const { saveDataSchema } = await import('../src/persistence/saveSchema');
    const parsed = saveDataSchema.parse(save);
    const fresh = makeGame();
    fresh.sim.applySave(parsed as typeof save);
    expect(fresh.sim.friendshipFor('npc_aling_rosa').points).toBe(1);
    // legacy save without friendships
    const bare = makeGame();
    bare.sim.applySave({ ...parsed, friendships: undefined } as typeof save);
    expect(bare.sim.friendshipFor('npc_aling_rosa').points).toBe(0);
  });
});

describe('kaibigan — wiring', () => {
  it('modal renders the gift section with loved highlighting and tier progress', async () => {
    const fs = await import('node:fs/promises');
    const modal = await fs.readFile('src/ui/InteractionModal.tsx', 'utf-8');
    expect(modal).toContain('GiftSection');
    expect(modal).toContain('speaker && <GiftSection');
    expect(modal).toContain('giveGift');
    expect(modal).toContain('Kaibigan');
    expect(modal).toContain('FRIENDSHIP_MAX');
  });
});
