// Transparent hiring score (GDD §12.6). Returns 0–1 + top rejection reason.
export interface HiringInputs {
  skillMatch: number; communication: number; experience: number;
  documentCompleteness: number; reputation: number; penalties?: number;
}
export interface HiringResult { score: number; accepted: boolean; reason: string; breakdown: string; }
export function evaluateHiring(input: HiringInputs): HiringResult {
  const penalties = input.penalties ?? 0;
  const score =
    0.35 * input.skillMatch + 0.25 * input.communication +
    0.20 * input.experience + 0.10 * input.documentCompleteness +
    0.10 * input.reputation - penalties;
  const accepted = score >= 0.55;
  const parts: [string, number][] = [
    ['skill match', input.skillMatch], ['communication', input.communication],
    ['experience', input.experience], ['documents', input.documentCompleteness],
    ['reputation', input.reputation],
  ];
  const weakest = parts.sort((a, b) => a[1] - b[1])[0] ?? ['requirements', 0];
  const reason = accepted
    ? 'Meets requirements'
    : weakest[0] === 'documents' ? 'Missing required documents'
    : weakest[0] === 'experience' ? 'Lacked required experience'
    : weakest[0] === 'skill match' ? 'Skill match too low — consider training'
    : `Weak ${weakest[0]} — improve and reapply`;
  return { score, accepted, reason, breakdown: `Score ${score.toFixed(2)} (need 0.55)` };
}
