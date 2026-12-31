import { describe, expect, it } from 'vitest';
import {
  activeAmbienceLayers,
  AMBIENCE_LAYERS,
  audio,
  musicTrack,
  MUSIC_TRACKS,
  SFX_NAMES,
} from '../src/core/audio/audioEngine';

describe('audio budgets (GDD §16.3)', () => {
  it('has exactly 12 UI sounds, 5 ambience layers, 2 music tracks', () => {
    expect(SFX_NAMES).toHaveLength(12);
    expect(AMBIENCE_LAYERS).toHaveLength(5);
    expect(MUSIC_TRACKS).toHaveLength(2);
  });

  it('every SFX name is unique', () => {
    expect(new Set(SFX_NAMES).size).toBe(SFX_NAMES.length);
  });
});

describe('ambience decision logic', () => {
  it('morning: rooster, no birds yet', () => {
    expect(activeAmbienceLayers(6, false)).toEqual(['rooster']);
  });

  it('midday: birds + market chatter', () => {
    const layers = activeAmbienceLayers(12, false);
    expect(layers).toContain('birds');
    expect(layers).toContain('chatter');
    expect(layers).not.toContain('rain');
  });

  it('night: crickets only', () => {
    expect(activeAmbienceLayers(22, false)).toEqual(['crickets']);
    expect(activeAmbienceLayers(3, false)).toEqual(['crickets']);
  });

  it('rain rides on top of any layer set', () => {
    const layers = activeAmbienceLayers(12, true);
    expect(layers).toEqual(['rain', 'birds', 'chatter']);
    expect(activeAmbienceLayers(22, true)).toEqual(['rain', 'crickets']);
  });
});

describe('music decision logic', () => {
  it('day pad 6:00–18:59, night pad otherwise', () => {
    expect(musicTrack(6)).toBe('day');
    expect(musicTrack(18)).toBe('day');
    expect(musicTrack(19)).toBe('night');
    expect(musicTrack(5)).toBe('night');
  });
});

describe('engine safety', () => {
  it('no-ops without WebAudio (node/jsdom-free tests) without throwing', () => {
    expect(() => audio.unlock()).not.toThrow();
    expect(() => audio.sfx('coin')).not.toThrow();
    expect(() => audio.syncAmbience(['rain', 'birds'], 'day')).not.toThrow();
    expect(audio.isEnabled()).toBe(true);
  });
});
