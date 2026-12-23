import type { GameSettings, WeaponKind } from '../types';

export type MusicMood = 'silent' | 'title' | 'hangar' | 'combat' | 'boss' | 'minigame' | 'victory';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private mood: MusicMood = 'silent';
  private step = 0;
  private timer: number | null = null;
  private intensity = 0.4;
  private settings: GameSettings;
  private lastShotSfx = 0;
  private lastHitSfx = 0;

  constructor(settings: GameSettings) {
    this.settings = settings;
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          this.ctx.suspend().catch(() => {});
        } else {
          this.ctx.resume().catch(() => {});
        }
      });
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(24, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(10, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.22, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      this.sfxGain.connect(this.compressor);
      this.musicGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Pre-generate 1.2s white noise buffer once (zero GC during explosions!)
      const len = Math.floor(this.ctx.sampleRate * 1.2);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      this.applySettings(this.settings);
      this.startSequencer();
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

  public setMood(mood: MusicMood, intensity = 0.5): void {
    this.mood = mood;
    this.intensity = Math.max(0, Math.min(1, intensity));
  }

  public setCombatIntensity(intensity: number): void {
    this.intensity = Math.max(0, Math.min(1, intensity));
  }

  private startSequencer(): void {
    if (this.timer !== null) return;
    this.timer = window.setInterval(() => this.musicTick(), 132); // ~114 BPM 16th-note groove
  }

  private musicTick(): void {
    if (!this.ctx || !this.musicGain || this.ctx.state !== 'running' || this.mood === 'silent') return;
    const t = this.ctx.currentTime;
    const s = this.step++;

    // D minor / Dorian dark-space scale
    const dMinor = [73.42, 87.31, 98.0, 110.0, 130.81, 146.83, 164.81, 196.0, 220.0];

    if (this.mood === 'hangar' || this.mood === 'title') {
      // Warm, atmospheric drifting synth chords + sparse arpeggio (subtle & beautiful contrast!)
      if (s % 16 === 0) {
        const chordIdx = Math.floor(s / 16) % 4;
        const roots = [73.42, 65.41, 87.31, 82.41];
        const root = roots[chordIdx];
        for (const mult of [1, 1.5, 2.378]) {
          const osc = this.ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(root * mult, t);
          const f = this.ctx.createBiquadFilter();
          f.type = 'lowpass';
          f.frequency.setValueAtTime(420, t);
          f.frequency.linearRampToValueAtTime(860, t + 1.1);
          f.frequency.linearRampToValueAtTime(340, t + 2.0);
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.08, t + 0.45);
          g.gain.exponentialRampToValueAtTime(0.001, t + 2.05);
          osc.connect(f);
          f.connect(g);
          g.connect(this.musicGain);
          osc.start(t);
          osc.stop(t + 2.1);
        }
      }
      if (s % 4 === 2 && (s % 8 === 2 || s % 16 === 10)) {
        const note = dMinor[(s * 3) % dMinor.length] * 2;
        this.playSynthNote(note, 'sine', 0.045, 0.38, 1200);
      }
      return;
    }

    if (this.mood === 'victory') {
      if (s % 4 === 0) {
        const arp = [293.66, 369.99, 440.0, 587.33, 659.25, 587.33, 440.0, 369.99];
        this.playSynthNote(arp[Math.floor(s / 4) % arp.length], 'triangle', 0.09, 0.42, 2200);
      }
      return;
    }

    if (this.mood === 'minigame') {
      const pattern = [0, 3, 5, 3, 2, 5, 7, 5];
      const f = dMinor[pattern[s % pattern.length]] * (s % 16 >= 8 ? 2 : 1.5);
      if (s % 2 === 0) this.playSynthNote(f, 'square', 0.045, 0.14, 950);
      if (s % 4 === 0) this.playKick(0.14);
      return;
    }

    // Combat / Boss adaptive cyber-orchestral pulse!
    const isBoss = this.mood === 'boss';
    const bassSeq = isBoss ? [0, 0, 1, 0, 3, 0, 2, 1] : [0, 0, 3, 0, 2, 2, 4, 3];
    const bassNote = dMinor[bassSeq[Math.floor(s / 2) % bassSeq.length]];

    // Driving 16th/8th bass
    if (s % 2 === 0 || (isBoss && s % 2 === 1)) {
      const cutoff = 320 + this.intensity * 1350 + (isBoss ? 500 : 0);
      this.playSynthNote(bassNote, isBoss ? 'sawtooth' : 'sawtooth', 0.09 + this.intensity * 0.04, 0.14, cutoff);
    }

    // Kick drum
    if (s % 4 === 0 || (isBoss && s % 16 === 14)) {
      this.playKick(0.24 + this.intensity * 0.1);
    }

    // Snare / clap on 4 and 12
    if ((this.intensity > 0.3 || isBoss) && (s % 8 === 4)) {
      this.playNoiseHit(0.11, 0.11, 1800, 'bandpass');
    }

    // Hi-hat groove
    if (this.intensity > 0.25 && s % 2 === 1) {
      this.playNoiseHit(0.035, 0.035, 7500, 'highpass');
    }

    // High lead arp at high intensity / boss
    if ((this.intensity > 0.55 || isBoss) && (s % 4 === 2 || (isBoss && s % 4 === 3))) {
      const lead = dMinor[(s * 5 + (isBoss ? 2 : 0)) % dMinor.length] * 4;
      this.playSynthNote(lead, 'triangle', 0.06, 0.16, 2800);
    }
  }

  private playSynthNote(freq: number, type: OscillatorType, vol: number, dur: number, cutoff: number): void {
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime;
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

  private playKick(vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime;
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

  private playNoiseHit(vol: number, dur: number, freq: number, type: BiquadFilterType, dest?: AudioNode): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const target = dest ?? this.musicGain;
    if (!target) return;
    const t = this.ctx.currentTime;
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
    g.connect(target);
    src.start(t, Math.random() * 0.4, dur);
  }

  // === COMBAT & UI SFX ===

  public playWeapon(kind: WeaponKind, sweetSpot = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = performance.now();
    if (now - this.lastShotSfx < 34) return;
    this.lastShotSfx = now;

    const t = this.ctx.currentTime;
    const pitchBoost = sweetSpot ? 1.18 : 1.0;
    const jitter = 0.94 + Math.random() * 0.12;

    if (kind === 'rust_autocannon' || kind === 'rotary_gatling') {
      // Crunchy ballistic thump + metallic transient
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime((kind === 'rotary_gatling' ? 240 : 185) * jitter * pitchBoost, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.085);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.095);
      this.playNoiseHit(0.18, 0.055, 1600 * pitchBoost, 'bandpass', this.sfxGain);
      return;
    }

    if (kind === 'plasma_repeater' || kind === 'solaris_beam') {
      const osc = this.ctx.createOscillator();
      osc.type = kind === 'solaris_beam' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime((kind === 'solaris_beam' ? 980 : 620) * jitter * pitchBoost, t);
      osc.frequency.exponentialRampToValueAtTime(kind === 'solaris_beam' ? 190 : 140, t + 0.15);
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(3400, t);
      f.frequency.exponentialRampToValueAtTime(360, t + 0.15);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(kind === 'solaris_beam' ? 0.3 : 0.23, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(f);
      f.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.17);
      return;
    }

    if (kind === 'arc_flak' || kind === 'emp_torpedo') {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1120 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(210, t + 0.13);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.15);
      this.playNoiseHit(0.14, 0.08, 4200, 'highpass', this.sfxGain);
      return;
    }

    if (kind === 'rail_lance') {
      // Heavy hypersonic crack + sub drop!
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1480 * pitchBoost, t);
      osc.frequency.exponentialRampToValueAtTime(64, t + 0.28);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.36, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.29);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.3);
      this.playNoiseHit(0.28, 0.18, 2200, 'bandpass', this.sfxGain);
      return;
    }

    // Singularity / Prism / Secondary
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.11);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.28);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.31);
  }

  public playHit(shielded = false, crit = false): void {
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
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public playExplosion(scale = 1): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const dur = Math.min(1.15, 0.35 + scale * 0.32);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1100 * Math.min(1.5, scale), t);
    f.frequency.exponentialRampToValueAtTime(55, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.6, 0.32 * scale), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(t, 0, dur);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + dur * 0.7);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(Math.min(0.65, 0.38 * scale), t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.72);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + dur * 0.75);
  }

  public playParry(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    // Resonant metallic bell chime + plasma whoosh!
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
      osc.start(t);
      osc.stop(t + 0.3);
    }
  }

  public playComboDetonate(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    this.playExplosion(1.15);
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(1040, t + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playBoost(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    this.playNoiseHit(0.22, 0.18, 920, 'bandpass', this.sfxGain);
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
    this.playNoiseHit(0.28, 0.26, perfect ? 2800 : 1200, 'bandpass', this.sfxGain);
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
