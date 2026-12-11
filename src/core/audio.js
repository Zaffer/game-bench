// Procedural Web Audio API synthesizer for Ashen Crown
// Zero external asset dependencies, instant load, adaptive music + crisp ARPG SFX

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.muted = false;
    this.musicEnabled = true;
    this.sfxVolume = 0.55;
    this.musicVolume = 0.24;
    this.currentMood = 'title';
    this.musicTimer = null;
    this.stepIdx = 0;
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.master);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? this.musicVolume : 0;
      this.musicGain.connect(this.master);

      this.unlocked = true;
      this.startMusicLoop();
    } catch {
      // Headless or audio-restricted browser
    }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.03);
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = !!enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? this.musicVolume : 0, this.ctx.currentTime, 0.08);
    }
  }

  setMood(mood) {
    if (this.currentMood !== mood) {
      this.currentMood = mood;
      this.stepIdx = 0;
    }
  }

  tone(freq, dur, type = 'triangle', vol = 0.25, slideTo = null, delay = 0, bus = 'sfx') {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freq), now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + Math.min(0.015, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(bus === 'music' ? this.musicGain : this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  noise(dur, vol = 0.2, filterFreq = 1200, filterType = 'bandpass', delay = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(filterFreq, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  play(sfx) {
    if (!this.ctx || this.muted) return;
    switch (sfx) {
      case 'slash':
        this.noise(0.09, 0.22, 1800, 'bandpass');
        this.tone(360, 0.08, 'sawtooth', 0.14, 120);
        break;
      case 'heavy':
        this.noise(0.16, 0.3, 700, 'lowpass');
        this.tone(180, 0.16, 'sawtooth', 0.22, 65);
        break;
      case 'hit':
        this.tone(150, 0.07, 'square', 0.18, 60);
        this.noise(0.05, 0.15, 900, 'lowpass');
        break;
      case 'crit':
        this.tone(520, 0.09, 'sawtooth', 0.22, 880);
        this.tone(260, 0.14, 'square', 0.2, 110, 0.03);
        this.noise(0.08, 0.2, 2200, 'highpass');
        break;
      case 'parry':
        // Elden Ring metallic clang + resonant ring!
        this.tone(1280, 0.35, 'triangle', 0.32, 920);
        this.tone(1920, 0.28, 'sine', 0.24, 1440);
        this.tone(640, 0.15, 'square', 0.18, 320);
        this.noise(0.08, 0.28, 3400, 'highpass');
        break;
      case 'dodge':
        this.noise(0.13, 0.16, 1100, 'bandpass');
        this.tone(280, 0.11, 'sine', 0.1, 140);
        break;
      case 'fire':
        this.noise(0.24, 0.28, 520, 'lowpass');
        this.tone(240, 0.22, 'sawtooth', 0.18, 85);
        break;
      case 'frost':
        this.tone(1100, 0.18, 'sine', 0.18, 1760);
        this.tone(880, 0.22, 'triangle', 0.15, 440, 0.04);
        this.noise(0.15, 0.14, 4200, 'highpass');
        break;
      case 'lightning':
        this.noise(0.18, 0.28, 2800, 'bandpass');
        this.tone(920, 0.08, 'sawtooth', 0.2, 220);
        this.tone(680, 0.1, 'square', 0.16, 150, 0.05);
        break;
      case 'heal':
        this.tone(523, 0.16, 'sine', 0.18, 659);
        this.tone(659, 0.2, 'triangle', 0.16, 784, 0.09);
        this.tone(1046, 0.25, 'sine', 0.14, 1046, 0.18);
        break;
      case 'lantern':
        this.tone(440, 0.28, 'sine', 0.16, 660);
        this.tone(660, 0.35, 'triangle', 0.12, 880, 0.06);
        break;
      case 'hurt':
        this.tone(140, 0.14, 'sawtooth', 0.24, 55);
        this.noise(0.1, 0.2, 600, 'lowpass');
        break;
      case 'loot_common':
        this.tone(660, 0.09, 'triangle', 0.14, 880);
        break;
      case 'loot_rare':
        this.tone(587, 0.12, 'triangle', 0.18);
        this.tone(880, 0.18, 'sine', 0.18, null, 0.07);
        break;
      case 'loot_legendary':
        // Iconic Diablo-style harmonic drop chime
        this.tone(523.25, 0.35, 'triangle', 0.24);
        this.tone(659.25, 0.35, 'sine', 0.2, null, 0.07);
        this.tone(783.99, 0.4, 'triangle', 0.22, null, 0.14);
        this.tone(1046.5, 0.55, 'sine', 0.24, null, 0.22);
        break;
      case 'levelup':
        [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
          this.tone(f, 0.28, 'triangle', 0.2, null, i * 0.08);
        });
        break;
      case 'quest':
        [440, 554.37, 659.25, 880].forEach((f, i) => {
          this.tone(f, 0.25, 'sine', 0.18, null, i * 0.09);
        });
        break;
      case 'chest':
        this.tone(330, 0.12, 'triangle', 0.18, 440);
        this.tone(440, 0.14, 'triangle', 0.18, 660, 0.1);
        this.tone(660, 0.22, 'sine', 0.2, 880, 0.2);
        break;
      case 'splash':
        this.noise(0.18, 0.22, 1600, 'bandpass');
        this.tone(320, 0.12, 'sine', 0.14, 520);
        break;
      case 'forge':
        this.tone(1120, 0.25, 'triangle', 0.25, 780);
        this.tone(560, 0.18, 'square', 0.14, 340);
        this.noise(0.06, 0.2, 3000, 'highpass');
        break;
      case 'card':
        this.noise(0.06, 0.16, 2600, 'bandpass');
        this.tone(480, 0.07, 'triangle', 0.14, 620);
        break;
      case 'pet':
        this.tone(620, 0.08, 'sine', 0.16, 940);
        this.tone(820, 0.1, 'triangle', 0.15, 1180, 0.08);
        break;
      case 'boss':
        this.tone(95, 0.55, 'sawtooth', 0.28, 48);
        this.tone(142, 0.45, 'square', 0.18, 70, 0.08);
        this.noise(0.35, 0.24, 320, 'lowpass');
        break;
      case 'ui':
        this.tone(520, 0.05, 'triangle', 0.11, 640);
        break;
      case 'error':
        this.tone(180, 0.14, 'sawtooth', 0.16, 120);
        break;
    }
  }

  startMusicLoop() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    // Gentle atmospheric arpeggiator adapting to game mood
    const SCALES = {
      title:   [220, 261.63, 329.63, 392, 440, 392, 329.63, 293.66],
      town:    [293.66, 369.99, 440, 587.33, 493.88, 440, 369.99, 329.63],
      explore: [220, 261.63, 293.66, 329.63, 392, 329.63, 261.63, 246.94],
      marsh:   [196, 233.08, 293.66, 311.13, 392, 311.13, 261.63, 233.08],
      combat:  [146.83, 174.61, 220, 261.63, 293.66, 220, 174.61, 164.81],
      boss:    [110, 130.81, 164.81, 174.61, 220, 174.61, 155.56, 130.81],
      tavern:  [329.63, 392, 440, 523.25, 493.88, 392, 329.63, 293.66],
    };

    this.musicTimer = setInterval(() => {
      if (!this.ctx || !this.musicEnabled || this.muted || this.ctx.state !== 'running') return;
      const scale = SCALES[this.currentMood] || SCALES.explore;
      const note = scale[this.stepIdx % scale.length];
      const isIntense = this.currentMood === 'boss' || this.currentMood === 'combat';
      const wave = isIntense ? 'sawtooth' : (this.currentMood === 'town' || this.currentMood === 'tavern' ? 'triangle' : 'sine');
      this.tone(note, isIntense ? 0.24 : 0.42, wave, isIntense ? 0.14 : 0.11, null, 0, 'music');
      if (this.stepIdx % 4 === 0) {
        this.tone(note * 0.5, 0.65, 'sine', 0.14, null, 0, 'music');
      }
      if (isIntense && this.stepIdx % 2 === 0) {
        this.tone(75, 0.1, 'triangle', 0.15, 40, 0, 'music');
      }
      this.stepIdx++;
    }, 360);
  }
}

export const audio = new SoundEngine();
