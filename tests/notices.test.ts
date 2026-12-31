import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { toCentavos } from '../src/types/money';

describe('notice queue → phone messages (GDD §17.3)', () => {
  it('drains all notices and then is empty', () => {
    const { sim } = makeGame();
    sim.debugTriggerEvent('evt_bagyo');
    sim.debugTriggerEvent('evt_brownout');
    const first = sim.drainNotices();
    expect(first.length).toBe(2);
    expect(sim.drainNotices()).toEqual([]);
  });

  it('payday lands a payday notice with the net amount', () => {
    const { sim, career } = makeGame();
    career.assignJob('job_food_stall_helper', 1);
    career.markWorked(1);
    sim.advanceMinutes(1020);
    sim.sleep();
    const notices = sim.drainNotices();
    expect(notices.some((n) => /Payday/.test(n) && /₱450/.test(n))).toBe(true);
  });

  it('delayed documents announce their arrival', () => {
    const { sim } = makeGame();
    sim.acquireDocument('doc_police_clearance'); // 1-day wait
    sim.drainNotices();
    sim.advanceMinutes(1440); // into day 2
    const notices = sim.drainNotices();
    expect(notices.some((n) => /Police Clearance is ready/.test(n))).toBe(true);
  });

  it('unpayable bills announce overdue status', () => {
    const { sim, wallet } = makeGame();
    wallet.debit(toCentavos(499000)); // ₱10 left — bills due day 7 will fail
    sim.advanceMinutes(7 * 1440);
    const notices = sim.drainNotices();
    expect(notices.some((n) => /Boarding house rent is overdue/.test(n))).toBe(true);
    expect(notices.some((n) => /Utilities .* overdue/.test(n))).toBe(true);
  });

  it('promotion availability notifies once per job', () => {
    const { sim, career } = makeGame();
    career.assignJob(data.jobs.find((j) => j.id === 'job_retail_assistant')!.id, 1);
    career.train('communication', 0.1, false); // Senior Clerk gate: ≥ 0.7
    for (let d = 1; d <= 12; d++) {
      career.markWorked(d);
      sim.advanceMinutes(1440);
    }
    const notices = sim.drainNotices();
    expect(notices.filter((n) => /promotion/i.test(n))).toHaveLength(1);
    for (let d = 13; d <= 20; d++) {
      career.markWorked(d);
      sim.advanceMinutes(1440);
    }
    expect(sim.drainNotices().filter((n) => /promotion/i.test(n))).toHaveLength(0);
  });
});

describe('descriptive money errors (GDD §17.5)', () => {
  it('purchase failures state the need and the have', () => {
    const { sim, wallet } = makeGame();
    wallet.debit(toCentavos(499000)); // ₱10 left
    const r = sim.buyItem('item_silog', 'poi_karinderya'); // ₱85
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toMatch(/Not enough money/);
      expect(r.error).toMatch(/need ₱85/);
      expect(r.error).toMatch(/have ₱10/);
    }
  });

  it('document failures state the need and the have', () => {
    const { sim, wallet } = makeGame();
    wallet.debit(toCentavos(499000));
    const r = sim.acquireDocument('doc_medical'); // ₱400
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/need ₱400/);
  });
});
