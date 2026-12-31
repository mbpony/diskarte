import type { z } from 'zod';
import {
  itemSchema, jobSchema, documentSchema, npcSchema, poiSchema, expenseSchema, trainingSchema, activitySchema, eventSchema,
  backgroundSchema, difficultySchema, favorSchema, transportSchema,
  lifeGoalSchema, deductionSchema, onboardingStepSchema,
} from './schemas';

export type ItemData = z.infer<typeof itemSchema>;
export type JobData = z.infer<typeof jobSchema>;
export type DocumentData = z.infer<typeof documentSchema>;
export type NpcData = z.infer<typeof npcSchema>;
export type PoiData = z.infer<typeof poiSchema>;
export type ExpenseData = z.infer<typeof expenseSchema>;
export type ActivityData = z.infer<typeof activitySchema>;
export type TrainingData = z.infer<typeof trainingSchema>;
export type EventData = z.infer<typeof eventSchema>;
export type BackgroundData = z.infer<typeof backgroundSchema>;
export type DifficultyData = z.infer<typeof difficultySchema>;
export type FavorData = z.infer<typeof favorSchema>;
export type TransportData = z.infer<typeof transportSchema>;
export type LifeGoalData = z.infer<typeof lifeGoalSchema>;
export type DeductionData = z.infer<typeof deductionSchema>;
export type OnboardingStepData = z.infer<typeof onboardingStepSchema>;
