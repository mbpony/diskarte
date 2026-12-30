import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeGame } from './helpers';
import { saveDataSchema } from '../src/persistence/saveSchema';
import type { SaveDataV1 } from '../src/persistence/saveSchema';

// §26 save migrations: a fixture save from every released version must load.
// v0.1.0 released with save v1; these fixtures are committed to the repo.
const loadFixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(process.cwd(), 'tests', 'fixtures', 'saves', name), 'utf-8')) as unknown;

describe('save fixtures (GDD §26: migrations)', () => {
  it('v1_full.json — representative released save loads and restores', () => {
    const raw = loadFixture('v1_full.json');
    const parsed = saveDataSchema.safeParse(raw);
    expect(parsed.success).toBe(true);
    const save = parsed.data as SaveDataV1;

    const g = makeGame();
    g.sim.applySave(save);

    expect(g.wallet.balance().cash).toBe(save.wallet.cash);
    expect(g.wallet.balance().bank).toBe(save.wallet.bank);
    expect(g.career.currentJob()?.jobId).toBe(save.career.currentJob?.jobId ?? null);
    for (const doc of save.documentsOwned) expect(g.documents.isOwned(doc)).toBe(true);
    expect(g.ledger.size).toBe(save.ledger.length);
    // a restored game keeps running
    expect(g.sim.buyItem('item_pandesal', 'poi_bakery').ok).toBe(true);
  });

  it('v1_minimal.json — pre-events/favors fields absent still loads (forward-compat)', () => {
    const raw = loadFixture('v1_minimal.json') as Record<string, unknown>;
    expect('events' in raw).toBe(false);
    expect('favors' in raw).toBe(false);
    const parsed = saveDataSchema.safeParse(raw);
    expect(parsed.success).toBe(true);

    const g = makeGame();
    g.sim.applySave(parsed.data as SaveDataV1);
    // the restored engine is fully functional
    g.sim.advanceMinutes(1440); // a day passes without error
    expect(g.clock.now().day).toBe(2);
    expect(g.sim.buyItem('item_water', 'poi_sari_sari').ok).toBe(true);
  });

  it('unknown save versions are rejected, not loaded', () => {
    const fake = { ...(loadFixture('v1_minimal.json') as Record<string, unknown>), version: 99 };
    expect(saveDataSchema.safeParse(fake).success).toBe(false);
  });

  it('corrupt saves are rejected', () => {
    expect(saveDataSchema.safeParse({ version: 1, garbage: true }).success).toBe(false);
    expect(saveDataSchema.safeParse('not even an object').success).toBe(false);
  });

  it('restored games re-export clean v1 saves', () => {
    const save = saveDataSchema.parse(loadFixture('v1_full.json')) as SaveDataV1;
    const g = makeGame();
    g.sim.applySave(save);
    const reexport = g.sim.exportSave();
    expect(saveDataSchema.safeParse(reexport).success).toBe(true);
    expect(reexport.wallet).toEqual(save.wallet);
    expect(reexport.career.skills).toEqual(save.career.skills);
    expect(reexport.savedAtDay).toBe(save.savedAtDay);
  });
});
