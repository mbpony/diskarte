import type { OnboardingStepData } from '../../data/types';

export interface OnboardingSaveState { index: number; dismissed: number; }

// §6.3 onboarding script: one objective at a time, every one dismissible,
// no fail state — skipping just moves you forward.
export class OnboardingService {
  private index = 0;
  private dismissed = 0;

  constructor(private steps: OnboardingStepData[]) {}

  current(): OnboardingStepData | null {
    return this.steps[this.index] ?? null;
  }

  get skippedCount(): number { return this.dismissed; }
  get isDone(): boolean { return this.index >= this.steps.length; }

  // Completing any step collapses every objective up to and including it
  // (§6.3: the checklist collapses to "Get hired") — no stuck scripts.
  complete(id: string): void {
    const at = this.steps.findIndex((s) => s.id === id);
    if (at >= this.index) this.index = at + 1;
  }

  // Dismiss moves on without failing — no fail state in onboarding.
  skip(): void {
    if (!this.isDone) {
      this.dismissed += 1;
      this.index += 1;
    }
  }

  snapshot(): OnboardingSaveState {
    return { index: this.index, dismissed: this.dismissed };
  }

  restore(state: OnboardingSaveState): void {
    this.index = Math.min(state.index, this.steps.length);
    this.dismissed = state.dismissed;
  }
}
