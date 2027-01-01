import { z } from 'zod';
export const itemSchema = z.object({
  id: z.string(), name: z.string(), category: z.string(),
  basePriceCentavos: z.number().int().nonnegative(),
  effects: z.record(z.string(), z.number()),
  durationMinutes: z.number().int().positive(),
  vendors: z.array(z.string()),
});
export const jobSchema = z.object({
  id: z.string(), title: z.string(), employerId: z.string(),
  industry: z.string(), locationId: z.string(),
  payCentavosPerDay: z.number().int().nonnegative().optional(),
  payCentavosPerMonth: z.number().int().nonnegative().optional(),
  payFrequency: z.string(), hoursPerDay: z.number().int().positive(),
  requires: z.object({ educationTier: z.number().int(), documents: z.array(z.string()) }),
  skillMatch: z.string(), trainingDays: z.number().int().nonnegative(),
  orientationDays: z.number().int().positive(),
  applicationFeeCentavos: z.number().int().nonnegative().optional(),
  promotion: z.object({
    title: z.string(),
    payCentavosPerDay: z.number().int().nonnegative().optional(),
    payCentavosPerMonth: z.number().int().nonnegative().optional(),
    // §12.7 v2: ladders gate on skills, not just days — trainings finally bite
    skills: z.record(z.string(), z.number().min(0).max(1)).optional(),
  }),
});
export const documentSchema = z.object({
  id: z.string(), name: z.string(), sourcePoiId: z.string(),
  costCentavos: z.number().int().nonnegative(),
  durationMinutes: z.number().int().positive(), waitDays: z.number().int().nonnegative(),
});
export const npcSchema = z.object({
  id: z.string(), name: z.string(), role: z.string(), poiId: z.string(),
  startHour: z.number().int(), endHour: z.number().int(), dialogue: z.array(z.string()),
});
export const brgySchema = z.enum(['san_isidro', 'bagong_silang', 'sta_elena', 'metropolis', 'isla_bituin']);
export const poiSchema = z.object({
  id: z.string(), name: z.string(),
  x: z.number().int(), y: z.number().int(), w: z.number().int(), h: z.number().int(),
  kind: z.enum(['home', 'shop', 'documents', 'job_board', 'travel', 'market', 'convenience', 'services', 'rentals', 'park', 'civic', 'school', 'mall', 'recreation', 'farm']),
  brgy: brgySchema,
  vendorIds: z.array(z.string()),
  description: z.string(),
});
export const expenseSchema = z.object({
  id: z.string(), name: z.string(),
  amountCentavos: z.number().int().positive(),
  cadence: z.enum(['weekly', 'monthly']),
  chargeDayMod: z.number().int().positive(),
});
export const backgroundSchema = z.object({
  id: z.string(), name: z.string(),
  startingCashCentavos: z.number().int().nonnegative(),
  educationTier: z.number().int().min(0).max(3),
  educationProgress: z.number().int().min(0).max(2),
  skills: z.object({
    communication: z.number().min(0).max(1),
    technical: z.number().min(0).max(1),
    intelligence: z.number().min(0).max(1),
    experience: z.number().min(0).max(1),
    reputation: z.number().min(0).max(1),
  }),
  advantage: z.string(),
  challenge: z.string(),
  extraExpense: expenseSchema.nullable(),
});
export const difficultySchema = z.object({
  id: z.string(), name: z.string(),
  startingCashCentavos: z.number().int().nonnegative().nullable(),
  description: z.string(),
});
export const activitySchema = z.object({
  id: z.string(), name: z.string(), venuePoiId: z.string(),
  costCentavos: z.number().int().nonnegative(), minutes: z.number().int().positive(),
  energyCost: z.number().nonnegative(), hungerCost: z.number().nonnegative(),
  moodGain: z.number().nonnegative(), prizeCentavos: z.number().int().nonnegative(),
  league: z.boolean(),
});
export const trainingSchema = z.object({
  id: z.string(), name: z.string(),
  skill: z.enum(['communication', 'technical', 'intelligence']).nullable(),
  skillGain: z.number().min(0).max(1),
  costCentavos: z.number().int().nonnegative(),
  durationMinutes: z.number().int().positive(),
  energyCost: z.number().int().nonnegative(),
  grantsEducationProgress: z.boolean(),
  poiId: z.string(),
});
export const eventSchema = z.object({
  id: z.string(), name: z.string(),
  kind: z.enum(['festival', 'weather', 'economy', 'social']),
  description: z.string(),
  weight: z.number().min(0).max(10),
  durationDays: z.number().int().min(0),
  recurring: z.boolean().optional(),
  recurringEvery: z.number().int().positive().optional(),
  priceMultiplier: z.number().min(0.5).max(2),
  targetCategory: z.string().optional(),
  cashDeltaCentavos: z.number().int(),
  needs: z.object({
    hunger: z.number().optional(),
    energy: z.number().optional(),
    mood: z.number().optional(),
  }),
});
export const lifeGoalSchema = z.object({
  id: z.string(), name: z.string(), description: z.string(),
  milestones: z.array(
    z.object({
      id: z.string(), label: z.string(),
      metric: z.enum([
        'daysEmployed', 'savingsCentavos', 'rentPaidOnTime', 'educationTier',
        'promotions', 'shiftsWorked', 'trainingsDone', 'totalEarnedCentavos',
        'favorsCompleted', 'fiestaAttended', 'reputationPercent',
      ]),
      target: z.number().int().positive(),
    }),
  ).min(3).max(3),
});
export const onboardingStepSchema = z.object({
  id: z.string(), title: z.string(), hint: z.string(),
});
export const deductionSchema = z.object({
  id: z.string(), label: z.string(),
  kind: z.enum(['contribution', 'tax']),
  percent: z.number().min(0).max(50),
  appliesTo: z.enum(['salaried', 'monthly_salaried']),
});
export const transportSchema = z.object({
  jeepneyRoutes: z.array(
    z.object({
      id: z.string(), name: z.string(),
      stopPoiIds: z.array(z.string()).min(3),
      fareCentavos: z.number().int().positive(),
      rideMinutes: z.number().int().positive(),
      loopMinutes: z.number().int().positive(),
    }),
  ),
  tricycle: z.object({
    fareCentavos: z.number().int().positive(),
    hopMinutes: z.number().int().positive(),
  }),
  lrt: z.object({
    fareCentavos: z.number().int().positive(),
    minutes: z.number().int().positive(),
  }),
  subway: z.object({
    fareCentavos: z.number().int().positive(),
    minutes: z.number().int().positive(),
    startHour: z.number().int(),
    endHour: z.number().int(),
  }),
  commuter: z.object({
    fareCentavos: z.number().int().positive(),
    minutes: z.number().int().positive(),
    startHour: z.number().int(),
    endHour: z.number().int(),
  }),
  barko: z.object({
    fareCentavos: z.number().int().positive(),
    minutes: z.number().int().positive(),
    startHour: z.number().int(),
    endHour: z.number().int(),
  }),
  eroplano: z.object({
    fareCentavos: z.number().int().positive(),
    minutes: z.number().int().positive(),
    startHour: z.number().int(),
    endHour: z.number().int(),
  }),
  mrt: z.object({
    fareCentavos: z.number().int().positive(),
    minutes: z.number().int().positive(),
    startHour: z.number().int(),
    endHour: z.number().int(),
  }),
  bangka: z.object({
    fareCentavos: z.number().int().nonnegative(),
    minutes: z.number().int().positive(),
    startHour: z.number().int().min(0),
    endHour: z.number().int().min(1),
  }),
});
export const favorSchema = z.object({
  id: z.string(), npcId: z.string(), poiId: z.string(),
  title: z.string(), description: z.string(),
  kind: z.enum(['item', 'errand']),
  requiredItemId: z.string().optional(),
  cashRewardCentavos: z.number().int().nonnegative(),
  durationMinutes: z.number().int().positive(),
  energyCost: z.number().int().nonnegative(),
  rewardReputation: z.number().min(0).max(0.5),
  rewardMood: z.number(),
  rewardHunger: z.number().nonnegative(),
  cooldownDays: z.number().int().min(1).max(14),
});
