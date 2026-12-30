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
  promotion: z.object({ title: z.string() }).passthrough(),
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
export const poiSchema = z.object({
  id: z.string(), name: z.string(),
  x: z.number().int(), y: z.number().int(), w: z.number().int(), h: z.number().int(),
  kind: z.enum(['home', 'shop', 'documents', 'job_board', 'travel']),
  vendorIds: z.array(z.string()),
  description: z.string(),
});
export const expenseSchema = z.object({
  id: z.string(), name: z.string(),
  amountCentavos: z.number().int().positive(),
  cadence: z.enum(['weekly']),
  chargeDayMod: z.number().int().positive(),
});
