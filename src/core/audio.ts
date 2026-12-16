import type { SettingsData } from '../config';

export type MusicMood = 'hearth' | 'explore' | 'combat' | 'boss' | 'cards' | 'victory';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private settings: SettingsData;
  private mood: MusicMood = 'hearth';
  private stepIndex = 0;
  private musicTimer = 0;
  private unlocked = false;

  constructor(settings: SettingsData) {
    this.settings = settings;
  }

  updateSettings(settings: SettingsData): void {
    this.settings = settings;
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(settings.masterVolume, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(settings.sfxVolume, now, 0.05);
    this.musicGain.gain.setTargetAtTime(settings.musicVolume, now, 0.05);
  }

  unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.masterGain.gain.value = this.settings.masterVolume;
      this.sfxGain.gain.value = this.settings.sfxVolume;
      this.musicGain.gain.value = this.settings.musicVolume;
      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Pre-generate 1s white noise buffer for tactile Foley
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, len);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.unlocked = true;
    } catch {
      // Headless or audio-restricted environments gracefully degrade
    }
  }

  setMood(mood: MusicMood): void {
    if (this.mood !== mood) {
      this.mood = mood;
    }
  }

  // Called once per sim tick (60Hz) to drive adaptive procedural music
  tickMusic(dt: number): void {
    if (!this.ctx || !this.musicGain || this.ctx.state !== 'running' || this.settings.musicVolume <= 0.01) return;
    const tempo =
      this.mood === 'boss'
        ? 0.165
        : this.mood === 'combat'
          ? 0.21
          : this.mood === 'cards'
            ? 0.28
            : this.mood === 'victory'
              ? 0.3
              : this.mood === 'hearth'
                ? 0.38
                : 0.44;
    this.musicTimer += dt;
    if (this.musicTimer < tempo) return;
    this.musicTimer -= tempo;

    // D Dorian / Autumnal Hearth scales (Hz)
    const hearthNotes = [146.83, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 329.63];
    const exploreNotes = [146.83, 174.61, 220.0, 261.63, 293.66, 220.0, 196.0, 174.61];
    const combatNotes = [110.0, 110.0, 130.81, 146.83, 164.81, 146.83, 130.81, 98.0];
    const bossNotes = [98.0, 110.0, 116.54, 146.83, 98.0, 164.81, 146.83, 116.54];
    const cardsNotes = [220.0, 261.63, 329.63, 392.0, 329.63, 293.66, 261.63, 246.94];
    const victoryNotes = [293.66, 369.99, 440.0, 587.33, 440.0, 369.99, 440.0, 587.33];

    const pool =
      this.mood === 'boss'
        ? bossNotes
        : this.mood === 'combat'
          ? combatNotes
          : this.mood === 'cards'
            ? cardsNotes
            : this.mood === 'victory'
              ? victoryNotes
              : this.mood === 'hearth'
                ? hearthNotes
                : exploreNotes;

    const idx = this.stepIndex % pool.length;
    const freq = pool[idx];
    const now = this.ctx.currentTime;

    // Plucked acoustic lute/harp voice
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const filt = this.ctx.createBiquadFilter();
    osc.type = this.mood === 'boss' || this.mood === 'combat' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(this.mood === 'hearth' ? 900 : this.mood === 'boss' ? 1400 : 1100, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(this.mood === 'boss' ? 0.14 : 0.1, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0008, now + tempo * 1.9);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + tempo * 2.0);

    // Warm bass drone every 4 steps
    if (this.stepIndex % 4 === 0) {
      const bass = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(freq * 0.5, now);
      bg.gain.setValueAtTime(0.001, now);
      bg.gain.linearRampToValueAtTime(0.14, now + 0.04);
      bg.gain.exponentialRampToValueAtTime(0.001, now + tempo * 3.8);
      bass.connect(bg);
      bg.connect(this.musicGain);
      bass.start(now);
      bass.stop(now + tempo * 4.0);
    }

    // Driving frame-drum pulse in combat/boss
    if ((this.mood === 'combat' || this.mood === 'boss') && this.stepIndex % 2 === 0) {
      this.playDrumPulse(now, this.stepIndex % 4 === 0 ? 78 : 56);
    }

    this.stepIndex++;
  }

  private playDrumPulse(now: number, freq: number): void {
    if (!this.ctx || !this.musicGain) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq * 1.6, now);
    o.frequency.exponentialRampToValueAtTime(freq * 0.55, now + 0.11);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    o.connect(g);
    g.connect(this.musicGain);
    o.start(now);
    o.stop(now + 0.13);
  }

  private playNoise(dur: number, filterFreq: number, type: BiquadFilterType, vol: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.setValueAtTime(filterFreq, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + dur);
  }

  private playTone(
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, now);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + dur + 0.01);
  }

  // ---- Tactile Game Feel SFX ----
  playSwing(pitch = 1): void {
    this.playNoise(0.11, 1400 * pitch, 'bandpass', 0.22);
    this.playTone(320 * pitch, 110 * pitch, 0.09, 'triangle', 0.14);
  }

  playHit(heavy = false): void {
    this.playTone(heavy ? 120 : 180, 42, heavy ? 0.16 : 0.1, 'sawtooth', heavy ? 0.34 : 0.22);
    this.playNoise(heavy ? 0.12 : 0.07, heavy ? 900 : 1600, 'lowpass', heavy ? 0.3 : 0.2);
  }

  playParry(): void {
    // Crisp resonant steel bell clang!
    this.playTone(1180, 920, 0.32, 'triangle', 0.34);
    this.playTone(1760, 1480, 0.25, 'sine', 0.26);
    this.playTone(587, 440, 0.2, 'square', 0.12);
    this.playNoise(0.06, 3200, 'highpass', 0.22);
  }

  playDash(): void {
    this.playNoise(0.12, 850, 'bandpass', 0.18);
    this.playTone(260, 520, 0.09, 'sine', 0.1);
  }

  playElement(el: 'fire' | 'lightning' | 'frost' | 'water' | 'explosion'): void {
    if (el === 'explosion' || el === 'fire') {
      this.playTone(110, 32, 0.34, 'sawtooth', 0.35);
      this.playNoise(0.32, 650, 'lowpass', 0.38);
    } else if (el === 'lightning') {
      this.playNoise(0.16, 2600, 'bandpass', 0.28);
      this.playTone(980, 240, 0.14, 'sawtooth', 0.22);
    } else if (el === 'frost') {
      this.playTone(1400, 2100, 0.18, 'sine', 0.2);
      this.playTone(880, 1760, 0.22, 'triangle', 0.16, 0.03);
    } else {
      this.playNoise(0.14, 1200, 'bandpass', 0.15);
    }
  }

  playStep(surface: 'grass' | 'stone' | 'water'): void {
    const freq = surface === 'water' ? 950 : surface === 'stone' ? 1900 : 620;
    this.playNoise(0.045, freq + Math.random() * 200, 'bandpass', surface === 'water' ? 0.1 : 0.055);
  }

  playPetHappy(): void {
    this.playTone(520, 780, 0.12, 'sine', 0.22);
    this.playTone(780, 1040, 0.14, 'triangle', 0.2, 0.09);
  }

  playUiClick(): void {
    this.playTone(620, 480, 0.045, 'triangle', 0.12);
  }

  playCardFlip(): void {
    this.playNoise(0.05, 2200, 'highpass', 0.12);
    this.playTone(440, 660, 0.07, 'triangle', 0.14);
  }

  playQuestChime(): void {
    const notes = [293.66, 369.99, 440, 587.33];
    notes.forEach((f, i) => this.playTone(f, f * 1.01, 0.38, 'triangle', 0.22, i * 0.1));
  }

  playHurt(): void {
    this.playTone(170, 68, 0.18, 'sawtooth', 0.28);
    this.playNoise(0.1, 700, 'lowpass', 0.22);
  }
}
