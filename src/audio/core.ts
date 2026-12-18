// WRECKLIGHT audio core: graph, buses, cached buffers, and the Voice builder every
// SFX recipe / music instrument / ambience one-shot is made from.
// Nothing here touches `window` or AudioContext at import time.

export type NoiseKind = 'white' | 'pink' | 'brown';
type Dest = AudioNode | AudioParam;

export const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
export const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

/** 0 -> peak (linear, `a` s) -> -60 dB (exponential, `d` s) -> 0. */
export function envAD(p: AudioParam, t: number, peak: number, a: number, d: number): void {
  if (d < 0.004) d = 0.004;
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + a);
  p.exponentialRampToValueAtTime(Math.max(peak * 0.001, 1e-6), t + a + d);
  p.linearRampToValueAtTime(0, t + a + d + 0.008);
}

/** 0 -> peak (linear `a`) -> hold -> exponential release with T60 ~ 1.7*r. */
export function envASR(p: AudioParam, t: number, peak: number, a: number, hold: number, r: number): void {
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + a);
  p.setTargetAtTime(0, t + a + Math.max(0, hold), r / 4);
}
/** Seconds a source must outlive the start of an envASR release. */
export const relTail = (r: number): number => r * 1.7 + 0.02;

export function sweep(p: AudioParam, t: number, v0: number, v1: number, dur: number): void {
  p.setValueAtTime(Math.max(v0, 0.01), t);
  p.exponentialRampToValueAtTime(Math.max(v1, 0.01), t + dur);
}

export interface CoreStats { created: number; ended: number; nodes: number }

export class Core {
  readonly ctx: BaseAudioContext;
  readonly sr: number;
  readonly hasPan: boolean;
  readonly master: GainNode;
  readonly sfxBus: GainNode;
  readonly musicBus: GainNode;
  readonly ambBus: GainNode;
  readonly revSfx: GainNode;
  readonly revMusic: GainNode;
  readonly revAmb: GainNode;
  readonly comp: DynamicsCompressorNode;
  /** Last node before the destination (tests tap it). */
  readonly out: AudioNode;
  readonly stats: CoreStats = { created: 0, ended: 0, nodes: 0 };
  private all: AudioNode[] = [];
  private noiseBufs: Partial<Record<NoiseKind, AudioBuffer>> = {};
  private plucks = new Map<number, AudioBuffer>();
  private curves = new Map<number, Float32Array<ArrayBuffer>>();

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    this.sr = ctx.sampleRate;
    this.hasPan = typeof ctx.createStereoPanner === 'function';
    const g = (v: number): GainNode => { const n = ctx.createGain(); n.gain.value = v; this.all.push(n); return n; };

    this.master = g(1);
    this.sfxBus = g(1); this.musicBus = g(1); this.ambBus = g(1);
    this.sfxBus.connect(this.master); this.musicBus.connect(this.master); this.ambBus.connect(this.master);

    // One shared reverb; each bus has its own send input so volume sliders also scale the wet path.
    const conv = ctx.createConvolver();
    conv.buffer = this.makeIR(2.3);
    const revOut = g(1.6);
    this.revSfx = g(1); this.revMusic = g(1); this.revAmb = g(1);
    this.revSfx.connect(conv); this.revMusic.connect(conv); this.revAmb.connect(conv);
    conv.connect(revOut); revOut.connect(this.master);

    // master -> limiter-ish compressor -> makeup trim -> soft-clip safety -> destination
    const comp = this.comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 16;
    comp.attack.value = 0.003; comp.release.value = 0.15;
    const post = g(POST_GAIN);
    const clip = ctx.createWaveShaper();
    clip.curve = softClipCurve();
    this.master.connect(comp); comp.connect(post); post.connect(clip); clip.connect(ctx.destination);
    this.out = clip;
    this.all.push(conv, comp, clip);
  }

  dispose(): void {
    for (const n of this.all) { try { n.disconnect(); } catch { /* ignore */ } }
    this.all.length = 0;
    this.plucks.clear();
    this.noiseBufs = {};
  }

  voice(dest: AudioNode, t: number, vol: number, pan = 0): Voice {
    return new Voice(this, dest, t, vol, pan);
  }

  // ---- cached buffers -------------------------------------------------------------------

  noiseBuf(kind: NoiseKind): AudioBuffer {
    let b = this.noiseBufs[kind];
    if (b) return b;
    const sr = this.sr, len = Math.floor(sr * 3), xf = Math.floor(sr * 0.08);
    const raw = new Float32Array(len + xf);
    if (kind === 'white') {
      for (let i = 0; i < raw.length; i++) raw[i] = Math.random() * 2 - 1;
    } else if (kind === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < raw.length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.16;
        b6 = w * 0.115926;
      }
    } else {
      let y = 0;
      for (let i = 0; i < raw.length; i++) {
        y = (y + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        raw[i] = y * 3.2;
      }
    }
    b = this.ctx.createBuffer(1, len, sr);
    const d = b.getChannelData(0);
    // Crossfade the tail into the head so the loop seam does not click.
    for (let i = 0; i < len; i++) d[i] = raw[i];
    for (let i = 0; i < xf; i++) { const k = i / xf; d[i] = raw[i] * k + raw[len + i] * (1 - k); }
    // Same power for every colour (float buffers may exceed +-1; nothing clips before the master).
    let ms = 0, mean = 0;
    for (let i = 0; i < len; i++) mean += d[i];
    mean /= len;
    for (let i = 0; i < len; i++) { d[i] -= mean; ms += d[i] * d[i]; }
    const s = 0.5 / Math.sqrt(ms / len + 1e-12);
    for (let i = 0; i < len; i++) d[i] *= s;
    this.noiseBufs[kind] = b;
    return b;
  }

  /** Karplus-Strong plucked string, rendered once per pitch at half sample rate and cached. */
  pluckBuf(midi: number, soft = false): AudioBuffer {
    const key = midi * 2 + (soft ? 1 : 0);
    let b = this.plucks.get(key);
    if (b) return b;
    const sr = Math.max(8000, Math.round(this.sr / 2));
    const f = Math.min(mtof(midi), sr * 0.4);
    const t60 = clamp(4.4 - midi * 0.04, 1.1, 2.8);
    const len = Math.floor(sr * Math.min(t60, 2.2));
    // Loop filter y = g*((1-b)*d0 + b*d1). b = 0.5 is the classic average; high strings use a
    // smaller b so the filter costs the fundamental ~0.8 nepers/s instead of killing it.
    const w = 2 * Math.PI * f / sr;
    const q = Math.min(0.25, 1.6 / (w * w * f));
    const bb = (1 - Math.sqrt(1 - 4 * q)) / 2;
    const L = sr / f - Math.atan2(bb * Math.sin(w), 1 - bb + bb * Math.cos(w)) / w;
    // Fractional part of the loop delay via a first-order allpass (lossless, exact at the fundamental).
    const Li = Math.floor(L - 0.1), Lf = L - Li, pre = Li + 2;
    const C = Math.sin((1 - Lf) * w / 2) / Math.sin((1 + Lf) * w / 2);
    const h = new Float32Array(pre + len);
    // Excitation: two-pole lowpassed noise, cutoff tracks pitch so low strings are not harpsichord-bright.
    const a = 1 - Math.exp(-2 * Math.PI * Math.min(f * (soft ? 3 : 6), sr * 0.45) / sr);
    let l1 = 0, l2 = 0, mean = 0;
    for (let i = 0; i < pre; i++) { l1 += a * (Math.random() * 2 - 1 - l1); l2 += a * (l1 - l2); h[i] = l2; mean += l2; }
    mean /= pre;
    for (let i = 0; i < pre; i++) h[i] -= mean;
    const g = Math.pow(10, -3 / (f * t60));
    let x1 = h[pre - Li - 1], ap1 = x1;
    for (let n = pre; n < pre + len; n++) {
      const x = h[n - Li];
      const ap = C * x + x1 - C * ap1;
      h[n] = g * (ap + (ap1 - ap) * bb);
      x1 = x; ap1 = ap;
    }
    let pk = 1e-6;
    for (let i = 0; i < len; i++) { const x = Math.abs(h[i]); if (x > pk) pk = x; }
    b = this.ctx.createBuffer(1, len, sr);
    const d = b.getChannelData(0);
    const s = 0.9 / pk, fade = Math.floor(len * 0.15), att = Math.min(pre, Math.floor(sr * 0.002));
    for (let i = 0; i < len; i++) {
      let e = 1;
      if (i < att) e = i / att;
      else if (i > len - fade) e = (len - i) / fade;
      d[i] = h[i] * s * e;
    }
    this.plucks.set(key, b);
    return b;
  }

  shaperCurve(drive: number): Float32Array<ArrayBuffer> {
    let c = this.curves.get(drive);
    if (c) return c;
    const n = 1025; c = new Float32Array(n);
    const norm = Math.tanh(drive);
    for (let i = 0; i < n; i++) c[i] = Math.tanh(drive * (i / (n - 1) * 2 - 1)) / norm;
    this.curves.set(drive, c);
    return c;
  }

  private makeIR(t60: number): AudioBuffer {
    const sr = this.sr, len = Math.floor(sr * (t60 + 0.3));
    const b = this.ctx.createBuffer(2, len, sr);
    const pre = Math.floor(sr * 0.012);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let lp = 0;
      for (let i = pre; i < len; i++) {
        const t = (i - pre) / sr;
        const a = 0.55 * Math.exp(-t * 1.8) + 0.07;      // tail gets darker
        lp += a * (Math.random() * 2 - 1 - lp);
        d[i] = lp * Math.pow(10, -3 * t / t60) * Math.min(1, t / 0.004);
      }
    }
    return b;
  }
}

/**
 * Trim after the compressor. The node applies its own makeup gain (x1.68 for these settings, measured in
 * tools/test/audio_check.ts); 0.85 keeps about +3 dB of it, so the limiter ceiling sits near -6 dBFS.
 */
export const POST_GAIN = 0.85;

function softClipCurve(): Float32Array<ArrayBuffer> {
  const n = 2049, c = new Float32Array(n), knee = 0.7, room = 0.28;
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1) * 2 - 1, a = Math.abs(x);
    const y = a <= knee ? a : knee + room * Math.tanh((a - knee) / room);
    c[i] = x < 0 ? -y : y;
  }
  return c;
}

/**
 * One sounding event: a small sub-graph that ends in `out`. All sources are scheduled at build
 * time; when the last one ends every node is disconnected, so nothing leaks.
 */
export class Voice {
  readonly out: GainNode;
  readonly core: Core;
  readonly t0: number;
  readonly vol: number;
  end: number;
  dur = 0;
  name = '';
  prio = 1;
  dead = false;
  onEnd: ((v: Voice) => void) | null = null;
  private nodes: AudioNode[] = [];
  private srcs: AudioScheduledSourceNode[] = [];
  private pending = 0;
  private ctx: BaseAudioContext;
  private srcEnded = (): void => { if (--this.pending <= 0) this.cleanup(); };

  constructor(core: Core, dest: AudioNode, t0: number, vol: number, pan = 0) {
    this.core = core; this.t0 = t0; this.vol = vol; this.end = t0;
    const ctx = this.ctx = core.ctx;
    this.out = ctx.createGain();
    this.out.gain.value = vol;
    this.nodes.push(this.out);
    if (pan !== 0 && core.hasPan) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      this.nodes.push(p);
      this.out.connect(p); p.connect(dest);
    } else this.out.connect(dest);
  }

  /** Call once the graph is built. */
  done(): this {
    const s = this.core.stats;
    s.created++; s.nodes += this.nodes.length;
    this.dur = this.end - this.t0;
    if (this.pending <= 0) this.cleanup();
    return this;
  }

  /** Fast fade and early stop (voice stealing). */
  kill(now: number, fade = 0.03): void {
    if (this.dead) return;
    const g = this.out.gain;
    try { g.cancelScheduledValues(now); g.setTargetAtTime(0, now, fade / 3); } catch { /* ignore */ }
    for (const s of this.srcs) { try { s.stop(now + fade * 2); } catch { /* ignore */ } }
    this.end = Math.min(this.end, now + fade * 2);
  }

  /** Stop and disconnect everything right now. */
  cleanup(): void {
    if (this.dead) return;
    this.dead = true;
    for (const s of this.srcs) { s.onended = null; try { s.stop(); } catch { /* ignore */ } }
    for (const n of this.nodes) { try { n.disconnect(); } catch { /* ignore */ } }
    const st = this.core.stats;
    st.ended++; st.nodes -= this.nodes.length;
    this.nodes.length = 0; this.srcs.length = 0;
    const cb = this.onEnd; this.onEnd = null;
    if (cb) cb(this);
  }

  // ---- node primitives (built back-to-front: pass the destination, default = voice out) ----

  private link<T extends AudioNode>(n: T, dest?: Dest): T {
    this.nodes.push(n);
    n.connect((dest ?? this.out) as AudioNode);
    return n;
  }
  private src<T extends AudioScheduledSourceNode>(s: T, stopAt: number): T {
    this.srcs.push(s); this.pending++;
    s.onended = this.srcEnded;
    if (stopAt > this.end) this.end = stopAt;
    return s;
  }

  gain(v = 1, dest?: Dest): GainNode {
    const g = this.ctx.createGain(); g.gain.value = v;
    return this.link(g, dest);
  }
  filt(type: BiquadFilterType, f: number, q = 0.7, dest?: Dest): BiquadFilterNode {
    const b = this.ctx.createBiquadFilter();
    b.type = type; b.frequency.value = clamp(f, 10, this.core.sr * 0.45); b.Q.value = q;
    return this.link(b, dest);
  }
  shaper(drive: number, dest?: Dest): WaveShaperNode {
    const w = this.ctx.createWaveShaper();
    w.curve = this.core.shaperCurve(drive);
    return this.link(w, dest);
  }
  osc(type: OscillatorType, f: number, t: number, dur: number, dest?: Dest): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.value = clamp(f, 1, this.core.sr * 0.45);
    this.link(o, dest);
    o.start(t); o.stop(t + dur);
    return this.src(o, t + dur);
  }
  noise(kind: NoiseKind, t: number, dur: number, dest?: Dest, rate = 1): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource();
    const b = this.core.noiseBuf(kind);
    s.buffer = b; s.loop = true; s.playbackRate.value = rate;
    this.link(s, dest);
    s.start(t, Math.random() * (b.duration - 0.2)); s.stop(t + dur);
    return this.src(s, t + dur);
  }
  buf(b: AudioBuffer, t: number, dest?: Dest, rate = 1): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource();
    s.buffer = b; s.playbackRate.value = rate;
    this.link(s, dest);
    s.start(t);
    const stopAt = t + b.duration / rate + 0.02;
    s.stop(stopAt);
    return this.src(s, stopAt);
  }
  /** Reverb send from the voice output. */
  send(bus: AudioNode, amt: number): void {
    const g = this.ctx.createGain(); g.gain.value = amt;
    this.nodes.push(g);
    this.out.connect(g); g.connect(bus);
  }
  /** Low-frequency (or audio-rate) modulator into a param. */
  lfo(type: OscillatorType, rate: number, depth: number, t: number, dur: number, param: AudioParam): OscillatorNode {
    const g = this.gain(depth, param);
    return this.osc(type, rate, t, dur, g);
  }

  // ---- layered building blocks ------------------------------------------------------------

  /** Oscillator with a pitch glide f0->f1 over `dur` and an attack/decay envelope. */
  tone(type: OscillatorType, f0: number, f1: number, t: number, dur: number, peak: number, a = 0.004, dest?: Dest): OscillatorNode {
    const g = this.gain(0, dest);
    envAD(g.gain, t, peak, a, dur - a);
    const o = this.osc(type, f0, t, dur + 0.03, g);
    if (f1 !== f0) sweep(o.frequency, t, f0, f1, dur);
    return o;
  }
  /** Sustained oscillator (attack / hold / release). */
  sus(type: OscillatorType, f: number, t: number, dur: number, peak: number, a: number, r: number, dest?: Dest): OscillatorNode {
    const g = this.gain(0, dest);
    envASR(g.gain, t, peak, a, dur - a, r);
    return this.osc(type, f, t, dur + relTail(r), g);
  }
  /** Filtered noise burst with filter sweep f0->f1 and attack/decay envelope. Returns the filter. */
  nz(kind: NoiseKind, ftype: BiquadFilterType, f0: number, f1: number, q: number, t: number, dur: number, peak: number, a = 0.004, dest?: Dest): BiquadFilterNode {
    const g = this.gain(0, dest);
    envAD(g.gain, t, peak, a, dur - a);
    const f = this.filt(ftype, f0, q, g);
    if (f1 !== f0) sweep(f.frequency, t, clamp(f0, 10, this.core.sr * 0.45), clamp(f1, 10, this.core.sr * 0.45), dur);
    this.noise(kind, t, dur + 0.03, f);
    return f;
  }
  /** Two-operator FM (metallic / glassy). */
  fm(fc: number, ratio: number, index: number, t: number, dur: number, peak: number, a = 0.003, dest?: Dest): OscillatorNode {
    const car = this.tone('sine', fc, fc, t, dur, peak, a, dest);
    const mg = this.gain(0, car.frequency);
    const dev = index * fc * ratio;
    mg.gain.setValueAtTime(dev, t);
    mg.gain.exponentialRampToValueAtTime(Math.max(dev * 0.04, 0.01), t + dur);
    this.osc('sine', fc * ratio, t, dur + 0.03, mg);
    return car;
  }
  /** Additive bell with inharmonic partials (hum, prime, tierce, quint, nominal ...) and slow beating. */
  bell(f: number, t: number, dur: number, peak: number, bright = 1, dest?: Dest): void {
    const g = this.gain(peak, dest);
    this.tone('sine', f * 0.5, f * 0.5, t, dur, 0.32, 0.006, g);
    this.tone('sine', f, f, t, dur * 0.85, 0.55, 0.003, g);
    this.tone('sine', f * 1.004 + 0.4, f * 1.004 + 0.4, t, dur * 0.8, 0.3, 0.003, g);
    this.tone('sine', f * 1.19, f * 1.19, t, dur * 0.6, 0.38, 0.002, g);
    this.tone('sine', f * 1.5, f * 1.5, t, dur * 0.45, 0.22, 0.002, g);
    this.tone('sine', f * 2.0, f * 2.0, t, dur * 0.38, 0.34 * bright, 0.002, g);
    this.tone('sine', f * 2.74, f * 2.74, t, dur * 0.22, 0.2 * bright, 0.001, g);
    this.tone('sine', f * 4.07, f * 4.07, t, dur * 0.12, 0.12 * bright, 0.001, g);
  }
  /** Small glassy chime / glim ping. */
  ping(f: number, t: number, dur: number, peak: number, dest?: Dest): void {
    this.tone('sine', f, f, t, dur, peak, 0.003, dest);
    this.tone('sine', f * 2.76, f * 2.76, t, dur * 0.45, peak * 0.22, 0.002, dest);
    this.tone('sine', f * 5.4, f * 5.4, t, dur * 0.18, peak * 0.08, 0.001, dest);
  }
  /** Concertina / reed-organ: paired detuned saws per note through one lowpass. */
  reed(freqs: readonly number[], t: number, dur: number, peak: number, bright = 1, att = 0.035, rel = 0.12, det = 7, dest?: Dest): void {
    const g = this.gain(0, dest);
    envASR(g.gain, t, peak * 0.3 / Math.sqrt(freqs.length), att, Math.max(0.01, dur - att), rel);
    let top = 0;
    for (let i = 0; i < freqs.length; i++) if (freqs[i] > top) top = freqs[i];
    const cut = Math.min(7500, bright * (1000 + top * 2.6));
    const lp = this.filt('lowpass', cut, 1.1, g);
    // bellows: the tone opens slightly as the note speaks
    lp.frequency.setValueAtTime(cut * 0.7, t);
    lp.frequency.linearRampToValueAtTime(cut, t + att + 0.05);
    const life = dur + relTail(rel);
    for (let i = 0; i < freqs.length; i++) {
      const a = this.osc('sawtooth', freqs[i], t, life, lp); a.detune.value = -det;
      const b = this.osc('sawtooth', freqs[i], t, life, lp); b.detune.value = det;
    }
  }
}
