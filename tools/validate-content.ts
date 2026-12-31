import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ZodTypeAny } from 'zod';
import {
  itemSchema, jobSchema, documentSchema, npcSchema, poiSchema, expenseSchema, trainingSchema, activitySchema, eventSchema,
  backgroundSchema, difficultySchema, favorSchema, transportSchema,
  lifeGoalSchema, deductionSchema, onboardingStepSchema,
} from '../src/data/schemas';

const checks: [string, ZodTypeAny][] = [
  ['items.json', itemSchema],
  ['jobs.json', jobSchema],
  ['documents.json', documentSchema],
  ['npcs.json', npcSchema],
  ['pois.json', poiSchema],
  ['expenses.json', expenseSchema],
  ['training.json', trainingSchema],
  ['activities.json', activitySchema],
  ['events.json', eventSchema],
  ['backgrounds.json', backgroundSchema],
  ['difficulties.json', difficultySchema],
  ['favors.json', favorSchema],
  ['lifeGoals.json', lifeGoalSchema],
  ['deductions.json', deductionSchema],
  ['onboarding.json', onboardingStepSchema],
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

// transport.json is a single object, not an array
const transport = JSON.parse(readFileSync(join(process.cwd(), 'src/data', 'transport.json'), 'utf-8')) as unknown;
const transportResult = transportSchema.safeParse(transport);
if (!transportResult.success) {
  console.error('✗ transport.json:', transportResult.error.issues);
  failed = true;
} else {
  console.log(`✓ transport.json (${transportResult.data.jeepneyRoutes.length} routes + tricycle)`);
}

if (failed) process.exit(1);
console.log('All content valid.');
