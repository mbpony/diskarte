// §16.3 Audio direction — placeholder ambience, synthesized at runtime.
// Budget: 5 ambience layers, 12 UI sounds, 2 music tracks (day/night).
// All sounds are ORIGINAL, generated with WebAudio oscillators/noise —
// no third-party assets (see docs/audio-licenses.md). The engine no-ops
// when WebAudio is unavailable (node tests, sandboxed iframes).

export type SfxName =
  | 'click' | 'open' | 'close' | 'coin' | 'pay' | 'error'
  | 'success' | 'promote' | 'sleep' | 'document' | 'event' | 'board';

export const SFX_NAMES: readonly SfxName[] = [
  'click', 'open', 'close', 'coin', 'pay', 'error',
  'success', 'promote', 'sleep', 'document', 'event', 'board',
]; // 12 per §16.3

export const AMBIENCE_LAYERS = ['rooster', 'birds', 'chatter', 'rain', 'crickets'] as const;
export const MUSIC_TRACKS = ['day', 'night'] as const;

export type AmbienceLayer = (typeof AMBIENCE_LAYERS)[number];
export type MusicTrack = (typeof MUSIC_TRACKS)[number];

// Pure decision logic (unit-tested): which ambience layers are live right now?
export function activeAmbienceLayers(hour: number, raining: boolean): AmbienceLayer[] {
  const layers: AmbienceLayer[] = [];
  if (raining) layers.push('rain');
  if (hour >= 5 && hour < 8) layers.push('rooster');
  if (hour >= 8 && hour < 18) layers.push('birds', 'chatter');
  if (hour >= 19 || hour < 5) layers.push('crickets');
  return layers;
}

// Pure decision logic: day pad vs night pad.
export function musicTrack(hour: number): MusicTrack {
  return hour >= 6 && hour < 19 ? 'day' : 'night';
}

type Ctx = AudioContext;

class AudioEngine {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private enabled = true;
  private layers = new Set<AmbienceLayer>();
  private layerTimers = new Map<AmbienceLayer, number>();
  private music: MusicTrack | null = null;
  private musicOscs: OscillatorNode[] = [];
  private noiseBuffer: AudioBuffer | null = null;

  private supportsWebAudio(): boolean {
    return typeof window !== 'undefined' && typeof window.AudioContext !== 'undefined';
  }

  // Call once on the first user gesture (autoplay policy).
  unlock(): void {
    if (!this.supportsWebAudio() || this.ctx) return;
    try {
      this.ctx = new window.AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.5 : 0;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (this.master && this.ctx) this.master.gain.value = on ? 0.5 : 0;
  }

  isEnabled(): boolean { return this.enabled; }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, delay = 0, slideTo?: number): void {
    const ctx = this.ctx; const master = this.master;
    if (!ctx || !master) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  private noise(dur: number, filterHz: number, gain: number, delay = 0, loop = false): AudioBufferSourceNode | null {
    const ctx = this.ctx; const master = this.master;
    if (!ctx || !master) return null;
    if (!this.noiseBuffer) {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = loop;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterHz;
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    const t0 = ctx.currentTime + delay;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.15, dur / 3));
    if (!loop) g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(master);
    src.start(t0);
    if (!loop) src.stop(t0 + dur + 0.1);
    return src;
  }

  // The 12 UI sounds (§16.3 budget) — small compositions of the two primitives.
  sfx(name: SfxName): void {
    if (!this.enabled || !this.ctx) return;
    switch (name) {
      case 'click': this.tone(660, 0.06, 'square', 0.05); break;
      case 'open': this.tone(520, 0.09, 'square', 0.05); this.tone(780, 0.09, 'square', 0.04, 0.06); break;
      case 'close': this.tone(780, 0.09, 'square', 0.04); this.tone(520, 0.09, 'square', 0.05, 0.06); break;
      case 'coin': this.tone(880, 0.09, 'sine', 0.14); this.tone(1318, 0.14, 'sine', 0.12, 0.08); break;
      case 'pay': this.tone(659, 0.1, 'sine', 0.12); this.tone(880, 0.16, 'sine', 0.1, 0.09); break;
      case 'error': this.tone(220, 0.16, 'square', 0.08, 0, 170); break;
      case 'success':
        this.tone(523, 0.12, 'sine', 0.1);
        this.tone(659, 0.12, 'sine', 0.1, 0.09);
        this.tone(784, 0.2, 'sine', 0.12, 0.18);
        break;
      case 'promote':
        this.tone(392, 0.12, 'triangle', 0.1);
        this.tone(523, 0.12, 'triangle', 0.1, 0.1);
        this.tone(659, 0.12, 'triangle', 0.11, 0.2);
        this.tone(1046, 0.3, 'triangle', 0.12, 0.3);
        break;
      case 'sleep': this.tone(660, 0.5, 'sine', 0.07, 0, 330); break;
      case 'document': this.tone(987, 0.1, 'sine', 0.1); this.tone(1318, 0.12, 'sine', 0.08, 0.1); break;
      case 'event': this.tone(740, 0.15, 'triangle', 0.09); this.tone(740, 0.2, 'triangle', 0.07, 0.18); break;
      case 'board':
        this.tone(120, 0.18, 'square', 0.09);
        this.noise(0.2, 400, 0.05, 0.02);
        this.tone(100, 0.22, 'square', 0.08, 0.24);
        break;
    }
  }

  // Diff the live layer set; start/stop looped patterns as needed.
  syncAmbience(layers: AmbienceLayer[], track: MusicTrack): void {
    if (!this.ctx || !this.enabled) return;
    for (const l of [...this.layers]) {
      if (!layers.includes(l)) { this.stopLayer(l); this.layers.delete(l); }
    }
    for (const l of layers) {
      if (!this.layers.has(l)) { this.startLayer(l); this.layers.add(l); }
    }
    if (this.music !== track) {
      this.stopMusic();
      this.startMusic(track);
      this.music = track;
    }
  }

  private startLayer(layer: AmbienceLayer): void {
    switch (layer) {
      case 'rain': {
        const src = this.noise(0, 900, 0.045, 0, true); // continuous soft rain
        if (src && this.layerTimers.has(layer) === false) {
          const g = (src as unknown as { __gain?: GainNode })['__gain'];
          void g;
        }
        if (src) this.layerTimers.set(layer, 0); // 0 = no interval; looping buffer runs
        break;
      }
      case 'rooster':
        this.layerTimers.set(layer, window.setInterval(() => {
          this.tone(620, 0.35, 'sawtooth', 0.03, 0, 950);
          this.tone(700, 0.3, 'sawtooth', 0.025, 0.45, 1050);
        }, 11000));
        this.tone(620, 0.35, 'sawtooth', 0.03, 0.2, 950);
        break;
      case 'birds':
        this.layerTimers.set(layer, window.setInterval(() => {
          const base = 1800 + Math.random() * 1400;
          this.tone(base, 0.09, 'sine', 0.03, Math.random() * 0.4, base * 1.3);
          this.tone(base * 1.1, 0.07, 'sine', 0.025, 0.15 + Math.random() * 0.3, base * 0.9);
        }, 3400));
        break;
      case 'chatter':
        this.layerTimers.set(layer, window.setInterval(() => {
          this.noise(0.35, 620 + Math.random() * 300, 0.022, Math.random() * 0.5);
        }, 1600));
        break;
      case 'crickets':
        this.layerTimers.set(layer, window.setInterval(() => {
          for (let i = 0; i < 3; i++) this.tone(4200, 0.03, 'sine', 0.02, i * 0.09);
        }, 1700));
        break;
    }
  }

  private stopLayer(layer: AmbienceLayer): void {
    const t = this.layerTimers.get(layer);
    if (t) window.clearInterval(t);
    this.layerTimers.delete(layer);
    if (layer === 'rain') {
      // rain is a looping buffer — cutting the master is the placeholder stop
      this.noise(0.05, 900, 0.0);
    }
  }

  private startMusic(track: MusicTrack): void {
    const ctx = this.ctx; const master = this.master;
    if (!ctx || !master) return;
    const chords = track === 'day'
      ? [[261.6, 329.6, 392.0], [293.7, 349.2, 440.0]] // C major → G-ish
      : [[220.0, 261.6, 329.6], [196.0, 246.9, 293.7]]; // Am → Gm-ish, darker
    const g = ctx.createGain();
    g.gain.value = 0.0;
    g.gain.linearRampToValueAtTime(track === 'day' ? 0.02 : 0.016, ctx.currentTime + 2);
    g.connect(master);
    const first = chords[0];
    if (!first) return;
    for (const freq of first) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const detune = ctx.createOscillator();
      detune.type = 'triangle';
      detune.frequency.value = freq * 1.003;
      osc.connect(g); detune.connect(g);
      osc.start(); detune.start();
      this.musicOscs.push(osc, detune);
    }
    let idx = 0;
    const swap = window.setInterval(() => {
      idx = (idx + 1) % chords.length;
      this.musicOscs.forEach((osc, i) => {
        const pair = Math.floor(i / 2);
        const target = chords[idx]?.[pair];
        if (target) osc.frequency.linearRampToValueAtTime(target, (this.ctx?.currentTime ?? 0) + 1.5);
      });
    }, 8000);
    this.layerTimers.set('music-swap' as AmbienceLayer, swap);
  }

  private stopMusic(): void {
    const swap = this.layerTimers.get('music-swap' as AmbienceLayer);
    if (swap) window.clearInterval(swap);
    this.layerTimers.delete('music-swap' as AmbienceLayer);
    for (const osc of this.musicOscs) { try { osc.stop(); } catch { /* already stopped */ } }
    this.musicOscs = [];
    this.music = null;
  }
}

export const audio = new AudioEngine();
