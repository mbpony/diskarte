import { describe, expect, it } from 'vitest';
import {
  CHALLENGES, challengeById, challengeProgress, gradeFor, type ChallengeSnapshot,
} from '../src/game/challenges';
import { actions, useGameStore } from '../src/state/store';
import { data, makeGame } from './helpers';

const SNAP = (over: Partial<ChallengeSnapshot>): ChallengeSnapshot => ({
  totalMoney: 0, educationTier: 1, jobPay: 0, bestHobbyLevel: 0, ...over,
});

describe('hamon engine — pure scoring', () => {
  it('six scenarios, unique ids, valid forced starts and positive goals', () => {
    expect(CHALLENGES).toHaveLength(6);
    expect(new Set(CHALLENGES.map((c) => c.id)).size).toBe(6);
    for (const c of CHALLENGES) {
      expect(data.backgrounds.find((b) => b.id === c.forcedBackgroundId), c.id).toBeDefined();
      expect(data.difficulties.find((d) => d.id === c.forcedDifficultyId), c.id).toBeDefined();
      expect(c.goal.target, c.id).toBeGreaterThan(0);
      expect(c.days, c.id).toBeGreaterThanOrEqual(14);
      if (c.cashOverrideCentavos != null) expect(c.cashOverrideCentavos, c.id).toBeGreaterThan(0);
    }
  });

  it('cash goal: ratio climbs with money, done exactly at the target', () => {
    const def = challengeById('chal_ipon_30')!;
    const half = challengeProgress(def, SNAP({ totalMoney: 1000000 }));
    expect(half.done).toBe(false);
    expect(half.ratio).toBeCloseTo(0.5, 5);
    const done = challengeProgress(def, SNAP({ totalMoney: 2000000 }));
    expect(done.done).toBe(true);
    expect(done.detail).toContain('100%');
  });

  it('education, jobPay and hobby goals read their own fields', () => {
    const grad = challengeProgress(challengeById('chal_graduate_18')!, SNAP({ educationTier: 2 }));
    expect(grad.done).toBe(true);
    const corp = challengeProgress(challengeById('chal_corporate_25')!, SNAP({ jobPay: 80000 }));
    expect(corp.done).toBe(true);
    const athlete = challengeProgress(challengeById('chal_athlete_21')!, SNAP({ bestHobbyLevel: 2 }));
    expect(athlete.done).toBe(false);
    expect(athlete.ratio).toBeCloseTo(2 / 3, 5);
  });

  it('stars: finish fast for 3★, slow finishes still earn 1★', () => {
    expect(gradeFor(8, 14)).toBe(3); // ≤60% of 14
    expect(gradeFor(12, 14)).toBe(2); // ≤85%
    expect(gradeFor(14, 14)).toBe(1); // on the wire
    expect(gradeFor(18, 30)).toBe(3);
    expect(gradeFor(30, 30)).toBe(1);
  });
});

describe('hamon runs — the full store flow', () => {
  it('openCreationForChallenge primes creation; startNewGame consumes the challenge', () => {
    const store = useGameStore;
    makeGame();
    store.setState({ phase: 'title', pendingChallengeId: null, challenge: null });
    actions.openCreationForChallenge('chal_survival_14');
    expect(store.getState().pendingChallengeId).toBe('chal_survival_14');
    expect(store.getState().phase).toBe('creation');
    // the creation confirm: background/difficulty params are OVERRIDDEN by the hamon
    actions.startNewGame('Tester', 'bg_college_grad', 'diff_easy', 'goal_survive', 'f');
    expect(store.getState().phase).toBe('playing');
    expect(store.getState().challenge).toEqual({ id: 'chal_survival_14', startDay: 1, deadlineDay: 14 });
    expect(store.getState().pendingChallengeId).toBeNull();
    // the ₱300 cash override beat both the chosen bg (₱5,000) and the difficulty
    expect(store.getState().wallet.total()).toBe(30000);
    store.setState({ challenge: null, phase: 'title' });
  });

  it('a regular new game (no pending hamon) starts no challenge', () => {
    const store = useGameStore;
    store.setState({ phase: 'title', pendingChallengeId: null, challenge: null });
    actions.startNewGame('Kap', 'bg_undergrad', 'diff_normal', 'goal_survive', null);
    expect(store.getState().challenge).toBeNull();
    store.setState({ phase: 'title' });
  });

  it('winning: reach the goal → trophy with stars, mood bonus, run cleared', () => {
    const store = useGameStore;
    store.setState({
      phase: 'playing',
      challenge: { id: 'chal_survival_14', startDay: 1, deadlineDay: 14 },
      trophies: {},
    });
    // the STORE's live sim is what checkChallenge reads — push it past ₱5,000
    const { sim } = useGameStore.getState();
    sim.sideBetWin(1000000, 'test windfall');
    actions.checkChallenge();
    expect(store.getState().challenge).toBeNull();
    const trophy = store.getState().trophies.chal_survival_14;
    expect(trophy).toBeDefined();
    expect(trophy!.stars).toBe(3); // day 1 of 14
    expect(trophy!.day).toBe(1);
    store.setState({ challenge: null, trophies: {} });
  });

  it('deadline miss: no trophy, run cleared, honest toast', () => {
    const store = useGameStore;
    useGameStore.getState().clock.restore({ day: 31, minutes: 8 * 60, speed: 1 }); // past the 30-day deadline
    // wallet from the win test is ₱15,000 — below the ₱20,000 ipon target, so
    // this exercises the DEADLINE path, not the win path
    store.setState({ phase: 'playing', challenge: { id: 'chal_ipon_30', startDay: 1, deadlineDay: 30 }, trophies: {} });
    actions.checkChallenge();
    expect(store.getState().challenge).toBeNull();
    expect(store.getState().trophies.chal_ipon_30).toBeUndefined();
    useGameStore.getState().clock.restore({ day: 1, minutes: 8 * 60, speed: 1 }); // restore for later tests
    store.setState({ challenge: null, phase: 'title' });
  });

  it('abandoning clears the run with no trophy', () => {
    const store = useGameStore;
    makeGame();
    store.setState({ phase: 'playing', challenge: { id: 'chal_ipon_30', startDay: 1, deadlineDay: 30 }, trophies: {} });
    actions.abandonChallenge();
    expect(store.getState().challenge).toBeNull();
    expect(store.getState().trophies.chal_ipon_30).toBeUndefined();
    store.setState({ challenge: null, phase: 'title' });
  });

  it('the snapshot reads the live sim: money, tier, job pay, best hobby', () => {
    const { sim, career } = makeGame();
    const snap = sim.challengeSnapshot();
    expect(snap.totalMoney).toBe(500000);
    expect(snap.educationTier).toBe(career.skills.educationTier);
    expect(snap.jobPay).toBe(0); // unemployed at boot
    expect(snap.bestHobbyLevel).toBeGreaterThanOrEqual(0);
  });

  it('persistence: saveNow embeds challenge + trophies; schema accepts them', async () => {
    const store = useGameStore;
    makeGame();
    store.setState({ challenge: { id: 'chal_ipon_30', startDay: 1, deadlineDay: 30 }, trophies: { chal_survival_14: { stars: 2, day: 11 } } });
    actions.saveNow();
    // node environment → save.ts falls back to in-memory storage; loadGame reads it back
    const { loadGame } = await import('../src/persistence/save');
    const parsed = loadGame() as { challenge?: { id: string }; trophies?: Record<string, { stars: number }> } | null;
    expect(parsed).toBeTruthy();
    expect(parsed!.challenge?.id).toBe('chal_ipon_30');
    expect(parsed!.trophies?.chal_survival_14?.stars).toBe(2);
    store.setState({ challenge: null, trophies: {} });
    // and the schema validates the fabricated fields
    const { saveDataSchema } = await import('../src/persistence/saveSchema');
    const { sim } = useGameStore.getState();
    const base = sim.exportSave();
    const parsed2 = saveDataSchema.parse({ ...base, challenge: { id: 'chal_ipon_30', startDay: 1, deadlineDay: 30 }, trophies: { chal_ipon_30: { stars: 3, day: 9 } } });
    expect(parsed2.challenge!.deadlineDay).toBe(30);
  });

  it('the phone and the HUD are wired', async () => {
    const fs = await import('node:fs/promises');
    const phone = await fs.readFile('src/ui/PhoneModal.tsx', 'utf-8');
    expect(phone).toContain("id: 'challenges'");
    expect(phone).toContain('openCreationForChallenge');
    expect(phone).toContain('abandonChallenge');
    const app = await fs.readFile('src/app/App.tsx', 'utf-8');
    expect(app).toContain('ChallengeBanner');
    const banner = await fs.readFile('src/ui/ChallengeBanner.tsx', 'utf-8');
    expect(banner).toContain('challengeProgress');
    expect(banner).toContain('daysLeft');
  });
});
