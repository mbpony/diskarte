import { describe, expect, it } from 'vitest';
import { makeGame } from './helpers';
import { toCentavos } from '../src/types/money';

const makeSim = makeGame;

describe('Simulation — shopping', () => {
  it('buys an item: debits, stocks inventory, and spends time', () => {
    const { sim, wallet, inventory, clock } = makeSim();
    expect(sim.buyItem('item_water', 'poi_sari_sari').ok).toBe(true);
    expect(wallet.balance().cash).toBe(498000);
    expect(inventory.count('item_water')).toBe(1);
    expect(clock.now().minutes).toBe(365);
  });

  it('rejects items not sold at that POI', () => {
    const { sim } = makeSim();
    expect(sim.buyItem('item_water', 'poi_home').ok).toBe(false);
  });

  it('consumes items and applies their effects', () => {
    const { sim, inventory, needs } = makeSim();
    sim.buyItem('item_water', 'poi_sari_sari');
    expect(sim.consumeItem('item_water').ok).toBe(true);
    expect(inventory.count('item_water')).toBe(0);
    expect(needs.get().hunger).toBe(45); // 40 + 5 from water
  });

  it('refuses purchases beyond the wallet', () => {
    const { sim, wallet } = makeSim();
    wallet.debit(toCentavos(499000));
    expect(sim.buyItem('item_silog', 'poi_karinderya').ok).toBe(false);
  });
});

describe('Simulation — documents', () => {
  it('secures walk-out documents immediately', () => {
    const { sim, wallet, documents } = makeSim();
    expect(sim.acquireDocument('doc_resume').ok).toBe(true);
    expect(wallet.balance().cash).toBe(495000);
    expect(documents.isOwned('doc_resume')).toBe(true);
  });

  it('delivers delayed documents after the day rolls over', () => {
    const { sim, documents } = makeSim();
    expect(sim.acquireDocument('doc_police_clearance').ok).toBe(true);
    expect(documents.isOwned('doc_police_clearance')).toBe(false);
    sim.advanceMinutes(30); // processing time
    sim.advanceMinutes(1081); // past midnight into Day 2
    expect(documents.isOwned('doc_police_clearance')).toBe(true);
  });
});

describe('Simulation — career', () => {
  it('rejects applications with missing documents before scoring', () => {
    const { sim } = makeSim();
    const r = sim.applyToJob('job_retail_assistant');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.accepted).toBe(false);
      expect(r.value.reason).toMatch(/Missing required documents/i);
    }
  });

  it('hires a qualified applicant for the retail job (GDD §12.6)', () => {
    const { sim, career, wallet } = makeSim();
    sim.acquireDocument('doc_barangay_clearance');
    sim.acquireDocument('doc_resume');
    expect(wallet.balance().cash).toBe(480000);
    const r = sim.applyToJob('job_retail_assistant');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.accepted).toBe(true);
    expect(career.currentJob()?.jobId).toBe('job_retail_assistant');
  });

  it('gates the office clerk job behind education tier', () => {
    const { sim } = makeSim();
    sim.acquireDocument('doc_resume');
    sim.acquireDocument('doc_nbi'); // waitDays 2 → pending
    sim.advanceMinutes(2 * 1440); // let it arrive
    const r = sim.applyToJob('job_office_clerk');
    if (r.ok) expect(r.value.reason).toMatch(/Education/);
  });

  it('enforces workplace, hours, and one shift per day', () => {
    const { sim, career, needs } = makeSim();
    expect(sim.workShift('poi_sari_sari').ok).toBe(false); // not employed
    sim.acquireDocument('doc_barangay_clearance');
    sim.acquireDocument('doc_resume');
    sim.applyToJob('job_retail_assistant');
    expect(sim.workShift('poi_home').ok).toBe(false); // wrong workplace
    expect(sim.workShift('poi_sari_sari').ok).toBe(false); // orientation first
    sim.advanceMinutes(15); // errands end at 6:45 AM; shift starts 7:00 AM
    // eat before the 8-hour orientation block — starving doubles energy drain
    expect(sim.buyItem('item_silog', 'poi_karinderya').ok).toBe(true);
    expect(sim.consumeItem('item_silog').ok).toBe(true);
    expect(sim.attendOrientation('poi_sari_sari').ok).toBe(true); // §25.10
    const r = sim.workShift('poi_sari_sari');
    expect(r.ok).toBe(true);
    expect(career.hasWorked(1)).toBe(true);
    expect(needs.get().energy).toBeLessThan(80);
    expect(sim.workShift('poi_sari_sari').ok).toBe(false); // already worked today
  });
});

describe('Simulation — days, payroll, bills', () => {
  it('credits daily wages when the clock crosses midnight', () => {
    const { sim, wallet, ledger, career } = makeSim();
    sim.advanceMinutes(1020); // 6:00 AM → 11:00 PM
    career.assignJob('job_food_stall_helper', 1);
    career.markWorked(1);
    expect(sim.sleep().ok).toBe(true);
    expect(wallet.balance().bank).toBe(45000);
    expect(ledger.query().some((e) => e.kind === 'salary' && e.amount === 45000)).toBe(true);
  });

  it('charges weekly rent and utilities', () => {
    const { sim, wallet, ledger } = makeSim();
    sim.advanceMinutes(10080); // one full week
    expect(ledger.query().some((e) => e.reason === 'Boarding house rent')).toBe(true);
    expect(ledger.query().some((e) => e.reason === 'Utilities (kuryente at tubig)')).toBe(true);
    // random barangay events may add or spend pocket cash along the way
    const eventNet = ledger.query({ kind: 'event' }).reduce((s, e) => s + e.amount, 0);
    expect(wallet.balance().cash).toBe(500000 - 18000 - 6500 + eventNet);
  });

  it('marks bills overdue when the wallet cannot cover them', () => {
    const { sim, wallet, ledger } = makeSim();
    wallet.debit(toCentavos(499000));
    sim.advanceMinutes(10080);
    expect(sim.overdueCount()).toBe(2);
    expect(ledger.query().some((e) => e.reason === 'Boarding house rent')).toBe(false);
    // paying up: overdue retries daily once funds arrive
    const salary = wallet.credit(toCentavos(100000), 'bank');
    expect(salary.ok).toBe(true);
    sim.advanceMinutes(1440);
    expect(sim.overdueCount()).toBe(0);
  });
});

describe('Simulation — clock speed', () => {
  it('freezes time when paused', () => {
    const { sim, clock } = makeSim();
    clock.setSpeed(0);
    sim.tick(60000);
    expect(clock.now().minutes).toBe(360);
  });
});
