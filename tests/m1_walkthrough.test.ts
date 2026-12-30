import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import type { SaveDataV1 } from '../src/persistence/saveSchema';

// Automated run of the GDD Appendix D playtest script through the domain API.
// The human think-aloud sessions stay manual; this proves every task CAN be done.
describe('Appendix D playtest script (automated walkthrough)', () => {
  it('task 1 — create a character in under 90 seconds (instant here)', () => {
    const { sim, wallet, career } = makeGame();
    const collegeGrad = data.backgrounds.find((b) => b.id === 'bg_senior_high')!;
    const normal = data.difficulties.find((d) => d.id === 'diff_normal')!;
    sim.applyBackground(collegeGrad, normal);
    expect(wallet.balance().cash).toBe(collegeGrad.startingCashCentavos);
    expect(career.skills.educationTier).toBe(1);
  });

  it('task 2 — buy breakfast and feel hunger recover', () => {
    const { sim, needs, wallet } = makeGame();
    sim.applyBackground(
      data.backgrounds.find((b) => b.id === 'bg_senior_high')!,
      data.difficulties.find((d) => d.id === 'diff_normal')!,
    );
    const hungerBefore = needs.get().hunger;
    const price = sim.priceOf('item_pandesal');
    expect(sim.buyItem('item_pandesal', 'poi_bakery').ok).toBe(true);
    expect(sim.consumeItem('item_pandesal').ok).toBe(true);
    expect(needs.get().hunger).toBeGreaterThan(hungerBefore);
    expect(wallet.balance().cash).toBe(450000 - price);
  });

  it('task 3 — find a job on the board and read its requirements', () => {
    const { sim } = makeGame();
    sim.applyBackground(
      data.backgrounds.find((b) => b.id === 'bg_senior_high')!,
      data.difficulties.find((d) => d.id === 'diff_normal')!,
    );
    const job = sim['deps'].jobs.find((j) => j.id === 'job_retail_assistant')!;
    expect(job.requires.documents.length).toBeGreaterThan(0);
    expect(job.payCentavosPerDay).toBe(55000);
  });

  it('task 4 — budget for and secure one document, visible in the ledger', () => {
    const { sim, wallet, ledger } = makeGame();
    const clearance = data.documents.find((d) => d.id === 'doc_barangay_clearance')!;
    expect(sim.acquireDocument('doc_barangay_clearance').ok).toBe(true);
    expect(wallet.balance().cash).toBe(500000 - clearance.costCentavos);
    expect(ledger.query().some((e) => e.reason === `Secured ${clearance.name}`)).toBe(true);
  });

  it('task 5 — apply and understand the odds outcome', () => {
    const { sim, career } = makeGame();
    sim.acquireDocument('doc_barangay_clearance');
    sim.acquireDocument('doc_resume');
    const r = sim.applyToJob('job_retail_assistant');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const job = sim['deps'].jobs.find((j) => j.id === 'job_retail_assistant')!;
    const expected =
      0.35 * career.skillByName(job.skillMatch) +
      0.25 * career.skills.communication +
      0.2 * career.skills.experience +
      0.1 * 1 +
      0.1 * career.skills.reputation;
    if (r.value.accepted) {
      expect(expected).toBeGreaterThanOrEqual(0.55);
    } else {
      expect(r.value.reason).not.toBe('');
      expect(expected).toBeLessThan(0.55);
    }
  });

  it('tasks 5+6 — get hired, work shifts, survive, get paid per the pay rules', () => {
    const { sim, career, wallet, ledger } = makeGame();
    // Senior-high-style start: documents first (GDD worked example).
    sim.acquireDocument('doc_barangay_clearance');
    sim.acquireDocument('doc_resume');
    const apply = sim.applyToJob('job_retail_assistant');
    expect(apply.ok).toBe(true);
    if (!apply.ok || !apply.value.accepted) {
      // Fallback: train communication then retry (the loop is fair, not rigged).
      sim.train('train_communication', 'poi_employment_center');
      const retry = sim.applyToJob('job_retail_assistant');
      expect(retry.ok).toBe(true);
      if (retry.ok && retry.value.accepted === false) {
        throw new Error('Walkthrough could not get hired — hiring balance needs review');
      }
    }
    expect(career.currentJob()?.jobId).toBe('job_retail_assistant');

    // Daily rhythm: eat, work the shift, sleep. (Task 2's lesson applied daily.)
    const liveDay = (): void => {
      expect(sim.buyItem('item_silog', 'poi_karinderya').ok).toBe(true);
      expect(sim.consumeItem('item_silog').ok).toBe(true);
      expect(sim.buyItem('item_pandesal', 'poi_bakery').ok).toBe(true);
      expect(sim.consumeItem('item_pandesal').ok).toBe(true);
      expect(sim.workShift('poi_sari_sari').ok).toBe(true);
      expect(sim.sleep().ok).toBe(true);
    };

    // Day 1: orientation (§25.10) — meals, orientation block, sleep.
    expect(sim.buyItem('item_silog', 'poi_karinderya').ok).toBe(true);
    expect(sim.consumeItem('item_silog').ok).toBe(true);
    expect(sim.attendOrientation('poi_sari_sari').ok).toBe(true);
    expect(sim.sleep().ok).toBe(true);
    expect(wallet.balance().bank).toBe(0); // orientation days are unpaid
    for (let d = 2; d <= 16; d++) liveDay(); // 15 shifts across days 2–16

    const pay = ledger.query({ kind: 'salary' }).find((e) => e.amount > 0);
    expect(pay?.reason).toMatch(/1st half/);
    expect(pay?.amount).toBe(55000 * 14); // days 2–15 in the 1st half window
    const deducted = ledger.query().filter((e) => e.kind === 'contribution' || e.kind === 'tax').reduce((s, e) => s + e.amount, 0);
    expect(wallet.balance().bank).toBe(pay!.amount - deducted);
  });

  it('task 7 — save, close, reload: zero progression loss', () => {
    const { sim, wallet } = makeGame();
    sim.applyBackground(
      data.backgrounds.find((b) => b.id === 'bg_experienced')!,
      data.difficulties.find((d) => d.id === 'diff_normal')!,
    );
    sim.acquireDocument('doc_resume');
    sim.buyItem('item_pandesal', 'poi_bakery');

    const save: SaveDataV1 = sim.exportSave();
    const reopened = makeGame();
    reopened.sim.applySave(save);

    expect(reopened.wallet.balance().cash).toBe(wallet.balance().cash);
    expect(reopened.career.skills.experience).toBeCloseTo(0.45);
    expect(reopened.career.skills.educationTier).toBe(1);
    expect(reopened.documents.isOwned('doc_resume')).toBe(true);
    expect(reopened.priceEngine.priceOf('item_pandesal')).toBe(sim.priceOf('item_pandesal'));
    expect(reopened.ledger.size).toBeGreaterThan(0);
  });
});
