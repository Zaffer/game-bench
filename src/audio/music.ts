// WRECKLIGHT generative music. Everything is sequenced on the audio clock in fixed steps
// (time = t0 + step * S, so it cannot drift) by Track.pump(), which the AudioSys lookahead
// timer calls. One pitch set throughout (the white keys): D dorian for the sea and the fight,
// A aeolian for the flood, C ionian for the town; reward/ending cadences lift to D major.
//
// The main theme ("The False Light", 3/4, 16 bars) is written out below and quoted by every
// other mood: its head D-A-G / A-C-B is the pluck figure of `ebb`, the bell-lit line of `flood`
// (down a fourth), the B strain of the `town` waltz, the first bar of the `combat` jig, the
// bent bass line of `boss`, the high pings of `deep` and the hymn of `ending`.

import { Core, Voice, mtof, envASR, relTail } from './core.ts';

export type Mood = 'none' | 'title' | 'ebb' | 'flood' | 'town' | 'combat' | 'boss' | 'deep' | 'ending';

// ---------------------------------------------------------------------------- notation

interface Note { m: number; d: number }
type Line = (Note | undefined)[];

const PCS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function pcOf(s: string): number {
  let pc = PCS[s[0]];
  if (s[1] === '#') pc++; else if (s[1] === 'b') pc--;
  return (pc + 12) % 12;
}
function nn(s: string): number {
  const acc = s[1] === '#' || s[1] === 'b' ? 1 : 0;
  let pc = PCS[s[0]];
  if (s[1] === '#') pc++; else if (s[1] === 'b') pc--;
  return 12 * (parseInt(s.slice(1 + acc), 10) + 1) + pc;
}
/** "D4:2 A4:3 G4 | -:2 ..." -> sparse array indexed by step. `name:steps`, `-` is a rest, `|` is decoration. */
export function seq(src: string): Line {
  const out: Line = [];
  let pos = 0;
  for (const tok of src.split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const k = tok.indexOf(':');
    const name = k < 0 ? tok : tok.slice(0, k);
    const d = k < 0 ? 1 : parseInt(tok.slice(k + 1), 10);
    if (name !== '-') out[pos] = { m: nn(name), d };
    pos += d;
  }
  out.length = pos;
  return out;
}

interface Chord { root: number; bass: number; iv: readonly number[] }
const QUAL: Record<string, readonly number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '5': [0, 7, 12], sus2: [0, 2, 7], sus4: [0, 5, 7],
  m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], '7': [0, 4, 7, 10], dim: [0, 3, 6],
};
function chord(sym: string): Chord {
  const parts = sym.split('/');
  const head = parts[0];
  const n = head[1] === '#' || head[1] === 'b' ? 2 : 1;
  const root = pcOf(head.slice(0, n));
  return { root, bass: parts[1] ? pcOf(parts[1]) : root, iv: QUAL[head.slice(n)] ?? QUAL[''] };
}
const chords = (s: string): Chord[] => s.trim().split(/\s+/).map(chord);
/** Lowest midi note >= lo with pitch class pc. */
const low = (pc: number, lo: number): number => lo + (((pc - lo) % 12) + 12) % 12;
/** Close voicing, every chord tone at its lowest position >= lo, ascending. */
function voic(c: Chord, lo: number): number[] {
  const v: number[] = [];
  for (let i = 0; i < c.iv.length; i++) v.push(low(c.root + c.iv[i], lo));
  return v.sort((a, b) => a - b);
}
const WHITE = [0, 2, 4, 5, 7, 9, 11];
/** Move a white-key note by k diatonic steps. */
function dia(m: number, k: number): number {
  const pc = ((m % 12) + 12) % 12;
  let idx = WHITE.indexOf(pc);
  if (idx < 0) idx = WHITE.indexOf(pc - 1);
  const deg = Math.floor(m / 12) * 7 + idx + k;
  return Math.floor(deg / 7) * 12 + WHITE[((deg % 7) + 7) % 7];
}

// ---------------------------------------------------------------------------- track runtime

interface Def {
  /** seconds per step */
  S: number;
  /** track level trim (calibrated by tools/test/audio_check.ts) */
  gain: number;
  /** reverb send */
  rev: number;
  /** fade-in when crossfading from another mood (default 0.9 s; fights come in fast) */
  fadeIn?: number;
  step: (tr: Track, s: number, t: number) => void;
}

export class Track {
  readonly inp: GainNode;
  readonly wet: GainNode;
  readonly S: number;
  readonly voices = new Set<Voice>();
  step = 0;
  /** intensity 0..1 */
  x = 0;
  endAt = Infinity;
  dead = false;
  errors = 0;
  private seed: number;
  private rm = (v: Voice): void => { this.voices.delete(v); };

  constructor(readonly core: Core, readonly def: Def, readonly t0: number, now: number, fadeIn: number) {
    const ctx = core.ctx;
    this.S = def.S;
    this.seed = (Math.random() * 0x7fffffff) | 0;
    this.inp = ctx.createGain();
    this.inp.gain.setValueAtTime(0, now);
    this.inp.gain.linearRampToValueAtTime(def.gain, now + fadeIn);
    this.wet = ctx.createGain();
    this.wet.gain.value = def.rev;
    this.inp.connect(core.musicBus);
    this.inp.connect(this.wet);
    this.wet.connect(core.revMusic);
  }

  /** Deterministic-per-track random in [0,1). */
  rng(): number {
    let z = (this.seed = (this.seed + 0x6d2b79f5) | 0);
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  }

  voice(t: number, vol: number, pan = 0): Voice {
    const v = this.core.voice(this.inp, t, vol, pan);
    v.onEnd = this.rm;
    this.voices.add(v);
    return v;
  }

  pump(now: number, horizon: number): void {
    if (this.dead) return;
    const lim = Math.min(horizon, this.endAt);
    // If the timer stalled (hidden tab), skip what was missed instead of bursting it.
    const behind = now - 0.1 - (this.t0 + this.step * this.S);
    if (behind > 0) this.step += Math.ceil(behind / this.S);
    for (let guard = 0; guard < 256; guard++) {
      const t = this.t0 + this.step * this.S;
      if (t >= lim) break;
      try { this.def.step(this, this.step, t < now ? now : t); } catch { this.errors++; }
      this.step++;
    }
  }

  fadeOut(now: number, dur: number): void {
    const g = this.inp.gain;
    try {
      if (typeof g.cancelAndHoldAtTime === 'function') g.cancelAndHoldAtTime(now);
      else { const v = g.value; g.cancelScheduledValues(now); g.setValueAtTime(v, now); }
      g.linearRampToValueAtTime(0, now + dur);
    } catch { /* ignore */ }
    this.endAt = now + dur;
  }

  kill(): void {
    if (this.dead) return;
    this.dead = true;
    for (const v of Array.from(this.voices)) v.cleanup();
    this.voices.clear();
    try { this.inp.disconnect(); this.wet.disconnect(); } catch { /* ignore */ }
  }
}

// ---------------------------------------------------------------------------- instruments

/** Concertina / reed organ (one or more notes sharing a filter). */
function reedN(tr: Track, t: number, ms: readonly number[], dur: number, vel: number, bright = 1, att = 0.035, rel = 0.12, det = 7, pan = 0): void {
  const v = tr.voice(t, vel, pan);
  const fs: number[] = [];
  for (let i = 0; i < ms.length; i++) fs.push(mtof(ms[i]));
  v.reed(fs, t, dur, 1, bright, att, rel, det);
  v.done();
}
/** Bowed drone: slow attack, dark, slowly opening filter. */
function bowed(tr: Track, t: number, m: number, dur: number, vel: number, cut = 480, att = 1.2, rel = 1.6): void {
  const v = tr.voice(t, vel);
  const f = mtof(m);
  const g = v.gain(0);
  envASR(g.gain, t, 0.3, att, Math.max(0.05, dur - att), rel);
  const lp = v.filt('lowpass', cut, 0.8, g);
  lp.frequency.setValueAtTime(cut * 0.65, t);
  lp.frequency.linearRampToValueAtTime(cut * 1.25, t + dur * 0.55);
  lp.frequency.linearRampToValueAtTime(cut * 0.7, t + dur + rel);
  const life = dur + relTail(rel);
  const a = v.osc('sawtooth', f, t, life, lp); a.detune.value = -6;
  const b = v.osc('sawtooth', f, t, life, lp); b.detune.value = 6;
  v.done();
}
/** Plucked string (cached Karplus-Strong buffer). */
function pluck(tr: Track, t: number, m: number, vel: number, soft = false, pan = 0): void {
  const v = tr.voice(t, vel * 0.5, pan);
  v.buf(tr.core.pluckBuf(m, soft), t);
  v.done();
}
function bassN(tr: Track, t: number, m: number, dur: number, vel: number): void {
  const v = tr.voice(t, vel * 0.45);
  const f = mtof(m);
  v.tone('triangle', f, f, t, dur, 0.7, 0.006);
  const lp = v.filt('lowpass', Math.min(1400, f * 9), 1);
  v.tone('sawtooth', f, f, t, dur, 0.6, 0.006, lp);
  v.done();
}
/** Bodhran: kind 0 = "dum" (centre), 1 = "tak" (edge / tipper). */
function bod(tr: Track, t: number, vel: number, kind: 0 | 1, pan = 0): void {
  const v = tr.voice(t, vel * 0.6, pan);
  if (kind === 0) {
    v.tone('sine', 132, 72, t, 0.22, 1, 0.003);
    v.nz('pink', 'lowpass', 1200, 350, 0.8, t, 0.04, 0.3, 0.001);
  } else {
    v.tone('sine', 196, 132, t, 0.1, 0.55, 0.002);
    v.nz('pink', 'bandpass', 1700, 1100, 1, t, 0.03, 0.35, 0.001);
  }
  v.done();
}
function bigDrum(tr: Track, t: number, vel: number, f = 1): void {
  const v = tr.voice(t, vel * 0.7);
  v.tone('sine', 100 * f, 45 * f, t, 0.55, 0.9, 0.003);
  v.tone('triangle', 150 * f, 60 * f, t, 0.2, 0.7, 0.002);
  v.nz('pink', 'lowpass', 600, 120, 0.8, t, 0.2, 0.4, 0.002);
  v.done();
}
function bellM(tr: Track, t: number, m: number, dur: number, vel: number): void {
  const v = tr.voice(t, vel * 0.3);
  v.bell(mtof(m), t, dur, 1, 0.8);
  v.done();
}
function pingM(tr: Track, t: number, m: number, vel: number, pan = 0): void {
  const v = tr.voice(t, vel * 0.45, pan);
  v.ping(mtof(m), t, 1.8, 1);
  v.done();
}
function shaker(tr: Track, t: number, vel: number): void {
  const v = tr.voice(t, vel * 0.4);
  v.nz('white', 'highpass', 6500, 6500, 0.7, t, 0.04, 1, 0.002);
  v.done();
}
/** Distant hull groan: detuned low saws through a wandering resonance. */
function groan(tr: Track, t: number, f: number, dur: number, vel: number, pan: number): void {
  const v = tr.voice(t, vel, pan);
  const bp = v.filt('bandpass', f * 4, 5);
  bp.frequency.setValueAtTime(f * 3.5, t);
  bp.frequency.linearRampToValueAtTime(f * 6, t + dur * 0.5);
  bp.frequency.linearRampToValueAtTime(f * 3, t + dur);
  const g = v.gain(0, bp);
  envASR(g.gain, t, 0.5, dur * 0.4, dur * 0.2, dur * 0.25);
  const life = dur * 0.6 + relTail(dur * 0.25);
  for (let i = 0; i < 3; i++) {
    const fi = f * (i === 0 ? 1 : i === 1 ? 1.007 : 1.498);
    const o = v.osc(i === 2 ? 'square' : 'sawtooth', fi, t, life, g);
    o.frequency.setValueAtTime(fi, t);
    o.frequency.linearRampToValueAtTime(fi * 0.93, t + dur * 0.6);
    o.frequency.linearRampToValueAtTime(fi * 1.02, t + life);
  }
  v.done();
}

// ---------------------------------------------------------------------------- the theme

const TH_A = 'D4:2 A4:3 G4:1 | A4:2 C5:2 B4:2 | A4:3 G4:1 E4:2 | G4:2 D4:4 | D4:2 A4:3 G4:1 | A4:2 C5:2 D5:2 | C5:3 A4:1 G4:1 E4:1 | D4:6 | ';
const TH_B = 'F4:2 A4:2 C5:2 | E5:3 D5:1 C5:2 | B4:2 D5:3 B4:1 | A4:4 E4:2 | F4:2 A4:3 G4:1 | E4:2 G4:2 C5:2 | A4:3 G4:1 E4:2 | D4:6';
const THEME = seq(TH_A + TH_B);                                    // 16 bars of 3/4 in eighths = 96 steps
const ARP_UP = [0, 1, 2], ARP_TURN = [0, 2, 1];

// ---- title: slow air. Drone, harp arpeggio, the theme on a soft concertina. ----------------
const TITLE_CH = chords('Dm Dm C G Dm F C Dm F C G Am F C Am Dm');
const title: Def = {
  S: 60 / 69 / 2, gain: 0.26, rev: 0.4,
  step(tr, s, t) {
    const S = tr.S, ls = s % 96, bar = (ls / 6) | 0, pos = ls % 6, loop = (s / 96) | 0, x = tr.x;
    const c = TITLE_CH[bar];
    if (pos === 0) {
      if ((bar & 1) === 0) { bowed(tr, t, 38, 12 * S, 0.4, 460); bowed(tr, t, 45, 12 * S, 0.34, 560); }
      bowed(tr, t, low(c.bass, 43), 6 * S, 0.3, 620, 0.8, 1.2);
      if (bar % 8 === 0) bellM(tr, t, 50, 7, bar === 0 ? 0.55 : 0.4);
    }
    if ((pos & 1) === 0) {
      const v = voic(c, 50), k = pos >> 1, odd = bar & 1;
      const idx = (odd ? ARP_TURN : ARP_UP)[k];
      pluck(tr, t, v[idx % v.length] + (k === 2 && odd ? 12 : 0), k === 0 ? 0.5 : 0.36, true, k === 0 ? -0.2 : 0.25);
    } else if (x > 0.5 && bar >= 8) {
      const v = voic(c, 62);
      pluck(tr, t, v[(pos >> 1) % v.length] + 12, 0.2, true, 0.4);
    }
    const n = THEME[ls];
    if (n) {
      // odd loops answer the first strain on plucked strings alone, an octave up
      const solo = (loop & 1) === 1 && bar < 8;
      if (!solo) reedN(tr, t, [n.m], n.d * S * 0.96, 0.62, 1.1, 0.07, 0.25);
      if (solo || bar >= 8) pluck(tr, t, n.m + 12, solo ? 0.6 : 0.3, false, 0.1);
    }
  },
};

// ---- ending: the theme as a hymn. Reed-organ block chords, major cadences. ------------------
const END_CH = chords('Dm F C G Dm F C D F C G Am F C Am D');
const ending: Def = {
  S: 60 / 63 / 2, gain: 0.27, rev: 0.45,
  step(tr, s, t) {
    const S = tr.S, ls = s % 96, bar = (ls / 6) | 0, pos = ls % 6, x = tr.x;
    const c = END_CH[bar];
    if (pos === 0) {
      const b = low(c.bass, 36), v = voic(c, 53);
      reedN(tr, t, [b, b + 12, v[0], v[1], v[2]], 6 * S - 0.06, 0.62, 0.7, 0.12, 0.35, 5);
      if ((bar & 1) === 0) bowed(tr, t, 38, 12 * S, 0.3, 400);
      if (bar % 8 === 0) bellM(tr, t, 62, 6, 0.45);
      if (bar % 8 === 7) bellM(tr, t, 50, 7, 0.5);
    }
    const n = THEME[ls];
    if (n) reedN(tr, t, [n.m + 12, n.m], n.d * S * 0.97, 0.6, 1.3, 0.05, 0.3, 8);
    if (x > 0.3 && (pos & 1) === 0) {
      const v = voic(c, 62), k = pos >> 1;
      pluck(tr, t, v[((bar & 1) ? ARP_TURN : ARP_UP)[k] % v.length], 0.3, true, 0.3);
    }
  },
};

// ---- ebb: daytime on the flats. Sparse, curious plucks over a bowed drone. -----------------
const EBB_CH = chords('Dm7 G Dm C F C G Dm');                     // two bars each
const EBB_MEL = seq(
  'D4 A4 G4:2 -:2 A4 C5 | B4:2 -:6 | ' +                          // the theme's head, left hanging
  '-:2 G4 B4 D5:2 -:2 | B4 A4 G4:2 -:4 | ' +
  'D4 A4 G4:2 -:2 E4 G4 | A4:3 -:5 | ' +
  '-:4 E4 G4 C5:2 | -:2 G4 E4 D4:2 -:2 | ' +
  'F4 A4 C5:2 -:2 A4 C5 | D5:3 -:1 C5 A4 -:2 | ' +
  '-:2 G4 C5 E5:2 -:2 | D5 C5 G4:2 -:4 | ' +
  '-:4 D4 G4 B4:2 | A4:2 G4:2 -:4 | ' +
  'D4 A4 G4 A4 -:4 | D4:4 -:4');
const ebb: Def = {
  S: 60 / 80 / 2, gain: 0.43, rev: 0.4,
  step(tr, s, t) {
    const S = tr.S, ls = s % 128, bar = ls >> 3, pos = ls & 7, loop = (s / 128) | 0, x = tr.x;
    const ph = bar >> 1, c = EBB_CH[ph], root = low(c.bass, 36);
    if (pos === 0 && (bar & 1) === 0) {
      bowed(tr, t, root, 16 * S, 0.24, 320);
      bowed(tr, t, root + 12, 16 * S, 0.34, 620);
      bowed(tr, t, root + 19, 16 * S, 0.26, 720);
      if (x > 0.3) pluck(tr, t, root + 12, 0.45, true, -0.2);
      if (x > 0.65) { const v = voic(c, 57); reedN(tr, t, [v[1], v[2]], 16 * S - 0.4, 0.24, 0.7, 0.9, 0.8); }
    }
    const n = EBB_MEL[ls];
    if (n) {
      const first = (ls & 15) === 0;
      if (first || tr.rng() > 0.1) {
        const up = loop % 3 === 2 && (ph === 1 || ph === 5) ? 12 : 0;
        const pan = (n.m - 67) * 0.03;
        pluck(tr, t, n.m + up, up ? 0.4 : 0.6, false, pan);
        if ((ph & 1) === 1 || x > 0.5) pluck(tr, t + 3 * S, n.m + 12, 0.17, true, -pan * 2);
        if (n.d >= 3) pingM(tr, t + 0.02, n.m + 24, 0.1, 0.3);
      }
    }
    if (x > 0.3) {
      if (pos === 0) bod(tr, t, 0.5, 0);
      else if (pos === 3) bod(tr, t, 0.25, 1, 0.2);
      else if (pos === 6) bod(tr, t, 0.3, 0);
      if (x > 0.65 && (pos === 2 || pos === 5)) bod(tr, t, 0.16, 1, -0.2);
    }
  },
};

// ---- flood: night, the sea is back. Slow, uneasy; low bell and organ swells. ----------------
const FLOOD_CH = chords('Am Am Fmaj7 F Dm Dm Em Em');
const FLOOD_MEL = seq(
  'A3:2 E4:3 D4:1 -:2 | E4:2 G4:2 F4:4 | -:8 | -:4 E4 F4 E4:2 | ' +      // theme head a fourth down: the B is now an F
  'D4:2 A4:3 G4:1 -:2 | A4:2 C5:2 B4:4 | -:2 B4:2 G4:2 E4:2 | E4:6 -:2');
const flood: Def = {
  S: 60 / 54 / 2, gain: 0.35, rev: 0.5,
  step(tr, s, t) {
    const S = tr.S, ls = s % 64, bar = ls >> 3, pos = ls & 7, loop = (s / 64) | 0, x = tr.x;
    const c = FLOOD_CH[bar];
    if (pos === 0) {
      if ((bar & 1) === 0) {
        bowed(tr, t, 33, 16 * S, 0.24, 260);
        bowed(tr, t, 45, 16 * S, 0.42, 420);
        bowed(tr, t, 52, 16 * S, 0.3, 520);
        reedN(tr, t + S, voic(c, 52), 12 * S, 0.34, 0.55, 2.4, 1.6, 6);   // the swell
      }
      if (bar % 4 === 0) bellM(tr, t, 57, 8, 0.7);
      else if (x > 0.5 && bar % 4 === 2) bellM(tr, t, 64, 6, 0.32);
    }
    const n = FLOOD_MEL[ls];
    if (n) {
      if ((loop & 1) === 0) { pluck(tr, t, n.m, 0.6, true, -0.15); pluck(tr, t + 0.03, n.m + 12, 0.12, true, 0.3); }
      else reedN(tr, t, [n.m], n.d * S * 0.95, 0.42, 0.8, 0.15, 0.4);
    }
    if (x > 0.4) {                                                 // heartbeat
      if (pos === 0) bod(tr, t, 0.5, 0);
      else if (pos === 1) bod(tr, t, 0.3, 0);
    }
    if (x > 0.7 && pos === 4 && (bar & 1) === 1) reedN(tr, t, [76, 77], 3 * S, 0.13, 0.6, 0.7, 0.6);
  },
};

// ---- town: Lowmark's concertina waltz. C major, the theme as its second strain. -------------
const TOWN_CH = chords('C C F C Am Dm G G C C F C Am Dm G C  Dm Dm G C F Dm G G Dm Dm G C F G C C');
const TOWN_MEL = seq(
  'E4:2 G4:2 C5:2 | E5:3 D5:1 C5:2 | A4:2 C5:2 F5:2 | E5:4 G4:2 | A4:2 C5:2 E5:2 | D5:3 E5:1 F5:2 | D5:2 B4:2 G4:2 | D5:4 G4:2 | ' +
  'E4:2 G4:2 C5:2 | E5:3 D5:1 C5:2 | A4:2 C5:2 F5:2 | E5:4 C5:2 | A4:3 G4:1 E4:2 | F4:2 A4:2 D5:2 | D5:1 C5:1 B4:2 D5:2 | C5:6 | ' +
  'D4:2 A4:3 G4:1 | A4:2 C5:2 B4:2 | D5:2 B4:2 G4:2 | E4:2 G4:1 A4:1 G4:2 | F4:2 A4:2 C5:2 | D5:3 C5:1 A4:2 | B4:2 A4:2 G4:2 | G4:4 D4:2 | ' +
  'D4:2 A4:3 G4:1 | A4:2 C5:2 D5:2 | B4:2 D5:2 B4:2 | C5:3 B4:1 G4:2 | A4:2 F4:2 A4:2 | G4:2 B4:2 D5:2 | E5:3 D5:1 C5:2 | C5:6');
const town: Def = {
  S: 60 / 126 / 2, gain: 0.49, rev: 0.25,
  step(tr, s, t) {
    const S = tr.S, ls = s % 192, bar = (ls / 6) | 0, pos = ls % 6, x = tr.x;
    const c = TOWN_CH[bar], inB = bar >= 16;
    if (pos === 0) {                                               // oom
      const root = low(c.bass, 36), b = (bar & 1) ? root + 7 : root;
      pluck(tr, t, b, 0.7, true, -0.1);
      bassN(tr, t, b, 2 * S, 0.5);
    } else if (pos === 2 || pos === 4) {                           // pah, pah
      reedN(tr, t, voic(c, 55), S * 1.1, 0.3, 0.8, 0.02, 0.08, 7, 0.15);
    }
    const n = TOWN_MEL[ls];
    if (n) {
      if (!inB) {
        reedN(tr, t, [n.m], n.d * S * 0.92, 0.52, 1.25, 0.03, 0.1, 9, -0.1);
        if (x > 0.7) reedN(tr, t, [dia(n.m, -2)], n.d * S * 0.92, 0.26, 1.1, 0.03, 0.1, 9, 0.2);
      } else {                                                     // second strain on mandolin-ish plucks
        pluck(tr, t, n.m + 12, 0.62, false, -0.1);
        reedN(tr, t, [n.m], n.d * S * 0.92, 0.24, 0.9, 0.04, 0.12, 9, 0.1);
        if (x > 0.7) pluck(tr, t, dia(n.m, -2) + 12, 0.3, false, 0.25);
      }
    }
    if (x > 0.35) {
      if (pos === 0) bod(tr, t, 0.45, 0);
      else if (pos === 4) bod(tr, t, 0.25, 1, 0.2);
      else if (pos === 2) bod(tr, t, 0.14, 1, -0.2);
    }
    if (x > 0.7 && (pos & 1) === 1) {
      const v = voic(c, 67);
      pluck(tr, t, v[(pos >> 1) % v.length], 0.2, true, 0.35);
    }
  },
};

// ---- combat: 6/8 jig. Bodhran, staccato bass, reel fragments that fill in with intensity. ---
const CMB_CH = chords('Dm Dm C C Dm Dm Am Dm F C Dm Am F C G Dm');
const CMB_MEL = seq(
  'D4 A4 A4 G4 A4 B4 | C5 A4 G4 A4 F4 D4 | E4 G4 G4 C5 G4 E4 | G4 E4 C4 E4 G4 E4 | ' +
  'D4 A4 A4 G4 A4 B4 | C5 D5 C5 A4 G4 A4 | C5 A4 G4 E4 G4 E4 | D4:2 D4:1 D4:3 | ' +
  'A4 C5 C5 F5 C5 A4 | G4 C5 E5 C5 G4 E4 | D5 A4 D5 E5 D5 A4 | C5 A4 E4 A4 E4 C4 | ' +
  'A4 C5 C5 F5 C5 A4 | E5 D5 C5 G4 C5 E5 | D5 B4 G4 B4 A4 G4 | D4:2 A4:1 D5:3');
const combat: Def = {
  S: 60 / 132 / 3, gain: 0.43, rev: 0.18, fadeIn: 0.25,
  step(tr, s, t) {
    const S = tr.S, ls = s % 96, bar = (ls / 6) | 0, pos = ls % 6, loop = (s / 96) | 0, x = tr.x;
    const c = CMB_CH[bar], root = low(c.bass, 38);
    // bodhran
    const fill = x > 0.5 && (bar & 7) === 7 && pos >= 3;
    if (fill) {
      const k = pos - 3;
      bigDrum(tr, t, 0.45 + k * 0.12, 1.6 - k * 0.2);
      bod(tr, t + S * 0.5, 0.4 + k * 0.1, 1, 0.2);
    } else if (x < 0.3) {
      if (pos === 0) bod(tr, t, 0.7, 0); else if (pos === 3) bod(tr, t, 0.5, 0); else if (pos === 5) bod(tr, t, 0.25, 1, 0.2);
    } else {
      if (pos === 0) bod(tr, t, 0.9, 0);
      else if (pos === 3) bod(tr, t, 0.7, 0);
      else if (pos === 2 || pos === 5) bod(tr, t, pos === 5 ? 0.45 : 0.4, 1, 0.2);
      else if (x > 0.5) bod(tr, t, 0.22, 1, -0.2);
    }
    if (x > 0.75 && pos === 0 && (bar & 1) === 0) bigDrum(tr, t, 0.6);
    if (x > 0.8) shaker(tr, t, pos % 3 === 0 ? 0.3 : 0.14);
    // staccato bass
    if (pos === 0) bassN(tr, t, root, S * 0.85, 0.85);
    else if (pos === 3) bassN(tr, t, (bar & 1) ? root + 7 : root, S * 0.85, 0.65);
    else if (pos === 2 && x > 0.3) bassN(tr, t, root, S * 0.7, 0.45);
    else if (pos === 5 && x > 0.5) bassN(tr, t, root + 12, S * 0.7, 0.42);
    // pedal
    if (pos === 0 && (bar & 1) === 0) bowed(tr, t, 50, 12 * S, 0.24, 700, 0.3, 0.5);
    // tune
    const n = CMB_MEL[ls];
    if (n) {
      if (x < 0.3) {
        // fragments only: the theme-headed bars of the first strain, plucked; second strain rests
        if (bar < 8 && (bar & 3) < 2) pluck(tr, t, n.m, 0.55, false, 0.1);
        else if (bar === 15) pluck(tr, t, n.m, 0.5, false, 0.1);
      } else {
        reedN(tr, t, [n.m], n.d * S * 0.8, 0.5, 1.5, 0.012, 0.06, 5, 0.1);
        if (x >= 0.7 || (loop & 1) === 1) pluck(tr, t, n.m + 12, 0.36, false, -0.2);
      }
    }
    // off-beat chord stabs
    if (x > 0.55 && (pos === 2 || pos === 5)) reedN(tr, t, voic(c, 57), S * 0.6, 0.24, 0.9, 0.01, 0.05, 7, -0.25);
  },
};

// ---- boss: 12/8, lower and heavier. D pedal under Eb / Ab, the theme bent out of shape. -----
const BOSS_CH = chords('D5 D5 Eb/D Dm F/D Eb/D Dm Ab/D');
const BOSS_MEL = seq(
  'D3:3 A3:6 G3:3 | A3:3 C4:3 B3:3 Bb3:3 | Eb4:6 D4:3 Bb3:3 | A3:9 -:3 | ' +
  'D4:3 A4:6 G4:3 | Ab4:3 G4:3 Eb4:6 | D4:3 F4:3 E4:3 D4:3 | Ab3:6 A3:6');
const BOSS_PEDAL = [1, 0, 0.5, 0.8, 0, 0.5, 1, 0, 0.5, 0.8, 0.5, 0.5];
const boss: Def = {
  S: 60 / 104 / 3, gain: 0.33, rev: 0.3, fadeIn: 0.25,
  step(tr, s, t) {
    const S = tr.S, ls = s % 96, bar = (ls / 12) | 0, pos = ls % 12, x = tr.x;
    const c = BOSS_CH[bar];
    const pv = BOSS_PEDAL[pos];
    if (pv > 0) bassN(tr, t, 38, S * 0.75, pv * 0.8);
    const fill = (bar & 3) === 3 && pos >= 8;
    if (fill) bigDrum(tr, t, 0.55 + (pos - 8) * 0.13, 1.7 - (pos - 8) * 0.22);
    else if (pos === 0) bigDrum(tr, t, 1);
    else if (pos === 6) bigDrum(tr, t, 0.8, 1.1);
    else if (pos === 3 || pos === 9) bod(tr, t, 0.7, 0);
    else if (x > 0.5 && (pos === 10 || pos === 11 || pos === 5)) bod(tr, t, 0.4, 1, 0.2);
    if (x > 0.8 && (pos & 1) === 1) shaker(tr, t, 0.16);
    if (pos === 0) {
      const v = voic(c, 45);
      reedN(tr, t, [low(c.bass, 38), v[0], v[1], v[2]], 12 * S - 0.1, 0.42, 0.55, 0.06, 0.3, 9);
      if ((bar & 1) === 0) { bowed(tr, t, 38, 24 * S, 0.3, 320, 0.6, 1); bowed(tr, t, 50, 24 * S, 0.3, 560, 0.6, 1); }
      if ((bar & 3) === 0) bellM(tr, t, 50, 6, 0.55);
    }
    const n = BOSS_MEL[ls];
    if (n) {
      if (x > 0.35) reedN(tr, t, [n.m, n.m - 12], n.d * S * 0.94, 0.5, 1.0, 0.03, 0.15, 10);
      else reedN(tr, t, [n.m - 12], n.d * S * 0.94, 0.4, 0.9, 0.04, 0.15, 10);
      if (x > 0.7) pluck(tr, t, n.m + 12, 0.4, false, 0.2);
    }
    // high semitone tremolo over the dissonant bars
    if (x > 0.7 && (bar === 2 || bar === 5 || bar === 7)) {
      reedN(tr, t, [81], S * 0.4, 0.1, 1.2, 0.01, 0.04, 4, 0.4);
      reedN(tr, t + S * 0.5, [82], S * 0.4, 0.1, 1.2, 0.01, 0.04, 4, 0.4);
    }
  },
};

// ---- deep: no pulse to speak of. Drones, distant hull groans, glim pings quoting the theme. --
const DEEP_PINGS: readonly (readonly [number, number])[] = [
  [3, 86], [5, 93], [6, 91], [20, 93], [35, 93], [37, 96], [38, 95], [39, 93], [52, 91], [54, 88], [59, 86],
];
const DEEP_COLOUR = [51, 53, 56, 48];
const deep: Def = {
  S: 0.5, gain: 0.3, rev: 0.6,
  step(tr, s, t) {
    const ls = s % 64, x = tr.x;
    if (ls % 16 === 0) {
      bowed(tr, t, 38, 9, 0.42, 260, 3, 4);
      bowed(tr, t, 45, 9, 0.4, 340, 3, 4);
      bowed(tr, t, 50, 9, 0.3, 460, 3.5, 4);
    }
    if (ls % 32 === 8) bowed(tr, t, DEEP_COLOUR[(tr.rng() * 4) | 0], 7, 0.22, 480, 3, 3);
    if ((ls === 6 || ls === 27 || ls === 45) && tr.rng() < 0.75) {
      groan(tr, t + tr.rng() * 1.5, 52 + tr.rng() * 50, 2.6 + tr.rng() * 1.6, 0.4, tr.rng() * 1.4 - 0.7);
    }
    if (x > 0.7 && ls % 8 === 2 && tr.rng() < 0.5) groan(tr, t, 70 + tr.rng() * 60, 2 + tr.rng(), 0.3, tr.rng() * 1.6 - 0.8);
    for (let i = 0; i < DEEP_PINGS.length; i++) {
      const pg = DEEP_PINGS[i];
      if (pg[0] !== ls) continue;
      if (tr.rng() < 0.8) {
        const pan = tr.rng() * 1.2 - 0.6, tt = t + tr.rng() * 0.12;
        pingM(tr, tt, pg[1], 0.34, pan);
        pingM(tr, tt + 0.37, pg[1], 0.13, -pan);
        pingM(tr, tt + 0.74, pg[1], 0.05, pan);
      }
    }
    if (x > 0.4 && ls % 4 === 0) bigDrum(tr, t, 0.32, 0.8);
    if (x > 0.7 && ls % 16 === 12) reedN(tr, t, [62, 63], 3, 0.15, 0.4, 1.5, 1.2);
  },
};

const DEFS: Partial<Record<Mood, Def>> = { title, ebb, flood, town, combat, boss, deep, ending };

/** For tests: every written line and the length it must have. */
export const _LINES: readonly (readonly [string, number, number])[] = [
  ['theme', THEME.length, 96], ['ebb', EBB_MEL.length, 128], ['flood', FLOOD_MEL.length, 64],
  ['town', TOWN_MEL.length, 192], ['combat', CMB_MEL.length, 96], ['boss', BOSS_MEL.length, 96],
  ['title_ch', TITLE_CH.length, 16], ['end_ch', END_CH.length, 16], ['ebb_ch', EBB_CH.length, 8],
  ['flood_ch', FLOOD_CH.length, 8], ['town_ch', TOWN_CH.length, 32], ['cmb_ch', CMB_CH.length, 16], ['boss_ch', BOSS_CH.length, 8],
];

// ---------------------------------------------------------------------------- manager

export class Music {
  mood: Mood = 'none';
  intensity = 0;
  errors = 0;
  private cur: Track | null = null;
  private dying: Track[] = [];

  constructor(private core: Core) {}

  setMood(m: Mood, now: number): void {
    if (m === this.mood) return;
    this.mood = m;
    const had = this.cur !== null;
    if (this.cur) { this.cur.fadeOut(now, 1.5); this.dying.push(this.cur); this.cur = null; }
    const def = DEFS[m];
    if (!def) return;
    this.cur = new Track(this.core, def, now + 0.12, now, had ? def.fadeIn ?? 0.9 : 0.3);
    this.cur.x = this.intensity;
  }

  pump(now: number, horizon: number): void {
    const c = this.cur;
    if (c) { c.x = this.intensity; c.pump(now, horizon); }
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const d = this.dying[i];
      d.pump(now, horizon);
      if (now >= d.endAt + 0.05) { this.errors += d.errors; d.kill(); this.dying.splice(i, 1); }
    }
  }

  stats(): { tracks: number; voices: number; errors: number } {
    let voices = 0, errors = this.errors;
    if (this.cur) { voices += this.cur.voices.size; errors += this.cur.errors; }
    for (const d of this.dying) { voices += d.voices.size; errors += d.errors; }
    return { tracks: (this.cur ? 1 : 0) + this.dying.length, voices, errors };
  }

  dispose(): void {
    if (this.cur) this.cur.kill();
    for (const d of this.dying) d.kill();
    this.cur = null; this.dying.length = 0; this.mood = 'none';
  }
}
