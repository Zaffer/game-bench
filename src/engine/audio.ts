import type { WeaponId } from '../config/weapons';
import type { GameSettings } from '../storage/saveManager';

export class TacticalAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private settings: GameSettings;
  private musicInterval: number | null = null;
  private musicStep = 0;
  private combatIntensity = 0; // 0 = menu, 0.5 = wave, 1.0 = boss
  private unlocked = false;
  public sfxPlayedCount = 0;
  public musicNotesPlayed = 0;

  constructor(settings: GameSettings) {
    this.settings = settings;
  }

  public getTelemetry() {
    return {
      contextState: this.ctx ? this.ctx.state : 'uninitialized',
      sfxPlayedCount: this.sfxPlayedCount,
      musicNotesPlayed: this.musicNotesPlayed,
      combatIntensity: Number(this.combatIntensity.toFixed(2)),
      muted: this.settings.muted,
    };
  }

  public unlock(): void {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      // Master bus DynamicsCompressor for punchy military transients without clipping
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-14, this.ctx.currentTime);
      comp.knee.setValueAtTime(16, this.ctx.currentTime);
      comp.ratio.setValueAtTime(4.5, this.ctx.currentTime);
      comp.attack.setValueAtTime(0.003, this.ctx.currentTime);
      comp.release.setValueAtTime(0.14, this.ctx.currentTime);

      this.sfxGain.connect(comp);
      this.musicGain.connect(comp);
      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Shared 1.5s white noise buffer for gunshots/explosions/flames
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.unlocked = true;
      this.applySettings(this.settings);
      this.startMusicLoop();
    } catch {
      // Browser blocked or unavailable audio context
    }
  }

  public applySettings(settings: GameSettings): void {
    this.settings = settings;
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const master = settings.muted ? 0 : settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(settings.sfxVolume, now, 0.03);
    this.musicGain.gain.setTargetAtTime(settings.musicVolume * 0.45, now, 0.05);
  }

  public setIntensity(intensity: number): void {
    this.combatIntensity = Math.max(0, Math.min(1, intensity));
  }

  private startMusicLoop(): void {
    if (this.musicInterval !== null) return;
    // Driving tactical pulse at 128 BPM (16th notes ~ 117ms)
    this.musicInterval = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.musicGain) return;
      if (this.settings.muted || this.settings.musicVolume <= 0.01) return;
      this.triggerMusicStep(this.musicStep++);
    }, 125);
  }

  private triggerMusicStep(step: number): void {
    if (!this.ctx || !this.musicGain) return;
    this.musicNotesPlayed++;
    const now = this.ctx.currentTime;
    const intensity = this.combatIntensity;

    // Sub tactical bass pulse (D minor / Phrygian military motif)
    const bassNotes = [73.42, 73.42, 87.31, 73.42, 65.41, 73.42, 98.0, 82.41];
    const barStep = step % 16;

    if (barStep % 2 === 0 && (intensity > 0.08 || barStep % 4 === 0)) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = intensity > 0.65 ? 'sawtooth' : 'triangle';
      const note = bassNotes[Math.floor((step % 32) / 4) % bassNotes.length];
      osc.frequency.setValueAtTime(note, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240 + intensity * 620, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16 + intensity * 0.12, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.22);
    }

    // Military snare / kick percussion during active combat
    if (intensity > 0.25) {
      if (barStep === 0 || barStep === 6 || barStep === 8 || (intensity > 0.7 && barStep === 14)) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(125, now);
        kick.frequency.exponentialRampToValueAtTime(36, now + 0.11);
        kGain.gain.setValueAtTime(0.28 * intensity, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        kick.connect(kGain);
        kGain.connect(this.musicGain);
        kick.start(now);
        kick.stop(now + 0.14);
      }

      if ((barStep === 4 || barStep === 12) && this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1400, now);
        const sGain = this.ctx.createGain();
        sGain.gain.setValueAtTime(0.12 * intensity, now);
        sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        src.connect(bp);
        bp.connect(sGain);
        sGain.connect(this.musicGain);
        src.start(now);
        src.stop(now + 0.1);
      }
    }

    // Boss tension brass/synth stabs
    if (intensity >= 0.85 && (barStep === 0 || barStep === 10)) {
      const lead = this.ctx.createOscillator();
      const lGain = this.ctx.createGain();
      lead.type = 'sawtooth';
      lead.frequency.setValueAtTime(barStep === 0 ? 146.83 : 155.56, now);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1200, now);
      lGain.gain.setValueAtTime(0.08, now);
      lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      lead.connect(lp);
      lp.connect(lGain);
      lGain.connect(this.musicGain);
      lead.start(now);
      lead.stop(now + 0.34);
    }
  }

  public playWeaponFire(weapon: WeaponId): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    this.sfxPlayedCount++;
    const now = this.ctx.currentTime;
    const pitchJitter = 0.94 + Math.random() * 0.12;

    if (weapon === 'flamer') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520 * pitchJitter, now);
      bp.Q.value = 1.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(now, Math.random() * 0.5, 0.13);
      return;
    }

    // Transient noise crack
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    const nGain = this.ctx.createGain();

    // Punchy low body oscillator
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();

    let dur = 0.11;
    if (weapon === 'shotgun') {
      dur = 0.24;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200 * pitchJitter, now);
      nGain.gain.setValueAtTime(0.46, now);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);
      oGain.gain.setValueAtTime(0.42, now);
    } else if (weapon === 'dmr') {
      dur = 0.26;
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(900, now);
      nGain.gain.setValueAtTime(0.35, now);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.19);
      oGain.gain.setValueAtTime(0.38, now);
    } else if (weapon === 'grenadier') {
      dur = 0.22;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      nGain.gain.setValueAtTime(0.28, now);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.17);
      oGain.gain.setValueAtTime(0.45, now);
    } else if (weapon === 'saw') {
      dur = 0.12;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1350 * pitchJitter, now);
      nGain.gain.setValueAtTime(0.3, now);
      osc.type = 'square';
      osc.frequency.setValueAtTime(145 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(45, now + 0.08);
      oGain.gain.setValueAtTime(0.24, now);
    } else {
      // M41A Carbine crisp crack
      dur = 0.11;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1750 * pitchJitter, now);
      nGain.gain.setValueAtTime(0.32, now);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.075);
      oGain.gain.setValueAtTime(0.25, now);
    }

    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.9);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);

    osc.connect(oGain);
    oGain.connect(this.sfxGain);

    noise.start(now, Math.random() * 0.4, dur + 0.02);
    osc.start(now);
    osc.stop(now + dur);
  }

  public playEnemyShot(heavy = false): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(heavy ? 180 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 48 : 90, now + 0.09);
    g.gain.setValueAtTime(heavy ? 0.18 : 0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playExplosion(scale = 1.0): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    this.sfxPlayedCount++;
    const now = this.ctx.currentTime;
    const dur = Math.min(1.1, 0.42 + scale * 0.28);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(950, now);
    lp.frequency.exponentialRampToValueAtTime(110, now + dur);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(Math.min(0.65, 0.36 * scale), now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(lp);
    lp.connect(ng);
    ng.connect(this.sfxGain);
    noise.start(now, 0, dur);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + dur * 0.85);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(Math.min(0.7, 0.45 * scale), now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.85);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + dur);
  }

  public playAirstrikeJet(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    // Jet roar sweep + GAU-8 BRRRT buzz
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(1600, now + 0.5);
    bp.frequency.exponentialRampToValueAtTime(260, now + 1.35);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.02, now);
    g.gain.linearRampToValueAtTime(0.42, now + 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
    noise.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    noise.start(now, 0, 1.45);

    const brrt = this.ctx.createOscillator();
    brrt.type = 'sawtooth';
    brrt.frequency.setValueAtTime(64, now + 0.25);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.001, now);
    bg.gain.setValueAtTime(0.28, now + 0.28);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.82);
    brrt.connect(bg);
    bg.connect(this.sfxGain);
    brrt.start(now + 0.25);
    brrt.stop(now + 0.85);
  }

  public playHitmarker(armored = false, kill = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = armored ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(armored ? 420 : kill ? 1320 : 920, now);
    osc.frequency.exponentialRampToValueAtTime(armored ? 220 : kill ? 1760 : 620, now + 0.055);
    g.gain.setValueAtTime(kill ? 0.2 : 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playReloadClick(perfect = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(perfect ? 880 : 520, now);
    osc.frequency.setValueAtTime(perfect ? 1320 : 680, now + 0.055);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (perfect ? 0.18 : 0.1));
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playDash(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900, now);
    bp.frequency.exponentialRampToValueAtTime(280, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, 0.2, 0.16);
  }

  public playRadioBeep(urgent = false): void {
    if (!this.ctx || !this.sfxGain) return;
    this.sfxPlayedCount++;
    const now = this.ctx.currentTime;
    // Crisp tactical walkie-talkie squelch open + dual-tone military comms chime + filtered static burst
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 1040 : 780, now);
    osc.frequency.setValueAtTime(urgent ? 1520 : 1020, now + 0.065);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);

    if (this.noiseBuffer) {
      const sq = this.ctx.createBufferSource();
      sq.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(urgent ? 2250 : 1850, now + 0.04);
      bp.Q.value = 3.2;
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.001, now);
      sg.gain.linearRampToValueAtTime(0.085, now + 0.06);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      sq.connect(bp);
      bp.connect(sg);
      sg.connect(this.sfxGain);
      sq.start(now + 0.03, Math.random() * 0.4, 0.23);
    }
  }

  public playUiClick(confirm = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(confirm ? 660 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(confirm ? 990 : 340, now + 0.05);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playPlayerHurt(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.18);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public dispose(): void {
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
