import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { OnboardingService } from '../src/core/onboarding/onboarding';
import { saveDataSchema } from '../src/persistence/saveSchema';

describe('OnboardingService (GDD §6.3: script, dismissible, no fail state)', () => {
  it('follows the GDD script order: eat → phone → board → documents → hired', () => {
    const o = new OnboardingService(data.onboardingSteps);
    expect(o.current()?.id).toBe('obj_breakfast');
    o.complete('obj_breakfast');
    expect(o.current()?.id).toBe('obj_phone');
    o.complete('obj_phone');
    expect(o.current()?.id).toBe('obj_job_board');
    o.complete('obj_job_board');
    expect(o.current()?.id).toBe('obj_documents');
    o.complete('obj_documents');
    expect(o.current()?.id).toBe('obj_hired');
    o.complete('obj_hired');
    expect(o.current()).toBeNull();
    expect(o.isDone).toBe(true);
  });

  it('completing a later step collapses the checklist (§6.3)', () => {
    const o = new OnboardingService(data.onboardingSteps);
    o.complete('obj_hired'); // hired before everything else — all objectives moot
    expect(o.isDone).toBe(true);
    const o2 = new OnboardingService(data.onboardingSteps);
    o2.complete('obj_job_board');
    expect(o2.current()?.id).toBe('obj_documents'); // collapsed up to the board
  });

  it('any step can be skipped without failure', () => {
    const o = new OnboardingService(data.onboardingSteps);
    o.skip();
    expect(o.skippedCount).toBe(1);
    expect(o.current()?.id).toBe('obj_phone');
    for (let i = 0; i < 5; i++) o.skip();
    expect(o.isDone).toBe(true);
    expect(o.skippedCount).toBe(5);
  });

  it('restore picks up mid-script', () => {
    const o = new OnboardingService(data.onboardingSteps);
    o.complete('obj_breakfast');
    o.complete('obj_phone');
    o.skip();
    const restored = new OnboardingService(data.onboardingSteps);
    restored.restore(o.snapshot());
    expect(restored.current()?.id).toBe('obj_documents');
    expect(restored.skippedCount).toBe(1);
  });
});

describe('onboarding hooks in the simulation', () => {
  it('eating breakfast advances the script', () => {
    const { sim, onboarding, inventory } = makeGame();
    sim.buyItem('item_pandesal', 'poi_bakery');
    expect(onboarding.current()?.id).toBe('obj_breakfast'); // buying isn't eating
    sim.consumeItem('item_pandesal');
    expect(onboarding.current()?.id).toBe('obj_phone');
    void inventory;
  });

  it('securing a document completes the papers objective', () => {
    const { sim, onboarding } = makeGame();
    // jump the script to obj_documents
    onboarding.complete('obj_breakfast');
    onboarding.complete('obj_phone');
    onboarding.complete('obj_job_board');
    sim.acquireDocument('doc_resume');
    expect(onboarding.current()?.id).toBe('obj_hired');
  });

  it('getting hired completes the final objective', () => {
    const { sim, onboarding } = makeGame();
    sim.acquireDocument('doc_barangay_clearance');
    sim.acquireDocument('doc_resume');
    sim.applyToJob('job_retail_assistant'); // accepted on this background
    expect(onboarding.isDone).toBe(true);
  });

  it('onboarding state persists through the save file', () => {
    const { sim, onboarding } = makeGame();
    onboarding.complete('obj_breakfast');
    sim.buyItem('item_water', 'poi_sari_sari');
    const save = sim.exportSave();
    expect(saveDataSchema.safeParse(save).success).toBe(true);
    expect(save.onboarding?.index).toBe(1);
    const restored = makeGame();
    restored.sim.applySave(save);
    expect(restored.onboarding.current()?.id).toBe('obj_phone');
  });
});
