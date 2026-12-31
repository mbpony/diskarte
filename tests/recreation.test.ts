import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { saveDataSchema } from '../src/persistence/saveSchema';

describe('recreation — hobbies with real Sundays', () => {
  it('all seven sports exist and every venue is a real POI', () => {
    const names = new Set(data.activityDefs.map((a) => a.name));
    for (const s of ['Basketball', 'Volleyball', 'Swimming', 'Tennis', 'Baseball', 'Billiards', 'Darts']) {
      expect(names.has(s), s).toBe(true);
    }
    for (const a of data.activityDefs) {
      expect(data.pois.find((p) => p.id === a.venuePoiId), a.id).toBeDefined();
    }
  });

  it('a free pickup game: mood up, energy/hunger down, 90 minutes gone', () => {
    const { sim, needs, clock } = makeGame();
    const before = { ...needs.get(), minutes: clock.now().minutes };
    const r = sim.playActivity('act_basketball', 'poi_basketball');
    expect(r.ok).toBe(true);
    const after = needs.get();
    // decay nibbles during the 90 in-game minutes — assert the signature, not decimals
    expect(after.mood).toBeGreaterThan(before.mood + 8);
    expect(after.mood).toBeLessThanOrEqual(before.mood + 18);
    expect(after.energy).toBeLessThan(before.energy - 18);
    expect(after.hunger).toBeLessThan(before.hunger - 10);
    expect(clock.now().minutes - before.minutes).toBe(90);
    expect(sim.hobbyLevelOf('act_basketball')).toBe(1);
  });

  it('paid venues hit the wallet and the ledger — wrong venue is refused', () => {
    const { sim, wallet, ledger } = makeGame();
    expect(sim.playActivity('act_billiards', 'poi_sports_complex').ok).toBe(false);
    const r = sim.playActivity('act_billiards', 'poi_rec_hall');
    expect(r.ok).toBe(true);
    expect(wallet.total()).toBe(496000); // ₱5,000 − ₱40
    expect(ledger.query().some((e) => e.kind === 'purchase' && e.reason.includes('Billiards'))).toBe(true);
    // swimming costs ₱30 at the sports complex
    expect(sim.playActivity('act_swimming', 'poi_sports_complex').ok).toBe(true);
    expect(wallet.total()).toBe(493000); // ₱5,000 − ₱40 − ₱30
  });

  it('hobby levels grow every 3 sessions — mood bonus climbs with them', () => {
    const { sim, needs } = makeGame();
    for (let i = 0; i < 3; i++) expect(sim.playActivity('act_darts', 'poi_rec_hall').ok).toBe(true);
    expect(sim.hobbyLevelOf('act_darts')).toBe(2);
    // Lv 2 bonus: mood +12 base +2 → darts at 45 min each
    needs.apply({ mood: -40 }); // below the cap so the gain is measurable
    const mood = needs.get().mood;
    sim.playActivity('act_darts', 'poi_rec_hall');
    const delta = needs.get().mood - mood;
    expect(delta).toBeGreaterThan(8); // +14 base+bonus minus decay for 45 in-game minutes
    expect(delta).toBeLessThanOrEqual(14);
    // xp caps at 15 → Lv 5
    for (let i = 0; i < 20; i++) sim.playActivity('act_darts', 'poi_rec_hall');
    expect(sim.hobbyLevelOf('act_darts')).toBe(5);
  });

  it('league is Sunday-only and needs Lv 3 — practice first', () => {
    const { sim, clock } = makeGame();
    expect(sim.playTournament('act_basketball', 'poi_basketball').ok).toBe(false); // day 1
    clock.restore({ day: 7, minutes: 480, speed: 1 });
    expect(sim.tournamentOpen('act_basketball')).toBe(false); // Sunday but Lv 1
    expect(sim.playTournament('act_basketball', 'poi_basketball').ok).toBe(false);
    for (let i = 0; i < 6; i++) sim.playActivity('act_basketball', 'poi_basketball'); // Lv 3
    expect(sim.tournamentOpen('act_basketball')).toBe(true);
    expect(sim.playTournament('act_basketball', 'poi_rec_hall').ok).toBe(false); // wrong venue
  });

  it('Day 7 basketball league at Lv 3 is a WIN — ₱800 prize as kind-prize income', () => {
    const { sim, wallet, ledger, clock } = makeGame();
    clock.restore({ day: 7, minutes: 420, speed: 1 }); // Sunday 7:00
    for (let i = 0; i < 6; i++) sim.playActivity('act_basketball', 'poi_basketball');
    const r = sim.playTournament('act_basketball', 'poi_basketball');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toContain('CHAMPION');
    expect(wallet.total()).toBe(500000 + 80000 - 0); // free sport, ₱800 prize
    const prize = ledger.query().find((e) => e.kind === 'prize');
    expect(prize?.reason).toContain('League prize — Basketball');
    expect(sim.getLastDaySummary()).toBeNull(); // summary settles at sleep, ledger already shows it
  });

  it('Day 28 billiards at Lv 3 is a LOSS — mood consolation, no prize', () => {
    const { sim, needs, wallet, clock } = makeGame();
    for (let i = 0; i < 6; i++) sim.playActivity('act_billiards', 'poi_rec_hall');
    clock.restore({ day: 28, minutes: 480, speed: 1 });
    const r = sim.playTournament('act_billiards', 'poi_rec_hall');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toContain('talo');
    expect(wallet.total()).toBe(500000 - 6 * 4000); // sessions only, no prize
    const mood = needs.get().mood;
    expect(mood).toBeGreaterThan(0); // consolation +8 keeps it alive
  });

  it('the same Sunday always plays out the same (day-seeded determinism)', () => {
    const run = (): string => {
      const { sim, clock } = makeGame();
      clock.restore({ day: 7, minutes: 420, speed: 1 });
      for (let i = 0; i < 6; i++) sim.playActivity('act_tennis', 'poi_sports_complex');
      const r = sim.playTournament('act_tennis', 'poi_sports_complex');
      return r.ok ? r.value : r.error;
    };
    expect(run()).toBe(run()); // two fresh sims, identical Day-7 outcome
  });

  it('prize income counts toward the day summary (salary-like, not spending)', () => {
    const { sim, clock } = makeGame();
    clock.restore({ day: 7, minutes: 420, speed: 1 });
    for (let i = 0; i < 6; i++) sim.playActivity('act_basketball', 'poi_basketball');
    sim.playTournament('act_basketball', 'poi_basketball');
    sim.sleep();
    const summary = sim.getLastDaySummary();
    expect(summary?.earned).toBe(80000); // the ₱800 prize is income
  });

  it('hobby XP rides the save file', () => {
    const { sim } = makeGame();
    sim.playActivity('act_swimming', 'poi_sports_complex');
    sim.playActivity('act_swimming', 'poi_sports_complex');
    const save = sim.exportSave();
    expect(save.hobbies).toEqual({ act_swimming: 2 });
    expect(saveDataSchema.safeParse(save).success).toBe(true);
    const fresh = makeGame();
    fresh.sim.applySave(JSON.parse(JSON.stringify(save)));
    expect(fresh.sim.hobbyLevelOf('act_swimming')).toBe(1); // 2 xp → Lv 1
    expect(fresh.sim.playActivity('act_swimming', 'poi_sports_complex').ok).toBe(true);
    expect(fresh.sim.hobbyLevelOf('act_swimming')).toBe(2); // 3rd session (xp 3) crosses to Lv 2
  });
});
