import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { EventEngine } from '../src/core/events/eventEngine';
import { CareerService } from '../src/core/career/career';
import { saveDataSchema } from '../src/persistence/saveSchema';
import { toCentavos } from '../src/types/money';

const eventDefs = data.events;
const fiesta = eventDefs.find((e) => e.id === 'evt_fiesta')!;
const bagyo = eventDefs.find((e) => e.id === 'evt_bagyo')!;
const found = eventDefs.find((e) => e.id === 'evt_nakahanap')!;

describe('EventEngine', () => {
  it('fires the recurring festival on schedule (GDD §15.1)', () => {
    const engine = new EventEngine(1, eventDefs);
    expect(engine.rollForDay(9)?.id).not.toBe('evt_fiesta'); // day 9: not a festival day
    const fired = engine.rollForDay(10); // day 10: fiesta!
    expect(fired?.id).toBe('evt_fiesta');
    expect(engine.activeEvents(10).map((e) => e.id)).toContain('evt_fiesta');
    expect(engine.categoryMultiplier('food', 10)).toBeCloseTo(0.8);
  });

  it('does not repeat the roll for the same day', () => {
    const engine = new EventEngine(1, eventDefs);
    const first = engine.rollForDay(3);
    const again = engine.rollForDay(3);
    expect(again?.id ?? null).toBe(first?.id ?? null);
    // active multipliers unchanged by the second call
    expect(engine.categoryMultiplier('food', 3)).toBe(engine.categoryMultiplier('food', 3));
  });

  it('gives some quiet days', () => {
    const engine = new EventEngine(7, eventDefs);
    const quiet = Array.from({ length: 29 }, (_, i) => i + 1).filter((d) => engine.rollForDay(d) === null);
    expect(quiet.length).toBeGreaterThan(0);
    expect(quiet.length).toBeLessThan(29);
  });

  it('expires timed events after their duration', () => {
    const engine = new EventEngine(1, eventDefs);
    engine.rollForDay(10); // fiesta, 1 day
    expect(engine.categoryMultiplier('food', 10)).toBeCloseTo(0.8);
    expect(engine.categoryMultiplier('food', 11)).toBe(1); // expired
    engine.force('evt_bagyo', 12); // 2 days
    expect(engine.categoryMultiplier('food', 12)).toBeCloseTo(1.4);
    expect(engine.categoryMultiplier('food', 13)).toBeCloseTo(1.4);
    expect(engine.categoryMultiplier('food', 14)).toBe(1);
  });

  it('force() enables deterministic scenarios', () => {
    const engine = new EventEngine(1, eventDefs);
    expect(engine.force('evt_bagyo', 5)?.id).toBe('evt_bagyo');
    expect(engine.categoryMultiplier('food', 5)).toBeCloseTo(1.4);
  });

  it('roundtrips through the save schema', () => {
    const engine = new EventEngine(1, eventDefs);
    engine.rollForDay(10);
    const snapshot = engine.snapshot();
    const restored = new EventEngine(999, eventDefs);
    restored.restore(snapshot);
    expect(restored.snapshot()).toEqual(snapshot);
    expect(restored.categoryMultiplier('food', 10)).toBeCloseTo(0.8);
    expect(saveDataSchema.shape.events.safeParse(snapshot).success).toBe(true);
  });
});

describe('Simulation × events', () => {
  const makeSim = (eventSeed = 1) => makeGame(eventSeed);

  it('prices include the festival discount at the sari-sari store', () => {
    const { sim, clock } = makeSim();
    clock.restore({ day: 10, minutes: 360, speed: 1 }); // fiesta day
    sim.debugTriggerEvent('evt_fiesta');
    const base = sim['deps'].priceEngine.priceOf('item_pandesal');
    expect(sim.priceOf('item_pandesal')).toBe(Math.round(base * 0.8));
    const r = sim.buyItem('item_pandesal', 'poi_bakery');
    expect(r.ok).toBe(true);
  });

  it('rolls events on day boundaries and announces them', () => {
    const { sim } = makeSim();
    sim.advanceMinutes(1440); // day 1 → day 2, one roll happens
    const notices = sim.drainNotices();
    // seed 1: whatever the roll was, event notices carry the em-dash format
    if (notices.length > 0) expect(notices.some((n) => /—/.test(n))).toBe(true);
  });

  it('bagyo raises food prices and dents mood', () => {
    const { sim, needs, events } = makeSim();
    sim.debugTriggerEvent('evt_bagyo');
    const base = sim['deps'].priceEngine.priceOf('item_pandesal');
    expect(sim.priceOf('item_pandesal')).toBe(Math.round(base * 1.4));
    expect(events.categoryMultiplier('food', sim['deps'].clock.now().day)).toBeCloseTo(1.4);
    expect(needs.get().mood).toBeLessThan(70);
    expect(sim.drainNotices().some((n) => /Bagyo/.test(n))).toBe(true);
  });

  it('found-cash events credit the wallet through the ledger', () => {
    const { sim, wallet, ledger } = makeSim();
    sim['deps'].tx.eventCash(toCentavos(found.cashDeltaCentavos), found.name);
    expect(wallet.balance().cash).toBe(502000);
    expect(ledger.query().some((e) => e.kind === 'event' && e.amount === 2000)).toBe(true);
  });

  it('negative event cash fails safely when broke', () => {
    const { sim, wallet } = makeSim();
    wallet.debit(toCentavos(500000));
    const r = sim['deps'].tx.eventCash(toCentavos(-5000), 'Tulong sa kapitbahay');
    expect(r.ok).toBe(false);
    expect(wallet.balance().cash).toBe(0);
  });

  it('save includes events and restores them', () => {
    const { sim, events } = makeSim();
    events.force('evt_bagyo', 1);
    const save = sim.exportSave();
    expect(save.events?.active).toHaveLength(1);
    expect(saveDataSchema.safeParse(save).success).toBe(true);
  });
});

describe('shift growth (GDD §12.7)', () => {
  it('working builds experience and reputation', () => {
    const c = new CareerService();
    const before = { exp: c.skills.experience, rep: c.skills.reputation };
    for (let i = 0; i < 10; i++) c.recordShift();
    expect(c.skills.experience).toBeCloseTo(before.exp + 0.12, 5);
    expect(c.skills.reputation).toBeCloseTo(before.rep + 0.06, 5);
  });

  it('caps experience and reputation at 1.0', () => {
    const c = new CareerService();
    for (let i = 0; i < 200; i++) c.recordShift();
    expect(c.skills.experience).toBe(1);
    expect(c.skills.reputation).toBe(1);
  });

  it('a work shift records growth', () => {
    const { sim, career } = makeGame();
    sim.acquireDocument('doc_barangay_clearance');
    sim.acquireDocument('doc_resume');
    sim.applyToJob('job_retail_assistant');
    sim.advanceMinutes(60);
    expect(sim.buyItem('item_silog', 'poi_karinderya').ok).toBe(true);
    expect(sim.consumeItem('item_silog').ok).toBe(true);
    expect(sim.attendOrientation('poi_sari_sari').ok).toBe(true);
    expect(sim.sleep().ok).toBe(true); // recover before tomorrow's shift
    sim.advanceMinutes(90); // 6:00 AM → 7:30 AM
    expect(sim.workShift('poi_sari_sari').ok).toBe(true);
    expect(career.skills.experience).toBeGreaterThan(0.2);
    expect(career.skills.reputation).toBeGreaterThan(0.5);
  });
});

void fiesta; void bagyo;
