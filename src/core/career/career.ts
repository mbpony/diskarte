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
}

export interface TrainResult { tierUp: boolean; educationProgress: number; }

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

  currentJob(): JobAssignment | null { return this.current; }
  assignJob(jobId: string, day: number): void {
    this.current = { jobId, startedDay: day };
    this.orientationDaysDone = 0;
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
    return { experience: this.skills.experience, reputation: this.skills.reputation };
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
    this.current = state.currentJob ? { ...state.currentJob } : null;
    this.workedDays = new Set(state.workedDays);
    this.eduProgress = state.educationProgress;
    this.orientationDaysDone = state.orientationDaysDone;
  }
}
