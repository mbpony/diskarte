import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { PROMOTION_MIN_PERFORMANCE } from '../src/core/career/career';
import { saveDataSchema } from '../src/persistence/saveSchema';

const RETAIL = data.jobs.find((j) => j.id === 'job_retail_assistant')!;

describe('work performance (GDD §12.7)', () => {
  it('well-fed, rested shifts score high; exhausted shifts score low', () => {
    const { sim, career, needs } = makeGame();
    sim.acquireDocument('doc_barangay_clearance');
    sim.acquireDocument('doc_resume');
    sim.applyToJob('job_retail_assistant');
    sim.advanceMinutes(15);
    sim.buyItem('item_silog', 'poi_karinderya');
    sim.consumeItem('item_silog');
    sim.attendOrientation('poi_sari_sari');
    // Day 2, well-fed and rested — the game rewards showing up healthy.
    sim.sleep();
    sim.advanceMinutes(90); // 6:00 → 7:30 AM
    needs.restore({ hunger: 90, energy: 95, mood: 80 });
    const good = sim.workShift('poi_sari_sari');
    expect(good.ok).toBe(true);
    expect(career.avgPerformance()).not.toBeNull();
    expect(career.avgPerformance()!).toBeGreaterThan(0.75);
    expect(good.ok && good.value).toMatch(/Excellent/);

    // A dragged-through shift: exhausted, hungry, moody (still above the gate)
    sim.sleep();
    sim.advanceMinutes(90);
    needs.restore({ hunger: 25, energy: 25, mood: 20 });
    const poor = sim.workShift('poi_sari_sari');
    expect(poor.ok).toBe(true);
    const avg = career.avgPerformance()!;
    expect(avg).toBeLessThan(0.6);
    expect(career.performanceHistory().length).toBeLessThanOrEqual(10);
    void needs;
  });

  it('performance is capped in [0,1] and history keeps the last 10', () => {
    const { sim, career } = makeGame();
    for (let i = 0; i < 25; i++) career.recordPerformance(1.5);
    expect(career.performanceHistory().every((p) => p === 1)).toBe(true);
    expect(career.performanceHistory()).toHaveLength(10);
    void sim;
  });

  it('promotion requires decent performance (poor history blocks it)', () => {
    const { sim, career } = makeGame();
    career.assignJob(RETAIL.id, 1);
    career.train('communication', 0.1, false); // Senior Clerk gate: ≥ 0.7
    for (let d = 1; d <= 12; d++) {
      career.markWorked(d);
      sim.advanceMinutes(1440);
    }
    // no recorded history → passable (legacy saves and direct-day simulation)
    expect(sim.promotionEligible()).toBe(true);

    // poor recent performance blocks the promotion
    for (let i = 0; i < 10; i++) career.recordPerformance(0.3);
    expect(career.avgPerformance()!).toBeLessThan(PROMOTION_MIN_PERFORMANCE);
    expect(sim.promotionEligible()).toBe(false);

    // strong performance re-opens the path
    for (let i = 0; i < 10; i++) career.recordPerformance(0.9);
    expect(sim.promotionEligible()).toBe(true);
  });

  it('discipline rises with shifts and decays on skipped days', () => {
    const { sim, career } = makeGame();
    const start = career.disciplineLevel;
    career.recordShift();
    career.recordShift();
    expect(career.disciplineLevel).toBeCloseTo(start + 0.04);

    // employed but the day ends without a shift → discipline hit
    career.assignJob(RETAIL.id, 1);
    sim.advanceMinutes(1440);
    expect(career.disciplineLevel).toBeCloseTo(start + 0.04 - 0.05);
  });

  it('performance, discipline and summary survive save/load', () => {
    const { sim, career } = makeGame();
    sim.acquireDocument('doc_resume');
    sim.buyItem('item_pandesal', 'poi_bakery');
    career.assignJob(RETAIL.id, 1);
    career.recordPerformance(0.9);
    career.recordPerformance(0.7);
    sim.advanceMinutes(15);
    sim.sleep(); // captures the day summary
    const save = sim.exportSave();
    expect(saveDataSchema.safeParse(save).success).toBe(true);
    expect(save.career.discipline).toBeDefined();
    expect(save.lastDaySummary?.spent).toBeGreaterThan(0);

    const restored = makeGame();
    restored.sim.applySave(save);
    expect(restored.career.disciplineLevel).toBe(career.disciplineLevel);
    expect(restored.career.performanceHistory()).toEqual(career.performanceHistory());
    expect(restored.sim.getLastDaySummary()?.day).toBe(save.lastDaySummary?.day);
  });
});

describe('day summary (GDD §17.6 Sleep/Summary)', () => {
  it('counts earnings and spending of the completed day', () => {
    const { sim, career, ledger } = makeGame();
    career.assignJob('job_food_stall_helper', 1);
    career.markWorked(1);
    sim.buyItem('item_pandesal', 'poi_bakery'); // spend
    sim.advanceMinutes(1020);
    sim.sleep(); // midnight payroll: +₱450 earned
    const summary = sim.getLastDaySummary();
    expect(summary?.day).toBe(1);
    expect(summary?.worked).toBe(true);
    const spent = ledger.query().filter((e) => e.kind === 'purchase').reduce((s, e) => s + e.amount, 0);
    expect(summary?.spent).toBe(spent);
    expect(summary?.earned).toBe(45000);
  });

  it('a quiet day with no work shows zero net', () => {
    const { sim } = makeGame();
    sim.advanceMinutes(120);
    sim.sleep();
    const s = sim.getLastDaySummary();
    expect(s?.worked).toBe(false);
    expect(s?.earned).toBe(0);
    expect(s?.spent).toBe(0);
  });

  it('summary resets across consecutive days', () => {
    const { sim, career } = makeGame(28); // quiet event days — pure summary math
    career.assignJob('job_food_stall_helper', 1);
    career.markWorked(1);
    sim.advanceMinutes(1020);
    sim.sleep(); // day 1 summary: earned 45000
    expect(sim.getLastDaySummary()?.earned).toBe(45000);
    sim.sleep(); // day 2: nothing happened
    expect(sim.getLastDaySummary()?.day).toBe(2);
    expect(sim.getLastDaySummary()?.earned).toBe(0);
  });
});
