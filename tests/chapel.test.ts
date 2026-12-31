import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { saveDataSchema } from '../src/persistence/saveSchema';
import { toCentavos } from '../src/types/money';

describe('chapel — ritual, not a mood farm', () => {
  it('a candle costs ₱10, lifts mood, and hits the ledger', () => {
    const { sim, needs, ledger, wallet } = makeGame();
    const mood = needs.get().mood;
    const r = sim.lightCandle('poi_chapel');
    if (!r.ok) throw new Error(r.error);
    expect(needs.get().mood).toBe(mood + 8);
    expect(wallet.total()).toBe(499000); // ₱5,000 − ₱10
    expect(ledger.query().some((e) => e.kind === 'purchase' && e.reason.includes('Candle offering'))).toBe(true);
  });

  it('one candle per day — the second alay waits for tomorrow', () => {
    const { sim, clock } = makeGame();
    expect(sim.lightCandle('poi_chapel').ok).toBe(true);
    expect(sim.lightCandle('poi_chapel').ok).toBe(false);
    clock.restore({ day: 2, minutes: 480, speed: 1 });
    expect(sim.lightCandle('poi_chapel').ok).toBe(true); // fresh day, fresh candle
  });

  it('praying is free, small, and once a day — independent of the candle', () => {
    const { sim, needs } = makeGame();
    const mood = needs.get().mood;
    expect(sim.pray('poi_chapel').ok).toBe(true);
    expect(needs.get().mood).toBe(mood + 4);
    expect(sim.pray('poi_chapel').ok).toBe(false);
    // candle still works after praying (separate ritual slots)
    expect(sim.lightCandle('poi_chapel').ok).toBe(true);
  });

  it('mass is Sunday-only (Day 7, 14…) and fills the prayer slot for the day', () => {
    const { sim, clock, needs } = makeGame();
    clock.restore({ day: 6, minutes: 480, speed: 1 });
    expect(sim.hearMass('poi_chapel').ok).toBe(false); // Saturday
    clock.restore({ day: 7, minutes: 480, speed: 1 });
    const mood = needs.get().mood;
    expect(sim.hearMass('poi_chapel').ok).toBe(true);
    expect(needs.get().mood).toBe(mood + 12); // +15 mass, −3 decay for the hour that passes
    expect(sim.pray('poi_chapel').ok).toBe(false); // mass counts as the day's prayer
  });

  it('both chapels work — Sta. Elena has its own door', () => {
    const { sim } = makeGame();
    expect(sim.lightCandle('poi_se_chapel').ok).toBe(true);
    expect(sim.pray('poi_se_chapel').ok).toBe(true);
    expect(sim.lightCandle('poi_park').ok).toBe(false); // not a chapel
    expect(sim.chapelInfo('poi_se_chapel')).toMatchObject({ candleDone: true, prayedToday: true });
  });
});

describe('barangay school — the local path to a diploma', () => {
  it('study group: cheap intelligence at both schools', () => {
    const { sim, career } = makeGame();
    const before = career.skills.intelligence;
    expect(sim.train('train_study_si', 'poi_school').ok).toBe(true);
    expect(career.skills.intelligence).toBeCloseTo(before + 0.05, 5);
    const fresh = makeGame();
    const seBefore = fresh.career.skills.intelligence;
    expect(fresh.sim.train('train_study_se', 'poi_se_school').ok).toBe(true);
    expect(fresh.career.skills.intelligence).toBeCloseTo(seBefore + 0.05, 5);
  });

  it('night school (ALS) grants equivalency progress — for less than the center', () => {
    const { sim, career, wallet, ledger } = makeGame();
    wallet.credit(toCentavos(20000000), 'cash'); // ₱200,000 — night school is a mid-game goal
    const r = sim.train('train_als_se', 'poi_se_school');
    if (!r.ok) throw new Error(r.error);
    expect(career.educationProgress).toBe(1);
    expect(wallet.total()).toBe(20488000); // starting ₱5,000 + ₱200,000 − ₱12,000
    expect(ledger.query().some((e) => e.reason.includes('Night school'))).toBe(true);
    expect(saveDataSchema.safeParse(sim.exportSave()).success).toBe(true);
  });

  it('courses are POI-locked — the SE course will not run in San Isidro', () => {
    const { sim } = makeGame();
    expect(sim.train('train_als_se', 'poi_school').ok).toBe(false);
    expect(sim.train('train_als_si', 'poi_se_school').ok).toBe(false);
    expect(sim.train('train_study_si', 'poi_se_school').ok).toBe(false);
  });

  it('every training def points at a real POI (content invariant)', () => {
    for (const t of data.training) {
      expect(data.pois.find((p) => p.id === t.poiId), t.id).toBeDefined();
    }
    const schoolIds = data.training.filter((t) => t.poiId.startsWith('poi_') && t.poiId.includes('school')).map((t) => t.id);
    expect(schoolIds).toEqual(['train_study_si', 'train_study_se', 'train_als_si', 'train_als_se']);
  });
});
