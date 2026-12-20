// Gloamwick audio engine: context graph, shared buffers (noise, reverb IR, plucked strings) and the
// handful of synthesis primitives every SFX recipe, instrument and ambience event is built from.
// Everything is generated at runtime — there are no audio files.

export type Ctx = BaseAudioContext;
export const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const rnd = (a: number, b: number): number => a + (b - a) * Math.random();

/** A build context: "play these layers starting at `t` into `out`, pitched by `p`". */
export interface V {
  e: Engine;
  t: number;
  out: AudioNode;
  p: number;
  /** longest layer end, seconds after `t` (written by the primitives) */
  end: number;
  /** every started source, so a stolen voice can be cut; null = untracked (music / ambience) */
  srcs: AudioScheduledSourceNode[] | null;
}

interface KS { buf: AudioBuffer; rate: number }

export const WHITE = 0, PINK = 1, BROWN = 2;

export class Engine {
  readonly ctx: Ctx;
  readonly sr: number;
  /** everything sums here, then compressor -> safety clipper -> destination */
  readonly master: GainNode;
  /** last node before the destination (tests tap it with an AnalyserNode) */
  readonly out: AudioNode;
  readonly sfx: GainNode; readonly music: GainNode; readonly amb: GainNode;
  /** reverb sends (their gains track the bus volumes so the wet signal obeys the sliders) */
  readonly sfxSend: GainNode; readonly musicSend: GainNode; readonly ambSend: GainNode;
  readonly noise: AudioBuffer[];
  private ksCache = new Map<number, KS>();

  constructor(ctx: Ctx, limiter: boolean) {
    this.ctx = ctx; this.sr = ctx.sampleRate;
    const master = this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -15; comp.knee.value = 12; comp.ratio.value = 4;
    comp.attack.value = 0.004; comp.release.value = 0.22;
    const post = ctx.createGain(); post.gain.value = 1.4;   // measured: the mix peaked at 0.24 / RMS -32 dBFS with 0.62 (too quiet next to other web audio); the soft clipper below keeps peaks < 1
    master.connect(comp); comp.connect(post);
    if (limiter) {
      // Soft safety clipper: transparent below 0.6, asymptotically 0.98 — the output can never reach full scale.
      const pre = ctx.createGain(); pre.gain.value = 0.5;
      const sh = ctx.createWaveShaper();
      const n = 4097, curve = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = ((i / (n - 1)) * 2 - 1) * 2, ax = Math.abs(x);
        const y = ax <= 0.6 ? ax : 0.6 + 0.38 * Math.tanh((ax - 0.6) / 0.38);
        curve[i] = x < 0 ? -y : y;
      }
      sh.curve = curve;
      post.connect(pre); pre.connect(sh); sh.connect(ctx.destination);
      this.out = sh;
    } else { post.connect(ctx.destination); this.out = post; }

    this.sfx = ctx.createGain(); this.music = ctx.createGain(); this.amb = ctx.createGain();
    this.sfx.connect(master); this.music.connect(master); this.amb.connect(master);

    const verb = ctx.createConvolver(); verb.normalize = true; verb.buffer = makeIR(ctx);
    const ret = ctx.createGain(); ret.gain.value = 0.85;
    verb.connect(ret); ret.connect(master);
    this.sfxSend = ctx.createGain(); this.musicSend = ctx.createGain(); this.ambSend = ctx.createGain();
    this.sfxSend.connect(verb); this.musicSend.connect(verb); this.ambSend.connect(verb);

    this.noise = [makeNoise(ctx, WHITE), makeNoise(ctx, PINK), makeNoise(ctx, BROWN)];
  }

  /** Karplus-Strong plucked string rendered once per pitch. kind 0 = harp (long, warm), 1 = pizzicato (short, dull), 2 = dulcimer (bright, medium). */
  ks(midi: number, kind: number): KS {
    const key = midi * 4 + kind;
    let k = this.ksCache.get(key);
    if (k) return k;
    const sr = this.sr, f = mtof(midi), N = Math.max(2, Math.round(sr / f - 0.5));
    const t60 = kind === 1 ? 0.34 : kind === 2 ? clamp(1.5 - (midi - 40) * 0.02, 0.5, 1.5) : clamp(3.4 - (midi - 36) * 0.045, 0.9, 3.4);
    const secs = kind === 1 ? 0.42 : Math.min(2.1, t60 * 0.85);
    const g = Math.pow(10, -3 / (t60 * f));
    const n = Math.floor(sr * secs), buf = this.ctx.createBuffer(1, n, sr), d = buf.getChannelData(0), ring = new Float32Array(N);
    const soft = kind === 1 ? 0.42 : kind === 2 ? 0.85 : clamp(0.22 + (midi - 36) * 0.011, 0.22, 0.75);
    let lp = 0, mean = 0, peak = 0;
    for (let i = 0; i < N; i++) { lp += soft * (Math.random() * 2 - 1 - lp); ring[i] = lp; mean += lp; }
    mean /= N;
    for (let i = 0; i < N; i++) { ring[i] -= mean; const a = Math.abs(ring[i]); if (a > peak) peak = a; }
    const norm = peak > 0 ? 1 / peak : 1;
    for (let i = 0; i < N; i++) ring[i] *= norm;
    let idx = 0;
    const fadeN = Math.floor(sr * 0.04);
    for (let i = 0; i < n; i++) {
      const cur = ring[idx], nx = ring[idx + 1 === N ? 0 : idx + 1];
      d[i] = i > n - fadeN ? cur * ((n - i) / fadeN) : cur;
      ring[idx] = (cur + nx) * 0.5 * g;
      if (++idx === N) idx = 0;
    }
    k = { buf, rate: (f * (N + 0.5)) / sr };
    this.ksCache.set(key, k);
    return k;
  }
}

function makeNoise(ctx: Ctx, kind: number): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.floor(sr * 2.5), x = 4096, raw = new Float32Array(n + x);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < n + x; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === WHITE) raw[i] = w;
    else if (kind === PINK) {
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.13; b6 = w * 0.115926;
    } else { last = (last + 0.02 * w) / 1.02; raw[i] = last * 3.2; }
  }
  const buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = raw[i];
  // seamless loop: blend the head with the continuation past the tail
  for (let i = 0; i < x; i++) { const w = i / x; d[i] = raw[i] * w + raw[n + i] * (1 - w); }
  return buf;
}

/** Synthetic hall: a few early reflections, then exponentially decaying noise that darkens as it dies. */
function makeIR(ctx: Ctx): AudioBuffer {
  const sr = ctx.sampleRate, secs = 2.7, n = Math.floor(sr * secs), buf = ctx.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const a = 0.12 + 0.8 * Math.exp(-t / 0.45);
      lp += a * (Math.random() * 2 - 1 - lp);
      d[i] = lp * Math.exp(-t / 0.4) * Math.min(1, t / 0.018);
    }
    for (let k = 0; k < 7; k++) {
      const at = Math.floor(sr * (0.007 + Math.random() * 0.07));
      d[at] += (Math.random() < 0.5 ? -1 : 1) * (0.7 - k * 0.07);
    }
    const fade = Math.floor(sr * 0.2);
    for (let i = 0; i < fade; i++) d[n - 1 - i] *= i / fade;
  }
  return buf;
}

// ------------------------------------------------------------------------------------------------
// primitives
// ------------------------------------------------------------------------------------------------

function env(p: AudioParam, t: number, a: number, hold: number, d: number, g: number): void {
  if (g < 1e-5) g = 1e-5;
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(g, t + a);
  if (hold > 0) p.setValueAtTime(g, t + a + hold);
  p.exponentialRampToValueAtTime(g * 0.001, t + a + hold + d);
}
function mark(v: V, s: AudioScheduledSourceNode, t0: number, len: number): void {
  s.start(t0); s.stop(t0 + len + 0.03);
  if (v.srcs) v.srcs.push(s);
  const end = t0 - v.t + len + 0.03;
  if (end > v.end) v.end = end;
}

/** Oscillator: frequency f0 -> f1 (exponential, over `glide` s), linear attack `a`, optional `hold`, exponential decay `d`. */
export function tone(v: V, type: OscillatorType, f0: number, f1: number, glide: number, a: number, d: number, g: number,
  at = 0, hold = 0, dest: AudioNode = v.out): OscillatorNode {
  const c = v.e.ctx, t = v.t + at, o = c.createOscillator(), gn = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(1, f0 * v.p), t);
  if (f1 !== f0 && glide > 0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1 * v.p), t + glide);
  env(gn.gain, t, a, hold, d, g);
  o.connect(gn); gn.connect(dest);
  mark(v, o, t, a + hold + d);
  return o;
}

/** Looped noise (WHITE/PINK/BROWN) through one biquad whose frequency sweeps f0 -> f1. Returns the filter for further automation. */
export function nz(v: V, kind: number, ft: BiquadFilterType, f0: number, f1: number, glide: number, q: number, a: number, d: number, g: number,
  at = 0, hold = 0, dest: AudioNode = v.out): BiquadFilterNode {
  const c = v.e.ctx, t = v.t + at, s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
  s.buffer = v.e.noise[kind]; s.loop = true;
  f.type = ft; f.Q.value = q;
  f.frequency.setValueAtTime(clamp(f0 * v.p, 20, 18000), t);
  if (f1 !== f0 && glide > 0) f.frequency.exponentialRampToValueAtTime(clamp(f1 * v.p, 20, 18000), t + glide);
  env(gn.gain, t, a, hold, d, g);
  s.connect(f); f.connect(gn); gn.connect(dest);
  const len = a + hold + d;
  s.start(t, Math.random() * 2); s.stop(t + len + 0.03);
  if (v.srcs) v.srcs.push(s);
  const end = at + len + 0.03;
  if (end > v.end) v.end = end;
  return f;
}

/** Two-operator FM: carrier f0 -> f1, modulator at carrier*ratio, index i0 -> i1 across the envelope. */
export function fm(v: V, f0: number, f1: number, glide: number, ratio: number, i0: number, i1: number, a: number, d: number, g: number,
  at = 0, hold = 0, dest: AudioNode = v.out): OscillatorNode {
  const c = v.e.ctx, t = v.t + at, car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), gn = c.createGain();
  const fa = Math.max(1, f0 * v.p), fb = Math.max(1, f1 * v.p), len = a + hold + d;
  car.frequency.setValueAtTime(fa, t); mod.frequency.setValueAtTime(fa * ratio, t);
  if (fb !== fa && glide > 0) {
    car.frequency.exponentialRampToValueAtTime(fb, t + glide);
    mod.frequency.exponentialRampToValueAtTime(fb * ratio, t + glide);
  }
  mg.gain.setValueAtTime(Math.max(0.01, i0 * fa * ratio), t);
  mg.gain.exponentialRampToValueAtTime(Math.max(0.01, i1 * fb * ratio), t + a + hold + d * 0.4);
  env(gn.gain, t, a, hold, d, g);
  mod.connect(mg); mg.connect(car.frequency); car.connect(gn); gn.connect(dest);
  mark(v, mod, t, len); mark(v, car, t, len);
  return car;
}

/** Sum of sine partials (ratios of `f`) with per-partial gain; higher partials die sooner unless `decays` is given. */
export function partials(v: V, f: number, ratios: readonly number[], gains: readonly number[], decay: number, a: number, g: number,
  at = 0, dest: AudioNode = v.out, decays?: readonly number[]): void {
  for (let i = 0; i < ratios.length; i++) {
    const d = decays ? decays[i] * decay : decay / (1 + i * 0.45);
    tone(v, 'sine', f * ratios[i], f * ratios[i], 0, a, d, g * gains[i], at, 0, dest);
  }
}

/** Tremolo stage: returns a gain node (connected to `dest`) whose level wobbles at `rate` Hz by `depth` (0..1). */
export function trem(v: V, rate: number, depth: number, dur: number, at = 0, dest: AudioNode = v.out, type: OscillatorType = 'sine'): GainNode {
  const c = v.e.ctx, t = v.t + at, g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
  g.gain.value = 1 - depth * 0.5; l.type = type; l.frequency.value = rate; lg.gain.value = depth * 0.5;
  l.connect(lg); lg.connect(g.gain); g.connect(dest);
  mark(v, l, t, dur);
  return g;
}

/** Vibrato: wobble an oscillator's pitch by `cents` at `rate` Hz, fading in after `delay` s. */
export function vib(v: V, o: OscillatorNode, rate: number, cents: number, dur: number, at = 0, delay = 0): void {
  const c = v.e.ctx, t = v.t + at, l = c.createOscillator(), lg = c.createGain();
  l.frequency.value = rate;
  lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + delay); lg.gain.linearRampToValueAtTime(cents, t + delay + 0.12);
  l.connect(lg); lg.connect(o.detune);
  mark(v, l, t, dur);
}

/** Static filter stage for routing several layers through one body resonance. */
export function filt(v: V, type: BiquadFilterType, f: number, q: number, dest: AudioNode = v.out): BiquadFilterNode {
  const b = v.e.ctx.createBiquadFilter();
  b.type = type; b.frequency.value = clamp(f * v.p, 20, 18000); b.Q.value = q;
  b.connect(dest);
  return b;
}

/** Plucked string (Karplus-Strong buffer). */
export function pluck(v: V, midi: number, g: number, at = 0, kind = 0, dest: AudioNode = v.out): void {
  const c = v.e.ctx, t = v.t + at, k = v.e.ks(midi, kind), s = c.createBufferSource(), gn = c.createGain();
  s.buffer = k.buf; s.playbackRate.value = k.rate * v.p; gn.gain.value = g;
  s.connect(gn); gn.connect(dest);
  s.start(t);
  if (v.srcs) v.srcs.push(s);
  const end = at + k.buf.duration / (k.rate * v.p);
  if (end > v.end) v.end = end;
}

/** Glockenspiel / music-box bar: FM strike that settles into a pure tone, plus a faint detuned octave. */
export function glock(v: V, f: number, d: number, g: number, at = 0, dest: AudioNode = v.out): void {
  fm(v, f, f, 0, 3.51, 1.6, 0.02, 0.002, d, g, at, 0, dest);
  tone(v, 'sine', f * 2.004, f * 2.004, 0, 0.002, d * 0.45, g * 0.22, at, 0, dest);
}

/** Marimba-ish wooden bar: fundamental + fast-dying 4th harmonic + a soft mallet thock. */
export function wood(v: V, f: number, d: number, g: number, at = 0, dest: AudioNode = v.out): void {
  tone(v, 'sine', f, f, 0, 0.002, d, g, at, 0, dest);
  tone(v, 'sine', f * 3.98, f * 3.98, 0, 0.001, d * 0.22, g * 0.3, at, 0, dest);
  nz(v, WHITE, 'bandpass', 1400, 1400, 0, 3, 0.001, 0.014, g * 0.5, at, 0, dest);
}

/** Church-bell partial set (hum, prime, tierce, quint, nominal, ...). The minor-third "tierce" is what makes it a bell. */
export const BELL_R = [0.5, 1, 1.183, 1.506, 2, 2.514, 2.662, 3.011, 4.166, 5.433, 6.796];
export const BELL_G = [0.55, 1, 0.6, 0.35, 0.75, 0.25, 0.3, 0.22, 0.2, 0.12, 0.08];
export const BELL_D = [1.5, 1, 0.85, 0.6, 0.55, 0.4, 0.36, 0.3, 0.2, 0.14, 0.1];
export function bell(v: V, f: number, decay: number, g: number, at = 0, dest: AudioNode = v.out): void {
  partials(v, f, BELL_R, BELL_G, decay, 0.003, g, at, dest, BELL_D);
  // slow beating: a second, slightly sharp copy of the three strongest partials
  tone(v, 'sine', f * 0.5 + 0.4, f * 0.5 + 0.4, 0, 0.003, decay * 1.5, g * 0.3, at, 0, dest);
  tone(v, 'sine', f + 0.7, f + 0.7, 0, 0.003, decay, g * 0.5, at, 0, dest);
  tone(v, 'sine', f * 2 + 1.1, f * 2 + 1.1, 0, 0.003, decay * 0.55, g * 0.35, at, 0, dest);
  // clapper
  nz(v, WHITE, 'bandpass', f * 5, f * 3, 0.03, 1.2, 0.001, 0.04, g * 0.7, at, 0, dest);
}
