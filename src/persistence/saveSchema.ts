import { z } from 'zod';
import { expenseSchema } from '../data/schemas';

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
  equipped: z.array(z.string()).optional(),
  hobbies: z.record(z.string(), z.number().int().nonnegative()).optional(),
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
      .object({
        jobId: z.string(),
        startedDay: z.number().int().positive(),
        promoted: z.boolean(),
        payMultiplierBps: z.number().int().positive().optional(),
      })
      .nullable(),
    workedDays: z.array(z.number().int().positive()),
    educationProgress: z.number().int().min(0),
    orientationDaysDone: z.number().int().nonnegative().optional(),
    discipline: z.number().min(0).max(1).optional(),
    performance: z.array(z.number().min(0).max(1)).optional(),
  }),
  overdue: z.array(
    z.tuple([z.string(), z.object({ amount: z.number().int().positive(), dayDue: z.number().int().positive() })]),
  ),
  extraExpenses: z.array(expenseSchema).optional(),
  loans: z
    .object({
      standing: z.number().int().min(0).max(100),
      loans: z.array(
        z.object({
          id: z.string(),
          principalCentavos: z.number().int().positive(),
          rateBps: z.number().int().nonnegative(),
          periodsTotal: z.number().int().positive(),
          periodsPaid: z.number().int().nonnegative(),
          dueEveryDays: z.number().int().positive(),
          startDay: z.number().int().positive(),
          missed: z.number().int().nonnegative(),
          settled: z.boolean(),
        }),
      ),
    })
    .optional(),
  relocatedRentCentavos: z.number().int().positive().optional(),
  prices: z.array(z.tuple([z.string(), z.number().int().positive()])),
  priceChanges: z
    .array(
      z.object({
        itemId: z.string(),
        day: z.number().int().positive(),
        from: z.number().int().nonnegative(),
        to: z.number().int().positive(),
        cause: z.string(),
      }),
    )
    .optional(),
  poachOffer: z
    .object({
      jobId: z.string(),
      multiplierBps: z.number().int().positive(),
      offeredDay: z.number().int().positive(),
      expiresDay: z.number().int().positive(),
    })
    .optional(),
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
  goal: z
    .object({
      goalId: z.string().nullable(),
      counters: z.object({
        daysEmployed: z.number().int().nonnegative(),
        rentPaidOnTime: z.number().int().nonnegative(),
        promotions: z.number().int().nonnegative(),
        shiftsWorked: z.number().int().nonnegative(),
        trainingsDone: z.number().int().nonnegative(),
        favorsCompleted: z.number().int().nonnegative(),
        fiestaAttended: z.number().int().nonnegative(),
        totalEarnedCentavos: z.number().int().nonnegative(),
      }),
      celebrated: z.boolean(),
    })
    .optional(),
  onboarding: z
    .object({ index: z.number().int().nonnegative(), dismissed: z.number().int().nonnegative() })
    .optional(),
  lastDaySummary: z
    .object({
      day: z.number().int().positive(),
      earned: z.number().int().nonnegative(),
      spent: z.number().int().nonnegative(),
      worked: z.boolean(),
    })
    .optional(),
  lastPayStub: z
    .object({
      gross: z.number().int().nonnegative(),
      net: z.number().int().nonnegative(),
      daysPaid: z.number().int().positive(),
      periodLabel: z.string(),
      deductions: z.array(
        z.object({
          id: z.string(), label: z.string(),
          kind: z.enum(['contribution', 'tax']),
          amount: z.number().int().nonnegative(),
        }),
      ),
    })
    .optional(),
  farm: z
    .array(
      z.object({
        t: z.enum(['grass', 'tilled', 'planted']),
        cropId: z.string().nullable(),
        growth: z.number().int().nonnegative(),
        watered: z.boolean(),
      }),
    )
    .optional(),
  bakuran: z
    .object({
      manok: z.number().int().nonnegative(),
      manokFed: z.boolean(),
      baboy: z.array(
        z.object({ weight: z.number().int().nonnegative(), fedToday: z.boolean() }),
      ),
    })
    .optional(),
  orders: z
    .object({
      day: z.number().int().nonnegative(),
      rows: z.array(
        z.object({
          cropId: z.string(),
          qty: z.number().int().positive(),
          bonusBps: z.number().int(),
          done: z.boolean(),
        }),
      ),
    })
    .optional(),
  friendships: z
    .record(
      z.string(),
      z.object({
        points: z.number().int().min(0).max(100),
        giftedDay: z.number().int().nonnegative(),
        rewarded: z.number().int().nonnegative(),
      }),
    )
    .optional(),
  challenge: z
    .object({
      id: z.string(),
      startDay: z.number().int().positive(),
      deadlineDay: z.number().int().positive(),
    })
    .nullable()
    .optional(),
  barangay: z.enum(['san_isidro', 'bagong_silang', 'sta_elena']).optional(),
  trophies: z
    .record(
      z.string(),
      z.object({ stars: z.number().int().min(1).max(3), day: z.number().int().positive() }),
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
