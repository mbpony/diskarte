import { describe, expect, it } from 'vitest';
import {
  advanceBakuranDay, BABOY_READY_DAYS, buyBaboy, buyManok, feedBaboy,
  feedItemId, feedManok, MANOK_CAP, newBakuran, sendBaboy,
} from '../src/game/bakuran';
import { ordersForDay, boardForDay } from '../src/game/orders';
import { cropById } from '../src/game/farming';
import { actions, useGameStore } from '../src/state/store';
import { makeGame } from './helpers';

describe('bakuran — pure engine', () => {
  it('buy caps: 4 manok, 2 baboy', () => {
    const b = newBakuran();
    for (let i = 0; i < MANOK_CAP; i++) expect(buyManok(b)).toBe(true);
    expect(buyManok(b)).toBe(false);
    for (let i = 0; i < 2; i++) expect(buyBaboy(b)).toBe(true);
    expect(buyBaboy(b)).toBe(false);
  });

  it('fed manok lay eggs per head; unfed lay nothing but never die', () => {
    const b = newBakuran();
    buyManok(b); buyManok(b);
    const starved = advanceBakuranDay(b);
    expect(starved.eggs).toBe(0);
    expect(starved.notices.join(' ')).toContain('Pakainin');
    feedManok(b);
    expect(feedManok(b)).toBe(false); // no double-feeding
    const fed = advanceBakuranDay(b);
    expect(fed.eggs).toBe(2);
    expect(fed.notices.join(' ')).toContain('itlog');
    // fed flag resets nightly
    expect(b.manokFed).toBe(false);
  });

  it('baboy: six fed days to grow, then ready for the bilihan', () => {
    const b = newBakuran();
    buyBaboy(b);
    expect(sendBaboy(b, 0)).toBe(false); // maliit pa
    for (let d = 0; d < BABOY_READY_DAYS; d++) {
      expect(feedBaboy(b, 0)).toBe(true);
      const { notices } = advanceBakuranDay(b);
      if (d === BABOY_READY_DAYS - 1) expect(notices.join(' ')).toContain('handa');
    }
    expect(feedBaboy(b, 0)).toBe(false); // done growing — feeding a ready pig is a no-op
    expect(sendBaboy(b, 0)).toBe(true);
    expect(b.baboy).toHaveLength(0);
  });

  it('feeds preference: commercial feeds first, then ani (kangkong)', () => {
    expect(feedItemId(() => 0)).toBeNull();
    expect(feedItemId((id) => (id === 'item_kangkong' ? 3 : 0))).toBe('item_kangkong');
    expect(feedItemId((id) => (id === 'item_feeds' ? 1 : id === 'item_kangkong' ? 9 : 0))).toBe('item_feeds');
  });
});

describe('bakuran — sim wiring (cash, feeds consumption, sleep, save)', () => {
  it('buying manok costs ₱80; feeding consumes feeds; sleep lays eggs', () => {
    const store = useGameStore;
    store.setState({ phase: 'playing', activePoiId: null, daySummary: null });
    const { sim } = store.getState();
    expect(sim.buyItem('item_feeds', 'poi_sari_sari').ok).toBe(true);
    const cashBefore = useGameStore.getState().wallet.total();
    expect(sim.buyManok().ok).toBe(true);
    expect(useGameStore.getState().wallet.total()).toBe(cashBefore - 8000);
    expect(sim.feedManok().ok).toBe(true);
    expect(sim.feedManok().ok).toBe(false); // already fed today
    expect(sim.backpackCount('item_feeds')).toBe(0); // the feed was eaten
    actions.sleep();
    expect(sim.backpackCount('item_itlog')).toBe(1); // 1 manok → 1 itlog
    store.setState({ phase: 'title' });
  });

  it('baboy cycle end-to-end: buy → feed → day-skip ×6 → send pays ₱550', () => {
    const { sim, wallet } = makeGame();
    expect(sim.buyBaboy().ok).toBe(true);
    for (let d = 0; d < BABOY_READY_DAYS; d++) {
      expect(sim.buyItem('item_feeds', 'poi_sari_sari').ok).toBe(true);
      expect(sim.feedBaboy(0).ok).toBe(true);
      const now = sim.clockNow();
      sim.advanceMinutes(24 * 60 - now.minutes + 6 * 60); // next 6:00 AM
    }
    const cashBefore = wallet.balance().cash;
    expect(sim.sendBaboy(0).ok).toBe(true);
    expect(wallet.balance().cash).toBe(cashBefore + 55000);
    expect(sim.sendBaboy(0).ok).toBe(false);
  });

  it('feeding falls back to harvest produce when feeds run out', () => {
    const { sim } = makeGame();
    sim.buyManok();
    sim.buyItemBulk('item_binhi_kangkong', 'poi_public_market', 5);
    sim.tillPlot(0);
    sim.plantPlot(0, 'kangkong');
    const plots = sim.farmPlots();
    plots[0]!.growth = 2; // force-ripe
    sim.harvestPlot(0);
    expect(sim.backpackCount('item_feeds')).toBe(0);
    expect(sim.feedManok().ok).toBe(true); // ate the kangkong
    expect(sim.backpackCount('item_kangkong')).toBe(0);
  });

  it('save round-trip: bakuran + order board (incl. done flags) persist', async () => {
    const { sim } = makeGame();
    sim.buyManok();
    sim.buyBaboy();
    expect(sim.buyItem('item_feeds', 'poi_sari_sari').ok).toBe(true); // fresh sim has no food
    expect(sim.feedManok().ok).toBe(true);
    const board = sim.ordersBoard();
    const save = sim.exportSave();
    expect(save.bakuran).toMatchObject({ manok: 1, manokFed: true, baboy: [{ weight: 0, fedToday: false }] });
    expect(save.orders?.day).toBe(board.day);
    expect(save.orders?.rows).toHaveLength(2);
    const { saveDataSchema } = await import('../src/persistence/saveSchema');
    const parsed = saveDataSchema.parse(save);
    const fresh = makeGame();
    fresh.sim.applySave(parsed as typeof save);
    expect(fresh.sim.bakuranState()).toMatchObject({ manok: 1, manokFed: true });
    expect(fresh.sim.ordersBoard().rows).toEqual(board.rows);
    // legacy saves without bakuran/orders fall back clean
    const bare = makeGame();
    bare.sim.applySave({ ...parsed, bakuran: undefined, orders: undefined } as typeof save);
    expect(bare.sim.bakuranState().manok).toBe(0);
  });
});

describe('Luto ng Araw — karinderya order board', () => {
  it('day-seeded determinism: same day, same board; distinct crops; qty 2–4', () => {
    const a = ordersForDay(7);
    const b = ordersForDay(7);
    expect(a).toEqual(b);
    expect(a.rows).toHaveLength(2);
    expect(a.rows[0]!.cropId).not.toBe(a.rows[1]!.cropId);
    for (const r of a.rows) expect(r.qty).toBeGreaterThanOrEqual(2);
    for (const r of a.rows) expect(r.qty).toBeLessThanOrEqual(4);
    expect(ordersForDay(8).rows).not.toEqual(a.rows); // new day, new board
  });

  it('boardForDay: keeps the board within the day, regenerates on a new one', () => {
    const day5 = ordersForDay(5);
    expect(boardForDay(day5, 5)).toBe(day5); // same-day board is kept (done flags!)
    expect(boardForDay(day5, 6).day).toBe(6);
  });

  it('fulfill: needs the produce, pays +50% premium, mood +6, one claim per day', () => {
    const { sim, wallet, needs } = makeGame();
    const board = sim.ordersBoard();
    const row = board.rows[0]!;
    const moodBefore = needs.get().mood;
    expect(sim.fulfillOrder(0).ok).toBe(false); // walang ani
    // supply the exact produce (bulk seed cost happens BEFORE the payout snapshot)
    sim.buyItemBulk(`item_binhi_${row.cropId}`, 'poi_public_market', 5);
    for (let i = 0; i < 4; i++) {
      expect(sim.tillPlot(i).ok).toBe(true);
      expect(sim.plantPlot(i, row.cropId).ok).toBe(true);
      sim.farmPlots()[i]!.growth = 6; // force-ripe
      sim.harvestPlot(i);
    }
    const cashBefore = wallet.balance().cash;
    const r = sim.fulfillOrder(0);
    expect(r.ok).toBe(true);
    const expected = Math.round((cropById(row.cropId)!.sellCentavos * row.qty * 11500) / 10000);
    expect(wallet.balance().cash).toBe(cashBefore + expected);
    expect(needs.get().mood).toBe(moodBefore + 6);
    expect(sim.fulfillOrder(0).ok).toBe(false); // already claimed
  });
});

describe('bakuran + orders — wiring', () => {
  it('scene: pen, manok/baboy sprites; modal: both sections present', async () => {
    const fs = await import('node:fs/promises');
    const scene = await fs.readFile('src/game/scenes/BarangayScene.ts', 'utf-8');
    expect(scene).toContain('drawBakuranPen');
    expect(scene).toContain("'manok'");
    expect(scene).toContain("'baboy'");
    const modal = await fs.readFile('src/ui/InteractionModal.tsx', 'utf-8');
    expect(modal).toContain('BakuranSection');
    expect(modal).toContain("poi.id === 'poi_bukid' && <BakuranSection />");
    expect(modal).toContain("['poi_karinderya', 'poi_se_karinderya'].includes(poi.id)");
    expect(modal).toContain('fulfillOrder');
    expect(modal).toContain('Ipadala sa bilihan');
  });
});
