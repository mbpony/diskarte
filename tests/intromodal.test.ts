import { describe, expect, it } from 'vitest';
import { actions, useGameStore } from '../src/state/store';
import { makeGame } from './helpers';

// Regression (mobile live bug, 2027-01-01): the lore intro modal rendered
// unconditionally — it never returned null, so once it appeared it could
// never be dismissed and looked like the game was stuck on the prompt.
describe('lore intro modal — the skippable prompt must actually dismiss', () => {
  it('IntroModal gates on lorePending (returns null when not pending)', async () => {
    const src = await (await import('node:fs/promises')).readFile('src/ui/IntroModal.tsx', 'utf-8');
    expect(src).toContain('lorePending');
    expect(src).toMatch(/if\s*\(!lorePending\)\s*return null/);
  });

  it('every fixed-overlay modal in the tree keeps its null-gate', async () => {
    const fs = await import('node:fs/promises');
    const overlays = [
      'src/ui/IntroModal.tsx', 'src/ui/PoachModal.tsx', 'src/ui/DaySummaryModal.tsx',
      'src/ui/SettingsModal.tsx', 'src/ui/HelpModal.tsx', 'src/ui/Toast.tsx',
      'src/ui/InteractionModal.tsx', 'src/ui/PhoneModal.tsx',
    ];
    for (const f of overlays) {
      const src = await fs.readFile(f, 'utf-8');
      expect(src, `${f} must have a return-null gate`).toContain('return null');
    }
  });

  it('flow: startNewGame opens the lore, dismissLore closes it for good', () => {
    const store = useGameStore;
    makeGame();
    store.setState({ phase: 'title', lorePending: false, pendingChallengeId: null, challenge: null });
    actions.startNewGame('Bug Hunter', 'bg_undergrad', 'diff_normal', 'goal_survive', null);
    expect(store.getState().phase).toBe('playing');
    expect(store.getState().lorePending).toBe(true);
    actions.dismissLore();
    expect(store.getState().lorePending).toBe(false);
    // dismissing again stays dismissed
    actions.dismissLore();
    expect(store.getState().lorePending).toBe(false);
    store.setState({ phase: 'title', lorePending: false });
  });

  it('the player home sprite (rentals.png) exists for SPRITE_BY_POI', async () => {
    const fs = await import('node:fs/promises');
    const scene = await fs.readFile('src/game/scenes/BarangayScene.ts', 'utf-8');
    expect(scene).toContain("poi_home: 'rentals'");
    await fs.access('public/game/rentals.png');
  });
});
