export interface PlayerSkills {
  educationTier: number; // 0 none, 1 high school, 2 vocational, 3 college
  communication: number; // 0..1
  technical: number; // 0..1
  intelligence: number; // 0..1
  experience: number; // 0..1
  reputation: number; // 0..1
}

export interface JobAssignment { jobId: string; startedDay: number; }

export const EDUCATION_LABELS = ['None', 'High School', 'Vocational', 'College'] as const;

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

  currentJob(): JobAssignment | null { return this.current; }
  assignJob(jobId: string, day: number): void { this.current = { jobId, startedDay: day }; }
  resign(): void { this.current = null; }

  markWorked(day: number): void { this.workedDays.add(day); }
  hasWorked(day: number): boolean { return this.workedDays.has(day); }
  workedDaysIn(fromDay: number, toDay: number): number {
    let n = 0;
    for (let d = fromDay; d <= toDay; d++) if (this.workedDays.has(d)) n++;
    return n;
  }
  clearWorkedDays(fromDay: number, toDay: number): void {
    for (let d = fromDay; d <= toDay; d++) this.workedDays.delete(d);
  }

  skillByName(name: string): number {
    switch (name) {
      case 'communication': return this.skills.communication;
      case 'technical': return this.skills.technical;
      case 'intelligence': return this.skills.intelligence;
      default: return 0;
    }
  }
}
