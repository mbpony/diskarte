import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { emptyCounters, type GoalCounters } from '../src/core/goals/lifeGoals';
import { saveDataSchema } from '../src/persistence/saveSchema';

const goalById = (id: string) => data.lifeGoals.find((g) => g.id === id)!;

describe('Life Goals (GDD §4.4, §25.1)', () => {
  it('five goals exist with exactly three milestones each', () => {
    expect(data.lifeGoals).toHaveLength(5);
    for (const g of data.lifeGoals) expect(g.milestones).toHaveLength(3);
  });

  it('no goal selected → no progress', () => {
    const { goals } = makeGame();
    expect(goals.progress(goalById('goal_stable_life'), {
      savingsCentavos: 99999999, educationTier: 3, reputationPercent: 100,
    })).toBeNull();
  });

  it('stable life: counters, savings and reputation feed the milestones', () => {
    const { sim, goals } = makeGame();
    sim.selectGoal('goal_stable_life');
    // rent paid on time ×6
    for (let i = 0; i < 6; i++) goals.bump('rentPaidOnTime');
    // 180 days employed
    for (let i = 0; i < 180; i++) goals.bump('daysEmployed');
    const mid = goals.progress(goalById('goal_stable_life'), {
      savingsCentavos: 100000, educationTier: 1, reputationPercent: 50,
    });
    expect(mid?.milestones.map((m) => m.done)).toEqual([true, false, true]);
    expect(mid?.complete).toBe(false);
    const done = goals.progress(goalById('goal_stable_life'), {
      savingsCentavos: 5000000, educationTier: 1, reputationPercent: 50,
    });
    expect(done?.complete).toBe(true);
  });

  it('community: fiesta attendance is counted when the festival fires', () => {
    const { sim, goals } = makeGame();
    sim.selectGoal('goal_community');
    expect(goals.countersState.fiestaAttended).toBe(0);
    sim.debugTriggerEvent('evt_fiesta');
    expect(goals.countersState.fiestaAttended).toBe(1);
  });

  it('promotion, training and favor counters update from play', () => {
    const { sim, goals, career } = makeGame();
    sim.selectGoal('goal_professional');
    career.assignJob('job_retail_assistant', 1);
    career.train('communication', 0.1, false); // Senior Clerk gate: ≥ 0.7
    for (let d = 1; d <= 10; d++) {
      career.markWorked(d);
      sim.advanceMinutes(1440);
    }
    expect(sim.acceptPromotion().ok).toBe(true);
    expect(goals.countersState.promotions).toBe(1);
    sim.train('train_technical', 'poi_employment_center');
    expect(goals.countersState.trainingsDone).toBe(1);
    sim.acceptFavor('fav_rosa_load', 'poi_sari_sari');
    expect(sim.buyItem('item_load_50', 'poi_sari_sari').ok).toBe(true);
    sim.completeFavor('fav_rosa_load', 'poi_sari_sari');
    expect(goals.countersState.favorsCompleted).toBe(1);
  });

  it('total earned counts gross salary as it is paid', () => {
    const { sim, goals, career } = makeGame();
    career.assignJob('job_food_stall_helper', 1);
    career.markWorked(1);
    sim.advanceMinutes(1020);
    sim.sleep();
    expect(goals.countersState.totalEarnedCentavos).toBe(45000);
  });

  it('snapshot/restore roundtrips the goal state', () => {
    const { sim, goals } = makeGame();
    sim.selectGoal('goal_creator');
    goals.bump('shiftsWorked', 5);
    const snapshot = goals.snapshot();
    const restored = makeGame();
    restored.goals.restore(snapshot);
    expect(restored.goals.selected).toBe('goal_creator');
    expect(restored.goals.countersState.shiftsWorked).toBe(5);
  });

  it('goal survives the save file', () => {
    const { sim } = makeGame();
    sim.selectGoal('goal_community');
    sim.buyItem('item_pandesal', 'poi_bakery');
    const save = sim.exportSave();
    expect(saveDataSchema.safeParse(save).success).toBe(true);
    const restored = makeGame();
    restored.sim.applySave(save);
    expect(restored.goals.selected).toBe('goal_community');
  });

  it('emptyCounters returns all zeros', () => {
    const c: GoalCounters = emptyCounters();
    expect(Object.values(c).every((v) => v === 0)).toBe(true);
  });
});

describe('orientation gate (GDD §12.4, §25.10)', () => {
  it('blocks shifts until the job orientation days are attended', () => {
    const { sim } = makeGame();
    sim.acquireDocument('doc_barangay_clearance');
    sim.acquireDocument('doc_resume');
    sim.applyToJob('job_retail_assistant');
    expect(sim.orientationComplete()).toBe(false);
    expect(sim.workShift('poi_sari_sari').ok).toBe(false);
    expect(sim.attendOrientation('poi_sari_sari').ok).toBe(true);
    expect(sim.orientationComplete()).toBe(true);
    expect(sim.attendOrientation('poi_sari_sari').ok).toBe(false); // already done
  });

  it('clerk requires 3 orientation days', () => {
    const clerk = data.jobs.find((j) => j.id === 'job_office_clerk')!;
    expect(clerk.orientationDays).toBe(3);
  });
});

describe('pay stub integration (GDD §12.7, §25.11)', () => {
  it('payday produces a stub; net lands in the bank and deductions are ledger lines', () => {
    const { sim, wallet, ledger, career } = makeGame();
    career.assignJob('job_food_stall_helper', 1);
    career.markWorked(1);
    sim.advanceMinutes(1020);
    sim.sleep();
    const stub = sim.getPayStub();
    expect(stub?.gross).toBe(45000);
    expect(stub?.net).toBe(45000); // daily wage: exempt
    expect(stub?.deductions).toEqual([]);
    expect(wallet.balance().bank).toBe(45000);
    expect(wallet.balance().cash).toBeGreaterThanOrEqual(0);
    void ledger;
  });

  it('salaried pay: gross credited, contributions debited from bank, stub explains it', () => {
    const { sim, wallet, ledger, career } = makeGame();
    career.assignJob('job_retail_assistant', 1);
    for (let d = 1; d <= 15; d++) {
      career.markWorked(d);
      sim.advanceMinutes(1440);
    }
    const stub = sim.getPayStub();
    const gross = 55000 * 15;
    expect(stub?.gross).toBe(gross);
    const sumDeductions = stub?.deductions.reduce((s, d) => s + d.amount, 0) ?? 0;
    expect(sumDeductions).toBeGreaterThan(0);
    expect(stub?.net).toBe(gross - sumDeductions);
    expect(wallet.balance().bank).toBe(gross - sumDeductions);
    // separate ledger lines (§12.7), all outflows recorded
    const deductionLines = ledger.query().filter((e) => e.kind === 'contribution' || e.kind === 'tax');
    expect(deductionLines.length).toBe(stub?.deductions.length);
  });

  it('stub survives save/load', () => {
    const { sim, career } = makeGame();
    career.assignJob('job_food_stall_helper', 1);
    career.markWorked(1);
    sim.advanceMinutes(1020);
    sim.sleep();
    const save = sim.exportSave();
    expect(save.lastPayStub?.gross).toBe(45000);
    const restored = makeGame();
    restored.sim.applySave(save);
    expect(restored.sim.getPayStub()?.gross).toBe(45000);
  });
});
