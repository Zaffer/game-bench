import type { SettingsData } from '../config';

export type MusicMood = 'hearth' | 'explore' | 'mill' | 'thornwatch' | 'barrow' | 'kiln' | 'combat' | 'boss' | 'boss_p2' | 'cards' | 'victory';
export type AmbientZone = 'hearth' | 'woods' | 'rain' | 'kiln' | 'gust';

// Multi-bar D Dorian / A Aeolian harmonic chord progressions (Hz)
const PROGRESSIONS: Record<MusicMood, number[][]> = {
  hearth: [
    [146.83, 220.0, 261.63, 293.66, 329.63, 440.0], // Dm9
    [130.81, 196.0, 261.63, 329.63, 392.0, 523.25], // Cmaj7
    [116.54, 174.61, 220.0, 293.66, 349.23, 440.0], // Bbmaj7
    [110.0, 164.81, 220.0, 261.63, 329.63, 392.0], // Am7
  ],
  explore: [
    [146.83, 220.0, 293.66, 349.23, 440.0, 523.25], // Dm (Birchwoods)
    [164.81, 246.94, 293.66, 392.0, 493.88, 587.33], // Em7
    [174.61, 220.0, 261.63, 349.23, 440.0, 523.25], // Fmaj7
    [130.81, 196.0, 261.63, 329.63, 392.0, 440.0], // C6
  ],
  mill: [
    [130.81, 196.0, 233.08, 293.66, 392.0, 466.16], // Cm9 (Misty Flooded Mill)
    [116.54, 174.61, 233.08, 293.66, 349.23, 466.16], // Bbmaj7
    [103.83, 155.56, 207.65, 261.63, 311.13, 392.0], // Abmaj7
    [98.0, 146.83, 196.0, 233.08, 293.66, 392.0], // Gm7
  ],
  thornwatch: [
    [110.0, 164.81, 220.0, 261.63, 329.63, 440.0], // Am (Martial Highland Keep)
    [146.83, 220.0, 293.66, 349.23, 440.0, 587.33], // Dm
    [130.81, 196.0, 261.63, 329.63, 392.0, 523.25], // C
    [123.47, 185.0, 246.94, 329.63, 369.99, 493.88], // E/B
  ],
  barrow: [
    [123.47, 185.0, 246.94, 293.66, 369.99, 493.88], // Bm (Spectral Whispering Barrow)
    [110.0, 164.81, 220.0, 277.18, 329.63, 440.0], // A
    [98.0, 146.83, 196.0, 246.94, 293.66, 440.0], // Gmaj9
    [138.59, 185.0, 246.94, 277.18, 369.99, 493.88], // F#m7
  ],
  kiln: [
    [82.41, 123.47, 164.81, 196.0, 246.94, 329.63], // Em (Volcanic Sunken Kiln)
    [87.31, 130.81, 174.61, 220.0, 261.63, 349.23], // F Phrygian tension!
    [98.0, 146.83, 196.0, 246.94, 293.66, 392.0], // G
    [110.0, 164.81, 196.0, 246.94, 311.13, 392.0], // B7alt
  ],
  combat: [
    [110.0, 164.81, 220.0, 261.63, 329.63, 392.0], // Am
    [130.81, 196.0, 261.63, 293.66, 392.0, 440.0], // Csus2
    [146.83, 220.0, 293.66, 329.63, 349.23, 440.0], // Dm
    [98.0, 146.83, 196.0, 246.94, 293.66, 392.0], // G
  ],
  boss: [
    [98.0, 146.83, 196.0, 233.08, 293.66, 392.0], // Gm
    [103.83, 155.56, 207.65, 246.94, 311.13, 415.3], // Abmaj7
    [116.54, 174.61, 233.08, 293.66, 349.23, 466.16], // Bb
    [110.0, 146.83, 185.0, 220.0, 293.66, 369.99], // D/A
  ],
  boss_p2: [
    [110.0, 164.81, 220.0, 261.63, 329.63, 440.0], // Escalated Am!
    [116.54, 174.61, 233.08, 293.66, 349.23, 466.16], // Bb Phrygian drive!
    [130.81, 196.0, 261.63, 311.13, 392.0, 523.25], // Cm tension!
    [123.47, 185.0, 246.94, 329.63, 392.0, 493.88], // E7 climax!
  ],
  cards: [
    [196.0, 246.94, 293.66, 392.0, 493.88, 587.33], // G
    [146.83, 220.0, 293.66, 369.99, 440.0, 587.33], // D
    [164.81, 246.94, 329.63, 392.0, 493.88, 659.25], // Em
    [130.81, 196.0, 261.63, 329.63, 392.0, 523.25], // C
  ],
  victory: [
    [146.83, 220.0, 293.66, 369.99, 440.0, 587.33], // Dmaj
    [196.0, 246.94, 293.66, 392.0, 493.88, 587.33], // Gmaj
    [220.0, 277.18, 329.63, 440.0, 554.37, 659.25], // Amaj
    [146.83, 220.0, 293.66, 369.99, 440.0, 587.33], // Dmaj
  ],
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private reverbSend: DelayNode | null = null;
  private musicReverb: ConvolverNode | null = null;
  private sfxReverb: ConvolverNode | null = null;
  private sfxReverbSend: GainNode | null = null;
  private ambBedGain: GainNode | null = null;
  private ambBedFilter: BiquadFilterNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private pluckCache = new Map<number, AudioBuffer>();
  private settings: SettingsData;
  private mood: MusicMood = 'hearth';
  private pendingMood: MusicMood | null = null;
  private siegeIntensity = 0;
  private ambientZone: AmbientZone = 'hearth';
  private stepIndex = 0;
  private barIndex = 0;
  private nextNoteTime = 0;
  private ambientTimer = 0;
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
      const AC =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) this.ctx.suspend().catch(() => {});
        else if (this.unlocked) this.ctx.resume().catch(() => {});
      });
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.masterGain.gain.value = this.settings.masterVolume;
      this.sfxGain.gain.value = this.settings.sfxVolume;
      this.musicGain.gain.value = this.settings.musicVolume;

      // Studio-grade procedural stereo ConvolverNode Hall/Valley Reverb + warm delay tap!
      this.reverbSend = this.ctx.createDelay(0.6);
      this.reverbSend.delayTime.value = 0.28;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.22;
      const wetFilt = this.ctx.createBiquadFilter();
      wetFilt.type = 'lowpass';
      wetFilt.frequency.value = 1400;
      this.reverbSend.connect(wetFilt);
      wetFilt.connect(fb);
      fb.connect(this.reverbSend);
      wetFilt.connect(this.musicGain);

      if (typeof this.ctx.createConvolver === 'function') {
        const sr = this.ctx.sampleRate;
        const irLen = Math.floor(sr * 1.15);
        const irBuf = this.ctx.createBuffer(2, irLen, sr);
        for (let ch = 0; ch < 2; ch++) {
          const data = irBuf.getChannelData(ch);
          let lp = 0;
          for (let i = 0; i < irLen; i++) {
            const t = i / irLen;
            const env = Math.pow(1 - t, 2.8);
            const raw = (Math.random() * 2 - 1) * env;
            // Warm wooden-hall lowpass smoothing on tail
            lp = lp * 0.72 + raw * 0.28;
            data[i] = lp;
          }
        }
        // Dedicated Music ConvolverNode -> musicGain (respects musicVolume & duckMusic cleanly!)
        this.musicReverb = this.ctx.createConvolver();
        this.musicReverb.buffer = irBuf;
        const hallGain = this.ctx.createGain();
        hallGain.gain.value = 0.22;
        this.reverbSend.connect(this.musicReverb);
        this.musicReverb.connect(hallGain);
        hallGain.connect(this.musicGain);

        // Dedicated SFX ConvolverNode -> sfxGain (biome-scaled environmental echo, ZERO music bleed!)
        this.sfxReverb = this.ctx.createConvolver();
        this.sfxReverb.buffer = irBuf;
        this.sfxReverbSend = this.ctx.createGain();
        this.sfxReverbSend.gain.value = 0.08;
        const sfxHallReturn = this.ctx.createGain();
        sfxHallReturn.gain.value = 0.72;
        this.sfxGain.connect(this.sfxReverbSend);
        this.sfxReverbSend.connect(this.sfxReverb);
        this.sfxReverb.connect(sfxHallReturn);
        sfxHallReturn.connect(this.masterGain);
      }

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      // Warm Master Dynamics Compressor/Limiter prevents clipping during dense explosions + war horns!
      if (typeof this.ctx.createDynamicsCompressor === 'function') {
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -10;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.004;
        comp.release.value = 0.14;
        this.masterGain.connect(comp);
        comp.connect(this.ctx.destination);
      } else {
        this.masterGain.connect(this.ctx.destination);
      }

      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      // Pink-tilted smooth noise buffer (much warmer than harsh white static!)
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.95 * b2 + w * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.12) * 0.9));
      }

      // Continuous smoothly crossfaded ambient bed (ZERO choppy 0.42s bursts!)
      const ambSrc = this.ctx.createBufferSource();
      ambSrc.buffer = this.noiseBuf;
      ambSrc.loop = true;
      this.ambBedFilter = this.ctx.createBiquadFilter();
      this.ambBedFilter.type = 'bandpass';
      this.ambBedFilter.frequency.value = 520;
      this.ambBedFilter.Q.value = 0.85;
      this.ambBedGain = this.ctx.createGain();
      this.ambBedGain.gain.value = 0.018;
      ambSrc.connect(this.ambBedFilter);
      this.ambBedFilter.connect(this.ambBedGain);
      this.ambBedGain.connect(this.sfxGain);
      ambSrc.start();
      this.unlocked = true;
    } catch {
      // Headless fallback
    }
  }

  setSiegeIntensity(wave: number): void {
    this.siegeIntensity = Math.max(0, Math.min(3, Math.floor(wave)));
  }

  setMood(mood: MusicMood): void {
    if (this.mood === mood) {
      this.pendingMood = null;
      return;
    }
    if (mood === 'victory') {
      this.mood = mood;
      this.pendingMood = null;
    } else if (mood === 'boss' || mood === 'boss_p2') {
      // Smooth dramatic timpani sub-drop bridge into next bar boundary (ZERO jarring mid-beat snap!)
      if (this.pendingMood !== mood) {
        this.pendingMood = mood;
        this.playTone(95, 42, 0.28, 'sine', 0.2);
        this.playNoise(0.22, 420, 'lowpass', 0.16);
      }
    } else {
      this.pendingMood = mood;
    }
  }

  setReverbEnvironment(biome: string): void {
    if (!this.ctx || !this.sfxReverbSend) return;
    const wet =
      biome === 'barrow' || biome === 'kiln'
        ? 0.26
        : biome === 'mill' || biome === 'thornwatch'
          ? 0.16
          : 0.08;
    this.sfxReverbSend.gain.setTargetAtTime(wet, this.ctx.currentTime, 0.35);
  }

  setAmbientZone(zone: AmbientZone): void {
    this.ambientZone = zone;
  }

  tickMusic(dt: number): void {
    if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;

    // Smooth Continuous Environmental Ambience Bed (gliding filter + delicate crackles, ZERO choppy noise pulses!)
    if (this.ambBedGain && this.ambBedFilter) {
      const now = this.ctx.currentTime;
      const gustSwell = Math.sin(now * 0.85) * 260;
      const targetFreq =
        this.ambientZone === 'rain'
          ? 1250
          : this.ambientZone === 'gust'
            ? 740 + gustSwell
            : this.ambientZone === 'kiln'
              ? 145
              : this.ambientZone === 'hearth'
                ? 360
                : 490;
      const targetGain =
        this.ambientZone === 'rain'
          ? 0.042
          : this.ambientZone === 'gust'
            ? 0.032 + Math.max(0, Math.sin(now * 0.85)) * 0.012
            : this.ambientZone === 'kiln'
              ? 0.038
              : this.ambientZone === 'hearth'
                ? 0.022
                : 0.016;
      this.ambBedFilter.frequency.setTargetAtTime(targetFreq, now, 0.35);
      this.ambBedGain.gain.setTargetAtTime(targetGain, now, 0.35);
    }
    this.ambientTimer += dt;
    if (this.ambientTimer >= 0.55 && this.settings.sfxVolume > 0.05) {
      this.ambientTimer = 0;
      const pan = (Math.random() - 0.5) * 1.1;
      if (this.ambientZone === 'hearth' && Math.random() < 0.42) {
        this.playNoise(0.038, 2800 + Math.random() * 1400, 'bandpass', 0.024, pan);
      } else if (this.ambientZone === 'gust' && Math.random() < 0.32) {
        // Sweeping autumn birch leaf rustle during Amber Wind-Gusts!
        this.playNoise(0.18, 1650 + Math.random() * 900, 'bandpass', 0.02, pan);
      } else if (this.ambientZone === 'kiln' && Math.random() < 0.28) {
        this.playTone(54, 38, 0.55, 'sine', 0.035, 0, pan);
      } else if (this.ambientZone === 'rain' && Math.random() < 0.14) {
        // Wooden waterwheel creak at the Flooded Mill!
        this.playTone(136, 98, 0.3, 'triangle', 0.018, 0, pan);
      } else if (this.ambientZone === 'woods' && Math.random() < 0.1) {
        if (this.mood === 'barrow') {
          // Distant twilight owl hoot in the Whispering Barrow!
          this.playTone(465, 392, 0.34, 'sine', 0.02, 0, pan);
          this.playTone(392, 370, 0.24, 'sine', 0.016, 0.24, pan);
        } else {
          // Soft autumn frontier bird chirp in the Amber Birchwoods!
          this.playTone(1720, 2180, 0.075, 'sine', 0.013, 0, pan);
          this.playTone(2180, 1860, 0.065, 'sine', 0.011, 0.08, pan);
        }
      }
    }

    if (this.settings.musicVolume <= 0.01) {
      this.nextNoteTime = 0;
      return;
    }

    const tempo =
      this.mood === 'boss_p2'
        ? 0.15
        : this.mood === 'boss'
          ? 0.175
          : this.mood === 'combat'
            ? 0.22
            : this.mood === 'cards'
              ? 0.27
              : this.mood === 'victory'
                ? 0.3
                : this.mood === 'hearth'
                  ? 0.36
                  : this.mood === 'kiln'
                    ? 0.32
                    : 0.41;

    // Sample-accurate Web Audio Lookahead Scheduler (zero rAF jitter across 60Hz/144Hz or heavy combat frames!)
    const ctxNow = this.ctx.currentTime;
    if (this.nextNoteTime <= 0 || this.nextNoteTime < ctxNow - 0.15) {
      this.nextNoteTime = ctxNow + 0.02;
    }
    const scheduleAhead = 0.085;
    let scheduled = 0;
    while (this.nextNoteTime < ctxNow + scheduleAhead && scheduled < 4) {
      this.scheduleMusicStep(this.nextNoteTime, tempo);
      this.nextNoteTime += tempo;
      scheduled++;
    }
  }

  private scheduleMusicStep(now: number, tempo: number): void {
    if (!this.ctx || !this.musicGain) return;
    const beat = this.stepIndex % 8;
    if (beat === 0 && this.pendingMood) {
      this.mood = this.pendingMood;
      this.pendingMood = null;
    }
    const chords = PROGRESSIONS[this.mood];
    const chord = chords[this.barIndex % chords.length];
    const section = Math.floor(this.barIndex / 4) % 3;

    // Expressive 12-bar A/B/C arpeggio phrasing with organic breath rests (never a robotic loop!)
    const patternA = [0, 2, 3, 4, 2, 5, 4, 3];
    const patternB = [0, 3, 4, 5, 3, 4, 2, 1];
    const patternC = [0, 4, 2, 5, 4, 3, 5, 2];
    const noteIdx = (section === 0 ? patternA : section === 1 ? patternB : patternC)[beat];
    const shouldRest = this.mood === 'explore' && (beat === 3 || beat === 7) && this.barIndex % 2 === 0;

    const isBossMood = this.mood === 'boss' || this.mood === 'boss_p2';
    // Human rhythmic velocity shaping & subtle folk swing breath (never a flat robotic metronome!)
    const velocity = beat === 0 ? 1.15 : beat === 4 ? 1.05 : beat % 2 === 0 ? 0.92 : 0.74;
    const swingOff = beat % 2 === 1 ? Math.min(0.018, tempo * 0.06) : 0;
    const tNote = now + swingOff;
    if (!shouldRest) {
      const freq = chord[noteIdx % chord.length];
      if (!isBossMood) {
        // Real Karplus-Strong plucked acoustic folk lute / harp string (rich woody timbre, zero raw oscillator buzz!)
        this.playPluckedString(freq, tNote, 0.14 * velocity);
      } else {
        // Aggressive dual-detuned sawtooth power-strings in Boss & Phase II!
        for (const detune of [-5, 5]) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          const filt = this.ctx.createBiquadFilter();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, tNote);
          osc.detune.setValueAtTime(detune, tNote);
          filt.type = 'lowpass';
          filt.frequency.setValueAtTime((this.mood === 'boss_p2' ? 1680 : 1320) * velocity, tNote);
          filt.frequency.exponentialRampToValueAtTime(320, tNote + tempo * 1.9);
          g.gain.setValueAtTime(0.001, tNote);
          g.gain.linearRampToValueAtTime((this.mood === 'boss_p2' ? 0.068 : 0.056) * velocity, tNote + 0.014);
          g.gain.exponentialRampToValueAtTime(0.0008, tNote + tempo * 2.1);
          osc.connect(filt);
          filt.connect(g);
          g.connect(this.musicGain);
          if (this.reverbSend) g.connect(this.reverbSend);
          osc.start(tNote);
          osc.stop(tNote + tempo * 2.2);
        }
      }
    }

    // Sustained warm string/pad chord + grounded acoustic bassline on beats 0 & 4!
    if (beat === 0 || beat === 4) {
      const bassFreq = beat === 0 ? chord[0] * 0.5 : chord[1] * 0.5;
      const bass = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      const bf = this.ctx.createBiquadFilter();
      bass.type = this.mood === 'boss_p2' ? 'sawtooth' : 'triangle';
      bass.frequency.setValueAtTime(bassFreq, now);
      bf.type = 'lowpass';
      bf.frequency.value = this.mood === 'boss_p2' ? 420 : 280;
      bg.gain.setValueAtTime(0.001, now);
      bg.gain.linearRampToValueAtTime(this.mood === 'boss_p2' ? 0.13 : isBossMood ? 0.11 : 0.085, now + 0.04);
      bg.gain.exponentialRampToValueAtTime(0.001, now + tempo * 3.8);
      bass.connect(bf);
      bf.connect(bg);
      bg.connect(this.musicGain);
      bass.start(now);
      bass.stop(now + tempo * 3.9);
    }

    if (beat === 0) {
      for (const padFreq of [chord[0] * 0.5, chord[2]]) {
        const pad = this.ctx.createOscillator();
        const pg = this.ctx.createGain();
        const pf = this.ctx.createBiquadFilter();
        pad.type = 'sine';
        pad.frequency.setValueAtTime(padFreq, now);
        pf.type = 'lowpass';
        pf.frequency.value = 520;
        pg.gain.setValueAtTime(0.001, now);
        pg.gain.linearRampToValueAtTime(0.068, now + 0.25);
        pg.gain.exponentialRampToValueAtTime(0.001, now + tempo * 7.6);
        pad.connect(pf);
        pf.connect(pg);
        pg.connect(this.musicGain);
        pad.start(now);
        pad.stop(now + tempo * 7.8);
      }
    }

    // Expressive 16-Step A/B Call-and-Response Melodic Phrases with Distinct Biome Lead Timbres!
    const leadMotifs: Record<MusicMood, (number | null)[]> = {
      hearth:     [4, null, 5, 4, 3, null, 2, null, 3, 4, 5, null, 4, 3, 2, null],
      explore:    [3, null, 4, null, 5, 4, 3, null, 2, 3, 4, null, 5, 3, 2, null],
      mill:       [2, null, 3, 4, null, 3, 2, null, 4, null, 5, 3, null, 2, 1, null],
      thornwatch: [4, 4, 5, null, 3, 4, 2, null, 5, 5, 4, 3, 4, null, 2, null],
      barrow:     [5, null, 3, null, 4, null, 2, null, 3, null, 5, null, 4, 2, 1, null],
      kiln:       [2, 3, null, 4, 3, 2, null, 1, 3, 4, null, 5, 4, 2, 1, null],
      combat:     [5, 4, 3, null, 5, 4, 2, 3, 5, 3, 4, 5, 4, 2, 3, null],
      boss:       [5, null, 4, 3, 2, null, 5, 4, 3, 4, 5, null, 4, 2, 3, 1],
      boss_p2:    [5, 4, 5, 3, 4, 2, 5, 4, 5, 5, 4, 3, 5, 4, 3, 2],
      cards:      [4, 5, 3, null, 4, 2, 3, null, 5, 4, 3, 2, 4, 5, 3, null],
      victory:    [3, 4, 5, null, 5, 4, 5, null, 4, 5, 5, 4, 3, 4, 5, null],
    };
    const phraseStep = (this.barIndex % 2) * 8 + beat;
    const leadStep = leadMotifs[this.mood][phraseStep];
    const isIntense = this.mood === 'boss' || this.mood === 'boss_p2';
    if (leadStep !== null && (isIntense || this.mood === 'victory' || this.mood === 'cards' || this.barIndex % 3 !== 0)) {
      const leadFreq = chord[leadStep % chord.length];
      if (this.mood === 'barrow') {
        // Whispering Barrow: Crystalline Spectral Bell Chime (fundamental + 2.756x bell partial!)
        for (const [ratio, amp, dur] of [
          [1, 0.038, tempo * 3.1],
          [2.756, 0.015, tempo * 1.45],
        ] as const) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(leadFreq * ratio, tNote);
          g.gain.setValueAtTime(0.001, tNote);
          g.gain.linearRampToValueAtTime(amp, tNote + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0008, tNote + dur);
          osc.connect(g);
          g.connect(this.musicGain);
          if (this.reverbSend) g.connect(this.reverbSend);
          osc.start(tNote);
          osc.stop(tNote + dur + 0.04);
        }
      } else if (this.mood === 'mill') {
        // Flooded Mill: Rippling Misty Celtic Harp high-octave shimmer!
        this.playPluckedString(leadFreq * 2, tNote, 0.075 * velocity);
      } else if (this.mood === 'kiln') {
        // Sunken Kiln: Dark Volcanic Foundry Anvil-Pulse + low octave shadow!
        const osc = this.ctx.createOscillator();
        const sub = this.ctx.createOscillator();
        const lf = this.ctx.createBiquadFilter();
        const lg = this.ctx.createGain();
        osc.type = 'sawtooth';
        sub.type = 'triangle';
        osc.frequency.setValueAtTime(leadFreq * 0.5, tNote);
        sub.frequency.setValueAtTime(leadFreq * 1.5, tNote);
        lf.type = 'lowpass';
        lf.frequency.setValueAtTime(980, tNote);
        lf.frequency.exponentialRampToValueAtTime(240, tNote + tempo * 1.8);
        lg.gain.setValueAtTime(0.001, tNote);
        lg.gain.linearRampToValueAtTime(0.046, tNote + 0.015);
        lg.gain.exponentialRampToValueAtTime(0.0008, tNote + tempo * 2.1);
        osc.connect(lf);
        sub.connect(lf);
        lf.connect(lg);
        lg.connect(this.musicGain);
        if (this.reverbSend) lg.connect(this.reverbSend);
        osc.start(tNote);
        sub.start(tNote);
        osc.stop(tNote + tempo * 2.2);
        sub.stop(tNote + tempo * 2.2);
      } else if (this.mood === 'thornwatch') {
        // Thornwatch Bastion: Warm Brassy Martial Horn Fifths!
        for (const mult of [1, 1.498]) {
          const horn = this.ctx.createOscillator();
          const hf = this.ctx.createBiquadFilter();
          const hg = this.ctx.createGain();
          horn.type = 'sawtooth';
          horn.frequency.setValueAtTime(leadFreq * 0.5 * mult, tNote);
          hf.type = 'lowpass';
          hf.frequency.setValueAtTime(860, tNote);
          hg.gain.setValueAtTime(0.001, tNote);
          hg.gain.linearRampToValueAtTime(mult === 1 ? 0.036 : 0.02, tNote + 0.045);
          hg.gain.exponentialRampToValueAtTime(0.0008, tNote + tempo * 2.1);
          horn.connect(hf);
          hf.connect(hg);
          hg.connect(this.musicGain);
          if (this.reverbSend) hg.connect(this.reverbSend);
          horn.start(tNote);
          horn.stop(tNote + tempo * 2.2);
        }
      } else {
        const lead = this.ctx.createOscillator();
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        const lg = this.ctx.createGain();
        const lf = this.ctx.createBiquadFilter();
        // Warm low-pass filtered triangle folk-flute (zero harsh high-octave pure sine screech!)
        lead.type = isBossMood ? 'sawtooth' : 'triangle';
        lead.frequency.setValueAtTime(leadFreq, tNote);
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(this.mood === 'boss_p2' ? 6.2 : 4.8, tNote);
        lfoGain.gain.setValueAtTime(leadFreq * 0.007, tNote);
        lfo.connect(lfoGain);
        lfoGain.connect(lead.frequency);
        lf.type = 'lowpass';
        lf.frequency.setValueAtTime(this.mood === 'boss_p2' ? 1650 : isBossMood ? 1280 : 1120, tNote);
        lg.gain.setValueAtTime(0.001, tNote);
        lg.gain.linearRampToValueAtTime(this.mood === 'boss_p2' ? 0.056 : isBossMood ? 0.046 : 0.042, tNote + 0.065);
        lg.gain.exponentialRampToValueAtTime(0.0008, tNote + tempo * 2.4);
        lead.connect(lf);
        lf.connect(lg);
        lg.connect(this.musicGain);
        if (this.reverbSend) lg.connect(this.reverbSend);
        // Start & stop strictly at tNote so swung beats NEVER fire 18ms of default 440Hz before snapping!
        lfo.start(tNote);
        lead.start(tNote);
        lfo.stop(tNote + tempo * 2.5);
        lead.stop(tNote + tempo * 2.5);
      }
    }

    // Driving frame-drum, war-tom & filtered shaker/snare groove during Combat, Bosses, Escalating Siege Waves & Phase II!
    const siegeDrive = this.mood === 'combat' && this.siegeIntensity >= 2 && (beat === 3 || (this.siegeIntensity >= 3 && beat === 6));
    if ((this.mood === 'combat' || this.mood === 'boss' || this.mood === 'boss_p2') && (beat % 2 === 0 || siegeDrive || (this.mood === 'boss' && beat === 7) || this.mood === 'boss_p2')) {
      this.playDrumPulse(now, beat === 0 ? 88 : beat === 4 ? 72 : siegeDrive ? 64 : 56);
    }
    if ((this.mood === 'combat' || this.mood === 'boss' || this.mood === 'boss_p2') && beat % 2 === 1) {
      const snVol = (beat === 3 || beat === 7 ? 0.058 : 0.032) * (1 + this.siegeIntensity * 0.08);
      this.playShakerSnare(tNote, snVol, beat === 3 || beat === 7);
    }

    this.stepIndex++;
    if (this.stepIndex % 8 === 0) this.barIndex++;
  }

  private playShakerSnare(now: number, vol: number, isSnare: boolean): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = isSnare ? 'bandpass' : 'highpass';
    filt.frequency.setValueAtTime(isSnare ? 1950 : 4800, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isSnare ? 0.095 : 0.042));
    src.connect(filt);
    filt.connect(g);
    g.connect(this.musicGain);
    src.start(now);
    src.stop(now + (isSnare ? 0.1 : 0.048));
  }

  private playPluckedString(freq: number, when: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const key = Math.round(freq * 2);
    let buf = this.pluckCache.get(key);
    if (!buf) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 0.65);
      buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      const period = Math.max(16, Math.round(sr / Math.max(60, freq)));
      // Pitch-compensated Karplus-Strong damping so treble harp/lute notes sustain musically instead of dying early!
      const damp = Math.min(0.4988, 0.4948 + Math.max(0, (freq - 180) / 1400) * 0.004);
      for (let i = 0; i < period; i++) data[i] = (Math.random() * 2 - 1) * 0.85;
      for (let i = period; i < len; i++) {
        data[i] = damp * (data[i - period] + data[i - period - 1]);
      }
      if (this.pluckCache.size >= 48) {
        const oldestKey = this.pluckCache.keys().next().value;
        if (oldestKey !== undefined) this.pluckCache.delete(oldestKey);
      }
      this.pluckCache.set(key, buf);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(2200, when);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.62);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.musicGain);
    if (this.reverbSend) g.connect(this.reverbSend);
    src.start(when);
  }

  private playDrumPulse(now: number, freq: number): void {
    if (!this.ctx || !this.musicGain) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq * 1.65, now);
    o.frequency.exponentialRampToValueAtTime(freq * 0.52, now + 0.11);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    o.connect(g);
    g.connect(this.musicGain);
    o.start(now);
    o.stop(now + 0.13);
  }

  private playNoise(dur: number, filterFreq: number, type: BiquadFilterType, vol: number, pan = 0): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.setValueAtTime(filterFreq, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filt);
    filt.connect(g);
    if (typeof this.ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.02) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);
      g.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      g.connect(this.sfxGain);
    }
    src.start(now);
    src.stop(now + dur);
  }

  private playTone(
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
    pan = 0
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
    if (typeof this.ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.02) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);
      g.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      g.connect(this.sfxGain);
    }
    o.start(now);
    o.stop(now + dur + 0.01);
  }

  playSwing(pitch = 1, pan = 0): void {
    const jitter = 0.92 + Math.random() * 0.16;
    this.playNoise(0.11, 1450 * pitch * jitter, 'bandpass', 0.22, pan);
    this.playTone(320 * pitch * jitter, 110 * pitch * jitter, 0.09, 'triangle', 0.14, 0, pan);
  }

  playWeaponAttack(weaponId: 'ashblade' | 'emberknives' | 'halberd' | 'stormsling', comboStep: number, pan = 0): void {
    const jitter = 0.94 + Math.random() * 0.12;
    const stepMult = comboStep === 3 ? 0.84 : 1 + (comboStep - 1) * 0.11;
    if (weaponId === 'ashblade') {
      // Crisp frontier steel sword whoosh + subtle harmonic steel edge!
      this.playNoise(0.11, 1650 * stepMult * jitter, 'bandpass', 0.21, pan);
      this.playTone(460 * stepMult * jitter, 165 * jitter, 0.1, 'triangle', 0.14, 0, pan);
      if (comboStep === 3) this.playTone(740 * jitter, 420 * jitter, 0.14, 'sine', 0.09, 0.02, pan);
    } else if (weaponId === 'emberknives') {
      // Brisk fiery twin-dagger hiss + ember snap!
      this.playNoise(0.075, 2900 * stepMult * jitter, 'highpass', 0.18, pan);
      this.playTone(580 * stepMult * jitter, 290 * jitter, 0.065, 'sawtooth', 0.1, 0, pan);
    } else if (weaponId === 'halberd') {
      // Deep weighty polearm air-cleave + heavy iron boom!
      this.playNoise(0.16, 780 * stepMult * jitter, 'lowpass', 0.27, pan);
      this.playTone(195 * stepMult * jitter, 64 * jitter, 0.16, 'sawtooth', 0.2, 0, pan);
    } else {
      // Storm-Sling: taut mechanical crossbow string twang + electric bolt crackle!
      this.playTone(860 * jitter, 280 * jitter, 0.08, 'triangle', 0.18, 0, pan);
      this.playNoise(0.08, 3400 * jitter, 'bandpass', 0.17, pan);
      this.playTone(1340 * jitter, 680 * jitter, 0.06, 'sawtooth', 0.08, 0.015, pan);
    }
  }

  playEnemyWindup(kind: 'heavy' | 'sniper' | 'aoe' | 'boss', pan = 0): void {
    if (kind === 'sniper') {
      // Unmistakable rising crossbow lock-on glint cue!
      this.playTone(680, 1240, 0.24, 'sine', 0.11, 0, pan);
    } else if (kind === 'heavy') {
      // Low weighty steel-draw warning cue!
      this.playTone(135, 235, 0.26, 'sawtooth', 0.12, 0, pan);
      this.playNoise(0.14, 720, 'bandpass', 0.08, pan);
    } else if (kind === 'aoe') {
      // Crackling rising elemental swell!
      this.playTone(290, 620, 0.32, 'triangle', 0.11, 0, pan);
    } else {
      // Deep boss telegraph horn-swell!
      this.playTone(96, 178, 0.38, 'sawtooth', 0.15, 0, pan);
      this.playTone(192, 310, 0.34, 'triangle', 0.09, 0.04, pan);
    }
  }

  playHit(heavy = false, pan = 0, weapon?: 'ashblade' | 'emberknives' | 'halberd' | 'stormsling'): void {
    const jitter = 0.92 + Math.random() * 0.16;
    if (weapon === 'halberd') {
      // Bone-rattling iron slam + deep low sub-body
      this.playTone((heavy ? 92 : 118) * jitter, 30 * jitter, heavy ? 0.21 : 0.14, 'sawtooth', heavy ? 0.38 : 0.27, 0, pan);
      this.playNoise(heavy ? 0.15 : 0.09, 680 * jitter, 'lowpass', heavy ? 0.34 : 0.24, pan);
      this.playTone(540 * jitter, 260 * jitter, 0.08, 'triangle', 0.14, 0, pan);
    } else if (weapon === 'emberknives') {
      // Razor swift slice + fiery sear hiss
      this.playNoise(heavy ? 0.11 : 0.065, 2500 * jitter, 'bandpass', heavy ? 0.28 : 0.2, pan);
      this.playTone((heavy ? 260 : 340) * jitter, 110 * jitter, 0.085, 'triangle', heavy ? 0.24 : 0.17, 0, pan);
    } else if (weapon === 'stormsling') {
      // Crisp electric bolt snap
      this.playTone(1380 * jitter, 310 * jitter, 0.08, 'sawtooth', heavy ? 0.26 : 0.18, 0, pan);
      this.playNoise(0.065, 2200 * jitter, 'highpass', 0.19, pan);
    } else if (weapon === 'ashblade') {
      // Crisp tempered steel ring + physical cleave crunch
      this.playTone((heavy ? 128 : 178) * jitter, 44 * jitter, heavy ? 0.16 : 0.1, 'sawtooth', heavy ? 0.34 : 0.23, 0, pan);
      this.playTone(920 * jitter, 460 * jitter, 0.07, 'triangle', 0.12, 0, pan);
      this.playNoise(heavy ? 0.12 : 0.07, (heavy ? 1050 : 1650) * jitter, 'lowpass', heavy ? 0.29 : 0.2, pan);
    } else {
      this.playTone((heavy ? 120 : 180) * jitter, 42 * jitter, heavy ? 0.16 : 0.1, 'sawtooth', heavy ? 0.34 : 0.22, 0, pan);
      this.playNoise(heavy ? 0.12 : 0.07, (heavy ? 900 : 1600) * jitter, 'lowpass', heavy ? 0.3 : 0.2, pan);
    }
  }

  playHeavyRelease(pan = 0): void {
    this.playTone(150, 48, 0.26, 'sawtooth', 0.32, 0, pan);
    this.playNoise(0.18, 1200, 'bandpass', 0.28, pan);
  }

  playGuardClank(pan = 0): void {
    this.playTone(740, 520, 0.14, 'square', 0.16, 0, pan);
    this.playNoise(0.05, 2900, 'highpass', 0.18, pan);
  }

  playChargeReady(pan = 0): void {
    this.playTone(880, 1320, 0.14, 'sine', 0.18, 0, pan);
    this.playTone(1320, 1760, 0.18, 'triangle', 0.14, 0.04, pan);
  }

  playRiposteCrit(pan = 0): void {
    // Visceral Sekiro/Souls Deathblow metallic rend + sub-impact + radiant high shimmer!
    this.duckMusic(0.45);
    this.playTone(105, 34, 0.28, 'sawtooth', 0.36, 0, pan);
    this.playNoise(0.16, 1850, 'bandpass', 0.32, pan);
    this.playTone(988, 1480, 0.22, 'triangle', 0.2, 0.02, pan);
    this.playTone(1480, 1975, 0.26, 'sine', 0.14, 0.05, pan);
  }

  playFlashSwap(pan = 0): void {
    // Crisp DMC/Hades steel-draw unsheathe chime!
    this.playNoise(0.06, 3600, 'highpass', 0.18, pan);
    this.playTone(660, 1180, 0.12, 'triangle', 0.16, 0, pan);
    this.playTone(1320, 1760, 0.1, 'sine', 0.1, 0.03, pan);
  }

  playAnvilClink(pan = 0): void {
    const jitter = 0.96 + Math.random() * 0.08;
    this.playTone(1480 * jitter, 1390 * jitter, 0.24, 'triangle', 0.045, 0, pan);
    this.playTone(2210 * jitter, 2120 * jitter, 0.16, 'sine', 0.025, 0.01, pan);
  }

  private duckMusic(durationSec = 0.65): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const base = this.settings.musicVolume;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(base * 0.62, now, 0.03);
    this.musicGain.gain.setTargetAtTime(base, now + durationSec, 0.22);
  }

  playBossPhaseSting(): void {
    this.duckMusic(0.85);
    this.playTone(110, 55, 0.85, 'sawtooth', 0.26);
    this.playTone(164.81, 146.83, 0.72, 'triangle', 0.2, 0.08);
    this.playTone(220, 207.65, 0.65, 'sawtooth', 0.14, 0.16);
  }

  playCardCombo(chain = 1): void {
    const base = 440 * Math.pow(1.12, Math.min(6, chain));
    this.playTone(base, base * 1.25, 0.14, 'triangle', 0.22);
    this.playTone(base * 1.5, base * 1.5, 0.18, 'sine', 0.16, 0.06);
  }

  playParry(pan = 0): void {
    this.duckMusic(0.14);
    this.playTone(1180, 920, 0.32, 'triangle', 0.34, 0, pan);
    this.playTone(1760, 1480, 0.25, 'sine', 0.26, 0, pan);
    this.playTone(587, 440, 0.2, 'square', 0.12, 0, pan);
    this.playNoise(0.06, 3200, 'highpass', 0.22, pan);
  }

  playFlaskDrink(pan = 0): void {
    // Dedicated warm glass-gulp + radiant golden hearth-flask chime!
    this.playNoise(0.09, 920, 'bandpass', 0.13, pan);
    this.playTone(320, 480, 0.11, 'sine', 0.16, 0.02, pan);
    this.playTone(587.33, 880, 0.18, 'triangle', 0.18, 0.09, pan);
    this.playTone(880, 1174.66, 0.22, 'sine', 0.14, 0.15, pan);
  }

  playDash(pan = 0): void {
    this.playNoise(0.12, 850, 'bandpass', 0.18, pan);
    this.playTone(260, 520, 0.09, 'sine', 0.1, 0, pan);
  }

  playShadowStep(pan = 0): void {
    // Crisp shimmering time-slip harmonic whoosh for Hades-style SHADOW-STEP Perfect Dodge!
    this.playNoise(0.14, 2400, 'bandpass', 0.16, pan);
    this.playTone(520, 1180, 0.14, 'triangle', 0.2, 0, pan);
    this.playTone(1040, 1560, 0.18, 'sine', 0.14, 0.03, pan);
  }

  playFlankCrit(pan = 0): void {
    // Sharp steel puncture crunch for directional Backstab / Flank Crits!
    this.playTone(920, 1480, 0.09, 'triangle', 0.2, 0, pan);
    this.playNoise(0.06, 3600, 'highpass', 0.22, pan);
  }

  playCoopPing(): void {
    this.playTone(660, 880, 0.12, 'triangle', 0.18);
    this.playTone(880, 1320, 0.15, 'sine', 0.14, 0.06);
  }

  playBeamSizzle(pan = 0): void {
    this.playNoise(0.11, 1650, 'bandpass', 0.12, pan);
    this.playTone(135, 118, 0.11, 'sawtooth', 0.08, 0, pan);
  }

  playRelicForge(): void {
    this.duckMusic(0.7);
    // Deep heroic anvil-bell triad for Boss-Forged Masterwork Relics!
    this.playTone(220, 219, 0.45, 'sawtooth', 0.14);
    this.playTone(440, 442, 0.42, 'triangle', 0.22, 0.05);
    this.playTone(659.25, 661, 0.48, 'sine', 0.2, 0.12);
    this.playTone(880, 882, 0.55, 'triangle', 0.18, 0.2);
  }

  playSecretJingle(): void {
    this.duckMusic(0.75);
    // Cryptic Zelda-inspired ascending mystery discovery chime for shattered Secret Vaults!
    const notes = [392.0, 369.99, 311.13, 220.0, 207.65, 329.63, 415.3, 523.25];
    notes.forEach((f, i) => this.playTone(f, f * 1.005, 0.2, 'triangle', 0.18, i * 0.075));
  }

  playElement(el: 'fire' | 'lightning' | 'frost' | 'water' | 'explosion', pan = 0): void {
    if (el === 'explosion' || el === 'fire') {
      this.playTone(110, 32, 0.34, 'sawtooth', 0.35, 0, pan);
      this.playNoise(0.32, 650, 'lowpass', 0.38, pan);
    } else if (el === 'lightning') {
      this.playNoise(0.16, 2600, 'bandpass', 0.28, pan);
      this.playTone(980, 240, 0.14, 'sawtooth', 0.22, 0, pan);
    } else if (el === 'frost') {
      this.playTone(1400, 2100, 0.18, 'sine', 0.2, 0, pan);
      this.playTone(880, 1760, 0.22, 'triangle', 0.16, 0.03, pan);
    } else {
      this.playNoise(0.14, 1200, 'bandpass', 0.15, pan);
    }
  }

  playStep(surface: 'grass' | 'stone' | 'water', pan = 0): void {
    const freq = surface === 'water' ? 950 : surface === 'stone' ? 1900 : 620;
    this.playNoise(0.045, freq + Math.random() * 200, 'bandpass', surface === 'water' ? 0.1 : 0.055, pan);
  }

  playPetVoice(species: 'fox' | 'toad' | 'owl' | 'pup', pan = 0): void {
    if (species === 'fox') {
      // Pippin: bright cheerful rising fox yip-yip!
      this.playTone(620, 980, 0.085, 'triangle', 0.16, 0, pan);
      this.playTone(740, 1180, 0.095, 'sine', 0.15, 0.08, pan);
    } else if (species === 'toad') {
      // Bramble: bubbly resonant garden frog ribbit!
      this.playTone(170, 310, 0.09, 'sawtooth', 0.12, 0, pan);
      this.playTone(230, 140, 0.11, 'triangle', 0.14, 0.085, pan);
    } else if (species === 'owl') {
      // Lumen: warm hollow midnight owl hoot!
      this.playTone(460, 420, 0.14, 'sine', 0.16, 0, pan);
      this.playTone(410, 330, 0.22, 'sine', 0.15, 0.15, pan);
    } else {
      // Tinder: sturdy playful pup double bark!
      this.playTone(340, 210, 0.08, 'sawtooth', 0.15, 0, pan);
      this.playNoise(0.055, 1100, 'bandpass', 0.1, pan);
      this.playTone(380, 230, 0.09, 'sawtooth', 0.15, 0.1, pan);
    }
  }

  playPetHappy(species?: 'fox' | 'toad' | 'owl' | 'pup', pan = 0): void {
    if (species) {
      this.playPetVoice(species, pan);
      return;
    }
    this.playTone(520, 780, 0.12, 'sine', 0.22, 0, pan);
    this.playTone(780, 1040, 0.14, 'triangle', 0.2, 0.09, pan);
  }

  playUiClick(): void {
    this.playTone(620, 480, 0.045, 'triangle', 0.12);
  }

  playUiTick(): void {
    this.playTone(580, 740, 0.035, 'sine', 0.06);
  }

  playCardFlip(): void {
    this.playNoise(0.05, 2200, 'highpass', 0.12);
    this.playTone(440, 660, 0.07, 'triangle', 0.14);
  }

  playQuestChime(): void {
    const notes = [293.66, 369.99, 440, 587.33];
    notes.forEach((f, i) => this.playTone(f, f * 1.01, 0.38, 'triangle', 0.22, i * 0.1));
  }

  playHurt(pan = 0): void {
    this.playTone(170, 68, 0.18, 'sawtooth', 0.28, 0, pan);
    this.playNoise(0.1, 700, 'lowpass', 0.22, pan);
  }

  playWarHorn(): void {
    // Deep resonant frontier brass fifth for Dusk-Tide Siege & Crucible fights!
    this.playTone(110, 108, 0.95, 'sawtooth', 0.18);
    this.playTone(164.81, 162, 0.9, 'triangle', 0.16, 0.06);
    this.playTone(220, 218, 0.85, 'sine', 0.12, 0.12);
  }

  playBossRoar(pan = 0): void {
    this.duckMusic(0.65);
    this.playTone(95, 36, 0.65, 'sawtooth', 0.24, 0, pan);
    this.playNoise(0.55, 420, 'lowpass', 0.26, pan);
  }

  playStaminaEmpty(pan = 0): void {
    // Tactile dull hollow click when trying to swing/dash out of stamina!
    this.playTone(155, 95, 0.07, 'triangle', 0.14, 0, pan);
  }

  playEnemyDeath(isBoss = false, pan = 0): void {
    if (isBoss) {
      this.playTone(220, 48, 0.72, 'sawtooth', 0.28, 0, pan);
      this.playNoise(0.5, 650, 'lowpass', 0.28, pan);
      this.playQuestChime();
    } else {
      this.playTone(240, 74, 0.16, 'triangle', 0.18, 0, pan);
      this.playNoise(0.14, 1100, 'bandpass', 0.14, pan);
    }
  }

  playLootPickup(rare = false, pan = 0): void {
    if (rare) {
      this.playTone(587.33, 880, 0.14, 'triangle', 0.22, 0, pan);
      this.playTone(880, 1174.66, 0.22, 'sine', 0.2, 0.08, pan);
    } else {
      this.playTone(660, 990, 0.09, 'sine', 0.14, 0, pan);
    }
  }
}
