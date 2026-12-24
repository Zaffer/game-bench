// BAD PENNY — audio engine. Everything is synthesized at runtime with the Web Audio API.
// Named export `audio`. No assets, no deps. All methods are silent no-ops if audio is unavailable.

let ctx = null, dead = false, userSuspended = false, timer = 0;
let master, comp, sfxBus, musicBus, duckG, sRev, mRev, mDelay;
let bufW, bufB, bufC, shapeCurve, hasPan = false;
const vols = { master: 0.8, sfx: 0.9, music: 0.7 };
const voices = [], mvoices = [];
const MAXV = 32;
const R = Math.random;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ───────────────────────────── buffers ─────────────────────────────
function makeBuffers() {
  const sr = ctx.sampleRate, n = sr * 2;
  bufW = ctx.createBuffer(1, n, sr); bufB = ctx.createBuffer(1, n, sr); bufC = ctx.createBuffer(1, n, sr);
  const w = bufW.getChannelData(0), b = bufB.getChannelData(0), c = bufC.getChannelData(0);
  let last = 0, env = 0;
  for (let i = 0; i < n; i++) {
    const x = R() * 2 - 1;
    w[i] = x;
    last = (last + 0.02 * x) / 1.02; b[i] = last * 3.5;
    if (R() < 0.0009) env = 0.3 + R() * 0.7; // sparse debris / vinyl crackle
    c[i] = (R() * 2 - 1) * env; env *= 0.992 - R() * 0.03;
  }
  // loop seam for brown noise
  for (let i = 0; i < 2000; i++) { const k = i / 2000; b[n - 2000 + i] = b[n - 2000 + i] * (1 - k) + b[i] * k; }
  // reverb impulse: stereo decaying noise, darkening over time
  const len = Math.floor(sr * 2.4), ir = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch); let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len, k = 0.55 - 0.45 * t;
      lp += k * ((R() * 2 - 1) - lp);
      d[i] = lp * Math.pow(1 - t, 2.6) * (i < 400 ? i / 400 : 1) * 1.6;
    }
  }
  shapeCurve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = (i / 511.5) - 1; shapeCurve[i] = Math.tanh(x * 3) / Math.tanh(3); }
  return ir;
}
const BUF = (k) => (k === 'b' ? bufB : k === 'c' ? bufC : bufW);

// ───────────────────────────── voice primitives ─────────────────────────────
// v = { out, n:[nodes], s:[sources], t, end, p }
function env(g, t0, t1, peak, o) {
  const a = Math.min((o && o.a) || 0.003, (t1 - t0) * 0.95), gg = g.gain;
  peak = Math.max(peak, 0.0002);
  gg.setValueAtTime(0, t0);
  gg.linearRampToValueAtTime(peak, t0 + a);
  if (o && o.s) { // sustain, then linear release of o.s seconds
    const r = Math.min(o.s, (t1 - t0 - a) * 0.9);
    gg.setValueAtTime(peak, t1 - r); gg.linearRampToValueAtTime(0, t1);
  } else gg.exponentialRampToValueAtTime(0.0001, t1);
}
function filt(v, type, f, q) {
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = clamp(f, 20, 18000); fl.Q.value = q == null ? 0.7 : q;
  v.n.push(fl); return fl;
}
function sweep(param, f1, f2, t0, t1) {
  param.setValueAtTime(clamp(f1, 20, 18000), t0);
  if (f2 && f2 !== f1) param.exponentialRampToValueAtTime(clamp(f2, 20, 18000), t1);
}
// Tone: oscillator with pitch + amp envelope. o: {a,s,ft,fm:[ratio,index,decayMul],vib:[hz,depthHz],lp,hp,bp,q,det,to}
function T(v, type, f, f2, t, d, g, o) {
  const t0 = v.t + t, t1 = t0 + d, p = v.p, fa = Math.max(1, f * p);
  const os = ctx.createOscillator(); os.type = type;
  os.frequency.setValueAtTime(fa, t0);
  if (f2 && f2 !== f) os.frequency.exponentialRampToValueAtTime(Math.max(1, f2 * p), t0 + d * ((o && o.ft) || 1));
  const gn = ctx.createGain(); env(gn, t0, t1, g, o);
  let lastN = os;
  if (o) {
    if (o.det) os.detune.value = o.det;
    if (o.fm) {
      const m = ctx.createOscillator(), mg = ctx.createGain(), dep = Math.max(0.01, o.fm[1] * fa * o.fm[0]);
      m.frequency.value = fa * o.fm[0]; mg.gain.setValueAtTime(dep, t0);
      if (o.fm[2]) mg.gain.exponentialRampToValueAtTime(Math.max(0.01, dep * o.fm[2]), t1);
      m.connect(mg); mg.connect(os.frequency); m.start(t0); m.stop(t1 + 0.03); v.s.push(m); v.n.push(m, mg);
    }
    if (o.vib) {
      const m = ctx.createOscillator(), mg = ctx.createGain();
      m.frequency.value = o.vib[0]; mg.gain.value = o.vib[1];
      m.connect(mg); mg.connect(os.frequency); m.start(t0); m.stop(t1 + 0.03); v.s.push(m); v.n.push(m, mg);
    }
    const fs = o.lp || o.hp || o.bp;
    if (fs) {
      const fl = filt(v, o.lp ? 'lowpass' : o.hp ? 'highpass' : 'bandpass', 1000, o.q);
      if (fs.length) sweep(fl.frequency, fs[0], fs[1], t0, t0 + d * (fs[2] || 1)); else fl.frequency.value = clamp(fs, 20, 18000);
      os.connect(fl); lastN = fl;
    }
  }
  lastN.connect(gn); gn.connect((o && o.to) || v.out);
  os.start(t0); os.stop(t1 + 0.03);
  v.s.push(os); v.n.push(os, gn);
  if (t1 + 0.06 > v.end) v.end = t1 + 0.06;
  return os;
}
// Noise: filtered noise burst. type = filter type. o: {q,a,s,buf:'w'|'b'|'c',to,rate}
function N(v, type, f, f2, t, d, g, o) {
  const t0 = v.t + t, t1 = t0 + d;
  const src = ctx.createBufferSource(); src.buffer = BUF(o && o.buf); src.loop = true;
  if (o && o.rate) src.playbackRate.value = o.rate;
  const fl = filt(v, type, f, o && o.q);
  sweep(fl.frequency, f, f2, t0, t1);
  const gn = ctx.createGain(); env(gn, t0, t1, g, o);
  src.connect(fl); fl.connect(gn); gn.connect((o && o.to) || v.out);
  src.start(t0, R() * 1.5); src.stop(t1 + 0.03);
  v.s.push(src); v.n.push(src, gn);
  if (t1 + 0.06 > v.end) v.end = t1 + 0.06;
  return src;
}
function drv(v, pre, post) { // waveshaper → v.out; returns input node
  const i = ctx.createGain(), ws = ctx.createWaveShaper(), o = ctx.createGain();
  i.gain.value = pre || 1.5; ws.curve = shapeCurve; o.gain.value = post || 0.7;
  i.connect(ws); ws.connect(o); o.connect(v.out); v.n.push(i, ws, o); return i;
}
function killVoice(v) {
  for (let i = 0; i < v.s.length; i++) { try { v.s[i].stop(); } catch (e) { /* already stopped */ } }
  for (let i = 0; i < v.n.length; i++) { try { v.n[i].disconnect(); } catch (e) { /* noop */ } }
  v.n.length = 0; v.s.length = 0;
}
function sweepVoices(list, now) {
  for (let i = list.length - 1; i >= 0; i--) if (now > list[i].end) { killVoice(list[i]); list[i] = list[list.length - 1]; list.pop(); }
}

// ───────────────────────────── SFX recipes ─────────────────────────────
const SFX = Object.create(null);
// m: {gap (s), jit (random pitch spread), rev (reverb send), vol, duck:[amount,ms]}
const def = (name, m, fn) => { SFX[name] = { fn, gap: m.gap == null ? 0.03 : m.gap, jit: m.jit || 0, rev: m.rev || 0, vol: m.vol == null ? 1 : m.vol, duck: m.duck, last: -9 }; };
const clickN = (v, t, g, f) => N(v, 'highpass', f || 4000, 0, t, 0.012, g);
const thud = (v, t, f, d, g) => T(v, 'sine', f, f * 0.33, t, d, g, { ft: 0.6 });
const metal = (v, t, f, d, g, idx) => T(v, 'sine', f, 0, t, d, g, { fm: [2.76, idx || 2.5, 0.1] });

def('shoot_rivet', { gap: 0.03, jit: 0.1, vol: 0.8 }, (v) => {
  clickN(v, 0, 0.5, 3000);
  T(v, 'square', 190, 62, 0, 0.07, 0.4, { lp: [1800, 400] });
  T(v, 'triangle', 95, 44, 0, 0.12, 0.7);
  N(v, 'bandpass', 2600, 700, 0.015, 0.13, 0.2, { q: 1.2 }); // pneumatic exhaust
  metal(v, 0.004, 1700, 0.05, 0.07, 1.5);
});
def('shoot_pulse', { gap: 0.03, jit: 0.07, vol: 0.75 }, (v) => {
  clickN(v, 0, 0.3, 5000);
  T(v, 'sawtooth', 950, 130, 0, 0.1, 0.32, { lp: [4200, 700] });
  T(v, 'sine', 230, 52, 0, 0.15, 0.7, { ft: 0.7 });
  T(v, 'square', 1900, 320, 0, 0.05, 0.08);
});
def('shoot_scatter', { gap: 0.05, jit: 0.1, vol: 0.85, rev: 0.12 }, (v) => {
  const d = drv(v, 1.8, 0.65);
  N(v, 'lowpass', 4200, 280, 0, 0.3, 0.9, { to: d });
  N(v, 'highpass', 4500, 0, 0, 0.035, 0.5);
  T(v, 'sine', 150, 36, 0, 0.24, 0.9, { to: d, ft: 0.6 });
  N(v, 'bandpass', 900, 300, 0.02, 0.2, 0.3, { buf: 'c', q: 0.6 });
});
def('shoot_rail', { gap: 0.08, jit: 0.04, rev: 0.5, vol: 0.9 }, (v) => {
  T(v, 'sine', 420, 3400, 0, 0.06, 0.16, { a: 0.04 });
  N(v, 'highpass', 2200, 0, 0.06, 0.05, 0.9);
  T(v, 'sawtooth', 2600, 70, 0.06, 0.38, 0.4, { lp: [9000, 500] });
  T(v, 'sine', 120, 30, 0.06, 0.55, 0.85);
  N(v, 'bandpass', 2000, 380, 0.08, 1.1, 0.22, { q: 2.5 });
  T(v, 'sine', 1320, 1290, 0.06, 0.9, 0.05, { fm: [1.5, 1.2, 0.05] });
});
def('shoot_missile', { gap: 0.06, jit: 0.08, vol: 0.8, rev: 0.15 }, (v) => {
  thud(v, 0, 130, 0.11, 0.5);
  N(v, 'bandpass', 380, 2600, 0, 0.48, 0.5, { q: 1.2, a: 0.1 });
  T(v, 'sawtooth', 85, 230, 0, 0.42, 0.2, { lp: 900, a: 0.05 });
  N(v, 'highpass', 5000, 0, 0.02, 0.3, 0.12, { a: 0.05 });
});
def('enemy_shoot', { gap: 0.04, jit: 0.1, vol: 0.8 }, (v) => {
  T(v, 'square', 1350, 480, 0, 0.09, 0.16, { hp: 600 });
  T(v, 'sine', 720, 340, 0, 0.07, 0.16);
  N(v, 'bandpass', 3200, 0, 0, 0.03, 0.1, { q: 2 });
});
def('hit', { gap: 0.035, jit: 0.25, vol: 0.55 }, (v) => {
  metal(v, 0, 3100, 0.04, 0.2, 1.2);
  clickN(v, 0, 0.25, 6000);
  T(v, 'triangle', 900, 480, 0, 0.03, 0.14);
});
def('hit_shield', { gap: 0.04, jit: 0.15, vol: 0.6, rev: 0.15 }, (v) => {
  T(v, 'sine', 1800, 2700, 0, 0.15, 0.2, { fm: [1.72, 0.5, 0.2] });
  T(v, 'sine', 2793, 0, 0, 0.22, 0.07);
  N(v, 'bandpass', 5200, 0, 0, 0.08, 0.16, { q: 4 });
});
def('hit_rock', { gap: 0.04, jit: 0.25, vol: 0.7 }, (v) => {
  T(v, 'sine', 135, 52, 0, 0.1, 0.55);
  N(v, 'lowpass', 750, 180, 0, 0.09, 0.55);
  N(v, 'bandpass', 1400, 0, 0, 0.05, 0.1, { buf: 'c' });
});
def('explode_s', { gap: 0.04, jit: 0.2, vol: 0.8, rev: 0.15 }, (v) => {
  clickN(v, 0, 0.4, 3000);
  T(v, 'sine', 165, 38, 0, 0.24, 0.85, { ft: 0.6 });
  N(v, 'lowpass', 3000, 240, 0, 0.32, 0.7);
  N(v, 'bandpass', 2400, 900, 0.03, 0.35, 0.35, { buf: 'c', q: 0.5 });
});
def('explode_m', { gap: 0.06, jit: 0.15, vol: 0.95, rev: 0.35 }, (v) => {
  const d = drv(v, 2, 0.7);
  clickN(v, 0, 0.5, 2500);
  T(v, 'sine', 125, 30, 0, 0.5, 1, { to: d, ft: 0.6 });
  N(v, 'lowpass', 2400, 140, 0, 0.7, 0.8, { to: d });
  N(v, 'bandpass', 950, 300, 0, 0.45, 0.3, { q: 0.8 });
  N(v, 'bandpass', 2600, 700, 0.05, 0.75, 0.5, { buf: 'c', q: 0.5 });
});
def('explode_l', { gap: 0.15, jit: 0.08, vol: 1, rev: 0.6, duck: [0.5, 900] }, (v) => {
  const d = drv(v, 2.4, 0.75);
  N(v, 'highpass', 1800, 0, 0, 0.07, 0.8);
  T(v, 'sine', 95, 22, 0, 1.7, 1, { to: d, ft: 0.5 });
  T(v, 'sine', 70, 26, 0.2, 1.2, 0.7, { to: d, ft: 0.5 });
  N(v, 'lowpass', 2000, 70, 0, 2.5, 0.9, { to: d });
  N(v, 'lowpass', 220, 60, 0, 3.2, 0.9, { buf: 'b', a: 0.2 });
  N(v, 'bandpass', 2800, 500, 0.05, 2.4, 0.6, { buf: 'c', q: 0.4 });
  N(v, 'bandpass', 600, 200, 0.3, 1.8, 0.4, { buf: 'c', q: 0.5, rate: 0.5 });
});
def('dash', { gap: 0.08, jit: 0.1, vol: 0.5 }, (v) => {
  N(v, 'bandpass', 500, 3200, 0, 0.3, 0.5, { q: 0.8, a: 0.04 });
  N(v, 'highpass', 5000, 0, 0, 0.16, 0.14);
  T(v, 'sine', 210, 85, 0, 0.18, 0.3);
});
def('tether_fire', { gap: 0.08, jit: 0.06, vol: 0.7 }, (v) => {
  for (let i = 0; i < 5; i++) { N(v, 'bandpass', 2400 + i * 250, 0, i * 0.017, 0.012, 0.35, { q: 3 }); T(v, 'square', 380 + i * 60, 0, i * 0.017, 0.01, 0.1); }
  T(v, 'triangle', 500, 290, 0.08, 0.38, 0.3, { fm: [2.01, 1.8, 0.05], ft: 0.25 });
  T(v, 'sawtooth', 250, 146, 0.08, 0.3, 0.1, { bp: 900, q: 4, ft: 0.25 });
});
def('tether_latch', { gap: 0.06, jit: 0.08, vol: 0.8 }, (v) => {
  clickN(v, 0, 0.5, 2500); clickN(v, 0.045, 0.3, 3500);
  metal(v, 0, 520, 0.2, 0.3, 3);
  metal(v, 0.045, 780, 0.12, 0.15, 2);
  T(v, 'sine', 115, 68, 0, 0.1, 0.55);
});
def('tether_release', { gap: 0.06, jit: 0.1, vol: 0.6 }, (v) => {
  N(v, 'bandpass', 800, 5200, 0, 0.12, 0.4, { q: 2, a: 0.08 });
  N(v, 'highpass', 6000, 0, 0.1, 0.025, 0.3);
  T(v, 'triangle', 300, 520, 0, 0.1, 0.12);
});
def('tether_snap', { gap: 0.08, jit: 0.1, vol: 0.8, rev: 0.2 }, (v) => {
  N(v, 'highpass', 3000, 0, 0, 0.03, 0.7);
  T(v, 'sawtooth', 720, 85, 0, 0.26, 0.3, { lp: [5000, 600] });
  T(v, 'triangle', 380, 120, 0, 0.45, 0.25, { fm: [2.01, 2.5, 0.05] });
});
def('yank', { gap: 0.1, jit: 0.06, vol: 0.8 }, (v) => {
  T(v, 'sawtooth', 170, 640, 0, 0.28, 0.2, { lp: 2200, a: 0.03, vib: [38, 25] });
  N(v, 'bandpass', 1500, 3000, 0, 0.28, 0.1, { q: 3, a: 0.1 });
  thud(v, 0.28, 150, 0.22, 0.85);
  N(v, 'lowpass', 950, 200, 0.28, 0.13, 0.5);
  metal(v, 0.28, 410, 0.15, 0.12, 2);
});
def('vent', { gap: 0.2, jit: 0.05, vol: 0.95, rev: 0.4, duck: [0.25, 500] }, (v) => {
  N(v, 'highpass', 2500, 0, 0, 0.04, 0.7);
  N(v, 'bandpass', 5200, 650, 0, 1.15, 0.7, { q: 0.7, a: 0.02 });
  N(v, 'highpass', 7000, 0, 0, 0.55, 0.3);
  T(v, 'sine', 100, 34, 0, 0.6, 0.8, { ft: 0.6 });
  T(v, 'sawtooth', 540, 68, 0, 0.7, 0.18, { lp: [3000, 300] });
  N(v, 'bandpass', 1800, 500, 0.1, 0.9, 0.25, { buf: 'c', q: 0.6 });
});
def('overheat', { gap: 0.3, vol: 0.8 }, (v) => {
  for (let i = 0; i < 3; i++) T(v, 'square', i & 1 ? 660 : 880, 0, i * 0.09, 0.065, 0.16, { s: 0.01, lp: 2600 });
  N(v, 'highpass', 3000, 1200, 0.22, 0.85, 0.3, { a: 0.05 });
  T(v, 'sine', 320, 66, 0.22, 0.55, 0.3);
});
def('heat_warn', { gap: 0.25, vol: 0.6 }, (v) => {
  T(v, 'square', 1040, 0, 0, 0.05, 0.13, { s: 0.01, lp: 2400 });
  T(v, 'square', 1040, 0, 0.085, 0.05, 0.13, { s: 0.01, lp: 2400 });
});
def('pickup', { gap: 0.025, vol: 1 }, (v) => {
  T(v, 'sine', 1320, 0, 0, 0.1, 0.18);
  T(v, 'sine', 1980, 0, 0.018, 0.07, 0.1);
  T(v, 'triangle', 660, 0, 0, 0.05, 0.1);
});
def('pickup_rare', { gap: 0.1, vol: 1.2, rev: 0.5 }, (v) => {
  const ns = [86, 93, 98, 102, 105]; // D6 A6 D7 F#7 A7
  for (let i = 0; i < ns.length; i++) T(v, 'sine', mtof(ns[i]), 0, i * 0.045, 0.55, 0.11, { fm: [3, 0.8, 0.05] });
  N(v, 'bandpass', 8000, 0, 0, 0.45, 0.04, { buf: 'c', q: 2 });
  T(v, 'triangle', mtof(74), 0, 0, 0.4, 0.1);
});
def('ui_move', { gap: 0.02, vol: 1.1 }, (v) => { T(v, 'sine', 660, 720, 0, 0.045, 0.12); N(v, 'bandpass', 3000, 0, 0, 0.012, 0.05); });
def('ui_ok', { gap: 0.03, vol: 1.1 }, (v) => { T(v, 'sine', 587.3, 0, 0, 0.08, 0.14); T(v, 'sine', 880, 0, 0.055, 0.14, 0.14); T(v, 'triangle', 1760, 0, 0.055, 0.06, 0.03); });
def('ui_back', { gap: 0.03, vol: 1.1 }, (v) => { T(v, 'sine', 587.3, 0, 0, 0.07, 0.13); T(v, 'sine', 392, 0, 0.055, 0.13, 0.14); });
def('ui_deny', { gap: 0.08, vol: 0.9 }, (v) => { T(v, 'square', 155, 0, 0, 0.08, 0.16, { s: 0.02, lp: 900 }); T(v, 'square', 146, 0, 0.1, 0.11, 0.16, { s: 0.03, lp: 900 }); });
def('ui_tab', { gap: 0.03, vol: 1.1 }, (v) => { N(v, 'bandpass', 1800, 0, 0, 0.022, 0.16, { q: 1.5 }); T(v, 'sine', 440, 540, 0, 0.055, 0.1); });
def('comms_open', { gap: 0.1, vol: 0.9 }, (v) => {
  clickN(v, 0, 0.25, 3000);
  N(v, 'bandpass', 2300, 1800, 0, 0.16, 0.28, { q: 1.5, s: 0.02 });
  N(v, 'bandpass', 1200, 0, 0.02, 0.12, 0.12, { buf: 'c', q: 1 });
  T(v, 'sine', 1480, 0, 0.15, 0.06, 0.12, { s: 0.015 });
});
def('comms_blip', { gap: 0.025, jit: 0.16, vol: 1.3 }, (v) => {
  T(v, 'sawtooth', 220, 205, 0, 0.05, 0.16, { bp: 950 * Math.sqrt(v.p), q: 2.2, a: 0.006, s: 0.02 });
  T(v, 'square', 440, 0, 0, 0.03, 0.02);
});
def('level_up', { gap: 0.3, vol: 1.1, rev: 0.45 }, (v) => {
  const ns = [62, 65, 69, 74, 78];
  for (let i = 0; i < 5; i++) { T(v, 'triangle', mtof(ns[i]), 0, i * 0.07, i === 4 ? 0.7 : 0.22, 0.16); T(v, 'sine', mtof(ns[i] + 12), 0, i * 0.07, i === 4 ? 0.6 : 0.15, 0.07); }
  T(v, 'sine', mtof(81), 0, 0.28, 0.7, 0.08); T(v, 'sine', mtof(86), 0, 0.28, 0.8, 0.07);
  N(v, 'bandpass', 7000, 0, 0.28, 0.5, 0.03, { buf: 'c', q: 2 });
});
def('craft_done', { gap: 0.2, vol: 0.75, rev: 0.3 }, (v) => {
  metal(v, 0, 1250, 0.09, 0.2, 2); clickN(v, 0, 0.3); metal(v, 0.12, 1500, 0.09, 0.2, 2); clickN(v, 0.12, 0.3);
  T(v, 'sine', 880, 0, 0.26, 0.25, 0.14, { fm: [3.5, 0.6, 0.05] });
  T(v, 'sine', 1174.7, 0, 0.36, 0.6, 0.15, { fm: [3.5, 0.6, 0.05] });
});
def('dice_roll', { gap: 0.15, vol: 1.3 }, (v) => {
  let t = 0;
  for (let i = 0; i < 10; i++) {
    const g = 0.35 * (1 - i * 0.05) * (0.6 + R() * 0.4);
    N(v, 'bandpass', 1700 + R() * 2200, 0, t, 0.02, g, { q: 3 });
    T(v, 'sine', 800 + R() * 900, 0, t, 0.016, g * 0.4);
    t += 0.025 + R() * 0.035 + i * 0.006;
  }
});
def('dice_bank', { gap: 0.15, vol: 1.1, rev: 0.3 }, (v) => {
  for (let i = 0; i < 3; i++) { metal(v, i * 0.04, 3800 + i * 500, 0.03, 0.14, 1.5); clickN(v, i * 0.04, 0.15, 6000); }
  T(v, 'sine', 2093, 0, 0.13, 0.55, 0.11, { fm: [2.4, 0.7, 0.05] });
  T(v, 'sine', 2637, 0, 0.13, 0.5, 0.08);
  T(v, 'sine', 3136, 0, 0.16, 0.45, 0.06);
  thud(v, 0.12, 180, 0.06, 0.2);
});
def('dice_bust', { gap: 0.3, vol: 0.7 }, (v) => {
  const fs = [233.1, 220, 207.7, 196];
  for (let i = 0; i < 4; i++) {
    const last = i === 3, d = last ? 0.7 : 0.2;
    T(v, 'sawtooth', fs[i], last ? 170 : fs[i] * 0.985, i * 0.23, d, 0.2, { lp: [1700, 320], q: 5, a: 0.02, s: last ? 0.3 : 0.05, vib: last ? [5.5, 6] : null });
  }
});
def('alarm', { gap: 0.3, vol: 0.6 }, (v) => {
  for (let i = 0; i < 4; i++) T(v, 'square', i & 1 ? 470 : 620, 0, i * 0.17, 0.16, 0.17, { s: 0.02, a: 0.01, lp: 2000 });
});
def('warp', { gap: 0.3, vol: 1, rev: 0.6, duck: [0.45, 900] }, (v) => {
  N(v, 'bandpass', 180, 4200, 0, 0.56, 0.5, { q: 1, a: 0.5 });
  T(v, 'sawtooth', 55, 500, 0, 0.56, 0.2, { a: 0.5, lp: 2500 });
  T(v, 'sine', 115, 26, 0.55, 1.3, 1, { ft: 0.5 });
  N(v, 'lowpass', 2800, 90, 0.55, 1.1, 0.7);
  N(v, 'highpass', 2500, 0, 0.55, 0.05, 0.6);
  T(v, 'sine', 1760, 880, 0.55, 0.9, 0.06, { fm: [1.5, 0.6, 0.1] });
});
def('player_hit', { gap: 0.08, jit: 0.1, vol: 0.9 }, (v) => {
  const d = drv(v, 3, 0.6);
  clickN(v, 0, 0.6, 2500);
  T(v, 'sawtooth', 330, 66, 0, 0.19, 0.5, { to: d });
  N(v, 'lowpass', 4200, 380, 0, 0.17, 0.7, { to: d });
  T(v, 'square', 92, 60, 0, 0.14, 0.4);
});
def('shield_down', { gap: 0.2, vol: 0.8, rev: 0.3 }, (v) => {
  T(v, 'sine', 2400, 280, 0, 0.48, 0.22, { fm: [1.72, 1.2, 0.3] });
  N(v, 'highpass', 4200, 0, 0, 0.3, 0.3);
  N(v, 'bandpass', 5500, 2000, 0, 0.5, 0.4, { buf: 'c', q: 0.8 });
  T(v, 'sine', 210, 55, 0, 0.35, 0.5);
});
def('shield_up', { gap: 0.2, vol: 1.1, rev: 0.3 }, (v) => {
  T(v, 'sine', 400, 1600, 0, 0.42, 0.16, { a: 0.2 });
  T(v, 'sine', 600, 2400, 0, 0.42, 0.08, { a: 0.25 });
  N(v, 'bandpass', 1200, 6000, 0, 0.4, 0.1, { q: 2, a: 0.25 });
  T(v, 'sine', 2093, 0, 0.34, 0.35, 0.13, { fm: [2, 0.5, 0.05] });
});
def('player_down', { gap: 0.5, vol: 1, rev: 0.5, duck: [0.6, 1500] }, (v) => {
  const d = drv(v, 2.2, 0.7);
  N(v, 'highpass', 2000, 0, 0, 0.06, 0.7);
  T(v, 'sawtooth', 440, 38, 0, 1.3, 0.35, { to: d, lp: [3500, 200], vib: [9, 14] });
  N(v, 'lowpass', 3000, 120, 0, 1.0, 0.7, { to: d });
  T(v, 'sine', 105, 24, 0, 1.4, 0.9, { ft: 0.6 });
  N(v, 'bandpass', 2000, 400, 0.1, 1.2, 0.4, { buf: 'c', q: 0.5 });
});
def('revive', { gap: 0.3, vol: 0.8, rev: 0.5 }, (v) => {
  const ns = [62, 69, 74, 78, 81];
  N(v, 'bandpass', 400, 5000, 0, 0.5, 0.12, { q: 1.5, a: 0.4 });
  for (let i = 0; i < 5; i++) T(v, 'triangle', mtof(ns[i]), 0, 0.1 + i * 0.065, i === 4 ? 0.8 : 0.3, 0.15, { a: 0.01 });
  T(v, 'sine', mtof(50), 0, 0.1, 0.9, 0.25, { a: 0.05 });
});
def('boss_phase', { gap: 0.5, vol: 1, rev: 0.7, duck: [0.6, 1400] }, (v) => {
  const d = drv(v, 2, 0.6);
  T(v, 'sine', 62, 27, 0, 2.1, 1, { ft: 0.6 });
  T(v, 'sawtooth', 73.4, 71, 0, 1.9, 0.3, { to: d, lp: [700, 160] });
  T(v, 'sawtooth', 103.8, 101, 0, 1.9, 0.25, { to: d, lp: [700, 160] });
  N(v, 'lowpass', 1300, 70, 0, 1.5, 0.7);
  T(v, 'sine', 146.8, 0, 0, 2.2, 0.25, { fm: [1.41, 3, 0.05] });
  N(v, 'highpass', 1500, 0, 0, 0.05, 0.5);
});
def('objective', { gap: 0.2, vol: 0.7, rev: 0.3 }, (v) => {
  T(v, 'triangle', 880, 0, 0, 0.16, 0.16); T(v, 'sine', 1760, 0, 0, 0.1, 0.05);
  T(v, 'triangle', 1174.7, 0, 0.13, 0.4, 0.17); T(v, 'sine', 2349, 0, 0.13, 0.3, 0.05);
});
def('mine_arm', { gap: 0.1, vol: 0.55 }, (v) => {
  clickN(v, 0, 0.2);
  T(v, 'square', 1400, 0, 0, 0.04, 0.1, { s: 0.01, lp: 3000 });
  T(v, 'square', 1400, 0, 0.09, 0.04, 0.1, { s: 0.01, lp: 3000 });
  T(v, 'square', 1900, 0, 0.18, 0.11, 0.11, { s: 0.02, lp: 3500 });
});
def('sniper_charge', { gap: 0.2, jit: 0.04, vol: 1.2 }, (v) => {
  T(v, 'sine', 300, 2500, 0, 0.82, 0.16, { a: 0.7 });
  T(v, 'sawtooth', 150, 1250, 0, 0.82, 0.07, { a: 0.7, lp: 3000, vib: [22, 12] });
  N(v, 'bandpass', 2000, 7000, 0.2, 0.62, 0.05, { q: 4, a: 0.5 });
});
def('sniper_fire', { gap: 0.08, jit: 0.06, vol: 0.9, rev: 0.35 }, (v) => {
  N(v, 'highpass', 3000, 0, 0, 0.045, 1);
  T(v, 'sawtooth', 3200, 90, 0, 0.13, 0.4);
  T(v, 'sine', 155, 44, 0, 0.19, 0.65);
  N(v, 'bandpass', 2600, 550, 0.02, 0.42, 0.18, { q: 1.5 });
});
def('cat_purr', { gap: 0.8, jit: 0.08, vol: 1 }, (v) => {
  const t0 = v.t, t1 = t0 + 1.55;
  const am = ctx.createGain(); am.gain.value = 0.5;
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.type = 'sawtooth'; lg.gain.value = 0.5;
  lfo.frequency.setValueAtTime(24 * v.p, t0); lfo.frequency.linearRampToValueAtTime(27 * v.p, t0 + 0.7); lfo.frequency.linearRampToValueAtTime(22 * v.p, t1);
  lfo.connect(lg); lg.connect(am.gain); lfo.start(t0); lfo.stop(t1 + 0.05);
  const br = ctx.createGain(), g = br.gain; // breathing: in… out…
  g.setValueAtTime(0, t0); g.linearRampToValueAtTime(0.9, t0 + 0.25); g.linearRampToValueAtTime(0.35, t0 + 0.7);
  g.linearRampToValueAtTime(1, t0 + 0.95); g.linearRampToValueAtTime(0.5, t0 + 1.3); g.linearRampToValueAtTime(0, t1);
  am.connect(br); br.connect(v.out); v.n.push(am, lfo, lg, br); v.s.push(lfo);
  N(v, 'bandpass', 260, 330, 0, 1.55, 1.3, { buf: 'b', q: 0.7, s: 0.1, a: 0.05, to: am });
  N(v, 'bandpass', 900, 0, 0, 1.55, 0.12, { q: 1, s: 0.1, a: 0.05, to: am });
  T(v, 'sawtooth', 52, 49, 0, 1.55, 0.25, { lp: 240, s: 0.1, a: 0.05, to: am });
});
def('cat_meow', { gap: 0.3, jit: 0.12, vol: 0.8, rev: 0.15 }, (v) => {
  const t0 = v.t, d = 0.46, t1 = t0 + d, p = v.p;
  const os = ctx.createOscillator(); os.type = 'sawtooth';
  const f = os.frequency; f.setValueAtTime(470 * p, t0); f.linearRampToValueAtTime(770 * p, t0 + 0.11); f.linearRampToValueAtTime(700 * p, t0 + 0.26); f.linearRampToValueAtTime(455 * p, t1);
  const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 7; vg.gain.value = 9; vib.connect(vg); vg.connect(f);
  const f1 = filt(v, 'bandpass', 400, 5), f2 = filt(v, 'bandpass', 1300, 7), f3 = filt(v, 'bandpass', 3400, 6);
  f1.frequency.setValueAtTime(380, t0); f1.frequency.linearRampToValueAtTime(1050, t0 + 0.13); f1.frequency.linearRampToValueAtTime(480, t1);
  f2.frequency.setValueAtTime(1300, t0); f2.frequency.linearRampToValueAtTime(2700, t0 + 0.13); f2.frequency.linearRampToValueAtTime(950, t1);
  const g1 = ctx.createGain(), g2 = ctx.createGain(), g3 = ctx.createGain(), e = ctx.createGain();
  g1.gain.value = 1; g2.gain.value = 0.7; g3.gain.value = 0.2;
  os.connect(f1); os.connect(f2); os.connect(f3); f1.connect(g1); f2.connect(g2); f3.connect(g3); g1.connect(e); g2.connect(e); g3.connect(e);
  e.gain.setValueAtTime(0, t0); e.gain.linearRampToValueAtTime(0.5, t0 + 0.07); e.gain.setValueAtTime(0.5, t0 + 0.24); e.gain.exponentialRampToValueAtTime(0.001, t1);
  e.connect(v.out);
  os.start(t0); os.stop(t1 + 0.03); vib.start(t0); vib.stop(t1 + 0.03);
  v.s.push(os, vib); v.n.push(os, vib, vg, g1, g2, g3, e); v.end = Math.max(v.end, t1 + 0.08);
});
def('log_static', { gap: 0.2, vol: 0.6 }, (v) => {
  N(v, 'bandpass', 3000, 2200, 0, 0.5, 0.14, { q: 0.5, s: 0.1, a: 0.02 });
  N(v, 'bandpass', 2000, 0, 0, 0.5, 0.5, { buf: 'c', q: 0.6, s: 0.1, rate: 1.6 });
  T(v, 'sawtooth', 60, 0, 0, 0.5, 0.05, { s: 0.1, lp: 400 });
  T(v, 'sine', 2400, 600, 0.05, 0.12, 0.04);
});
def('log_blip', { gap: 0.03, vol: 0.5 }, (v) => {
  T(v, 'square', 1200, 0, 0, 0.03, 0.08, { s: 0.008, lp: 3000 });
  T(v, 'square', 1600, 0, 0.045, 0.04, 0.08, { s: 0.01, lp: 3500 });
});
def('launch', { gap: 0.4, vol: 1, rev: 0.4, duck: [0.3, 800] }, (v) => {
  thud(v, 0, 110, 0.16, 0.8); N(v, 'lowpass', 1400, 300, 0, 0.1, 0.5); metal(v, 0, 300, 0.2, 0.15, 3);
  N(v, 'bandpass', 280, 5200, 0.05, 0.68, 0.5, { q: 1, a: 0.6 });
  T(v, 'sawtooth', 55, 340, 0.05, 0.68, 0.22, { a: 0.6, lp: 1800 });
  T(v, 'sine', 135, 32, 0.72, 0.6, 0.9, { ft: 0.6 });
  N(v, 'lowpass', 3500, 200, 0.72, 0.6, 0.5);
  N(v, 'highpass', 4000, 0, 0.72, 0.9, 0.12);
});
def('dock', { gap: 0.4, vol: 0.9, rev: 0.3 }, (v) => {
  for (let i = 0; i < 2; i++) {
    const t = i * 0.22;
    thud(v, t, 105 - i * 15, 0.18, 0.8); N(v, 'lowpass', 1300, 250, t, 0.1, 0.5); metal(v, t, 320 + i * 90, 0.22, 0.16, 3); clickN(v, t, 0.3, 2500);
  }
  N(v, 'highpass', 3500, 0, 0.3, 0.6, 0.15, { a: 0.05 });
});

function playSfx(name, o) {
  if (!ctx || ctx.state !== 'running') return;
  const d = SFX[name]; if (!d) return;
  const now = ctx.currentTime;
  if (now - d.last < d.gap) return;
  if (voices.length >= MAXV) {
    if (voices.length >= MAXV + 10) return; // saturated: skip
    let old = null;
    for (let i = 0; i < voices.length; i++) if (!voices[i].dying && (!old || voices[i].t < old.t)) old = voices[i];
    if (old) { old.dying = true; old.out.gain.cancelScheduledValues(now); old.out.gain.setTargetAtTime(0, now, 0.008); old.end = now + 0.05; }
  }
  d.last = now;
  const vol = clamp(o && o.vol != null ? +o.vol : 1, 0, 2) * d.vol;
  const pitch = clamp(o && o.pitch != null ? +o.pitch : 1, 0.25, 4);
  const pan = clamp(o && o.pan != null ? +o.pan : 0, -1, 1);
  if (!(vol > 0.001) || pitch !== pitch) return;
  const out = ctx.createGain(); out.gain.value = vol;
  const v = { out, n: [out], s: [], t: now + 0.004, end: now + 0.05, p: pitch * (1 + (R() - 0.5) * d.jit), dying: false };
  let tail = out;
  if (hasPan && pan !== 0) { const pn = ctx.createStereoPanner(); pn.pan.value = pan; out.connect(pn); v.n.push(pn); tail = pn; }
  tail.connect(sfxBus);
  if (d.rev) { const rs = ctx.createGain(); rs.gain.value = d.rev; tail.connect(rs); rs.connect(sRev); v.n.push(rs); }
  voices.push(v);
  try { d.fn(v); } catch (e) { v.end = now; }
  if (d.rev) v.end += 0.02;
  if (d.duck) duck(d.duck[0], d.duck[1]);
}

// ───────────────────────────── sustained loops ─────────────────────────────
const loops = Object.create(null), pendingLoops = Object.create(null);
const lOsc = (L, type, f, g, dest) => {
  const o = ctx.createOscillator(), gn = ctx.createGain(); o.type = type; o.frequency.value = f; gn.gain.value = g;
  o.connect(gn); gn.connect(dest || L.g); o.start(); L.s.push(o); L.n.push(o, gn); L.ps.push([o.frequency, f]); return o;
};
const lNoise = (L, buf, type, f, q, g, dest) => {
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), gn = ctx.createGain();
  s.buffer = BUF(buf); s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; gn.gain.value = g;
  s.connect(fl); fl.connect(gn); gn.connect(dest || L.g); s.start(0, R()); L.s.push(s); L.n.push(s, fl, gn); L.ps.push([fl.frequency, f]); return gn;
};
const lLfo = (L, type, hz, depth, param, scales) => {
  const o = ctx.createOscillator(), gn = ctx.createGain(); o.type = type; o.frequency.value = hz; gn.gain.value = depth;
  o.connect(gn); gn.connect(param); o.start(); L.s.push(o); L.n.push(o, gn); if (scales) L.ps.push([o.frequency, hz]);
};
const lFilt = (L, type, f, q) => { const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; fl.connect(L.g); L.n.push(fl); return fl; };
const LOOPDEF = {
  beam(L) {
    L.base = 0.2;
    const f = lFilt(L, 'lowpass', 2200, 2);
    lOsc(L, 'sawtooth', 110, 0.5, f); lOsc(L, 'sawtooth', 165.6, 0.3, f); lOsc(L, 'square', 55.2, 0.3, f);
    lOsc(L, 'sine', 1320, 0.06);
    const h = lNoise(L, 'w', 'highpass', 4500, 0.7, 0.12);
    lLfo(L, 'sawtooth', 31, 0.07, h.gain); lLfo(L, 'sine', 47, 500, f.frequency);
  },
  tether(L) {
    L.base = 0.16;
    lOsc(L, 'triangle', 73, 0.7); lOsc(L, 'sine', 146.5, 0.2);
    const n = lNoise(L, 'w', 'bandpass', 950, 9, 0.5);
    lLfo(L, 'sine', 5.3, 0.25, n.gain); lLfo(L, 'triangle', 11, 1.5, L.ps[0][0]);
  },
  alarm(L) {
    L.base = 0.1;
    const f = lFilt(L, 'lowpass', 1700, 1);
    const o = lOsc(L, 'square', 540, 0.8, f);
    lLfo(L, 'square', 1.7, 70, o.frequency); lLfo(L, 'sine', 3.4, 0.25, L.n[L.n.length - 3].gain);
  },
  charge(L) {
    L.base = 0.14;
    const f = lFilt(L, 'lowpass', 2600, 3);
    lOsc(L, 'sawtooth', 110, 0.4, f); lOsc(L, 'sine', 220, 0.5); lOsc(L, 'sine', 331, 0.2);
    const n = lNoise(L, 'w', 'bandpass', 1800, 5, 0.15);
    lLfo(L, 'sine', 13, 0.1, n.gain, true);
  },
  engine(L) {
    L.base = 0.13;
    lNoise(L, 'b', 'lowpass', 280, 0.8, 1.2); lNoise(L, 'w', 'bandpass', 1400, 0.8, 0.06);
    const o = lOsc(L, 'sawtooth', 46, 0.25, lFilt(L, 'lowpass', 190, 1));
    lOsc(L, 'sine', 46.4, 0.5); lLfo(L, 'sine', 7, 1.2, o.frequency);
  },
};
function setLoop(name, on, opts) {
  if (!LOOPDEF[name]) return;
  const now = ctx.currentTime;
  let L = loops[name];
  if (!on) { if (L) { L.g.gain.cancelScheduledValues(now); L.g.gain.setTargetAtTime(0, now, 0.06); L.killAt = performance.now() + 500; } return; }
  if (!L) {
    L = loops[name] = { g: ctx.createGain(), n: [], s: [], ps: [], base: 0.2, killAt: 0, vol: 1, pitch: 1 };
    L.g.gain.value = 0; L.g.connect(sfxBus); L.n.push(L.g);
    try { LOOPDEF[name](L); } catch (e) { /* noop */ }
  }
  L.killAt = 0;
  if (opts && opts.vol != null) L.vol = clamp(+opts.vol || 0, 0, 2);
  if (opts && opts.pitch != null) L.pitch = clamp(+opts.pitch || 1, 0.25, 4);
  L.g.gain.cancelScheduledValues(now); L.g.gain.setTargetAtTime(L.base * L.vol, now, 0.05);
  if (L.pitch !== L.appliedPitch) { L.appliedPitch = L.pitch; for (let i = 0; i < L.ps.length; i++) L.ps[i][0].setTargetAtTime(L.ps[i][1] * L.pitch, now, 0.06); }
}
function sweepLoops() {
  const pn = performance.now();
  for (const k in loops) { const L = loops[k]; if (L && L.killAt && pn > L.killAt) { killVoice(L); loops[k] = null; } }
}

// ───────────────────────────── music ─────────────────────────────
// Key: D minor. One step clock (16ths), tempo glides between states; one layer per state, crossfaded.
const LAYERS = Object.create(null);
const LDEF = { // bpm, level, delay send, reverb send
  title: [84, 0.8, 0.35, 0.5], base: [80, 1, 0.1, 0.25], calm: [88, 0.9, 0.4, 0.55],
  combat: [118, 1.25, 0.1, 0.12], boss: [126, 1.2, 0.08, 0.16], victory: [88, 1, 0.3, 0.45],
};
let mState = 'none', wantState = 'none', step = 0, nextT = 0, bpm = 88, bpmTarget = 88, inten = 0, crackleG = null;
// chords: [bass root, ...voicing]
const PROG = [[38, 62, 65, 69, 72], [34, 58, 62, 65, 69], [31, 55, 58, 62, 65], [33, 57, 60, 64, 67]];        // Dm7 | Bbmaj7 | Gm7 | Am7
const PROG_BOSS = [[38, 62, 65, 69], [34, 58, 62, 65], [31, 55, 58, 62], [33, 57, 61, 64, 67]];               // … | A7
const PROG_VIC = [[34, 58, 62, 65, 69], [36, 60, 64, 67, 74], [38, 62, 65, 69, 72], [41, 60, 65, 69, 76]];    // Bbmaj7 | Cadd9 | Dm7 | Fmaj7
const PROG_JAZZ = [[38, 60, 64, 65, 69], [34, 57, 60, 62, 65], [31, 58, 62, 65, 69], [33, 55, 61, 65, 72]];   // Dm9 | Bbmaj7 | Gm9 | A7#5#9
// Main theme (the "Bad Penny" motif): D–A–G–F–E… C–D, then the answer G–D'–C–Bb–A. [step in 64, midi, len]
const MOTIF = [[0, 74, 6], [6, 81, 2], [8, 79, 4], [12, 77, 4], [16, 76, 8], [24, 72, 4], [28, 74, 4], [32, 79, 6], [38, 86, 2], [40, 84, 4], [44, 82, 4], [48, 81, 12]];
const MOT = []; for (const m of MOTIF) MOT[m[0]] = m;
const BLUES = [57, 60, 62, 65, 67, 68, 69, 72, 74, 77, 79, 81];
let noodleI = 5, noodleOn = true;

function MV(dest, t) { const v = { out: dest, n: [], s: [], t, end: t, p: 1 }; mvoices.push(v); return v; }
function mPad(dest, t, notes, dur, vol, cut) {
  const v = MV(dest, t), fl = filt(v, 'lowpass', cut, 0.8), at = Math.min(1.1, dur * 0.35);
  fl.frequency.setValueAtTime(cut * 0.5, t); fl.frequency.linearRampToValueAtTime(cut, t + dur * 0.5); fl.frequency.linearRampToValueAtTime(cut * 0.6, t + dur + 1);
  fl.connect(dest);
  for (let i = 0; i < notes.length; i++) {
    const f = mtof(notes[i]);
    T(v, 'sawtooth', f, 0, 0, dur + 1.2, vol, { a: at, s: 1.2, det: -7, to: fl });
    T(v, 'sawtooth', f, 0, 0, dur + 1.2, vol, { a: at, s: 1.2, det: 8, to: fl });
  }
}
function mPluck(dest, t, m, dur, vol, cut, type) {
  const v = MV(dest, t), c = cut || 2400;
  T(v, type || 'sawtooth', mtof(m), 0, 0, dur, vol, { lp: [c * 2.5, c * 0.3, 0.6], q: 4, a: 0.004 });
}
function mBell(dest, t, m, dur, vol) {
  const v = MV(dest, t), f = mtof(m);
  T(v, 'sine', f, 0, 0, dur, vol, { fm: [3.5, 1.1, 0.04], a: 0.005 });
  T(v, 'triangle', f, 0, 0, dur * 0.8, vol * 0.6, { a: 0.02, det: 6 });
  T(v, 'sawtooth', f / 2, 0, 0, dur * 0.6, vol * 0.3, { lp: [1800, 400], a: 0.01 });
}
function mBass(dest, t, m, dur, vol, cut) {
  const v = MV(dest, t), f = mtof(m);
  T(v, 'sawtooth', f, 0, 0, dur, vol, { lp: [cut, 130], q: 5, a: 0.004 });
  T(v, 'sine', f, 0, 0, dur, vol * 0.9, { a: 0.004 });
}
function mSub(dest, t, m, dur, vol) { const v = MV(dest, t); T(v, 'sine', mtof(m), 0, 0, dur, vol, { a: 0.08, s: Math.min(0.6, dur * 0.4) }); T(v, 'triangle', mtof(m + 12), 0, 0, dur, vol * 0.25, { a: 0.1, s: Math.min(0.6, dur * 0.4) }); }
function mKick(dest, t, vol, soft) { const v = MV(dest, t); T(v, 'sine', soft ? 110 : 155, 42, 0, soft ? 0.22 : 0.3, vol, { ft: 0.3 }); if (!soft) N(v, 'highpass', 2500, 0, 0, 0.012, vol * 0.3); }
function mSnare(dest, t, vol) { const v = MV(dest, t); N(v, 'bandpass', 1900, 0, 0, 0.17, vol, { q: 0.7 }); N(v, 'highpass', 5000, 0, 0, 0.11, vol * 0.5); T(v, 'triangle', 215, 150, 0, 0.09, vol * 0.6); }
function mRim(dest, t, vol) { const v = MV(dest, t); N(v, 'bandpass', 1500, 0, 0, 0.06, vol, { q: 1.5 }); T(v, 'triangle', 420, 0, 0, 0.03, vol * 0.5); }
function mHat(dest, t, vol, open) { const v = MV(dest, t); N(v, 'highpass', 8000, 0, 0, open ? 0.2 : 0.045, vol); }
function mTom(dest, t, f, vol) { const v = MV(dest, t); T(v, 'sine', f, f * 0.55, 0, 0.24, vol); N(v, 'lowpass', 900, 0, 0, 0.03, vol * 0.3); }
function mLead(dest, t, m, dur, vol) {
  const v = MV(dest, t), f = mtof(m), o = { a: 0.012, s: 0.06, lp: [3200, 1500], q: 2, vib: [5.6, f * 0.006] };
  T(v, 'sawtooth', f, 0, 0, dur, vol, { ...o, det: -9 }); T(v, 'sawtooth', f, 0, 0, dur, vol, { ...o, det: 9 });
  T(v, 'square', f / 2, 0, 0, dur, vol * 0.4, { a: 0.012, s: 0.06, lp: 1200 });
}
function mEP(dest, t, m, dur, vol) { // lo-fi electric piano
  const v = MV(dest, t), f = mtof(m);
  T(v, 'sine', f, 0, 0, dur, vol, { fm: [1, 1.3, 0.06], a: 0.004 });
  T(v, 'sine', f * 4, 0, 0, 0.1, vol * 0.1);
}

const SEQ = {
  title(L, s, t, sd, fresh) {
    const s16 = s & 15, bar = s >> 4, ch = PROG[bar & 3], s64 = s & 63, cyc = (s >> 6) & 1;
    if (s16 === 0 || fresh) { const d = (16 - s16) * sd; mPad(L.t, t, [ch[1] - 12, ch[2] - 12, ch[3] - 12, ch[4] - 12], d, 0.028, 1100); mSub(L.t, t, ch[0], d, 0.2); }
    const m = MOT[s64];
    if (m && !cyc) mBell(L.t, t, m[1], m[2] * sd + 0.9, 0.12);
    if (m && cyc && s64 < 32) mBell(L.t, t, m[1] - 12, m[2] * sd + 0.9, 0.07);
    if (cyc && (s & 1) === 0) { const i = (s16 >> 1); mPluck(L.t, t, ch[1 + ((i * 3) % (ch.length - 1))] + (i & 4 ? 12 : 0), sd * 3, 0.05, 1500); }
    if (!cyc && s16 === 8) mPluck(L.t, t, ch[1] - 12, sd * 4, 0.05, 900);
  },
  calm(L, s, t, sd, fresh) {
    const s16 = s & 15, bar = s >> 4, ch = PROG[(bar >> 1) & 3], s32 = s & 31;
    if (s32 === 0 || fresh) { const d = (32 - s32) * sd; mPad(L.t, t, [ch[1] - 12, ch[3] - 12, ch[4] - 12, ch[2]], d, 0.024, 800); mSub(L.t, t, ch[0], d, 0.18); }
    if ((s & 1) === 0 && R() < 0.16) mPluck(L.t, t, ch[1 + ((R() * (ch.length - 1)) | 0)] + (R() < 0.4 ? 12 : 0), sd * 4, 0.05 + R() * 0.03, 1300);
    if (s16 === 0 || s16 === 10) mPluck(L.t, t, ch[0] + 12, sd * 3, 0.07, 420);
    if ((bar & 15) >= 12 && (bar & 15) < 14) { const m = MOT[s & 31]; if (m) mBell(L.t, t, m[1], m[2] * sd + 1, 0.06); } // the theme drifts by
  },
  combat(L, s, t, sd, fresh) {
    const s16 = s & 15, bar = s >> 4, ch = PROG[(bar >> 1) & 3], x = inten;
    if (s16 === 0 || fresh) mPad(L.t, t, [ch[1], ch[2], ch[3]], (16 - s16) * sd * 0.8, 0.018 + x * 0.008, 1600);
    if ((s16 & 3) === 0 || (x > 0.6 && s16 === 14 && (bar & 1))) mKick(L.d, t, 0.5);
    if (s16 === 4 || s16 === 12) mSnare(L.d, t, 0.2 + x * 0.06);
    if ((s16 & 3) === 2) mHat(L.d, t, 0.07, s16 === 14 && x > 0.5);
    else if (x > 0.35) mHat(L.d, t, s16 & 1 ? 0.025 : 0.04);
    const pat = [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 10, 12, 7, 12];
    mBass(L.t, t, ch[0] + pat[s16] + (x > 0.75 && (bar & 3) === 3 && s16 > 11 ? 12 : 0), sd * 0.9, 0.2, (s16 & 3) === 0 ? 1500 : 800);
    const hit = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0][s16];
    if (hit) mPluck(L.t, t, ch[1 + ((s16 * 3 + bar) % (ch.length - 1))] + 12, sd * 1.6, 0.03 + x * 0.035, 1800 + x * 1500, 'square');
    if ((bar & 7) === 7 && s16 >= 12 && x > 0.3) mTom(L.d, t, 190 - (s16 - 12) * 28, 0.3);
  },
  boss(L, s, t, sd, fresh) {
    const s16 = s & 15, bar = s >> 4, ch = PROG_BOSS[(bar >> 1) & 3], x = inten, s64 = s & 63, ph = (s >> 6) & 1;
    if (s16 === 0 || fresh) mPad(L.t, t, [ch[1] - 12, ch[2] - 12, ch[3] - 12, ch[1]], (16 - s16) * sd * 0.9, 0.022, 1400);
    if ([1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0][s16] || (x > 0.5 && s16 === 15)) mKick(L.d, t, 0.55);
    if (s16 === 4 || s16 === 12) mSnare(L.d, t, 0.26);
    mHat(L.d, t, s16 & 1 ? 0.025 + x * 0.02 : 0.055, s16 === 10);
    if ((bar & 3) === 3 && s16 >= 10) mTom(L.d, t, 210 - (s16 - 10) * 20, 0.3);
    if (s16 % 4 !== 1) mBass(L.dist, t, ch[0] + (s16 === 12 ? 12 : s16 === 14 ? 10 : s16 === 15 ? 7 : 0), sd * 0.85, 0.2, 900 + x * 900);
    const m = MOT[s64];
    if (!ph) { if (m) mLead(L.t, t, m[1] - 12, m[2] * sd * 0.95, 0.055); } // theme, an octave down and angry
    else if ((s & 1) === 0 || x > 0.5) { const i = s16 >> (x > 0.5 ? 0 : 1); mPluck(L.t, t, ch[1 + (i % (ch.length - 1))] + 12 + ((i >> 2) & 1) * 12, sd * 1.5, 0.05, 2600, 'sawtooth'); }
  },
  victory(L, s, t, sd, fresh) {
    const s16 = s & 15, bar = s >> 4, ch = PROG_VIC[bar & 3], s64 = s & 63;
    if (s16 === 0 || fresh) { const d = (16 - s16) * sd; mPad(L.t, t, [ch[1] - 12, ch[2] - 12, ch[3] - 12, ch[4] - 12], d, 0.028, 1700); mSub(L.t, t, ch[0], d, 0.2); }
    const m = MOT[s64];
    if (m) { mBell(L.t, t, m[1], m[2] * sd + 1, 0.11); mLead(L.t, t, m[1] - 12, m[2] * sd, 0.018); }
    if ((s & 1) === 0) { const i = s16 >> 1, up = [1, 2, 3, 4, 3, 2, 3, 4][i]; mPluck(L.t, t, ch[Math.min(up, ch.length - 1)] + (i > 3 ? 12 : 0), sd * 3, 0.04, 1700); }
    if (s16 === 0 || s16 === 10) mKick(L.d, t, 0.3, true);
    if (s16 === 8) mRim(L.d, t, 0.08);
    if ((s16 & 3) === 2) mHat(L.d, t, 0.025);
  },
  base(L, s, t0, sd, fresh) {
    const s16 = s & 15, bar = s >> 4, ch = PROG_JAZZ[bar & 3], nx = PROG_JAZZ[(bar + 1) & 3];
    const t = t0 + (s16 & 1 ? sd * 0.3 : 0) + R() * 0.006; // swing + a little human slop
    if (s16 === 0) noodleOn = R() < 0.7;
    if (s16 === 0 || fresh) for (let i = 1; i < ch.length; i++) mEP(L.t, t + i * 0.014, ch[i], sd * 7, 0.05);
    if ((s16 === 6 || s16 === 11) && R() < 0.55) for (let i = 1; i < ch.length; i++) mEP(L.t, t + i * 0.01, ch[i], sd * 3, 0.035);
    if (s16 === 0) mSub(L.t, t, ch[0] + 12, sd * 5, 0.22);
    else if (s16 === 6 && R() < 0.6) mSub(L.t, t, ch[0] + 19, sd * 2, 0.16);
    else if (s16 === 8) mSub(L.t, t, ch[0] + (R() < 0.5 ? 12 : 24), sd * 4, 0.18);
    else if (s16 === 14 && R() < 0.7) mSub(L.t, t, nx[0] + 12 + (R() < 0.5 ? 1 : -1), sd * 2, 0.16);
    if (s16 === 0 || (s16 === 10 && R() < 0.8) || (s16 === 7 && R() < 0.2)) mKick(L.t, t, 0.4, true);
    if (s16 === 4 || s16 === 12) mRim(L.t, t, 0.11);
    if ((s16 & 1) === 0) mHat(L.t, t, (s16 & 3) === 2 ? 0.05 : 0.03); else if (R() < 0.3) mHat(L.t, t, 0.02);
    if (noodleOn && (((s16 & 1) === 0 && R() < 0.5) || R() < 0.1)) { // wandering right hand
      noodleI = clamp(noodleI + [-2, -1, -1, 1, 1, 2, 3, -3][(R() * 8) | 0], 0, BLUES.length - 1);
      let n = BLUES[noodleI]; if ((bar & 3) === 3 && n === 62) n = 61;
      mEP(L.t, t, n + 12, sd * (2 + ((R() * 3) | 0)), 0.06 + R() * 0.03);
    }
  },
};

function buildMusic() {
  for (const name in LDEF) {
    const d = LDEF[name], g = ctx.createGain(), L = { name, g, on: false, until: 0, fresh: false, lvl: d[1], bpm: d[0] };
    g.gain.value = 0; g.connect(musicBus);
    const ds = ctx.createGain(), rs = ctx.createGain(); ds.gain.value = d[2]; rs.gain.value = d[3];
    g.connect(ds); ds.connect(mDelay); g.connect(rs); rs.connect(mRev);
    L.d = ctx.createGain(); L.d.connect(g); L.t = L.d;
    if (name === 'combat' || name === 'boss' || name === 'base') {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.8; f.frequency.value = name === 'base' ? 3000 : 1400; f.connect(g);
      L.t = f; L.filt = name === 'base' ? null : f;
    }
    if (name === 'boss') { // gritty bass channel
      const i = ctx.createGain(), ws = ctx.createWaveShaper(), o = ctx.createGain(); i.gain.value = 2.5; ws.curve = shapeCurve; o.gain.value = 0.45;
      i.connect(ws); ws.connect(o); o.connect(L.t); L.dist = i;
    }
    if (name === 'base') { // vinyl crackle bed, only audible when the layer is up
      const s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(); crackleG = ctx.createGain();
      s.buffer = bufC; s.loop = true; s.playbackRate.value = 0.7; hp.type = 'highpass'; hp.frequency.value = 1200; crackleG.gain.value = 0.03;
      s.connect(hp); hp.connect(crackleG); crackleG.connect(g); s.start();
    }
    LAYERS[name] = L;
  }
}
function applyIntensity() {
  if (!ctx) return;
  const f = 1100 + inten * inten * 7500, now = ctx.currentTime;
  if (LAYERS.combat) LAYERS.combat.filt.frequency.setTargetAtTime(f, now, 0.3);
  if (LAYERS.boss) LAYERS.boss.filt.frequency.setTargetAtTime(f + 600, now, 0.3);
}
function setMusic(state) {
  if (state !== 'none' && !LDEF[state]) return;
  wantState = state;
  if (!ctx || state === mState) return;
  const now = ctx.currentTime, wasSilent = mState === 'none';
  for (const k in LAYERS) {
    const L = LAYERS[k], gg = L.g.gain;
    if (k === state) {
      L.on = true; L.fresh = true; L.until = Infinity;
      gg.cancelScheduledValues(now); gg.setTargetAtTime(L.lvl, now, wasSilent ? 0.25 : 0.45);
    } else if (L.on) {
      L.on = false; L.until = now + 2.4;
      gg.cancelScheduledValues(now); gg.setTargetAtTime(0, now, 0.5);
    }
  }
  if (LDEF[state]) bpmTarget = LDEF[state][0];
  if (wasSilent) { let any = false; for (const k in LAYERS) if (k !== state && LAYERS[k].until > now) any = true; if (!any) { step = 0; bpm = bpmTarget; nextT = 0; } }
  mState = state;
}
function schedule(now) {
  let any = false;
  for (const k in LAYERS) if (LAYERS[k].until > now) { any = true; break; }
  if (!any) { nextT = 0; return; }
  if (nextT < now - 0.25 || nextT === 0) nextT = now + 0.06; // (re)sync after a stall
  let guard = 0;
  while (nextT < now + 0.16 && guard++ < 16) {
    bpm += (bpmTarget - bpm) * 0.1;
    const sd = 15 / bpm;
    for (const k in LAYERS) {
      const L = LAYERS[k];
      if (L.until > nextT) { try { SEQ[k](L, step, nextT, sd, L.fresh); } catch (e) { /* keep the clock alive */ } L.fresh = false; }
    }
    step++; nextT += sd;
  }
}
function duck(amount, ms) {
  if (!ctx) return;
  const now = ctx.currentTime, g = duckG.gain, a = clamp(+amount || 0, 0, 1), d = clamp((+ms || 400) / 1000, 0.05, 10);
  g.cancelScheduledValues(now); g.setTargetAtTime(1 - a, now, 0.03); g.setTargetAtTime(1, now + d, 0.25);
}

// ───────────────────────────── engine ─────────────────────────────
function tick() {
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    sweepVoices(voices, now); sweepVoices(mvoices, now); sweepLoops();
    if (ctx.state === 'running') schedule(now);
  } catch (e) { /* never let the clock die */ }
}
function applyVolumes() {
  if (!ctx) return;
  const now = ctx.currentTime;
  master.gain.setTargetAtTime(clamp(vols.master, 0, 1), now, 0.03);
  sfxBus.gain.setTargetAtTime(clamp(vols.sfx, 0, 1) * 0.9, now, 0.03);
  musicBus.gain.setTargetAtTime(clamp(vols.music, 0, 1) * 0.85, now, 0.03);
}
function build() {
  const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
  if (!AC) throw new Error('no AudioContext');
  ctx = new AC({ latencyHint: 'interactive' });
  hasPan = typeof ctx.createStereoPanner === 'function';
  const ir = makeBuffers();
  master = ctx.createGain(); master.gain.value = vols.master; master.connect(ctx.destination);
  comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -15; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
  comp.connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = vols.sfx * 0.9; sfxBus.connect(comp);
  musicBus = ctx.createGain(); musicBus.gain.value = vols.music * 0.85;
  duckG = ctx.createGain(); musicBus.connect(duckG); duckG.connect(comp);
  sRev = ctx.createConvolver(); sRev.buffer = ir; const sro = ctx.createGain(); sro.gain.value = 0.5; sRev.connect(sro); sro.connect(sfxBus);
  mRev = ctx.createConvolver(); mRev.buffer = ir; const mro = ctx.createGain(); mro.gain.value = 0.55; mRev.connect(mro); mro.connect(musicBus);
  mDelay = ctx.createDelay(1); mDelay.delayTime.value = 0.375;
  const fb = ctx.createGain(), dlp = ctx.createBiquadFilter(), dout = ctx.createGain();
  fb.gain.value = 0.38; dlp.type = 'lowpass'; dlp.frequency.value = 2400; dout.gain.value = 0.7;
  mDelay.connect(dlp); dlp.connect(fb); fb.connect(mDelay); dlp.connect(dout); dout.connect(musicBus); dout.connect(mRev);
  buildMusic(); applyIntensity();
  timer = setInterval(tick, 25);
}

export const audio = {
  init() {
    if (dead) return false;
    try {
      if (!ctx) {
        build();
        for (const k in pendingLoops) if (pendingLoops[k]) setLoop(k, true, pendingLoops[k]);
        if (wantState !== 'none') setMusic(wantState);
      }
      if (ctx.state === 'suspended' && !userSuspended) { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); }
    } catch (e) {
      dead = true;
      try { if (timer) clearInterval(timer); if (ctx && ctx.close) ctx.close(); } catch (e2) { /* noop */ }
      ctx = null;
      return false;
    }
    return true;
  },
  get ready() { return !!ctx && ctx.state === 'running'; },
  setVolumes(v) {
    if (!v) return;
    for (const k of ['master', 'sfx', 'music']) if (v[k] != null && +v[k] === +v[k]) vols[k] = clamp(+v[k], 0, 1);
    try { applyVolumes(); } catch (e) { /* noop */ }
  },
  sfx(name, opts) { try { playSfx(name, opts); } catch (e) { /* noop */ } },
  loop(name, on, opts) {
    try {
      if (dead) return;
      if (!ctx) { pendingLoops[name] = on ? { ...(pendingLoops[name] || {}), ...(opts || {}) } : null; return; }
      setLoop(name, !!on, opts);
    } catch (e) { /* noop */ }
  },
  music(state) { try { if (!dead) setMusic(state == null ? 'none' : String(state)); } catch (e) { /* noop */ } },
  intensity(x) { inten = clamp(+x || 0, 0, 1); try { applyIntensity(); } catch (e) { /* noop */ } },
  duck(amount, ms) { try { duck(amount, ms); } catch (e) { /* noop */ } },
  suspend() { userSuspended = true; try { if (ctx && ctx.state === 'running') { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } } catch (e) { /* noop */ } },
  resume() { userSuspended = false; try { if (ctx && ctx.state === 'suspended') { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } } catch (e) { /* noop */ } },
  // debug/introspection (used by tests)
  _stats() { return { voices: voices.length, mvoices: mvoices.length, state: ctx ? ctx.state : 'none', music: mState, step, bpm, names: Object.keys(SFX) }; },
};
