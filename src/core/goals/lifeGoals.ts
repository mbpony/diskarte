import type { LifeGoalData } from '../../data/types';

export type GoalMetric =
  | 'daysEmployed' | 'savingsCentavos' | 'rentPaidOnTime' | 'educationTier'
  | 'promotions' | 'shiftsWorked' | 'trainingsDone' | 'totalEarnedCentavos'
  | 'favorsCompleted' | 'fiestaAttended' | 'reputationPercent';

export interface GoalCounters {
  daysEmployed: number;
  rentPaidOnTime: number;
  promotions: number;
  shiftsWorked: number;
  trainingsDone: number;
  favorsCompleted: number;
  fiestaAttended: number;
  totalEarnedCentavos: number;
}

export const emptyCounters = (): GoalCounters => ({
  daysEmployed: 0, rentPaidOnTime: 0, promotions: 0, shiftsWorked: 0,
  trainingsDone: 0, favorsCompleted: 0, fiestaAttended: 0, totalEarnedCentavos: 0,
});

export interface MilestoneState { label: string; done: boolean; value: number; target: number; }
export interface GoalProgress { goalId: string; complete: boolean; milestones: MilestoneState[]; }

// §4.4: one Life Goal per character, milestones tracked, no rewards beyond the badge.
export class LifeGoalService {
  private counters: GoalCounters = emptyCounters();
  private goalId: string | null = null;
  private celebrated = false; // "Life Chapter Complete" card shown once

  select(goalId: string): void { this.goalId = goalId; }
  get selected(): string | null { return this.goalId; }
  get countersState(): GoalCounters { return { ...this.counters }; }
  get hasCelebrated(): boolean { return this.celebrated; }
  markCelebrated(): void { this.celebrated = true; }

  bump(metric: keyof GoalCounters, by = 1): void {
    this.counters[metric] += by;
  }
  addEarned(amount: number): void { this.counters.totalEarnedCentavos += amount; }

  // Live metrics pulled from other services at read time.
  progress(
    goal: LifeGoalData | undefined,
    live: { savingsCentavos: number; educationTier: number; reputationPercent: number },
  ): GoalProgress | null {
    if (!goal || this.goalId !== goal.id) return null;
    const values: Record<GoalMetric, number> = {
      ...this.counters,
      savingsCentavos: live.savingsCentavos,
      educationTier: live.educationTier,
      reputationPercent: live.reputationPercent,
    };
    const milestones = goal.milestones.map((m) => ({
      label: m.label,
      value: values[m.metric],
      target: m.target,
      done: values[m.metric] >= m.target,
    }));
    return {
      goalId: goal.id,
      complete: milestones.every((m) => m.done),
      milestones,
    };
  }

  snapshot(): { goalId: string | null; counters: GoalCounters; celebrated: boolean } {
    return { goalId: this.goalId, counters: { ...this.counters }, celebrated: this.celebrated };
  }

  restore(state: { goalId: string | null; counters: GoalCounters; celebrated: boolean }): void {
    this.goalId = state.goalId;
    this.counters = { ...state.counters };
    this.celebrated = state.celebrated;
  }
}
