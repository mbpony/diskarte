// Hamon mode (pure): self-contained scenarios layered on a fresh run. Each
// challenge forces a standard background/difficulty (fair comparison), may
// override the starting cash, and sets a goal + a day deadline. Finish early
// for more stars. The engine is a pure function of a state snapshot, so the
// whole scoring ruleset is headless-testable.
export interface ChallengeGoal {
  kind: 'cash' | 'education' | 'jobPay' | 'hobby';
  target: number;
  label: string;
}

export interface ChallengeDef {
  id: string;
  title: string;
  brief: string;
  trophy: string; // emoji
  days: number; // deadline (day count from run start)
  forcedBackgroundId: string; // fairness: everyone starts identical
  forcedDifficultyId: string;
  cashOverrideCentavos: number | null; // replaces the bg/difficulty starting cash
  goal: ChallengeGoal;
}

export interface ChallengeSnapshot {
  totalMoney: number; // centavos (wallet total)
  educationTier: number; // 0–3
  jobPay: number; // centavos/day of the current job (0 when unemployed)
  bestHobbyLevel: number; // 1–5
}

export const CHALLENGES: ChallengeDef[] = [
  {
    id: 'chal_survival_14',
    title: 'Bara-Bara Survival',
    brief: '₱300 lang sa bulsa. 14 araw. Paghubad ng hustisya sa palengke — umangat ka o kainin ang pride mo.',
    trophy: '🔥',
    days: 14,
    forcedBackgroundId: 'bg_undergrad',
    forcedDifficultyId: 'diff_survival',
    cashOverrideCentavos: 30000,
    goal: { kind: 'cash', target: 500000, label: ' ₱5,000 cash' },
  },
  {
    id: 'chal_ipon_30',
    title: 'Ipon Challenge',
    brief: '₱2,000 sa alkansya, 30 araw. Sari-sari store ang buhay mo — abutin ang ₱20,000.',
    trophy: '🏦',
    days: 30,
    forcedBackgroundId: 'bg_undergrad',
    forcedDifficultyId: 'diff_normal',
    cashOverrideCentavos: 200000,
    goal: { kind: 'cash', target: 2000000, label: ' ₱20,000 cash' },
  },
  {
    id: 'chal_graduate_18',
    title: 'Kolehiyo Speedrun',
    brief: '₱3,000, 18 araw — umabot sa Vocational education bago maubos ang pasensya ng nanay mo.',
    trophy: '🎓',
    days: 18,
    forcedBackgroundId: 'bg_undergrad',
    forcedDifficultyId: 'diff_normal',
    cashOverrideCentavos: 300000,
    goal: { kind: 'education', target: 2, label: 'Vocational education' },
  },
  {
    id: 'chal_corporate_25',
    title: 'Corporate Dream',
    brief: '₱5,000, 25 araw — makapasok sa Torre Apostol: trabahong ₱800/day. Aral, biyahe, NBI. Bahala ka.',
    trophy: '💼',
    days: 25,
    forcedBackgroundId: 'bg_undergrad',
    forcedDifficultyId: 'diff_normal',
    cashOverrideCentavos: 500000,
    goal: { kind: 'jobPay', target: 80000, label: 'a job paying ₱800/day' },
  },
  {
    id: 'chal_athlete_21',
    title: 'Athlete ng Bayan',
    brief: '₱4,000, 21 araw — mag-practice hanggang Hobby Lv 3 at pasukin ang Sunday league.',
    trophy: '🏅',
    days: 21,
    forcedBackgroundId: 'bg_undergrad',
    forcedDifficultyId: 'diff_normal',
    cashOverrideCentavos: 400000,
    goal: { kind: 'hobby', target: 3, label: 'Hobby Lv 3' },
  },
  {
    id: 'chal_island_30',
    title: 'Bituin Bet',
    brief: '₱6,000, 30 araw — ₱30,000 bago matapos ang buwan. Ang isla ay naghihintay (o ang port, kung maaga ka).',
    trophy: '🏝️',
    days: 30,
    forcedBackgroundId: 'bg_undergrad',
    forcedDifficultyId: 'diff_normal',
    cashOverrideCentavos: 600000,
    goal: { kind: 'cash', target: 3000000, label: ' ₱30,000 cash' },
  },
];

export const challengeById = (id: string): ChallengeDef | undefined =>
  CHALLENGES.find((c) => c.id === id);

// Pure progress: ratio 0..1, done flag, and a human detail line.
export function challengeProgress(def: ChallengeDef, snap: ChallengeSnapshot): { ratio: number; done: boolean; detail: string } {
  let value: number;
  switch (def.goal.kind) {
    case 'cash': value = snap.totalMoney; break;
    case 'education': value = snap.educationTier; break;
    case 'jobPay': value = snap.jobPay; break;
    case 'hobby': value = snap.bestHobbyLevel; break;
  }
  const ratio = Math.max(0, Math.min(1, value / def.goal.target));
  const done = value >= def.goal.target;
  const pct = Math.round(ratio * 100);
  return { ratio, done, detail: `${def.goal.label} — ${pct}%` };
}

// Stars: finish fast for bragging rights. ≤60% of the deadline = 3★,
// ≤85% = 2★, any finish = 1★.
export function gradeFor(daysUsed: number, deadlineDays: number): 1 | 2 | 3 {
  if (daysUsed <= Math.ceil(deadlineDays * 0.6)) return 3;
  if (daysUsed <= Math.ceil(deadlineDays * 0.85)) return 2;
  return 1;
}
