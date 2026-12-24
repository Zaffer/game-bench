import type { GameSettings, WeaponKind } from '../types';

export type MusicMood = 'silent' | 'title' | 'hangar' | 'combat' | 'boss' | 'minigame' | 'victory';
export type BiomeTheme = 'ice_ring' | 'toll_relay' | 'crucible' | 'halo_spire' | 'vesper_core' | 'abyssal';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicDuckGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbWet: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Subtle thruster ambience, sustained laser hum, and hangar bay bed
  private thrusterGain: GainNode | null = null;
  private thrusterFilter: BiquadFilterNode | null = null;
  private thrusterOsc: OscillatorNode | null = null;
  private laserGain: GainNode | null = null;
  private laserOsc: OscillatorNode | null = null;
  private hangarBedGain: GainNode | null = null;

  private mood: MusicMood = 'silent';
  private biome: BiomeTheme = 'ice_ring';
  private bossPhase: 1 | 2 | 3 = 1;
  private bossTheme: 'hearth' | 'archon' | 'pvp' = 'hearth';
  private step = 0;
  private nextNoteTime = 0;
  private schedulerTimer: number | null = null;
  private intensity = 0.4;
  private settings: GameSettings;
  private lastShotByShip = new Map<string, number>();
  private lastHitSfx = 0;
  private lastLowHullPulse = 0;
  private lastVoiceBlip = 0;
  private readonly maxTransientVoices = 16;
  private voiceFreeAt = new Float64Array(16);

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
      const now = this.ctx.currentTime;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, now);
      this.compressor.knee.setValueAtTime(20, now);
      this.compressor.ratio.setValueAtTime(9, now);
      this.compressor.attack.setValueAtTime(0.003, now);
      this.compressor.release.setValueAtTime(0.2, now);

      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.musicDuckGain = this.ctx.createGain();
      this.musicDuckGain.gain.setValueAtTime(1.0, now);

      // Atmospheric space-echo feedback delay bus
      this.delayNode = this.ctx.createDelay(0.6);
      this.delayNode.delayTime.setValueAtTime(0.255, now);
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.setValueAtTime(0.3, now);
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.setValueAtTime(2100, now);
      this.delayWet = this.ctx.createGain();
      this.delayWet.gain.setValueAtTime(0.22, now);

      this.delayNode.connect(delayFilter);
      delayFilter.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      delayFilter.connect(this.delayWet);
      this.delayWet.connect(this.compressor);

      // Procedural 1.6s stereo ConvolverNode reverb (warm orbital hangar / space tail)
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createStereoReverbIR(this.ctx, 1.6);
      this.reverbWet = this.ctx.createGain();
      this.reverbWet.gain.setValueAtTime(0.22, now);
      this.reverbNode.connect(this.reverbWet);
      this.reverbWet.connect(this.compressor);

      this.sfxGain.connect(this.compressor);
      this.musicGain.connect(this.musicDuckGain);
      this.musicDuckGain.connect(this.compressor);
      this.musicDuckGain.connect(this.delayNode);
      this.musicDuckGain.connect(this.reverbNode);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Pre-allocate 1.4s white noise buffer once
      const len = Math.floor(this.ctx.sampleRate * 1.4);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      // Subtle continuous engine thruster hum (idle gain = 0 until setThrusterLevel is called)
      this.thrusterOsc = this.ctx.createOscillator();
      this.thrusterOsc.type = 'sawtooth';
      this.thrusterOsc.frequency.setValueAtTime(52, now);
      this.thrusterFilter = this.ctx.createBiquadFilter();
      this.thrusterFilter.type = 'lowpass';
      this.thrusterFilter.frequency.setValueAtTime(140, now);
      this.thrusterGain = this.ctx.createGain();
      this.thrusterGain.gain.setValueAtTime(0.0001, now);
      this.thrusterOsc.connect(this.thrusterFilter);
      this.thrusterFilter.connect(this.thrusterGain);
      this.thrusterGain.connect(this.sfxGain);
      this.thrusterOsc.start(now);

      // Continuous gated Solaris Beam laser resonance
      this.laserOsc = this.ctx.createOscillator();
      this.laserOsc.type = 'sawtooth';
      this.laserOsc.frequency.setValueAtTime(164, now);
      const laserFilt = this.ctx.createBiquadFilter();
      laserFilt.type = 'bandpass';
      laserFilt.frequency.setValueAtTime(640, now);
      laserFilt.Q.setValueAtTime(2.4, now);
      this.laserGain = this.ctx.createGain();
      this.laserGain.gain.setValueAtTime(0.0001, now);
      this.laserOsc.connect(laserFilt);
      laserFilt.connect(this.laserGain);
      this.laserGain.connect(this.sfxGain);
      this.laserOsc.start(now);

      // Subtle warm Bay 04 Hangar reactor hum bed
      const bedOsc = this.ctx.createOscillator();
      bedOsc.type = 'sine';
      bedOsc.frequency.setValueAtTime(55, now);
      this.hangarBedGain = this.ctx.createGain();
      this.hangarBedGain.gain.setValueAtTime(0.0001, now);
      bedOsc.connect(this.hangarBedGain);
      this.hangarBedGain.connect(this.musicGain);
      bedOsc.start(now);

      this.applySettings(this.settings);
      this.startLookaheadScheduler();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private createStereoReverbIR(ctx: AudioContext, durationSec: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const ir = ctx.createBuffer(2, length, rate);
    const preDelay = Math.floor(rate * 0.018);
    for (let ch = 0; ch < 2; ch++) {
      const out = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        if (i < preDelay) {
          out[i] = 0;
          continue;
        }
        const t = (i - preDelay) / (length - preDelay);
        const env = Math.pow(1 - t, 2.8);
        const white = Math.random() * 2 - 1;
        // One-pole lowpass darkening over time so reverb sounds warm, never brittle
        const alpha = 0.24 - t * 0.14;
        lp += (white - lp) * Math.max(0.06, alpha);
        out[i] = lp * env;
      }
    }
    return ir;
  }

  public applySettings(settings: GameSettings): void {
    this.settings = settings;
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const mutedMult = settings.muted ? 0 : 1;
    this.masterGain.gain.setTargetAtTime(settings.masterVolume * mutedMult, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(settings.sfxVolume, now, 0.03);
    this.musicGain.gain.setTargetAtTime(settings.musicVolume * 0.46, now, 0.05);
  }

  public setMood(mood: MusicMood, intensity = 0.5, biome?: BiomeTheme): void {
    const moodChanged = this.mood !== mood;
    this.mood = mood;
    this.intensity = Math.max(0, Math.min(1, intensity));
    if (biome) this.biome = biome;
    if (mood !== 'boss') this.bossPhase = 1;
    if (mood !== 'combat' && mood !== 'boss') {
      this.setThrusterLevel(0);
      this.setLaserBeamActive(false);
    }
    if (this.ctx && this.hangarBedGain) {
      this.hangarBedGain.gain.setTargetAtTime(mood === 'hangar' ? 0.045 : 0.0001, this.ctx.currentTime, 0.28);
    }
    if (moodChanged && this.ctx && this.musicGain) {
      // Smooth musical swell across mood transitions so abrupt swaps never feel jarring
      const now = this.ctx.currentTime;
      const target = this.settings.musicVolume * 0.46;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setValueAtTime(Math.max(0.001, target * 0.25), now);
      this.musicGain.gain.linearRampToValueAtTime(target, now + 0.35);
    }
  }

  public setBossTheme(theme: 'hearth' | 'archon' | 'pvp'): void {
    this.bossTheme = theme;
  }

  public setLaserBeamActive(active: boolean): void {
    if (!this.ctx || !this.laserGain || !this.laserOsc) return;
    const now = this.ctx.currentTime;
    this.laserGain.gain.setTargetAtTime(active ? 0.14 : 0.0001, now, 0.04);
    if (active) this.laserOsc.frequency.setTargetAtTime(164 + Math.sin(now * 14) * 12, now, 0.05);
  }

  // Zero-GC timestamp ring-buffer voice limiter (zero window.setTimeout churn per shot!)
  private claimVoice(durSec: number): boolean {
    if (!this.ctx) return false;
    const now = this.ctx.currentTime;
    for (let i = 0; i < this.maxTransientVoices; i++) {
      if (this.voiceFreeAt[i] <= now) {
        this.voiceFreeAt[i] = now + Math.max(0.04, durSec);
        return true;
      }
    }
    return false;
  }

  public playSniperCharge(pan = 0, distAtten = 1): void {
    if (!this.ctx || !this.sfxGain || !this.claimVoice(0.75)) return;
    const t = this.ctx.currentTime;
    const att = Math.max(0.2, Math.min(1, distAtten));
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(1180, t + 0.68);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.setValueAtTime(5, t);
    f.frequency.setValueAtTime(420, t);
    f.frequency.exponentialRampToValueAtTime(2100, t + 0.68);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.08 * att, t + 0.56);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.72);
    osc.connect(f);
    f.connect(g);
    this.routePanned(g, this.sfxGain, pan);
    osc.onended = () => {
      osc.disconnect();
      f.disconnect();
      g.disconnect();
    };
    osc.start(t);
    osc.stop(t + 0.74);
  }

  public setBossPhase(phase: 1 | 2 | 3): void {
    this.bossPhase = phase;
  }

  public setCombatIntensity(intensity: number): void {
    this.intensity = Math.max(0, Math.min(1, intensity));
  }

  public setThrusterLevel(speedRatio: number): void {
    if (!this.ctx || !this.thrusterGain || !this.thrusterFilter || !this.thrusterOsc) return;
    const clamped = Math.max(0, Math.min(1.5, speedRatio));
    const now = this.ctx.currentTime;
    const targetGain = clamped < 0.05 ? 0.0001 : Math.min(0.045, 0.01 + clamped * 0.024);
    this.thrusterGain.gain.setTargetAtTime(targetGain, now, 0.07);
    this.thrusterOsc.frequency.setTargetAtTime(46 + clamped * 34, now, 0.08);
    this.thrusterFilter.frequency.setTargetAtTime(110 + clamped * 190, now, 0.08);
  }

  private duckMusic(amount = 0.72, releaseSec = 0.15, atTime?: number): void {
    if (!this.ctx || !this.musicDuckGain) return;
    const t = atTime ?? this.ctx.currentTime;
    this.musicDuckGain.gain.cancelScheduledValues(t);
    this.musicDuckGain.gain.setValueAtTime(Math.max(0.45, Math.min(0.95, amount)), t);
    this.musicDuckGain.gain.linearRampToValueAtTime(1.0, t + releaseSec);
  }

  // Sample-accurate Web Audio lookahead scheduler
  private startLookaheadScheduler(): void {
    if (this.schedulerTimer !== null || !this.ctx) return;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.schedulerTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const stepDur =
        this.mood === 'boss'
          ? this.bossPhase === 3
            ? 0.102
            : this.bossPhase === 2
              ? 0.112
              : 0.12
          : this.mood === 'minigame'
            ? 0.124
            : 0.132;
      if (this.nextNoteTime < this.ctx.currentTime - 0.3) {
        this.nextNoteTime = this.ctx.currentTime + 0.04;
      }
      while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
        this.scheduleMusicStep(this.step++, this.nextNoteTime);
        this.nextNoteTime += stepDur;
      }
    }, 35);
  }

  // Exact 7-degree modal scales (degree 0..6, octave-extensible via getScaleNote!)
  private getBiomeScale(): number[] {
    switch (this.biome) {
      case 'ice_ring':
        // E Dorian: E2 F#2 G2 A2 B2 C#3 D3
        return [82.41, 92.5, 98.0, 110.0, 123.47, 138.59, 146.83];
      case 'crucible':
        // C# Phrygian: C#2 D2 E2 F#2 G#2 A2 B2
        return [69.3, 73.42, 82.41, 92.5, 103.83, 110.0, 123.47];
      case 'vesper_core':
        // D Harmonic Minor: D2 E2 F2 G2 A2 Bb2 C#3
        return [73.42, 82.41, 87.31, 98.0, 110.0, 116.54, 138.59];
      case 'abyssal':
        // F# Aeolian: F#2 G#2 A2 B2 C#3 D3 E3
        return [92.5, 103.83, 110.0, 123.47, 138.59, 146.83, 164.81];
      default:
        // D Natural Minor: D2 E2 F2 G2 A2 Bb2 C3
        return [73.42, 82.41, 87.31, 98.0, 110.0, 116.54, 130.81];
    }
  }

  // Returns an exact diatonic pitch at any scale degree (handles negative/high octaves cleanly — ZERO clashes!)
  public getScaleNote(degree: number, octaveShift = 0): number {
    const scale = this.getBiomeScale();
    const len = scale.length;
    const oct = Math.floor(degree / len) + octaveShift;
    const idx = ((degree % len) + len) % len;
    return scale[idx] * Math.pow(2, oct);
  }

  private scheduleMusicStep(s: number, t: number): void {
    if (!this.ctx || !this.musicGain || this.mood === 'silent') return;

    if (this.mood === 'hangar' || this.mood === 'title') {
      // Distinct harmonic palettes: heroic open 5ths/9ths on Title vs cozy warm Dorian workshop pads in Bay 04!
      const isTitle = this.mood === 'title';
      if (s % 16 === 0) {
        const progression = isTitle ? [0, 3, 5, 4] : [0, 5, 3, 4];
        const rootDeg = progression[Math.floor(s / 16) % progression.length];
        const chordNotes = isTitle
          ? [this.getScaleNote(rootDeg, 0), this.getScaleNote(rootDeg + 4, 1), this.getScaleNote(rootDeg + 7, 1), this.getScaleNote(rootDeg + 9, 1)]
          : [this.getScaleNote(rootDeg, 1), this.getScaleNote(rootDeg + 2, 1), this.getScaleNote(rootDeg + 4, 1), this.getScaleNote(rootDeg + 6, 1)];
        for (const freq of chordNotes) {
          for (const detune of [-5, 5]) {
            const osc = this.ctx.createOscillator();
            osc.type = isTitle ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(freq, t);
            osc.detune.setValueAtTime(detune, t);
            const f = this.ctx.createBiquadFilter();
            f.type = 'lowpass';
            f.frequency.setValueAtTime(340, t);
            f.frequency.linearRampToValueAtTime(isTitle ? 1020 : 820, t + 0.95);
            f.frequency.linearRampToValueAtTime(280, t + 2.05);
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0008, t);
            g.gain.linearRampToValueAtTime(isTitle ? 0.036 : 0.03, t + 0.48);
            g.gain.exponentialRampToValueAtTime(0.0008, t + 2.08);
            osc.connect(f);
            f.connect(g);
            g.connect(this.musicGain);
            osc.onended = () => {
              osc.disconnect();
              f.disconnect();
              g.disconnect();
            };
            osc.start(t);
            osc.stop(t + 2.12);
          }
        }
      }
      // Gentle arpeggiated starlight bells (ascending heroic motif on Title, cozy plucked pulse in Hangar)
      if (isTitle ? s % 8 === 0 || s % 16 === 6 || s % 16 === 12 : s % 8 === 2 || s % 16 === 10 || s % 16 === 14) {
        const motif = isTitle ? [0, 4, 6, 7, 4, 2, 5, 4] : [0, 2, 4, 6, 4, 2, 3, 4];
        const deg = motif[Math.floor(s / 4) % motif.length];
        this.playSynthAt(this.getScaleNote(deg, 2), isTitle ? 'triangle' : 'sine', 0.038, 0.52, isTitle ? 1900 : 1450, t);
      }
      return;
    }

    if (this.mood === 'victory') {
      if (s % 4 === 0) {
        // Uplifting D Major heroic fanfare arp
        const arp = [293.66, 369.99, 440.0, 587.33, 659.25, 587.33, 440.0, 369.99];
        this.playSynthAt(arp[Math.floor(s / 4) % arp.length], 'triangle', 0.075, 0.46, 2600, t);
      }
      if (s % 16 === 0) {
        for (const f of [146.83, 220.0, 293.66, 369.99]) {
          this.playSynthAt(f, 'sine', 0.035, 1.8, 1200, t);
        }
      }
      return;
    }

    if (this.mood === 'minigame') {
      const pattern = [0, 2, 4, 2, 5, 4, 2, 6];
      const deg = pattern[s % pattern.length];
      if (s % 2 === 0) {
        this.playSynthAt(this.getScaleNote(deg, s % 16 >= 8 ? 2 : 1), 'square', 0.036, 0.13, 1050, t);
      }
      if (s % 4 === 0) {
        this.playKickAt(0.14, t);
      }
      if (s % 4 === 2) {
        this.playNoiseAt(0.025, 0.03, 6800, 'highpass', t, this.musicGain);
      }
      return;
    }

    const isBoss = this.mood === 'boss';
    const bp = isBoss ? this.bossPhase : 1;
    const bassSeq = isBoss
      ? bp === 3
        ? [0, 0, 1, 0, 4, 3, 2, 1]
        : [0, 0, 5, 0, 3, 3, 4, 1]
      : [0, 0, 3, 0, 2, 2, 4, 3];
    const bassDeg = bassSeq[Math.floor(s / 2) % bassSeq.length];
    const bassNote = this.getScaleNote(bassDeg, 0);

    // Driving synth bass
    if (s % 2 === 0 || (isBoss && bp >= 2 && s % 2 === 1)) {
      const cutoff = 320 + this.intensity * 1300 + (isBoss ? 360 + bp * 240 : 0);
      const oct = isBoss && bp === 3 && s % 2 === 1 ? 2 : 1;
      this.playSynthAt(bassNote * oct, 'sawtooth', 0.08 + this.intensity * 0.038, 0.125, cutoff, t);
    }

    // Kick drum with subtle sidechain ducking
    if (s % 4 === 0 || (isBoss && bp >= 2 && s % 16 === 14) || (isBoss && bp === 3 && s % 8 === 6)) {
      this.playKickAt(0.24 + this.intensity * 0.09, t);
      this.duckMusic(0.76, 0.11, t);
    }

    // Snare / Industrial Clap
    if ((this.intensity > 0.3 || isBoss) && s % 8 === 4) {
      this.playNoiseAt(0.11, 0.11, 1850, 'bandpass', t, this.musicGain);
    }

    // Crisp hi-hats (16th-note pulse on boss phase 2/3)
    if ((this.intensity > 0.25 && s % 2 === 1) || (isBoss && bp >= 2)) {
      this.playNoiseAt(s % 2 === 1 ? 0.032 : 0.018, 0.032, 7600, 'highpass', t, this.musicGain);
    }

    // Expressive diatonic combat / boss lead (distinct signature motifs for Hearth-09 vs Archon-IX!)
    if ((this.intensity > 0.52 || isBoss) && (s % 4 === 2 || (isBoss && bp >= 2 && s % 4 === 3) || (isBoss && bp === 3 && s % 2 === 0))) {
      const leadMotif = isBoss
        ? this.bossTheme === 'archon'
          ? [0, 4, 5, 6, 7, 6, 4, 2] // Soaring D Harmonic Minor royal anthem
          : [0, 1, 0, 3, 1, 0, 4, 1] // Heavy industrial Phrygian furnace riff
        : [0, 4, 2, 5, 3, 4, 6, 4];
      const lDeg = leadMotif[(s + (isBoss ? bp : 0)) % leadMotif.length];
      const leadFreq = this.getScaleNote(lDeg, 2);
      this.playSynthAt(leadFreq, isBoss && bp === 3 ? 'sawtooth' : 'triangle', 0.052, 0.16, 2900, t);
      if (isBoss && bp >= 2) {
        this.playSynthAt(this.getScaleNote(lDeg + 4, 2), 'triangle', 0.028, 0.15, 2400, t);
      }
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
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      g.disconnect();
    };
    osc.start(t);
    osc.stop(t + dur + 0.015);
  }

  private playKickAt(vol: number, t: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(138, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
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
    src.onended = () => {
      src.disconnect();
      f.disconnect();
      g.disconnect();
    };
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

  public playWeapon(kind: WeaponKind, sweetSpot = false, pan = 0, shipId = 'p1', distAtten = 1): void {
    if (!this.ctx || !this.sfxGain) return;
    if (kind === 'solaris_beam') return; // Handled by continuous gated laser resonance!
    const now = performance.now();
    const last = this.lastShotByShip.get(shipId) ?? 0;
    if (now - last < 32) return;
    if (!this.claimVoice(0.18)) return;
    this.lastShotByShip.set(shipId, now);

    const att = Math.max(0.18, Math.min(1, distAtten));
    const t = this.ctx.currentTime;
    const pitchBoost = sweetSpot ? 1.18 : 1.0;
    const jitter = 0.94 + Math.random() * 0.12;

    if (kind === 'rust_autocannon' || kind === 'rotary_gatling') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime((kind === 'rotary_gatling' ? 245 : 185) * jitter * pitchBoost, t);
      osc.frequency.exponentialRampToValueAtTime(50, t + 0.085);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24 * att, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g);
      this.routePanned(g, this.sfxGain, pan);
      osc.start(t);
      osc.stop(t + 0.095);
      this.playNoiseAt(0.18 * att, 0.055, 1650 * pitchBoost, 'bandpass', t, this.sfxGain, pan);
      return;
    }

    if (kind === 'plasma_repeater') {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620 * jitter * pitchBoost, t);
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.14);
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(3400, t);
      f.frequency.exponentialRampToValueAtTime(380, t + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22 * att, t);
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
      g.gain.setValueAtTime(0.2 * att, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      this.routePanned(g, this.sfxGain, pan);
      osc.start(t);
      osc.stop(t + 0.15);
      this.playNoiseAt(0.14 * att, 0.08, 4200, 'highpass', t, this.sfxGain, pan);
      return;
    }

    if (kind === 'rail_lance') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1580 * pitchBoost, t);
      osc.frequency.exponentialRampToValueAtTime(58, t + 0.29);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.36 * att, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(g);
      this.routePanned(g, this.sfxGain, pan);
      if (this.reverbNode) g.connect(this.reverbNode);
      osc.start(t);
      osc.stop(t + 0.31);
      this.playNoiseAt(0.28 * att, 0.18, 2200, 'bandpass', t, this.sfxGain, pan);
      return;
    }

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.11);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.28);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26 * att, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(g);
    this.routePanned(g, this.sfxGain, pan);
    osc.start(t);
    osc.stop(t + 0.31);
  }

  public playHit(shielded = false, crit = false, pan = 0, distAtten = 1): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = performance.now();
    if (now - this.lastHitSfx < 26) return;
    if (!this.claimVoice(0.09)) return;
    this.lastHitSfx = now;

    const att = Math.max(0.25, Math.min(1, distAtten));
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = shielded ? 'sine' : 'triangle';
    const base = crit ? 1360 : shielded ? 780 : 420;
    osc.frequency.setValueAtTime(base * (0.94 + Math.random() * 0.12), t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.45, t + 0.07);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime((crit ? 0.24 : 0.15) * att, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(g);
    this.routePanned(g, this.sfxGain, pan);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public playShieldBreak(pan = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    for (const [idx, freq] of [1480, 1120, 740, 390].entries()) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const st = t + idx * 0.028;
      osc.frequency.setValueAtTime(freq, st);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.35, st + 0.16);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.17);
      osc.connect(g);
      this.routePanned(g, this.sfxGain, pan);
      if (this.reverbNode) g.connect(this.reverbNode);
      osc.start(st);
      osc.stop(st + 0.18);
    }
    this.playNoiseAt(0.22, 0.22, 3600, 'highpass', t, this.sfxGain, pan);
  }

  public playExplosion(scale = 1, pan = 0, distAtten = 1): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const att = Math.max(0.2, Math.min(1, distAtten));
    const t = this.ctx.currentTime;
    const dur = Math.min(1.2, 0.36 + scale * 0.32);

    if (scale >= 1.1) this.duckMusic(0.62, 0.28, t);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1150 * Math.min(1.5, scale), t);
    f.frequency.exponentialRampToValueAtTime(52, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.6, 0.32 * scale) * att, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    this.routePanned(g, this.sfxGain, pan);
    if (this.reverbNode && scale >= 1.1) g.connect(this.reverbNode);
    src.start(t, 0, dur);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, t);
    sub.frequency.exponentialRampToValueAtTime(26, t + dur * 0.72);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(Math.min(0.65, 0.38 * scale) * att, t);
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
    this.duckMusic(0.55, 0.5, t);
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
    if (this.reverbNode) g.connect(this.reverbNode);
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
      g.gain.setValueAtTime(0.17, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.delayNode) g.connect(this.delayNode);
      if (this.reverbNode) g.connect(this.reverbNode);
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
    if (this.reverbNode) g.connect(this.reverbNode);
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

  public playVoiceBlip(speakerId: string): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = performance.now();
    if (now - this.lastVoiceBlip < 48) return;
    this.lastVoiceBlip = now;
    const t = this.ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    const profiles: Record<string, { freq: number; type: OscillatorType; dur: number; vol: number }> = {
      sera: { freq: 245, type: 'triangle', dur: 0.045, vol: 0.075 },
      orin: { freq: 335, type: 'sawtooth', dur: 0.04, vol: 0.055 },
      maren: { freq: 470, type: 'sine', dur: 0.038, vol: 0.065 },
      pippin: { freq: 940, type: 'sine', dur: 0.05, vol: 0.085 },
      lyra: { freq: 540, type: 'triangle', dur: 0.045, vol: 0.07 },
      archon: { freq: 122, type: 'sawtooth', dur: 0.07, vol: 0.08 },
    };
    const p = profiles[speakerId] ?? profiles.sera;
    const osc = this.ctx.createOscillator();
    osc.type = p.type;
    osc.frequency.setValueAtTime(p.freq * jitter, t);
    if (speakerId === 'pippin') osc.frequency.exponentialRampToValueAtTime(p.freq * jitter * 1.25, t + p.dur);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(speakerId === 'archon' ? 420 : 1800, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(p.vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + p.dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + p.dur + 0.01);
  }

  public playIceTick(urgent = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(urgent ? 1240 : 880, t);
    osc.frequency.exponentialRampToValueAtTime(urgent ? 640 : 480, t + 0.055);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(urgent ? 0.11 : 0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.065);
  }

  public playWeldSpark(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    this.playNoiseAt(0.16, 0.14, 4800, 'highpass', t, this.sfxGain);
    this.playUiClick(920);
  }

  public playCountdownBeep(final = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = final ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(final ? 880 : 440, t);
    if (final) osc.frequency.exponentialRampToValueAtTime(1320, t + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(final ? 0.2 : 0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (final ? 0.28 : 0.14));
    osc.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbNode && final) g.connect(this.reverbNode);
    osc.start(t);
    osc.stop(t + (final ? 0.3 : 0.15));
  }

  public playUiHover(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.035, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.028);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.03);
  }

  public playUiError(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    for (const [idx, freq] of [260, 195].entries()) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      const st = t + idx * 0.07;
      osc.frequency.setValueAtTime(freq, st);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.065);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(st);
      osc.stop(st + 0.07);
    }
  }

  public playClaimFanfare(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    for (const [idx, freq] of [523.25, 659.25, 783.99, 1046.5].entries()) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const st = t + idx * 0.075;
      osc.frequency.setValueAtTime(freq, st);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.13, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.24);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbNode) g.connect(this.reverbNode);
      osc.start(st);
      osc.stop(st + 0.26);
    }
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
