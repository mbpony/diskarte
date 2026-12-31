import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { toCentavos } from '../src/types/money';
import { saveDataSchema } from '../src/persistence/saveSchema';

const CLERK = data.jobs.find((j) => j.id === 'job_office_clerk')!;
const RETAIL = data.jobs.find((j) => j.id === 'job_retail_assistant')!;

describe('§12.2 step 4 — applications cost time and sometimes a fee', () => {
  it('the clerk carries a ₱50 fee; retail and food are free', () => {
    expect(CLERK.applicationFeeCentavos).toBe(5000);
    expect(RETAIL.applicationFeeCentavos ?? 0).toBe(0);
    expect(data.jobs.find((j) => j.id === 'job_food_stall_helper')!.applicationFeeCentavos ?? 0).toBe(0);
  });

  it('an accepted application takes 30 minutes and charges the fee once', () => {
    const { sim, career, ledger, clock } = makeGame();
    career.skills.educationTier = 3; // clerk requires College
    career.skills.experience = 0.8; // competitive applicant (fee is lost on a odds-rejection, by design)
    sim.acquireDocument('doc_resume');
    sim.acquireDocument('doc_nbi'); // 2-day wait
    sim.advanceMinutes(2 * 1440); // NBI arrives (auto-owned) → day 3, 6:30-ish
    const before = clock.now().minutes;
    const r = sim.applyToJob('job_office_clerk');
    expect(r.ok).toBe(true);
    expect(r.ok && r.value.accepted).toBe(true);

    // 30 min application time (relative — the doc waits shifted the clock)
    expect(clock.now().minutes - before).toBe(30);
    // exactly one fee row
    const rows = ledger.query().filter((e) => e.reason.includes('application fee'));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.amount).toBe(5000);
    void career;
  });

  it('an unqualified application costs nothing (§12.2 order: review first, pay on submit)', () => {
    const { sim, ledger, clock } = makeGame();
    sim.advanceMinutes(60);
    // College-tier job with a High-school player: rejected before any charge
    const r = sim.applyToJob('job_office_clerk');
    expect(r.ok && r.value.accepted).toBe(false);
    expect(ledger.query().filter((e) => e.reason.includes('application fee'))).toHaveLength(0);
    expect(clock.now().minutes % 1440).toBe(420); // no time charged either
  });

  it('insufficient fee funds fail with the §17.5 format and no partial state', () => {
    const { sim, career, wallet } = makeGame(28); // quiet event days — wallet math stays exact
    career.skills.educationTier = 3;
    career.skills.experience = 0.8;
    sim.acquireDocument('doc_resume');
    sim.acquireDocument('doc_nbi');
    sim.advanceMinutes(2 * 1440); // NBI owned
    wallet.debit(toCentavos(464950)); // ₱4,650 − this = ₱0.50 left
    const r = sim.applyToJob('job_office_clerk');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toMatch(/need ₱50/);
      expect(r.error).toMatch(/have ₱0/);
    }
  });
});

describe('§9.6 — family support (Experienced workers only, ₱2,000/mo on the 30th)', () => {
  function runToDay30(backgroundId: string | null): ReturnType<typeof makeGame> {
    const g = makeGame();
    const bg = data.backgrounds.find((b) => b.id === backgroundId);
    if (bg) {
      const diff = data.difficulties.find((d) => d.id === 'diff_normal')!;
      g.sim.applyBackground(bg, diff);
    }
    for (let d = 0; d < 30; d++) g.sim.advanceMinutes(1440);
    return g;
  }

  it('experienced workers pay on day 30 via their background extraExpense', () => {
    const { sim, ledger } = runToDay30('bg_experienced');
    const rows = ledger.query().filter((e) => e.reason.includes('Family support'));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.amount).toBe(200000);
    expect(rows[0]!.reason).toBe('Family support (padala)');
    void sim;
  });

  it('every other background is exempt', () => {
    for (const bg of ['bg_college_grad', 'bg_senior_high', 'bg_vocational', 'bg_unemployed']) {
      const { ledger } = runToDay30(bg);
      expect(ledger.query().filter((e) => e.reason.includes('Family support'))).toHaveLength(0);
    }
  });

  it('the obligation persists through save/load with the expense book', () => {
    const { sim } = makeGame();
    const bg = data.backgrounds.find((b) => b.id === 'bg_experienced')!;
    const diff = data.difficulties.find((d) => d.id === 'diff_normal')!;
    sim.applyBackground(bg, diff);
    const save = sim.exportSave();
    expect(saveDataSchema.safeParse(save).success).toBe(true);
    const restored = makeGame();
    restored.sim.applySave(save);
    // the extra expense rides the expense defs → still due after reload
    for (let d = 0; d < 30; d++) restored.sim.advanceMinutes(1440);
    expect(
      restored.ledger.query().filter((e) => e.reason.includes('Family support')),
    ).toHaveLength(1);
  });
});
