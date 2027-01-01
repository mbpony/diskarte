import { describe, expect, it } from 'vitest';
import type { FriendshipMap } from '../src/game/friends';
import {
  pasalubongSenders, pointsOf, SUKI_DISCOUNT_BPS, SUKI_POINTS,
  sukiCount, sukiDiscountBps,
} from '../src/game/suki';
import { LOVED } from '../src/game/friends';
import { makeGame } from './helpers';

const mapWith = (points: Record<string, number>): FriendshipMap =>
  Object.fromEntries(Object.entries(points).map(([id, p]) => [id, { points: p, giftedDay: 0, rewarded: 0 }]));

const setFriends = (sim: ReturnType<typeof makeGame>['sim'], points: Record<string, number>): void => {
  (sim as unknown as { friendships: FriendshipMap }).friendships = mapWith(points);
};

describe('suki at pasalubong — pure engine', () => {
  it('discount only where a close friend works', () => {
    const m = mapWith({ npc_aling_rosa: SUKI_POINTS, npc_kuya_ben: 30 });
    expect(pointsOf(m, 'npc_aling_rosa')).toBe(60);
    expect(sukiDiscountBps(m, ['npc_aling_rosa'])).toBe(SUKI_DISCOUNT_BPS);
    expect(sukiDiscountBps(m, ['npc_kuya_ben'])).toBe(0);
    expect(sukiDiscountBps(m, [])).toBe(0);
    expect(sukiCount(m, ['npc_aling_rosa', 'npc_kuya_ben'])).toBe(1);
  });

  it('pasalubong senders: ≥60 points, every 4 days, max 2', () => {
    const m = mapWith({ a: 70, b: 90, c: 100, d: 100 });
    expect(pasalubongSenders(m, 8, ['a', 'b', 'c', 'd'])).toEqual(['a']); // (8+0)%4=0
    expect(pasalubongSenders(m, 9, ['a', 'b', 'c', 'd'])).toEqual(['d']); // (9+3)%4=0
    expect(pasalubongSenders(m, 6, ['a', 'b', 'c', 'd'])).toEqual(['c']); // (6+2)%4=0
    expect(pasalubongSenders(mapWith({ d: 20 }), 8, ['d'])).toEqual([]); // di pa malapit
    const many = mapWith(Object.fromEntries('abcdefgh'.split('').map((k) => [k, 100])));
    expect(pasalubongSenders(many, 8, 'abcdefgh'.split('')).length).toBe(2); // i=0 and i=4 → capped at 2
  });
});

describe('suki at pasalubong — sim wiring', () => {
  it('suki −10% on single buys and bulk buys at that friend\'s shop', () => {
    const { sim, wallet } = makeGame();
    const unit = sim.priceOf('item_feeds') as number;
    const before = wallet.balance().cash;
    expect(sim.buyItem('item_feeds', 'poi_sari_sari').ok).toBe(true);
    expect(before - wallet.balance().cash).toBe(unit); // full price before friendship
    setFriends(sim, { npc_aling_rosa: SUKI_POINTS });
    const before2 = wallet.balance().cash;
    const r = sim.buyItem('item_feeds', 'poi_sari_sari');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toContain('suki −10%');
    expect(before2 - wallet.balance().cash).toBe(Math.round(unit * 0.9));
    // a shop with no close friend pays full price
    const before3 = wallet.balance().cash;
    expect(sim.buyItem('item_feeds', 'poi_public_market').ok).toBe(true);
    expect(before3 - wallet.balance().cash).toBe(sim.priceOf('item_feeds') as number);
    // bulk at the palengke (no friend stationed there) stays at bulk-only price
    const before4 = wallet.balance().cash;
    const bulk = sim.buyItemBulk('item_feeds', 'poi_public_market', 5);
    expect(bulk.ok).toBe(true);
    if (bulk.ok) expect(bulk.value).not.toContain('suki');
    expect(before4 - wallet.balance().cash).toBeGreaterThan(0);
    expect(sim.friendSummary()).toEqual({ totalPoints: SUKI_POINTS, suki: 1 });
  });

  it('end-to-end: loved gifts build the suki tier, then discount applies', () => {
    const { sim, inventory, wallet, clock } = makeGame();
    const loved = LOVED['npc_aling_rosa']![0]!;
    inventory.add(loved, 10);
    for (let d = 0; d < 8; d++) { // 8 gifts × 8 points = 64 ≥ 60
      const now = clock.now();
      if (d > 0) sim.advanceMinutes(24 * 60 - now.minutes + 6 * 60);
      expect(sim.giveGift('npc_aling_rosa', loved, 'poi_sari_sari').ok).toBe(true);
    }
    expect(sim.friendshipFor('npc_aling_rosa').points).toBeGreaterThanOrEqual(SUKI_POINTS);
    expect(sim.friendSummary().suki).toBe(1);
    const unit = sim.priceOf('item_feeds') as number;
    const cash = wallet.balance().cash;
    expect(sim.buyItem('item_feeds', 'poi_sari_sari').ok).toBe(true);
    expect(cash - wallet.balance().cash).toBe(Math.round(unit * 0.9));
  });

  it('pasalubong: close friends send feeds overnight', () => {
    const { sim, clock } = makeGame();
    setFriends(sim, { npc_aling_rosa: 70 }); // index 0
    // day 4: (4+0)%4=0 → Rosa drops off one pack of feeds
    while (clock.now().day < 4) {
      const n = clock.now();
      sim.advanceMinutes(24 * 60 - n.minutes + 6 * 60);
    }
    expect(sim.backpackCount('item_feeds')).toBe(1);
  });

  it('save round-trip keeps the suki tier (friendships already persisted)', async () => {
    const { sim } = makeGame();
    setFriends(sim, { npc_aling_rosa: 70 });
    const { saveDataSchema } = await import('../src/persistence/saveSchema');
    const parsed = saveDataSchema.parse(sim.exportSave());
    const fresh = makeGame();
    fresh.sim.applySave(parsed as typeof parsed & Parameters<typeof fresh.sim.applySave>[0]);
    expect(fresh.sim.friendSummary()).toEqual({ totalPoints: 70, suki: 1 });
  });
});

describe('suki — wiring', () => {
  it('HUD summary and GiftSection suki hint exist', async () => {
    const fs = await import('node:fs/promises');
    const hud = await fs.readFile('src/ui/HudCards.tsx', 'utf-8');
    expect(hud).toContain('sim.friendSummary()');
    const modal = await fs.readFile('src/ui/InteractionModal.tsx', 'utf-8');
    expect(modal).toContain('SUKI_POINTS');
    expect(modal).toContain('Suki ka na');
  });
});
