import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ZodTypeAny } from 'zod';
import {
  itemSchema, jobSchema, documentSchema, npcSchema, poiSchema, expenseSchema, trainingSchema, eventSchema,
  backgroundSchema, difficultySchema, favorSchema,
} from '../src/data/schemas';

const checks: [string, ZodTypeAny][] = [
  ['items.json', itemSchema],
  ['jobs.json', jobSchema],
  ['documents.json', documentSchema],
  ['npcs.json', npcSchema],
  ['pois.json', poiSchema],
  ['expenses.json', expenseSchema],
  ['training.json', trainingSchema],
  ['events.json', eventSchema],
  ['backgrounds.json', backgroundSchema],
  ['difficulties.json', difficultySchema],
  ['favors.json', favorSchema],
];

let failed = false;
for (const [file, schema] of checks) {
  const path = join(process.cwd(), 'src/data', file);
  const data = JSON.parse(readFileSync(path, 'utf-8')) as unknown;
  const result = schema.array().safeParse(data);
  if (!result.success) {
    console.error(`✗ ${file}:`, result.error.issues);
    failed = true;
  } else {
    const count = Array.isArray(data) ? data.length : 0;
    console.log(`✓ ${file} (${count} entries)`);
  }
}
if (failed) process.exit(1);
console.log('All content valid.');
