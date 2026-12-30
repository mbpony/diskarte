import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  itemSchema, jobSchema, documentSchema, npcSchema, poiSchema, expenseSchema, favorSchema,
} from '../src/data/schemas';

const read = (f: string): unknown[] =>
  JSON.parse(readFileSync(join(process.cwd(), 'src/data', f), 'utf-8')) as unknown[];

describe('content data', () => {
  it('items validate and prices are integer centavos', () => {
    expect(itemSchema.array().safeParse(read('items.json')).success).toBe(true);
  });
  it('jobs validate and pay is integer centavos', () => {
    const jobs = read('jobs.json');
    expect(jobSchema.array().safeParse(jobs).success).toBe(true);
    for (const j of jobs as { payCentavosPerDay?: number; payCentavosPerMonth?: number }[]) {
      for (const v of [j.payCentavosPerDay, j.payCentavosPerMonth]) {
        if (v !== undefined) expect(Number.isInteger(v)).toBe(true);
      }
    }
  });
  it('documents, npcs, pois and expenses validate', () => {
    expect(documentSchema.array().safeParse(read('documents.json')).success).toBe(true);
    expect(npcSchema.array().safeParse(read('npcs.json')).success).toBe(true);
    expect(poiSchema.array().safeParse(read('pois.json')).success).toBe(true);
    expect(expenseSchema.array().safeParse(read('expenses.json')).success).toBe(true);
  });
  it('every job employer and location resolves to an NPC or POI', () => {
    const npcs = new Set((read('npcs.json') as { id: string }[]).map((n) => n.id));
    const pois = new Set((read('pois.json') as { id: string }[]).map((p) => p.id));
    for (const j of read('jobs.json') as { employerId: string; locationId: string; skillMatch: string }[]) {
      expect(npcs.has(j.employerId)).toBe(true);
      expect(pois.has(j.locationId)).toBe(true);
      expect(['communication', 'technical', 'intelligence']).toContain(j.skillMatch);
    }
  });
  it('every document source POI and item vendor exists', () => {
    const pois = read('pois.json') as { id: string; vendorIds: string[] }[];
    const poiIds = new Set(pois.map((p) => p.id));
    for (const d of read('documents.json') as { sourcePoiId: string }[]) {
      expect(poiIds.has(d.sourcePoiId)).toBe(true);
    }
    const vendorSlots = new Set(pois.flatMap((p) => p.vendorIds));
    for (const i of read('items.json') as { vendors: string[] }[]) {
      for (const v of i.vendors) expect(vendorSlots.has(v)).toBe(true);
    }
  });
  it('every NPC workplace POI exists', () => {
    const poiIds = new Set((read('pois.json') as { id: string }[]).map((p) => p.id));
    for (const n of read('npcs.json') as { poiId: string }[]) {
      expect(poiIds.has(n.poiId)).toBe(true);
    }
  });
  it('favors reference real NPCs at their own POIs with real items', () => {
    expect(favorSchema.array().safeParse(read('favors.json')).success).toBe(true);
    const npcs = new Map((read('npcs.json') as { id: string; poiId: string }[]).map((n) => [n.id, n.poiId]));
    const poiIds = new Set((read('pois.json') as { id: string }[]).map((p) => p.id));
    const itemIds = new Set((read('items.json') as { id: string }[]).map((i) => i.id));
    for (const f of read('favors.json') as { npcId: string; poiId: string; requiredItemId?: string }[]) {
      expect(npcs.get(f.npcId)).toBe(f.poiId);
      expect(poiIds.has(f.poiId)).toBe(true);
      if (f.requiredItemId) expect(itemIds.has(f.requiredItemId)).toBe(true);
    }
  });
  it('expense ids are unique', () => {
    const ids = (read('expenses.json') as { id: string }[]).map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
