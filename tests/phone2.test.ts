import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { EventEngine } from '../src/core/events/eventEngine';
import { npcTexts } from '../src/core/social/texts';
import { toCentavos } from '../src/types/money';

describe('forecast — the weather is knowable (day-seeded rolls)', () => {
  it('forecast() is pure — snapshot unchanged, and always agrees with rollForDay', () => {
    const engine = new EventEngine(20260, data.events);
    const before = engine.snapshot();
    const fc = engine.forecast(5);
    const fc2 = engine.forecast(5);
    expect(engine.snapshot()).toEqual(before); // no mutation
    expect(fc?.id ?? null).toBe(fc2?.id ?? null); // deterministic
    expect(engine.rollForDay(5)?.id ?? null).toBe(fc?.id ?? null); // forecast = truth
  });

  it('the fiesta is forecast days ahead — it is a schedule, not a surprise', () => {
    const engine = new EventEngine(1, data.events);
    expect(engine.forecast(10)?.id).toBe('evt_fiesta');
    expect(engine.forecast(20)?.id).toBe('evt_fiesta');
    expect(engine.forecast(9)?.id).not.toBe('evt_fiesta');
  });

  it('sim.forecastTomorrow() warns about a storm the day BEFORE it lands', () => {
    const { sim } = makeGame();
    sim.debugTriggerEvent('evt_bagyo'); // duration 2 — today AND tomorrow
    const fc = sim.forecastTomorrow();
    expect(fc.day).toBe(2);
    expect(fc.raining).toBe(true);
    expect(sim.isRainingToday()).toBe(true);
    // and the forecast does not consume tomorrow's roll
    const fcAgain = sim.forecastTomorrow();
    expect(fcAgain.raining).toBe(true);
  });

  it('a quiet seed forecasts clear skies — forecast, meet reality', () => {
    const { sim } = makeGame(28); // quiet days 1–3 (proven above)
    expect(sim.forecastTomorrow().raining).toBe(false);
    expect(sim.forecastTomorrow().day).toBe(2);
  });
});

describe('texts — the phone buzzes with real life', () => {
  it('a storm texts two warnings: Domeng (₱25 trike) and Rosa (₱120 payong)', () => {
    const { sim } = makeGame();
    sim.debugTriggerEvent('evt_bagyo');
    const bodies = sim.phoneTexts().map((t) => t.body).join(' | ');
    expect(bodies).toContain('Bente ang trike');
    expect(bodies).toMatch(/payong/i);
    expect(sim.phoneTexts().map((t) => t.fromName)).toContain('Mang Domeng');
  });

  it('the bank texts a reminder when an installment is due within 3 days', () => {
    const { sim, wallet } = makeGame();
    sim.takeLoan(toCentavos(200000), 4); // first due day 8
    wallet.debit(toCentavos(460000), 'cash'); // can't autopay — the reminder still arrives
    for (let d = 0; d < 5; d++) sim.advanceMinutes(1440); // day 1 → 6
    const bank = sim.phoneTexts().filter((t) => t.from === 'bank');
    expect(bank.length).toBeGreaterThanOrEqual(1);
    expect(bank[bank.length - 1]?.body).toContain('Day 8');
    expect(bank[bank.length - 1]?.body).toContain(' pesos');
  });

  it('every night one kapitbahay texts — sender rotates deterministically', () => {
    const { sim } = makeGame(28);
    sim.advanceMinutes(1440); // day 1 ends → nightly text
    const texts = sim.phoneTexts();
    expect(texts.length).toBeGreaterThanOrEqual(1);
    const night = texts[texts.length - 1]!;
    expect(night.day).toBe(1);
    const expectedSender = data.npcs[(1 + 1) % data.npcs.length];
    expect(night.from).toBe(expectedSender!.id);
    expect(npcTexts[night.from]?.length ?? 0).toBeGreaterThan(0);
  });

  it('the text queue stays bounded (cap 30) over a long grind', () => {
    const { sim } = makeGame(28);
    for (let d = 0; d < 35; d++) sim.advanceMinutes(1440);
    expect(sim.phoneTexts().length).toBeLessThanOrEqual(30);
    expect(sim.phoneTexts().length).toBeGreaterThan(20); // and it isn't empty either
  });

  it('every NPC has texty lines and the phone knows all senders', async () => {
    for (const npc of data.npcs) {
      expect(npcTexts[npc.id]?.length ?? 0, npc.id).toBeGreaterThanOrEqual(2);
    }
    const src = await import('node:fs/promises').then((fs) => fs.readFile('src/ui/PhoneModal.tsx', 'utf-8'));
    for (const npc of data.npcs) expect(src, npc.id).toContain(npc.id);
    expect(src).toContain("'weather'"); // the Panahon app exists
  });
});
