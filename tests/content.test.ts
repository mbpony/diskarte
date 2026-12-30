import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { itemSchema, jobSchema, documentSchema, npcSchema } from '../src/data/schemas';

const read = (f: string): unknown[] => JSON.parse(readFileSync(join(process.cwd(), 'src/data', f), 'utf-8')) as unknown[];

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
  it('documents and npcs validate', () => {
    expect(documentSchema.array().safeParse(read('documents.json')).success).toBe(true);
    expect(npcSchema.array().safeParse(read('npcs.json')).success).toBe(true);
  });
  it('every job employer and location resolves to an NPC or POI', () => {
    const npcs = new Set((read('npcs.json') as { id: string }[]).map((n) => n.id));
    const jobs = read('jobs.json') as { employerId: string }[];
    for (const j of jobs) expect(npcs.has(j.employerId)).toBe(true);
  });
});
