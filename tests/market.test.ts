import { describe, expect, it } from 'vitest';
import { makeGame } from './helpers';
import { saveDataSchema } from '../src/persistence/saveSchema';

const FRESH = makeGame();

describe('weekly price drift (GDD §9.7)', () => {
  it('is wired: day 7 mutates prices and logs a cause per change', () => {
    const { sim, priceEngine } = makeGame();
    const before = priceEngine.priceOf('item_pandesal');
    sim.advanceMinutes(7 * 1440); // into day 8 → drift ran on completedDay 7
    const changes = priceEngine.changes();
    expect(changes.length).toBeGreaterThan(0);
    const pandesal = changes.find((c) => c.itemId === 'item_pandesal');
    if (pandesal) {
      expect(pandesal.cause).toBe('Weekly market drift');
      expect(pandesal.day).toBe(7);
      const move = Math.abs(Number(pandesal.to) - Number(pandesal.from)) / Number(pandesal.from);
      expect(move).toBeLessThanOrEqual(0.08);
      expect(Number(pandesal.to)).toBeGreaterThanOrEqual(100); // price floor
    } else {
      // unchanged this week is legal — drift can round to the same price
      expect(priceEngine.priceOf('item_pandesal')).toBe(before);
    }
  });

  it('does not drift before the first week boundary', () => {
    const { sim, priceEngine } = makeGame();
    sim.advanceMinutes(3 * 1440);
    expect(priceEngine.changes()).toEqual([]);
  });

  it('the change log persists in saves and restores branded', () => {
    const { sim, priceEngine } = makeGame();
    sim.advanceMinutes(8 * 1440); // drift on days 7 (and roll into 8)
    const save = sim.exportSave();
    expect(saveDataSchema.safeParse(save).success).toBe(true);
    expect(save.priceChanges?.length).toBeGreaterThan(0);
    const restored = makeGame();
    restored.sim.applySave(save);
    expect(restored.priceEngine.changes()).toEqual(priceEngine.changes());
    expect(restored.priceEngine.priceOf('item_pandesal')).toBe(priceEngine.priceOf('item_pandesal'));
  });

  it('the world seed FRESH game never drifts without play', () => {
    void FRESH;
    expect(FRESH.priceEngine.changes()).toEqual([]);
  });
});

describe('poaching (GDD §12.2 step 11: promotion or poaching)', () => {
  it('requires a job, 15+ days held, reputation ≥ 0.45, and a lucky roll', () => {
    const { sim, career } = makeGame();
    // no job → no offer
    expect(sim.attemptPoach(20, 0, 20, 0.9)).toBeNull();
    career.assignJob('job_food_stall_helper', 1);
    expect(sim.attemptPoach(20, 0, 14, 0.9)).toBeNull(); // held < 15
    expect(sim.attemptPoach(20, 0, 20, 0.44)).toBeNull(); // reputation too low
    expect(sim.attemptPoach(20, 0.09, 20, 0.9)).toBeNull(); // roll above the 8% chance
    const offer = sim.attemptPoach(20, 0, 20, 0.5);
    expect(offer).not.toBeNull();
    expect(offer?.jobId).toBe('job_food_stall_helper');
    expect(offer?.multiplierBps).toBe(11500);
    expect(offer?.expiresDay).toBe(23);
  });

  it('only one offer at a time', () => {
    const { sim, career } = makeGame();
    career.assignJob('job_food_stall_helper', 1);
    expect(sim.attemptPoach(20, 0, 20, 0.5)).not.toBeNull();
    expect(sim.attemptPoach(21, 0, 21, 0.9)).toBeNull();
  });

  it('accepting applies the raise, waives orientation, and pays more', () => {
    const { sim, career } = makeGame();
    career.assignJob('job_food_stall_helper', 1);
    sim.attemptPoach(20, 0, 20, 0.5);
    const accepted = sim.acceptPoach();
    expect(accepted.ok).toBe(true);
    expect(sim.getPoachOffer()).toBeNull();
    // assignment carries the multiplier
    expect(career.currentJob()?.payMultiplierBps).toBe(11500);
    // daily wage 450 → ceil(450 × 1.15) = 518 (₱518)
    expect(sim.currentJobData()?.payCentavosPerDay).toBe(51750);
    // poached hires start immediately — no orientation gate
    sim.advanceMinutes(120); // past 7 AM
    expect(sim.workShift('poi_karinderya').ok).toBe(true);
  });

  it('monthly salaries get the same multiplier treatment', () => {
    const { sim, career } = makeGame();
    career.skills.educationTier = 3; // clerk requires College
    career.assignJob('job_office_clerk', 1);
    sim.attemptPoach(20, 0, 20, 0.5);
    expect(sim.acceptPoach().ok).toBe(true);
    // ₱18,000/mo → ceil(1800000 × 1.15) = ₱20,700/mo
    expect(sim.currentJobData()?.payCentavosPerMonth).toBe(2070000);
  });

  it('declining clears the offer', () => {
    const { sim, career } = makeGame();
    career.assignJob('job_food_stall_helper', 1);
    sim.attemptPoach(20, 0, 20, 0.5);
    expect(sim.declinePoach().ok).toBe(true);
    expect(sim.getPoachOffer()).toBeNull();
    expect(career.currentJob()?.payMultiplierBps).toBeUndefined();
  });

  it('offers expire at the day boundary', () => {
    const { sim, career } = makeGame();
    career.assignJob('job_food_stall_helper', 1);
    // the clock is on day 1 → offer expires day 4
    expect(sim.attemptPoach(1, 0, 20, 0.5)).not.toBeNull();
    expect(sim.getPoachOffer()).not.toBeNull();
    sim.advanceMinutes(4 * 1440); // completes days 1..4 → boundary sweep clears it
    expect(sim.getPoachOffer()).toBeNull();
  });

  it('a pending offer survives save/load', () => {
    const { sim, career } = makeGame();
    career.assignJob('job_food_stall_helper', 1);
    const offer = sim.attemptPoach(20, 0, 20, 0.5);
    const save = sim.exportSave();
    expect(save.poachOffer).toEqual(offer);
    const restored = makeGame();
    restored.sim.applySave(save);
    expect(restored.sim.getPoachOffer()).toEqual(offer);
  });
});
