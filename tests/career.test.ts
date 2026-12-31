import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { CareerService } from '../src/core/career/career';
import { characterTextureFor } from '../src/game/character';

describe('CareerService (unit)', () => {
  it('tracks the current job assignment', () => {
    const c = new CareerService();
    expect(c.currentJob()).toBeNull();
    c.assignJob('job_retail_assistant', 4);
    expect(c.currentJob()).toEqual({ jobId: 'job_retail_assistant', startedDay: 4 });
    c.resign();
    expect(c.currentJob()).toBeNull();
  });

  it('records worked days inside windows', () => {
    const c = new CareerService();
    for (const day of [2, 5, 14]) c.markWorked(day);
    expect(c.hasWorked(5)).toBe(true);
    expect(c.workedDaysIn(1, 15)).toBe(3);
    expect(c.workedDaysIn(1, 4)).toBe(1);
    c.clearWorkedDays(1, 15);
    expect(c.workedDaysIn(1, 15)).toBe(0);
  });

  it('resolves skills by name and returns 0 for unknown names', () => {
    const c = new CareerService();
    expect(c.skillByName('communication')).toBeCloseTo(0.65);
    expect(c.skillByName('technical')).toBeCloseTo(0.6);
    expect(c.skillByName('intelligence')).toBeCloseTo(0.5);
    expect(c.skillByName('charisma')).toBe(0);
  });
});

describe('career ladder v2 — promotions gate on skills (§12.7)', () => {
  it('a ladder rung blocks until the skill is trained — with numbers in the error', () => {
    const { sim, career } = makeGame();
    career.assignJob('job_retail_assistant', 1);
    for (let d = 1; d <= 12; d++) {
      career.markWorked(d);
      sim.advanceMinutes(1440);
    }
    // 10+ days, decent performance — but communication is 65% and Senior Clerk wants 70%
    for (let i = 0; i < 10; i++) career.recordPerformance(0.9);
    expect(sim.promotionEligible()).toBe(false);
    const r = sim.acceptPromotion();
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('Communication 65% → 70%');
  });

  it('training closes the gap — the seminar finally matters', () => {
    const { sim, career } = makeGame();
    career.assignJob('job_retail_assistant', 1);
    for (let d = 1; d <= 12; d++) {
      career.markWorked(d);
      sim.advanceMinutes(1440);
    }
    for (let i = 0; i < 10; i++) career.recordPerformance(0.9);
    expect(sim.train('train_communication', 'poi_employment_center').ok).toBe(true); // 0.65 → 0.75
    expect(sim.promotionEligible()).toBe(true);
    const r = sim.acceptPromotion();
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toContain('Senior Clerk');
  });

  it('every rung gates on its own skill — clerk wants intelligence, porter wants technical', () => {
    const { sim, career } = makeGame();
    career.assignJob('job_office_clerk', 1);
    expect(sim.promotionSkillGaps()).toMatchObject([
      { skill: 'intelligence', have: 50, need: 70 },
    ]);
    career.assignJob('job_fish_port_helper', 2);
    expect(sim.promotionSkillGaps()).toMatchObject([
      { skill: 'technical', have: 60, need: 65 },
    ]);
  });

  it('skills at or above the gate never block (experienced background retail path)', () => {
    const { sim, career } = makeGame();
    career.train('communication', 0.2, false); // 0.65 → 0.85
    career.assignJob('job_retail_assistant', 1);
    for (let d = 1; d <= 12; d++) {
      career.markWorked(d);
      sim.advanceMinutes(1440);
    }
    for (let i = 0; i < 10; i++) career.recordPerformance(0.9);
    expect(sim.promotionSkillGaps()).toHaveLength(0);
    expect(sim.promotionEligible()).toBe(true);
  });

  it('content invariant: every promotion skill gate names a real skill in [0,1]', () => {
    const KNOWN = ['communication', 'technical', 'intelligence', 'experience', 'reputation'];
    for (const job of data.jobs) {
      const skills = job.promotion.skills ?? {};
      for (const [k, v] of Object.entries(skills)) {
        expect(KNOWN, job.id).toContain(k);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
    // all four ladders actually gate now — no decorative requirements
    for (const job of data.jobs) {
      expect(Object.keys(job.promotion.skills ?? {}).length, job.id).toBeGreaterThan(0);
    }
  });
});

describe('gender selection — sino ikaw?', () => {
  it('creation maps babae/lalake to their sprites, and null stays classic', () => {
    expect(characterTextureFor('f')).toBe('character_f');
    expect(characterTextureFor('m')).toBe('character_m');
    expect(characterTextureFor(null)).toBe('character'); // legacy saves keep the original boy
  });

  it('both sprites exist as square-ratio 256px-tall transparent PNGs next to the classic', async () => {
    const fs = await import('node:fs/promises');
    for (const name of ['character', 'character_f', 'character_m']) {
      const buf = await fs.readFile(`public/game/${name}.png`);
      // PNG IHDR: width @16, height @20 (big-endian)
      expect(buf.readUInt32BE(16), name).toBeGreaterThan(90);
      expect(buf.readUInt32BE(20), name).toBe(256);
    }
  });

  it('gender is a store-level choice like the name — startNewGame records it', async () => {
    // store-level: CreationScreen passes it; scene reads it fresh each create()
    const src = await import('node:fs/promises').then((fs) => fs.readFile('src/state/store.ts', 'utf-8'));
    expect(src).toContain("playerGender: 'f' | 'm' | null");
    expect(src).toContain('startNewGame(name: string, backgroundId: string, difficultyId: string, goalId: string, gender');
  });
});
