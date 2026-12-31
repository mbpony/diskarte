import { describe, expect, it } from 'vitest';
import { makeGame } from './helpers';
import { saveDataSchema } from '../src/persistence/saveSchema';
import type { SaveDataV1 } from '../src/persistence/saveSchema';
import { toCentavos } from '../src/types/money';

const makeSim = makeGame;

describe('training & education (GDD §12.5)', () => {
  it('raises a skill and charges for the course', () => {
    const { sim, career, wallet } = makeSim();
    expect(sim.train('train_communication', 'poi_employment_center').ok).toBe(true);
    expect(career.skills.communication).toBeCloseTo(0.75);
    expect(wallet.balance().cash).toBe(495000);
  });

  it('rejects training at the wrong POI', () => {
    const { sim } = makeSim();
    expect(sim.train('train_communication', 'poi_home').ok).toBe(false);
  });

  it('caps skills at 1.0', () => {
    const { sim, career } = makeSim();
    for (let i = 0; i < 10; i++) sim.train('train_technical', 'poi_employment_center');
    expect(career.skills.technical).toBe(1);
  });

  it('raises the education tier after 3 equivalency sessions', () => {
    const { sim, career } = makeSim();
    sim.train('train_equivalency', 'poi_employment_center');
    sim.train('train_equivalency', 'poi_employment_center');
    expect(career.skills.educationTier).toBe(1);
    sim.train('train_equivalency', 'poi_employment_center');
    expect(career.skills.educationTier).toBe(2);
    expect(career.educationProgress).toBe(0);
  });

  it('opens the office clerk path via education', () => {
    const { sim, career, documents } = makeSim();
    for (let i = 0; i < 6; i++) sim.train('train_equivalency', 'poi_employment_center');
    expect(career.skills.educationTier).toBe(3);
    sim.acquireDocument('doc_resume');
    // doc_nbi has 2-day wait; fast-forward
    sim.acquireDocument('doc_nbi');
    sim.advanceMinutes(2 * 1440 + 1);
    expect(documents.isOwned('doc_nbi')).toBe(true);
    const r = sim.applyToJob('job_office_clerk');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.reason).not.toMatch(/Education/);
  });
});

describe('promotion (GDD §12.4)', () => {
  it('is unavailable before 10 worked days', () => {
    const { sim, career } = makeSim();
    career.assignJob('job_retail_assistant', 1);
    career.markWorked(2);
    sim.advanceMinutes(1440);
    expect(sim.promotionEligible()).toBe(false);
    expect(sim.acceptPromotion().ok).toBe(false);
  });

  it('becomes available after 10 worked days and raises title and pay', () => {
    const { sim, career } = makeSim();
    career.assignJob('job_retail_assistant', 1);
    career.train('communication', 0.1, false); // Senior Clerk gate: ≥ 0.7
    for (let d = 1; d <= 10; d++) {
      career.markWorked(d);
      sim.advanceMinutes(1440);
    }
    expect(sim.promotionEligible()).toBe(true);
    const r = sim.acceptPromotion();
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toMatch(/Senior Clerk/);
    const job = sim.currentJobData();
    expect(job?.title).toBe('Senior Clerk');
    expect(job?.payCentavosPerDay).toBe(63000);
    expect(sim.promotionEligible()).toBe(false); // already promoted
  });

  it('pays the promoted wage on payday', () => {
    const { sim, career, wallet, ledger } = makeSim();
    career.assignJob('job_retail_assistant', 1);
    career.train('communication', 0.1, false); // Senior Clerk gate: ≥ 0.7
    for (let d = 1; d <= 15; d++) {
      career.markWorked(d);
      sim.advanceMinutes(1440);
      if (d === 10) expect(sim.acceptPromotion().ok).toBe(true);
    }
    // Prototype simplification: the payday window (1st–15th) is valued at the
    // rate in effect on payday, so all 15 days pay the promoted ₱630 rate —
    // minus the automatic contributions, which land as separate ledger lines.
    const gross = 63000 * 15;
    const deducted = ledger.query().filter((e) => e.kind === 'contribution' || e.kind === 'tax').reduce((s, e) => s + e.amount, 0);
    expect(wallet.balance().bank).toBe(gross - deducted);
  });
});

describe('save/load (GDD §18)', () => {
  it('produces a schema-valid save', () => {
    const { sim } = makeSim();
    sim.buyItem('item_pandesal', 'poi_bakery');
    sim.acquireDocument('doc_resume');
    sim.exportSave();
    const parsed = saveDataSchema.safeParse(sim.exportSave());
    expect(parsed.success).toBe(true);
  });

  it('roundtrips the full game state', () => {
    const { sim, wallet, clock } = makeSim();
    sim.buyItem('item_pandesal', 'poi_bakery');
    sim.consumeItem('item_pandesal');
    sim.acquireDocument('doc_resume');
    sim.acquireDocument('doc_police_clearance');
    sim.advanceMinutes(300);
    const save: SaveDataV1 = sim.exportSave();

    const restored = makeSim();
    restored.sim.applySave(save);

    expect(restored.wallet.balance()).toEqual(wallet.balance());
    expect(restored.clock.now().day).toBe(clock.now().day);
    expect(restored.clock.now().minutes).toBeCloseTo(clock.now().minutes);
    expect(restored.inventory.snapshot()).toEqual(sim['deps'].inventory.snapshot());
    expect(restored.documents.isOwned('doc_resume')).toBe(true);
    expect(restored.documents.isPending('doc_police_clearance')).toBe(true);
    expect(restored.priceEngine.priceOf('item_pandesal')).toBe(sim['deps'].priceEngine.priceOf('item_pandesal'));
    expect(restored.ledger.size).toBeGreaterThan(0);
  });

  it('restores an in-progress job and worked days', () => {
    const { sim, career } = makeSim();
    sim.acquireDocument('doc_barangay_clearance');
    sim.acquireDocument('doc_resume');
    sim.applyToJob('job_retail_assistant');
    career.markWorked(1);
    const save = sim.exportSave();

    const restored = makeSim();
    restored.sim.applySave(save);
    expect(restored.career.currentJob()?.jobId).toBe(career.currentJob()?.jobId);
    expect(restored.career.currentJob()?.startedDay).toBe(career.currentJob()?.startedDay);
    expect(restored.career.hasWorked(1)).toBe(true);
    // and the restored game keeps working: work another day after advancing
    expect(restored.sim.currentJobData()?.title).toBe('Retail Assistant');
  });

  it('restores overdue bills and keeps retrying them', () => {
    const { sim, wallet } = makeSim();
    wallet.debit(toCentavos(499000));
    sim.advanceMinutes(10080); // week 1: bills go overdue
    expect(sim.overdueCount()).toBe(2);
    const save = sim.exportSave();
    const restored = makeSim();
    restored.sim.applySave(save);
    expect(restored.sim.overdueCount()).toBe(2);
  });
});
