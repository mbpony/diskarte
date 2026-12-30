import { z } from 'zod';

// Save file contract, version 1 (GDD §18: versioned saves, forward migration on load).
export const saveDataSchema = z.object({
  version: z.literal(1),
  savedAtDay: z.number().int().positive(),
  clock: z.object({ day: z.number().int().positive(), minutes: z.number().min(0) }),
  wallet: z.object({
    cash: z.number().int().nonnegative(),
    bank: z.number().int().nonnegative(),
  }),
  needs: z.object({
    hunger: z.number().min(0).max(100),
    energy: z.number().min(0).max(100),
    mood: z.number().min(0).max(100),
  }),
  inventory: z.array(z.tuple([z.string(), z.number().int().positive()])),
  documentsOwned: z.array(z.string()),
  documentsPending: z.array(z.tuple([z.string(), z.number().int().positive()])),
  career: z.object({
    skills: z.object({
      educationTier: z.number().int().min(0).max(3),
      communication: z.number().min(0).max(1),
      technical: z.number().min(0).max(1),
      intelligence: z.number().min(0).max(1),
      experience: z.number().min(0).max(1),
      reputation: z.number().min(0).max(1),
    }),
    currentJob: z
      .object({ jobId: z.string(), startedDay: z.number().int().positive(), promoted: z.boolean() })
      .nullable(),
    workedDays: z.array(z.number().int().positive()),
    educationProgress: z.number().int().min(0),
  }),
  overdue: z.array(
    z.tuple([z.string(), z.object({ amount: z.number().int().positive(), dayDue: z.number().int().positive() })]),
  ),
  prices: z.array(z.tuple([z.string(), z.number().int().positive()])),
  events: z
    .object({
      active: z.array(
        z.object({ id: z.string(), startedDay: z.number().int().positive(), durationDays: z.number().int().nonnegative() }),
      ),
      lastRolledDay: z.number().int().nonnegative(),
    })
    .optional(),
  favors: z
    .array(
      z.tuple([
        z.string(),
        z.object({ status: z.enum(['active', 'done']), readyDay: z.number().int().nonnegative() }),
      ]),
    )
    .optional(),
  ledger: z.array(
    z.object({
      id: z.string(),
      ts: z.number(),
      kind: z.string(),
      amount: z.number().int(),
      balanceAfter: z.number().int(),
      reason: z.string(),
      refId: z.string().optional(),
    }),
  ),
});

export type SaveDataV1 = z.infer<typeof saveDataSchema>;
