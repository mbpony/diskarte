export interface PlayerSkills {
  educationTier: number; // 0 none, 1 high school, 2 vocational, 3 college
  communication: number; // 0..1
  technical: number; // 0..1
  intelligence: number; // 0..1
  experience: number; // 0..1
  reputation: number; // 0..1
}

export type TrainableSkill = 'communication' | 'technical' | 'intelligence';

export interface JobAssignment {
  jobId: string;
  startedDay: number;
  promoted?: boolean;
  // §12.2 step 11: poaching — a competitor's raise, as a pay multiplier (e.g. 11500 = ×1.15).
  payMultiplierBps?: number;
}

export const EDUCATION_LABELS = ['None', 'High School', 'Vocational', 'College'] as const;
export const PROMOTION_AFTER_DAYS = 10;
export const EDUCATION_SESSIONS_NEEDED = 3;
export const MAX_EDUCATION_TIER = 3;

export interface CareerSaveState {
  skills: PlayerSkills;
  currentJob: JobAssignment | null;
  workedDays: number[];
  educationProgress: number;
  orientationDaysDone: number;
  discipline: number;
  performance: number[];
}

export const PROMOTION_MIN_PERFORMANCE = 0.55;
export const PERFORMANCE_HISTORY = 10;

export interface TrainResult { tierUp: boolean; educationProgress: number; }

export const SKILL_LABELS: Record<string, string> = {
  communication: 'Communication',
  technical: 'Technical',
  intelligence: 'Intelligence',
  experience: 'Experience',
  reputation: 'Reputation',
};

export class CareerService {
  readonly skills: PlayerSkills = {
    educationTier: 1,
    communication: 0.65,
    technical: 0.6,
    intelligence: 0.5,
    experience: 0.2,
    reputation: 0.5,
  };
  private current: JobAssignment | null = null;
  private workedDays = new Set<number>();
  private eduProgress = 0;
  private orientationDaysDone = 0;
  private discipline = 0.7; // §12.7: skipping shifts damages discipline
  private performance: number[] = []; // last N shift scores (0..1)

  currentJob(): JobAssignment | null { return this.current; }
  assignJob(jobId: string, day: number, payMultiplierBps = 10000): void {
    this.current = {
      jobId,
      startedDay: day,
      ...(payMultiplierBps !== 10000 ? { payMultiplierBps } : {}),
    };
    this.orientationDaysDone = 0;
  }

  // Poached hires skip orientation — the competitor already knows your work.
  waiveOrientation(days: number): void {
    this.orientationDaysDone = days;
  }
  markPromoted(): void {
    if (this.current) this.current = { ...this.current, promoted: true };
  }
  resign(): void {
    this.current = null;
    this.orientationDaysDone = 0;
  }
  get orientationDone(): number { return this.orientationDaysDone; }

  // §12.4: one orientation day per attendance; shifts unlock after job.orientationDays.
  attendOrientation(): number {
    this.orientationDaysDone += 1;
    return this.orientationDaysDone;
  }

  get educationProgress(): number { return this.eduProgress; }
  setEducationProgress(n: number): void { this.eduProgress = n; }

  markWorked(day: number): void { this.workedDays.add(day); }

  // Each completed shift builds experience and street credibility (GDD §12.7).
  recordShift(): { experience: number; reputation: number } {
    this.skills.experience = Math.min(1, this.skills.experience + 0.012);
    this.skills.reputation = Math.min(1, this.skills.reputation + 0.006);
    this.discipline = Math.min(1, this.discipline + 0.02);
    return { experience: this.skills.experience, reputation: this.skills.reputation };
  }

  // §12.7: performance drives feedback, retention, promotion.
  recordPerformance(score: number): void {
    this.performance.push(Math.max(0, Math.min(1, score)));
    if (this.performance.length > PERFORMANCE_HISTORY) this.performance.shift();
  }

  avgPerformance(): number | null {
    if (this.performance.length === 0) return null;
    return this.performance.reduce((s, p) => s + p, 0) / this.performance.length;
  }

  performanceHistory(): number[] { return [...this.performance]; }

  get disciplineLevel(): number { return this.discipline; }

  // A day ends while employed with no shift worked.
  daySkipped(): void {
    this.discipline = Math.max(0, this.discipline - 0.05);
  }
  hasWorked(day: number): boolean { return this.workedDays.has(day); }
  workedDaysIn(fromDay: number, toDay: number): number {
    let n = 0;
    for (let d = fromDay; d <= toDay; d++) if (this.workedDays.has(d)) n++;
    return n;
  }
  allWorkedDays(): number[] { return [...this.workedDays]; }
  clearWorkedDays(fromDay: number, toDay: number): void {
    for (let d = fromDay; d <= toDay; d++) this.workedDays.delete(d);
  }

  // Training raises a skill (capped at 1.0); equivalency sessions build toward the next tier.
  train(skill: TrainableSkill | null, gain: number, education: boolean): TrainResult {
    if (skill) {
      this.skills[skill] = Math.min(1, this.skills[skill] + gain);
    }
    let tierUp = false;
    if (education) {
      this.eduProgress += 1;
      if (this.eduProgress >= EDUCATION_SESSIONS_NEEDED && this.skills.educationTier < MAX_EDUCATION_TIER) {
        this.skills.educationTier += 1;
        this.eduProgress = 0;
        tierUp = true;
      }
    }
    return { tierUp, educationProgress: this.eduProgress };
  }

  skillByName(name: string): number {
    switch (name) {
      case 'communication': return this.skills.communication;
      case 'technical': return this.skills.technical;
      case 'intelligence': return this.skills.intelligence;
      default: return 0;
    }
  }

  restoreState(state: CareerSaveState): void {
    Object.assign(this.skills, state.skills);
    if (state.currentJob) {
      const { payMultiplierBps, ...rest } = state.currentJob;
      this.current = { ...rest, ...(payMultiplierBps !== undefined ? { payMultiplierBps } : {}) };
    } else {
      this.current = null;
    }
    this.workedDays = new Set(state.workedDays);
    this.eduProgress = state.educationProgress;
    this.orientationDaysDone = state.orientationDaysDone;
    this.discipline = state.discipline;
    this.performance = [...state.performance];
  }
}
