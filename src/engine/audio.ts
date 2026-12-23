import type { GameSettings, WeaponKind } from '../types';

export type MusicMood = 'silent' | 'title' | 'hangar' | 'combat' | 'boss' | 'minigame' | 'victory';
export type BiomeTheme = 'ice_ring' | 'toll_relay' | 'crucible' | 'halo_spire' | 'vesper_core' | 'abyssal';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private mood: MusicMood = 'silent';
  private biome: BiomeTheme = 'ice_ring';
  private step = 0;
  private nextNoteTime = 0;
  private schedulerTimer: number | null = null;
  private intensity = 0.4;
  private settings: GameSettings;
  private lastShotSfx = 0;
  private lastHitSfx = 0;
  private lastLowHullPulse = 0;

  constructor(settings: GameSettings) {
    this.settings = settings;
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) this.ctx.suspend().catch(() => {});
        else this.ctx.resume().catch(() => {});
      });
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(22, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(10, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.22, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      // Atmospheric space-echo feedback delay bus for lush pads, parries & synth leads!
      this.delayNode = this.ctx.createDelay(0.6);
      this.delayNode.delayTime.setValueAtTime(0.26, this.ctx.currentTime);
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.setValueAtTime(0.32, this.ctx.currentTime);
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.setValueAtTime(2200, this.ctx.currentTime);
      this.delayWet = this.ctx.createGain();
      this.delayWet.gain.setValueAtTime(0.26, this.ctx.currentTime);

      this.delayNode.connect(delayFilter);
      delayFilter.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      delayFilter.connect(this.delayWet);
      this.delayWet.connect(this.compressor);

      this.sfxGain.connect(this.compressor);
      this.musicGain.connect(this.compressor);
      this.musicGain.connect(this.delayNode);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Pre-allocate 1.4s white noise buffer once
      const len = Math.floor(this.ctx.sampleRate * 1.4);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      this.applySettings(this.settings);
      this.startLookaheadScheduler();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public applySettings(settings: GameSettings): void {
    this.settings = settings;
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(settings.masterVolume, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(settings.sfxVolume, now, 0.03);
    this.musicGain.gain.setTargetAtTime(settings.musicVolume * 0.48, now, 0.05);
  }

  public setMood(mood: MusicMood, intensity = 0.5, biome?: BiomeTheme): void {
    this.mood = mood;
    this.intensity = Math.max(0, Math.min(1, intensity));
    if (biome) this.biome = biome;
  }

  public setCombatIntensity(intensity: number): void {
    this.intensity = Math.max(0, Math.min(1, intensity));
  }

  // Sample-accurate Web Audio lookahead scheduler (zero rhythmic jitter!)
  private startLookaheadScheduler(): void {
    if (this.schedulerTimer !== null || !this.ctx) return;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.schedulerTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const stepDur = this.mood === 'boss' ? 0.118 : this.mood === 'minigame' ? 0.125 : 0.132;
      if (this.nextNoteTime < this.ctx.currentTime - 0.3) {
        this.nextNoteTime = this.ctx.currentTime + 0.04;
      }
      while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
        this.scheduleMusicStep(this.step++, this.nextNoteTime);
        this.nextNoteTime += stepDur;
      }
    }, 35);
  }

  private getBiomeScale(): number[] {
    switch (this.biome) {
      case 'ice_ring':
        // Crystalline E Dorian
        return [82.41, 92.5, 98.0, 110.0, 123.47, 138.59, 146.83, 164.81, 196.0];
      case 'crucible':
        // Heavy Industrial C# Phrygian
        return [69.3, 73.42, 82.41, 92.5, 103.83, 110.0, 123.47, 138.59, 146.83];
      case 'vesper_core':
        // Epic Solar D Harmonic Minor
        return [73.42, 82.41, 87.31, 98.0, 110.0, 116.54, 138.59, 146.83, 174.61];
      case 'abyssal':
        // Dark Void F# Minor
        return [92.5, 103.83, 110.0, 123.47, 138.59, 146.83, 164.81, 185.0, 220.0];
      default:
        // Classic D Minor Space Opera
        return [73.42, 87.31, 98.0, 110.0, 130.81, 146.83, 164.81, 196.0, 220.0];
    }
  }

  private scheduleMusicStep(s: number, t: number): void {
    if (!this.ctx || !this.musicGain || this.mood === 'silent') return;
    const scale = this.getBiomeScale();

    if (this.mood === 'hangar' || this.mood === 'title') {
      if (s % 16 === 0) {
        const chordIdx = Math.floor(s / 16) % 4;
        const roots = [scale[0], scale[5] * 0.5, scale[3] * 0.5, scale[4] * 0.5];
        const root = roots[chordIdx];
        for (const mult of [1, 1.5, 2.378]) {
          const osc = this.ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(root * mult, t);
          const f = this.ctx.createBiquadFilter();
          f.type = 'lowpass';
          f.frequency.setValueAtTime(380, t);
          f.frequency.linearRampToValueAtTime(780, t + 1.0);
          f.frequency.linearRampToValueAtTime(300, t + 2.0);
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0008, t);
          g.gain.linearRampToValueAtTime(0.068, t + 0.45);
          g.gain.exponentialRampToValueAtTime(0.0008, t + 2.05);
          osc.connect(f);
          f.connect(g);
          g.connect(this.musicGain);
          osc.start(t);
          osc.stop(t + 2.1);
        }
      }
      if (s % 8 === 2 || s % 16 === 10) {
        this.playSynthAt(scale[(s * 3) % scale.length] * 2, 'sine', 0.042, 0.42, 1300, t);
      }
      return;
    }

    if (this.mood === 'victory') {
      if (s % 4 === 0) {
        const arp = [293.66, 369.99, 440.0, 587.33, 659.25, 587.33, 440.0, 369.99];
        this.playSynthAt(arp[Math.floor(s / 4) % arp.length], 'triangle', 0.085, 0.44, 2400, t);
      }
      return;
    }

    if (this.mood === 'minigame') {
      const pattern = [0, 3, 5, 3, 2, 5, 7, 5];
      const f = scale[pattern[s % pattern.length]] * (s % 16 >= 8 ? 2 : 1.5);
      if (s % 2 === 0) this.playSynthAt(f, 'square', 0.042, 0.13, 980, t);
      if (s % 4 === 0) this.playKickAt(0.14, t);
      return;
    }

    const isBoss = this.mood === 'boss';
    const bassSeq = isBoss ? [0, 0, 1, 0, 4, 0, 2, 1] : [0, 0, 3, 0, 2, 2, 4, 3];
    const bassNote = scale[bassSeq[Math.floor(s / 2) % bassSeq.length]];

    if (s % 2 === 0 || (isBoss && s % 2 === 1)) {
      const cutoff = 300 + this.intensity * 1350 + (isBoss ? 520 : 0);
      this.playSynthAt(bassNote, 'sawtooth', 0.085 + this.intensity * 0.04, 0.13, cutoff, t);
    }

    if (s % 4 === 0 || (isBoss && s % 16 === 14)) {
      this.playKickAt(0.24 + this.intensity * 0.1, t);
    }

    if ((this.intensity > 0.3 || isBoss) && s % 8 === 4) {
      this.playNoiseAt(0.11, 0.11, 1850, 'bandpass', t, this.musicGain);
    }

    if (this.intensity > 0.25 && s % 2 === 1) {
      this.playNoiseAt(0.032, 0.035, 7600, 'highpass', t, this.musicGain);
    }

    if ((this.intensity > 0.55 || isBoss) && (s % 4 === 2 || (isBoss && s % 4 === 3))) {
      const lead = scale[(s * 5 + (isBoss ? 2 : 0)) % scale.length] * 4;
      this.playSynthAt(lead, 'triangle', 0.058, 0.17, 2900, t);
    }
  }

  private playSynthAt(freq: number, type: OscillatorType, vol: number, dur: number, cutoff: number, t: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * 0.3), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  private playKickAt(vol: number, t: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  private playNoiseAt(
    vol: number,
    dur: number,
    freq: number,
    type: BiquadFilterType,
    t: number,
    dest: AudioNode,
    pan = 0
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(f);
    f.connect(g);
    this.routePanned(g, dest, pan);
    src.start(t, Math.random() * 0.4, dur);
  }

  private routePanned(node: AudioNode, dest: AudioNode, pan: number): void {
    if (!this.ctx || Math.abs(pan) < 0.04 || typeof this.ctx.createStereoPanner !== 'function') {
      node.connect(dest);
      return;
    }
    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), this.ctx.currentTime);
    node.connect(panner);
    panner.connect(dest);
  }

  // === POSITIONAL COMBAT & UI SFX ===

  public playWeapon(kind: WeaponKind, sweetSpot = false, pan = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = performance.now();
    if (now - this.lastShotSfx < 34) return;
    this.lastShotSfx = now;

    const t = this.ctx.currentTime;
    const pitchBoost = sweetSpot ? 1.18 : 1.0;
    const jitter = 0.94 + Math.random() * 0.12;

    if (kind === 'rust_autocannon' || kind === 'rotary_gatling') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime((kind === 'rotary_gatling' ? 245 : 185) * jitter * pitchBoost, t);
      osc.frequency.exponentialRampToValueAtTime(50, t + 0.085);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g);
      this.routePanned(g, this.sfxGain, pan);
      osc.start(t);
      osc.stop(t + 0.095);
      this.playNoiseAt(0.18, 0.055, 1650 * pitchBoost, 'bandpass', t, this.sfxGain, pan);
      return;
    }

    if (kind === 'plasma_repeater' || kind === 'solaris_beam') {
      const osc = this.ctx.createOscillator();
      osc.type = kind === 'solaris_beam' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime((kind === 'solaris_beam' ? 920 : 620) * jitter * pitchBoost, t);
      osc.frequency.exponentialRampToValueAtTime(kind === 'solaris_beam' ? 240 : 140, t + 0.14);
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(3400, t);
      f.frequency.exponentialRampToValueAtTime(380, t + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(kind === 'solaris_beam' ? 0.25 : 0.23, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(f);
      f.connect(g);
      this.routePanned(g, this.sfxGain, pan);
      osc.start(t);
      osc.stop(t + 0.16);
      return;
    }

    if (kind === 'arc_flak' || kind === 'emp_torpedo' || kind === 'tether_harpoon') {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1140 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(220, t + 0.13);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      this.routePanned(g, this.sfxGain, pan);
      osc.start(t);
      osc.stop(t + 0.15);
      this.playNoiseAt(0.14, 0.08, 4200, 'highpass', t, this.sfxGain, pan);
      return;
    }

    if (kind === 'rail_lance') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1580 * pitchBoost, t);
      osc.frequency.exponentialRampToValueAtTime(58, t + 0.29);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.38, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(g);
      this.routePanned(g, this.sfxGain, pan);
      osc.start(t);
      osc.stop(t + 0.31);
      this.playNoiseAt(0.3, 0.18, 2200, 'bandpass', t, this.sfxGain, pan);
      return;
    }

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.11);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.28);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(g);
    this.routePanned(g, this.sfxGain, pan);
    osc.start(t);
    osc.stop(t + 0.31);
  }

  public playHit(shielded = false, crit = false, pan = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = performance.now();
    if (now - this.lastHitSfx < 28) return;
    this.lastHitSfx = now;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = shielded ? 'sine' : 'triangle';
    const base = crit ? 1320 : shielded ? 780 : 420;
    osc.frequency.setValueAtTime(base * (0.94 + Math.random() * 0.12), t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.45, t + 0.07);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(crit ? 0.24 : 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(g);
    this.routePanned(g, this.sfxGain, pan);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public playExplosion(scale = 1, pan = 0): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const dur = Math.min(1.2, 0.36 + scale * 0.32);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1150 * Math.min(1.5, scale), t);
    f.frequency.exponentialRampToValueAtTime(52, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.6, 0.32 * scale), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    this.routePanned(g, this.sfxGain, pan);
    src.start(t, 0, dur);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, t);
    sub.frequency.exponentialRampToValueAtTime(26, t + dur * 0.72);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(Math.min(0.65, 0.38 * scale), t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.74);
    sub.connect(sg);
    this.routePanned(sg, this.sfxGain, pan);
    sub.start(t);
    sub.stop(t + dur * 0.76);
  }

  public playOverheatAlarm(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    this.playNoiseAt(0.24, 0.35, 3400, 'bandpass', t, this.sfxGain);
    for (let i = 0; i < 2; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(880, t + i * 0.12);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, t + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.08);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.12);
      osc.stop(t + i * 0.12 + 0.09);
    }
  }

  public playLowHullHeartbeat(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = performance.now();
    if (now - this.lastLowHullPulse < 950) return;
    this.lastLowHullPulse = now;
    const t = this.ctx.currentTime;
    for (const off of [0, 0.18]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(68, t + off);
      osc.frequency.exponentialRampToValueAtTime(34, t + off + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.15);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + off);
      osc.stop(t + off + 0.16);
    }
  }

  public playBossPhaseSting(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.exponentialRampToValueAtTime(368, t + 0.55);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(600, t);
    f.frequency.exponentialRampToValueAtTime(3200, t + 0.55);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
    osc.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    if (this.delayNode) g.connect(this.delayNode);
    osc.start(t);
    osc.stop(t + 0.65);
  }

  public playParry(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    for (const freq of [660, 1320, 1980]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t + 0.24);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.delayNode) g.connect(this.delayNode);
      osc.start(t);
      osc.stop(t + 0.3);
    }
  }

  public playComboDetonate(pan = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    this.playExplosion(1.15, pan);
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(1040, t + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    this.routePanned(g, this.sfxGain, pan);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playBoost(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    this.playNoiseAt(0.22, 0.18, 920, 'bandpass', t, this.sfxGain);
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  public playVent(perfect = true): void {
    if (!this.ctx || !this.sfxGain) return;
    this.playNoiseAt(0.28, 0.26, perfect ? 2800 : 1200, 'bandpass', this.ctx.currentTime, this.sfxGain);
    if (perfect) this.playUiClick(880);
  }

  public playGraze(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, t);
    osc.frequency.exponentialRampToValueAtTime(1760, t + 0.06);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.075);
  }

  public playPippinChirp(happy = true): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const notes = happy ? [784, 1046.5, 1318.5] : [620, 520];
    notes.forEach((n, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const st = t + i * 0.065;
      osc.frequency.setValueAtTime(n, st);
      osc.frequency.exponentialRampToValueAtTime(n * 1.15, st + 0.055);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.07);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(st);
      osc.stop(st + 0.075);
    });
  }

  public playUiClick(freq = 640): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.35, t + 0.045);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  public playPickup(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    for (const [idx, freq] of [587.33, 880].entries()) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.045);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, t + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.09);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + idx * 0.045);
      osc.stop(t + idx * 0.045 + 0.1);
    }
  }
}
