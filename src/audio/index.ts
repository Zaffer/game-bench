// Gloamwick audio service: lazy AudioContext (unlocked on the first gesture), SFX voices with limiting / throttling /
// positional pan, a step-sequenced generative score per MusicState with crossfades and a danger layer, ambience beds.
// No audio files. Nothing in here may throw into the game: every public entry point is guarded.
import type { AudioService, MusicState } from '../core/types';
import { Engine, type V, WHITE, PINK, BROWN, mtof, clamp, rnd, tone, nz, fm, vib, filt, pluck, glock, wood, bell } from './engine';
import { RECIPES } from './sfx';
import { TRIM } from './trim';

type AmbId = Parameters<AudioService['ambience']>[0];
export interface AudioDebug {
  /** the engine once unlocked (tests tap `engine.out`) */
  _engine(): Engine | null;
  /** run the music/ambience scheduler `lookahead` seconds ahead (offline rendering) */
  _tick(lookahead: number): void;
  _voices(): number;
}

const MAX_VOICES = 24, MAX_DIST = 22, LOOKAHEAD = 0.14;
/** big moments push the score down for a breath */
const DUCK: Record<string, number> = { boss_roar: 1.6, kindle: 1.4, levelup: 1.2, explode: 0.6, thunder: 1.5, quest_done: 1.4, down: 1.2, discover: 1.2, bell: 1 };
const WAX_STEPS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];

// ------------------------------------------------------------------------------------------------ score data
type Ins = 'harp' | 'pizz' | 'dulc' | 'glock' | 'bass' | 'bell' | 'flute';
interface Line { i: Ins; g: number; n: string; alt?: number }
interface Track {
  bpm: number; div: number; len: number; wet: number; padG: number;
  pads: [number, string, number][];
  lines: Line[];
  perc?: string; percG?: number;
}
const rests = (n: number): string => ' .'.repeat(n);
// Key family: D dorian / D aeolian (victory + calm lift to D major). The "lamp" motif is A D F E A (title, village, finale),
// resolved as A D F# E D in victory.
const TRACKS: Record<string, Track> = {
  title: {
    bpm: 58, div: 2, len: 32, wet: 0.5, padG: 0.05,
    pads: [[0, 'D2 A2 D3 F3 A3', 16], [16, 'Bb1 F2 Bb2 D3 F3', 8], [24, 'C2 G2 C3 E3 G3', 8]],
    lines: [
      { i: 'glock', g: 0.15, n: 'A4 . D5 . F5 . E5 . . . A4 . . . . . . . . . D5 . . . . . . . E5 . . .' },
      { i: 'harp', g: 0.2, alt: 1, n: '. . . . . . . . . . . . D3 A3 D4 . Bb2 F3 Bb3 . . . . . C3 G3 C4 . E4 . . .' },
      { i: 'bell', g: 0.035, n: 'D4' + rests(63) },
    ],
  },
  village: {
    bpm: 100, div: 1, len: 24, wet: 0.3, padG: 0.035,
    pads: [[0, 'D3 A3 F4', 6], [6, 'F3 C4 A4', 3], [9, 'C3 G3 E4', 3], [12, 'D3 A3 F4', 3], [15, 'G3 B3 D4', 3], [18, 'A2 E3 C4', 3], [21, 'D3 A3 D4', 3]],
    lines: [
      { i: 'harp', g: 0.19, n: 'D3 A3 F4 D3 A3 F4 F3 C4 A4 C3 G3 E4 D3 A3 F4 G2 D3 B3 A2 E3 C4 D3 A3 D4' },
      { i: 'dulc', g: 0.13, n: 'A4 D5 F5 E5 - A4 C5 - A4 G4 - E4 F4 - A4 B4 - G4 E4 - C4 D4 - - D5 - E5 F5 - A5 G5 - E5 C5 - D5 A4 - D5 B4 - G4 A4 - E4 D4 - -' },
      { i: 'bass', g: 0.16, n: 'D2 - - D2 - - F2 - - C2 - - D2 - - G2 - - A2 - - D2 - -' },
    ],
    perc: 't..t..t..t..t..t..t..t..', percG: 0.25,
  },
  explore: {
    bpm: 76, div: 2, len: 32, wet: 0.45, padG: 0.04,
    pads: [[0, 'D3 A3 E4', 16], [16, 'G2 D3 B3 E4', 8], [24, 'A2 E3 C4', 8]],
    lines: [
      { i: 'harp', g: 0.2, n: 'D4 . . A4 . . E5 . . . . . D5 . . . G4 . . B4 . . . . E4 . . A4 . . . .' },
      { i: 'flute', g: 0.05, alt: 1, n: '. . . . . . . . A5 - - - G5 - E5 - D5 - - - - - . . . . . . C5 - D5 -' },
      { i: 'glock', g: 0.07, n: 'A5 . . . . . . . . . . . D6 . . . . . . . . . .' },
    ],
  },
  night: {
    bpm: 54, div: 2, len: 32, wet: 0.55, padG: 0.045,
    pads: [[0, 'D2 A2 Eb3', 16], [16, 'D2 Ab2 D3', 16]],
    lines: [
      { i: 'bass', g: 0.14, n: 'D2 - - - - - - - - - - - - - - - C2 - - - - - - - Db2 - - - - - - -' },
      { i: 'harp', g: 0.13, n: '. . . . . . D4 . . . . . Eb4 . . . . . . . . . A3 . . . . . Ab3 . . .' },
      { i: 'glock', g: 0.06, n: 'A5 . . . . . . . . . . . . . Bb5 . . . . . . . . . . . . . .' },
    ],
  },
  dungeon: {
    bpm: 84, div: 2, len: 32, wet: 0.55, padG: 0.045,
    pads: [[0, 'D2 A2 D3 F3', 16], [16, 'Bb1 F2 Bb2 D3', 8], [24, 'A1 E2 A2 C#3', 8]],
    lines: [
      { i: 'bass', g: 0.17, n: 'D2 . D2 . D2 . D2 . D2 . D2 . D2 . D2 C2 Bb1 . Bb1 . Bb1 . Bb1 . A1 . A1 . A1 . A1 C2' },
      { i: 'dulc', g: 0.1, alt: 1, n: '. . . . A3 . . . . . F3 . E3 . . . . . . . D4 . . . . . C#4 . E3 . . .' },
      { i: 'bell', g: 0.03, n: 'D3' + rests(63) },
    ],
    perc: 'K.......k..h....', percG: 0.5,
  },
  combat: {
    bpm: 138, div: 2, len: 32, wet: 0.25, padG: 0.045,
    pads: [[0, 'D2 A2 D3', 16], [16, 'Bb1 F2 Bb2', 8], [24, 'C2 G2 C3', 8]],
    lines: [
      { i: 'bass', g: 0.2, n: 'D2 D2 . D2 F2 D2 . C2 D2 D2 . D2 A2 G2 F2 E2 Bb1 Bb1 . Bb1 D2 Bb1 . A1 C2 C2 . C2 E2 G2 E2 C2' },
      { i: 'dulc', g: 0.14, n: 'D4 . A4 . D4 . F4 E4 D4 . A4 . C5 . A4 . D4 . F4 . Bb4 . A4 F4 E4 . G4 . C5 . E4 .' },
    ],
    perc: 'k.hhs.h.k.hks.hh', percG: 0.6,
  },
  boss: {
    bpm: 150, div: 2, len: 32, wet: 0.3, padG: 0.06,
    pads: [[0, 'D2 A2 D3 F3', 16], [16, 'Eb2 Bb2 Eb3 G3', 8], [24, 'A1 E2 A2 C#3', 8]],
    lines: [
      { i: 'bass', g: 0.22, n: 'D2 D2 D3 D2 D2 Eb2 D2 C2 D2 D2 D3 D2 F2 Eb2 D2 A1 Eb2 Eb2 Eb3 Eb2 Eb2 G2 Eb2 D2 A1 A1 A2 A1 C#2 E2 A1 A1' },
      { i: 'dulc', g: 0.15, n: 'D5 . . A4 . . F5 . E5 . D5 . . . A4 . Eb5 . . Bb4 . . G5 . E5 . C#5 . . . A4 .' },
      { i: 'bell', g: 0.06, n: 'D3' + rests(31) },
    ],
    perc: 'K.hhs.hkK.hhs.ss', percG: 0.75,
  },
  calm: {
    bpm: 72, div: 1, len: 24, wet: 0.4, padG: 0.035,
    pads: [[0, 'D3 A3 F#4', 6], [6, 'G3 B3 D4', 6], [12, 'D3 A3 F#4', 6], [18, 'A2 E3 C#4', 3], [21, 'D3 A3 D4', 3]],
    lines: [
      { i: 'glock', g: 0.12, n: 'F#5 - A5 F#5 - D5 E5 - G5 E5 - - F#5 - A5 D6 - A5 G5 E5 C#5 D5 - -' },
      { i: 'harp', g: 0.17, n: 'D3 A3 . D3 A3 . G3 D4 . G3 D4 . D3 A3 . D3 A3 . A2 E3 . D3 A3 .' },
    ],
  },
  cards: {
    bpm: 112, div: 2, len: 16, wet: 0.2, padG: 0,
    pads: [],
    lines: [
      { i: 'pizz', g: 0.42, n: 'D4 . F4 A4 . D5 . A4 C4 . E4 G4 . C5 B4 A4 D4 . F4 A4 . D5 . F5 E5 . C5 A4 G4 . E4 .' },
      { i: 'pizz', g: 0.38, n: 'D3 . . . A2 . . . C3 . . . G2 . . .' },
    ],
    perc: 's...t...s..st...', percG: 0.6,
  },
  finale: {
    bpm: 92, div: 2, len: 32, wet: 0.45, padG: 0.05,
    pads: [[0, 'D2 A2 D3 F3 A3', 8], [8, 'Bb1 F2 Bb2 D3 F3', 8], [16, 'F2 C3 F3 A3', 8], [24, 'C2 G2 C3 E3 G3', 8]],
    lines: [
      { i: 'harp', g: 0.17, n: 'D3 A3 D4 F4 A4 F4 D4 A3 Bb2 F3 Bb3 D4 F4 D4 Bb3 F3 F2 C3 F3 A3 C4 A3 F3 C3 C3 G3 C4 E4 G4 E4 C4 G3' },
      { i: 'glock', g: 0.14, n: 'A4 . D5 . F5 . E5 - . . A4 . . . . . A4 . C5 . F5 . E5 - . . G5 . E5 . . .' },
      { i: 'bass', g: 0.17, n: 'D2 - - - - - - - Bb1 - - - - - - - F2 - - - - - - - C2 - - - - - - -' },
      { i: 'bell', g: 0.04, n: 'D4' + rests(63) },
    ],
    perc: 'K...h.h.k...h.hh', percG: 0.5,
  },
  victory: {
    bpm: 84, div: 2, len: 32, wet: 0.45, padG: 0.045,
    pads: [[0, 'D3 A3 D4 F#4', 8], [8, 'G2 D3 G3 B3', 8], [16, 'A2 E3 A3 C#4', 8], [24, 'D3 A3 D4 F#4', 8]],
    lines: [
      { i: 'glock', g: 0.15, n: 'A4 . D5 . F#5 . E5 . D5 - - - . . . . C#5 . E5 . A5 . G5 . F#5 . A5 . . . D5 -' },
      { i: 'harp', g: 0.18, n: 'D3 A3 D4 F#4 A4 F#4 D4 A3 G2 D3 G3 B3 D4 B3 G3 D3 A2 E3 A3 C#4 E4 C#4 A3 E3 D3 A3 D4 F#4 A4 D5 A4 F#4' },
      { i: 'bass', g: 0.16, n: 'D2 - - - - - - - G2 - - - - - - - A2 - - - - - - - D2 - - - - - - -' },
    ],
  },
  /** the danger layer that intensity() swells over exploration beds */
  _danger: {
    bpm: 132, div: 2, len: 16, wet: 0.2, padG: 0,
    pads: [],
    lines: [
      { i: 'bass', g: 0.2, n: 'D2 . D2 D2 . D2 . C2 D2 . D2 D2 . F2 E2 C2' },
      { i: 'dulc', g: 0.09, n: 'D4 . . A3 . . D4 . . . F4 . E4 . . .' },
    ],
    perc: 'k.h.s.hhk.hks.h.', percG: 0.6,
  },
};
/** beds the danger layer may sit on (combat/boss carry their own drive) */
const LAYERED: Record<string, 1> = { village: 1, explore: 1, night: 1, dungeon: 1, calm: 1, finale: 1 };

const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const noteCache = new Map<string, number[]>();
/** "D4 . F#4 -" -> midi numbers; 0 = rest, -1 = sustain */
function notes(s: string): number[] {
  let r = noteCache.get(s);
  if (r) return r;
  r = s.trim().split(/\s+/).map(tk => {
    if (tk === '.') return 0;
    if (tk === '-') return -1;
    let m = SEMI[tk[0]] ?? 0, i = 1;
    if (tk[i] === '#') { m++; i++; } else if (tk[i] === 'b') { m--; i++; }
    return m + 12 * (parseInt(tk.slice(i), 10) + 1);
  });
  noteCache.set(s, r);
  return r;
}

function playIns(v: V, i: Ins, m: number, dur: number, g: number): void {
  g *= rnd(0.85, 1.05);
  const f = mtof(m);
  switch (i) {
    case 'harp': pluck(v, m, g, 0, 0); break;
    case 'pizz': pluck(v, m, g, 0, 1); break;
    case 'dulc': pluck(v, m, g, 0, 2); break;
    case 'glock': glock(v, f, 1.3, g); break;
    case 'bell': bell(v, f, 4.5, g); break;
    case 'bass':
      tone(v, 'sine', f, f, 0, 0.012, 0.28, g, 0, Math.max(0, dur - 0.08));
      tone(v, 'triangle', f, f, 0, 0.012, 0.2, g * 0.3, 0, Math.max(0, dur - 0.08));
      break;
    case 'flute': {
      const o = tone(v, 'sine', f, f, 0, 0.09, 0.35, g, 0, dur);
      vib(v, o, 5, 11, dur + 0.4, 0, 0.18);
      tone(v, 'sine', f * 2, f * 2, 0, 0.09, 0.3, g * 0.12, 0, dur);
      nz(v, WHITE, 'bandpass', f * 2, f * 2, 0, 4, 0.06, 0.2, g * 0.25, 0, dur * 0.6);
      break;
    }
  }
}
function playPad(v: V, ms: number[], dur: number, g: number): void {
  const a = Math.min(1.4, dur * 0.3), lp = filt(v, 'lowpass', 750, 0.4);
  for (const m of ms) {
    const f = mtof(m);
    tone(v, 'triangle', f, f, 0, a, 1.8, g, 0, dur - a);
    tone(v, 'sawtooth', f * 1.004, f * 1.004, 0, a, 1.8, g * 0.4, 0, dur - a, lp);
    tone(v, 'sawtooth', f * 0.997, f * 0.997, 0, a, 1.8, g * 0.3, 0, dur - a, lp);
  }
}
function playPerc(v: V, c: string, g: number): void {
  switch (c) {
    case 'k': tone(v, 'sine', 115, 55, 0.08, 0.002, 0.2, g * 0.5); nz(v, PINK, 'lowpass', 320, 320, 0, 0.7, 0.002, 0.05, g * 0.3); break;
    case 'K': tone(v, 'sine', 84, 36, 0.14, 0.003, 0.45, g * 0.7); nz(v, BROWN, 'lowpass', 240, 90, 0.2, 0.7, 0.003, 0.22, g * 0.6); break;
    case 'h': nz(v, WHITE, 'highpass', 6200, 6200, 0, 0.7, 0.004, 0.045, g * 0.13); break;
    case 's': wood(v, 820, 0.06, g * 0.22); break;
    case 't': nz(v, WHITE, 'bandpass', 4600, 4600, 0, 2.2, 0.002, 0.09, g * 0.16); break;
  }
}

class Player {
  readonly g: GainNode; readonly wet: GainNode;
  next = 0; step = 0;
  private sd: number;
  constructor(private e: Engine, readonly tr: Track, dest: AudioNode) {
    const c = e.ctx;
    this.g = c.createGain(); this.g.gain.value = 0; this.g.connect(dest);
    this.wet = c.createGain(); this.wet.gain.value = tr.wet; this.g.connect(this.wet); this.wet.connect(e.musicSend);
    this.sd = 60 / tr.bpm / tr.div;
  }
  run(horizon: number): void {
    const now = this.e.ctx.currentTime, tr = this.tr, sd = this.sd;
    if (this.next < now) this.next = now + 0.03;
    while (this.next < now + horizon) {
      const v: V = { e: this.e, t: this.next, out: this.g, p: 1, end: 0, srcs: null };
      const s = this.step, ls = s % tr.len, loop = Math.floor(s / tr.len);
      for (const p of tr.pads) if (p[0] === ls) playPad(v, notes(p[1]), p[2] * sd, tr.padG);
      for (const l of tr.lines) {
        if (l.alt !== undefined && (loop & 1) !== l.alt) continue;
        const ns = notes(l.n), m = ns[s % ns.length];
        if (m <= 0) continue;
        let hold = 1;
        while (hold < 32 && ns[(s + hold) % ns.length] === -1) hold++;
        playIns(v, l.i, m, hold * sd, l.g);
      }
      if (tr.perc) playPerc(v, tr.perc[s % tr.perc.length], tr.percG ?? 0.5);
      this.next += sd; this.step++;
    }
  }
  fade(to: number, tc: number): void {
    const p = this.g.gain, now = this.e.ctx.currentTime;
    p.cancelScheduledValues(now); p.setTargetAtTime(to, now, tc);
  }
  kill(): void { this.fade(0, 0.5); const g = this.g, w = this.wet; setTimeout(() => { try { g.disconnect(); w.disconnect(); } catch { /* gone */ } }, 5000); }
}

// ------------------------------------------------------------------------------------------------ ambience
interface AmbEvent { next: number; min: number; max: number; f: (v: V) => void }
interface Amb { g: GainNode; wet: GainNode; srcs: AudioScheduledSourceNode[]; ev: AmbEvent[] }

function startAmb(e: Engine, id: AmbId): Amb {
  const c = e.ctx, now = c.currentTime;
  const g = c.createGain(), wet = c.createGain();
  g.gain.value = 0; g.gain.setTargetAtTime(1, now, 0.7); g.connect(e.amb);
  wet.gain.value = 0.35; g.connect(wet); wet.connect(e.ambSend);
  const a: Amb = { g, wet, srcs: [], ev: [] };
  /** looping filtered-noise bed whose level and colour drift on slow LFOs */
  const bed = (kind: number, ft: BiquadFilterType, freq: number, q: number, gain: number, rate = 0.1, depth = 0.4, sweep = 0): void => {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain(), l = c.createOscillator(), lg = c.createGain();
    s.buffer = e.noise[kind]; s.loop = true; f.type = ft; f.frequency.value = freq; f.Q.value = q;
    gn.gain.value = gain * (1 - depth * 0.5); l.frequency.value = rate * rnd(0.8, 1.2); lg.gain.value = gain * depth * 0.5;
    l.connect(lg); lg.connect(gn.gain);
    if (sweep) { const sg = c.createGain(); sg.gain.value = sweep; l.connect(sg); sg.connect(f.frequency); }
    s.connect(f); f.connect(gn); gn.connect(g);
    s.start(now, Math.random() * 2); l.start(now);
    a.srcs.push(s, l);
  };
  const ev = (min: number, max: number, f: (v: V) => void): void => { a.ev.push({ next: now + rnd(min * 0.3, max), min, max, f }); };
  const bird = (v: V): void => {
    const base = rnd(2200, 4200), n = 2 + Math.floor(Math.random() * 4), gap = rnd(0.09, 0.16);
    for (let i = 0; i < n; i++) fm(v, base * rnd(0.95, 1.1), base * rnd(1.15, 1.5), 0.06, 1.5, 0.4, 0.05, 0.01, 0.07, 0.035, i * gap);
  };
  const cricket = (v: V): void => {
    const f = rnd(3900, 4700), n = 3 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n * 3; i++) tone(v, 'sine', f, f, 0, 0.004, 0.018, 0.02, Math.floor(i / 3) * 0.26 + (i % 3) * 0.035);
  };
  const farBell = (v: V): void => { bell(v, 294, 4, 0.035); };
  switch (id) {
    case 'wind':
      bed(PINK, 'bandpass', 420, 0.6, 0.16, 0.07, 0.8, 220); bed(WHITE, 'bandpass', 1500, 1.5, 0.018, 0.13, 0.9, 500); break;
    case 'marsh':
      bed(PINK, 'lowpass', 500, 0.5, 0.07, 0.06, 0.5);
      ev(1.2, 5, v => { const f = rnd(150, 230), n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) fm(v, f, f * 0.82, 0.09, 2, 2.5, 0.5, 0.01, 0.1, 0.05, i * 0.17); });
      ev(2, 6, cricket);
      ev(6, 16, v => { tone(v, 'sine', 620, 1300, 0.05, 0.002, 0.07, 0.04); nz(v, WHITE, 'bandpass', 2400, 900, 0.08, 2, 0.002, 0.1, 0.02); });   // a plop
      break;
    case 'forest':
      bed(WHITE, 'highpass', 2600, 0.5, 0.014, 0.09, 0.8); bed(PINK, 'bandpass', 600, 0.6, 0.05, 0.05, 0.7, 200);
      ev(1.5, 6, bird); ev(4, 11, bird);
      break;
    case 'village':
      bed(PINK, 'bandpass', 500, 0.5, 0.035, 0.05, 0.6, 150);
      ev(22, 45, farBell); ev(5, 14, bird);
      break;
    case 'quarry':
      bed(PINK, 'bandpass', 260, 1.2, 0.13, 0.06, 0.7, 90); bed(BROWN, 'lowpass', 160, 0.7, 0.1, 0.04, 0.4);
      ev(5, 14, v => { const f = rnd(1800, 3200); tone(v, 'sine', f, f * 0.97, 0.03, 0.0006, 0.05, 0.03); nz(v, WHITE, 'bandpass', f, f, 0, 4, 0.0006, 0.02, 0.03); });
      break;
    case 'cave':
      bed(BROWN, 'lowpass', 140, 0.7, 0.16, 0.05, 0.4);
      ev(1.2, 5, v => { const f = rnd(1100, 2100); tone(v, 'sine', f, f * 1.7, 0.035, 0.001, 0.07, 0.05); tone(v, 'sine', f * 0.5, f * 0.62, 0.05, 0.001, 0.05, 0.02, 0.012); });
      break;
    case 'rain':
      bed(WHITE, 'highpass', 1700, 0.5, 0.045, 0.11, 0.35); bed(PINK, 'bandpass', 900, 0.5, 0.09, 0.07, 0.4, 200);
      ev(0.08, 0.4, v => { nz(v, WHITE, 'bandpass', rnd(2500, 6000), 2000, 0.01, 3, 0.0006, 0.014, rnd(0.01, 0.04)); });
      break;
    case 'night':
      bed(PINK, 'bandpass', 320, 0.6, 0.05, 0.05, 0.7, 120);
      ev(0.9, 3.2, cricket); ev(1.6, 5, cricket);
      ev(14, 34, v => { const f = rnd(340, 400); tone(v, 'sine', f, f * 0.96, 0.2, 0.05, 0.22, 0.04); tone(v, 'sine', f * 0.99, f * 0.9, 0.3, 0.05, 0.4, 0.045, 0.42); });   // owl
      break;
  }
  return a;
}
function stopAmb(e: Engine, a: Amb): void {
  const now = e.ctx.currentTime;
  a.g.gain.cancelScheduledValues(now); a.g.gain.setTargetAtTime(0, now, 0.5);
  for (const s of a.srcs) { try { s.stop(now + 3); } catch { /* already stopped */ } }
  setTimeout(() => { try { a.g.disconnect(); a.wet.disconnect(); } catch { /* gone */ } }, 5000);
}

// ------------------------------------------------------------------------------------------------ service
interface Voice { g: GainNode; srcs: AudioScheduledSourceNode[]; end: number }

/** `ctxOverride` is for tests (e.g. an OfflineAudioContext): the service mounts on it immediately. */
export function createAudio(ctxOverride?: BaseAudioContext): AudioService & AudioDebug {
  let e: Engine | null = null, dead = false, timer = 0, listening = false;
  let lx = 0, ly = 0, vMaster = 0.8, vMusic = 0.6, vSfx = 0.8;
  let wantMusic: MusicState = 'none', wantAmb: AmbId = 'none', wantInt = 0;
  let curMusic: MusicState = 'none', curAmb: AmbId = 'none';
  let bed: Player | null = null, layer: Player | null = null, amb: Amb | null = null, duck: GainNode | null = null;
  let layerOn = 0, waxAt = -9, waxN = 0;
  const voices: Voice[] = [], last: Record<string, number> = Object.create(null);

  const applyVolumes = (): void => {
    if (!e) return;
    const t = e.ctx.currentTime, set = (p: AudioParam, v: number): void => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, 0.03); };
    set(e.master.gain, vMaster); set(e.music.gain, vMusic); set(e.sfx.gain, vSfx); set(e.amb.gain, vSfx * 0.8);
    set(e.musicSend.gain, vMusic); set(e.sfxSend.gain, vSfx); set(e.ambSend.gain, vSfx * 0.8);
  };
  const prune = (): void => {
    if (!e) return;
    const now = e.ctx.currentTime;
    for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end < now) { const v = voices[i]; voices.splice(i, 1); try { v.g.disconnect(); } catch { /* gone */ } }
  };
  const cut = (v: Voice): void => {
    if (!e) return;
    const now = e.ctx.currentTime;
    v.g.gain.cancelScheduledValues(now); v.g.gain.setTargetAtTime(0, now, 0.012);
    for (const s of v.srcs) { try { s.stop(now + 0.07); } catch { /* already stopped */ } }
    const g = v.g; setTimeout(() => { try { g.disconnect(); } catch { /* gone */ } }, 300);
  };
  const tick = (look: number): void => {
    if (!e) return;
    try {
      const c = e.ctx, now = c.currentTime;
      if (curMusic !== wantMusic) {
        const first = !bed;
        if (bed) { bed.kill(); bed = null; }
        curMusic = wantMusic;
        const tr = TRACKS[curMusic];
        if (tr && duck) { bed = new Player(e, tr, duck); bed.g.gain.setValueAtTime(0, now); bed.g.gain.linearRampToValueAtTime(1, now + (first ? 0.7 : 1.5)); }
      }
      if (bed) bed.run(look);
      const li = LAYERED[curMusic] ? wantInt : 0;
      if (li > 0.02 && !layer && duck) layer = new Player(e, TRACKS._danger, duck);
      if (layer) {
        if (Math.abs(li - layerOn) > 0.01) { layerOn = li; layer.fade(li, 0.33); }
        if (li > 0.02) { layer.run(look); layer.next = Math.max(layer.next, now); }
        else if (layer.g.gain.value < 0.004) { layer.kill(); layer = null; layerOn = 0; }
        else layer.run(look);
      }
      if (curAmb !== wantAmb) {
        if (amb) { stopAmb(e, amb); amb = null; }
        curAmb = wantAmb;
        if (curAmb !== 'none') amb = startAmb(e, curAmb);
      }
      if (amb) for (const ev of amb.ev) {
        if (ev.next < now) ev.next = now + 0.02;
        while (ev.next < now + look) {
          ev.f({ e, t: ev.next, out: amb.g, p: 1, end: 0, srcs: null });
          ev.next += rnd(ev.min, ev.max);
        }
      }
    } catch { /* never let audio break the game */ }
  };
  const mount = (ctx: BaseAudioContext): void => {
    e = new Engine(ctx, true);
    duck = ctx.createGain(); duck.connect(e.music);
    const t = ctx.currentTime;
    e.master.gain.setValueAtTime(vMaster, t); e.music.gain.setValueAtTime(vMusic, t); e.sfx.gain.setValueAtTime(vSfx, t); e.amb.gain.setValueAtTime(vSfx * 0.8, t);
    e.musicSend.gain.setValueAtTime(vMusic, t); e.sfxSend.gain.setValueAtTime(vSfx, t); e.ambSend.gain.setValueAtTime(vSfx * 0.8, t);
  };
  const unlock = (): void => {
    if (dead) return;
    try {
      if (!e) {
        const w = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
        const AC = w.AudioContext ?? w.webkitAudioContext;
        if (!AC) { dead = true; return; }
        mount(new AC({ latencyHint: 'interactive' }));
        timer = setInterval(() => tick(LOOKAHEAD), 45) as unknown as number;
      }
      const c = e!.ctx as AudioContext;
      if (c.state !== 'running' && c.resume) void c.resume().catch(() => { /* still locked */ });
    } catch { dead = true; e = null; if (timer) clearInterval(timer); }
  };
  const onGesture = (): void => {
    unlock();
    const c = e?.ctx as AudioContext | undefined;
    if (dead || (c && c.state === 'running')) unlisten();
  };
  const GEST = ['pointerdown', 'keydown', 'touchend', 'mousedown'] as const;
  const unlisten = (): void => { if (!listening) return; listening = false; for (const g of GEST) window.removeEventListener(g, onGesture, true); };
  if (ctxOverride) { try { mount(ctxOverride); } catch { dead = true; e = null; } }

  return {
    init(): void {
      if (typeof window === 'undefined' || listening || ctxOverride) return;
      listening = true;
      for (const g of GEST) window.addEventListener(g, onGesture, true);
      document.addEventListener('visibilitychange', () => {
        const c = e?.ctx as AudioContext | undefined;
        if (!c || !c.suspend) return;
        try { if (document.hidden) void c.suspend(); else void c.resume(); } catch { /* ignore */ }
      });
    },
    unlock,
    play(id, opts): void {
      if (!e) return;
      try {
        const r = RECIPES[id];
        if (!r) return;
        const c = e.ctx, now = c.currentTime, delay = Math.max(0, opts?.delay ?? 0), t = now + delay + 0.004;
        if (t - (last[id] ?? -9) < 0.03) return;
        let vol = clamp(opts?.vol ?? 1, 0, 2), pan = 0, far = 0;
        if (opts && opts.x !== undefined && opts.y !== undefined) {
          const dx = opts.x - lx, dy = opts.y - ly, d = Math.hypot(dx, dy);
          if (d >= MAX_DIST) return;
          far = d / MAX_DIST;
          vol *= (1 / (1 + (d / 8) * (d / 8))) * Math.min(1, (1 - far) * 4);
          pan = clamp((dx - dy) / 14, -0.85, 0.85);      // iso: screen-x runs along (x - y)
        }
        if (vol < 0.002) return;
        last[id] = t;
        let p = clamp(opts?.pitch ?? 1, 0.25, 4);
        if (!r.tonal) p *= rnd(0.96, 1.04);
        if (id === 'pickup_wax') { waxN = t - waxAt < 0.55 ? Math.min(waxN + 1, WAX_STEPS.length - 1) : 0; waxAt = t; p *= Math.pow(2, WAX_STEPS[waxN] / 12); }
        prune();
        while (voices.length >= MAX_VOICES) cut(voices.shift()!);
        const g = c.createGain(); g.gain.value = (TRIM[id] ?? 0.2) * vol;
        let head: AudioNode = g;
        if (pan !== 0 && c.createStereoPanner) { const pn = c.createStereoPanner(); pn.pan.value = pan; g.connect(pn); head = pn; }
        head.connect(e.sfx);
        const w = c.createGain(); w.gain.value = Math.min(1, r.wet * (1 + far * 2)); head.connect(w); w.connect(e.sfxSend);
        const v: V = { e, t, out: g, p, end: 0, srcs: [] };
        r.f(v);
        voices.push({ g, srcs: v.srcs!, end: t + v.end + 0.1 });
        const dk = DUCK[id];
        if (dk && duck && vol > 0.5) { const q = duck.gain; q.cancelScheduledValues(t); q.setTargetAtTime(0.4, t, 0.04); q.setTargetAtTime(1, t + dk, 0.45); }
      } catch { /* silent */ }
    },
    setListener(x, y): void { lx = x; ly = y; },
    music(state): void { wantMusic = state; },
    intensity(v): void { wantInt = clamp(Number.isFinite(v) ? v : 0, 0, 1); },
    ambience(id): void { wantAmb = id; },
    setVolumes(master, music, sfx): void {
      vMaster = clamp(master, 0, 1); vMusic = clamp(music, 0, 1); vSfx = clamp(sfx, 0, 1);
      try { applyVolumes(); } catch { /* ignore */ }
    },
    update(): void { if (e && (e.ctx as AudioContext).state !== 'suspended') { prune(); tick(LOOKAHEAD); } },
    _engine: () => e,
    _tick: tick,
    _voices: () => { prune(); return voices.length; },
  };
}
