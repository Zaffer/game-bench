// Audio verification by measurement (nobody can listen in CI).
//
//   bun tools/test/audio_check.ts               full check, prints tables, exit 1 on failure
//   bun tools/test/audio_check.ts --calibrate   re-measure every SFX and rewrite src/audio/sfx_trim.ts
//   bun tools/test/audio_check.ts --quick       shorter music renders
//   bun tools/test/audio_check.ts --no-rt       skip the real-time AudioContext smoke test
//   bun tools/test/audio_check.ts --soak        add a 15-minute (simulated) leak soak
//
// The module is bundled with Bun, loaded in headless Chrome, and rendered through
// OfflineAudioContext (the engine accepts an injected context: audio._useContext(ctx);
// sequencers are driven with audio._pump() from ctx.suspend() callbacks, exactly like the
// real 25 ms lookahead timer would). Loudness is a K-weighted-ish short-term RMS.

import { chromium, type Page } from 'playwright-core';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { audio, SFX_NAMES } from '../../src/audio/audio.ts';
import { SFX } from '../../src/audio/sfx.ts';
import { TRIM, DEFAULT_TRIM } from '../../src/audio/sfx_trim.ts';
import { _LINES } from '../../src/audio/music.ts';

const ROOT = join(import.meta.dir, '..', '..');
let OUT = process.env.AUDIO_CHECK_DIR || '/tmp/claude-1000/s/672726902938/scratchpad/audio';
const ARGS = new Set(process.argv.slice(2));
const CALIBRATE = ARGS.has('--calibrate');
const QUICK = ARGS.has('--quick');
const NO_RT = ARGS.has('--no-rt');

// loudness-class targets: short-term K-weighted RMS (dBFS) and peak ceilings
const TARGET_DB = [-24, -20.5, -17];
const PEAK_CAP = [0.5, 0.62, 0.8];
const MOODS = ['title', 'ebb', 'flood', 'town', 'combat', 'boss', 'deep', 'ending'];

const fails: string[] = [];
const check = (ok: boolean, msg: string): void => { if (!ok) { fails.push(msg); console.log('  FAIL: ' + msg); } };
const f1 = (x: number): string => (Number.isFinite(x) ? x.toFixed(1) : '-inf');
const pad = (s: string | number, n: number): string => String(s).padEnd(n);
const padl = (s: string | number, n: number): string => String(s).padStart(n);

// ------------------------------------------------------------------ page-side harness
const HARNESS = String.raw`
import { AudioSys, SFX_NAMES, audio } from './audio.js';
const SR = 48000;
const db = (x) => 20 * Math.log10(Math.max(x, 1e-9));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function kweight(buf) {
  const ctx = new OfflineAudioContext(buf.numberOfChannels, buf.length, buf.sampleRate);
  const s = ctx.createBufferSource(); s.buffer = buf;
  const sh = ctx.createBiquadFilter(); sh.type = 'highshelf'; sh.frequency.value = 1682; sh.gain.value = 4;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 38; hp.Q.value = 0.5;
  s.connect(sh); sh.connect(hp); hp.connect(ctx.destination); s.start();
  return ctx.startRendering();
}

// mean-square per hop (25 ms), channels averaged
function hops(buf, hop) {
  const n = Math.floor(buf.length / hop), out = new Float64Array(n), nc = buf.numberOfChannels;
  for (let c = 0; c < nc; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < n; i++) { let s = 0; const o = i * hop; for (let j = 0; j < hop; j++) { const x = d[o + j]; s += x * x; } out[i] += s / hop / nc; }
  }
  return out;
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
// power-weighted spectral centroid (Hz) and share of energy below 150 Hz, first 1.37 s
function spectrum(buf) {
  const N = 65536, re = new Float64Array(N), im = new Float64Array(N), d = buf.getChannelData(0);
  for (let i = 0; i < N && i < d.length; i++) re[i] = d[i];
  fft(re, im);
  let p = 0, pf = 0, sub = 0;
  for (let k = 1; k < N / 2; k++) { const f = k * buf.sampleRate / N, e = re[k] * re[k] + im[k] * im[k]; p += e; pf += e * f; if (f < 150) sub += e; }
  return { cen: p > 0 ? pf / p : 0, sub: p > 0 ? sub / p : 0 };
}

async function analyse(buf) {
  let peak = 0, nan = 0, last = 0, dc = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const x = d[i];
      if (x !== x) { nan++; continue; }
      const a = x < 0 ? -x : x;
      dc += x;
      if (a > peak) peak = a;
      if (a > 0.001 && i > last) last = i;
    }
  }
  const kw = await kweight(buf);
  const hop = Math.floor(buf.sampleRate * 0.025);
  const h = hops(kw, hop), hr = hops(buf, hop);
  let st = 0, tot = 0, totRaw = 0;
  for (let i = 0; i < h.length; i++) {
    tot += h[i]; totRaw += hr[i];
    if (i >= 4) { const w = (h[i] + h[i - 1] + h[i - 2] + h[i - 3] + h[i - 4]) / 5; if (w > st) st = w; }
  }
  const dur = (last + 1) / buf.sampleRate;
  const act = Math.max(1, Math.ceil(dur / 0.025));
  // per-second K-weighted RMS
  const secs = [];
  for (let i = 0; i + 40 <= h.length; i += 40) { let s = 0; for (let j = 0; j < 40; j++) s += h[i + j]; secs.push(+db(Math.sqrt(s / 40)).toFixed(1)); }
  return { peak, nan, dur, dc: Math.abs(dc / (buf.length * buf.numberOfChannels)), st: db(Math.sqrt(st)), rms: db(Math.sqrt(tot / act)),
    rmsAll: db(Math.sqrt(tot / h.length)), rawAll: db(Math.sqrt(totRaw / h.length)), secs };
}

// Reproducible "random" variation while measuring, so calibration converges.
const realRandom = Math.random;
function seedRandom(seed) {
  let a = seed >>> 0;
  Math.random = () => { a = (a + 0x6d2b79f5) | 0; let z = Math.imul(a ^ (a >>> 15), a | 1); z ^= z + Math.imul(z ^ (z >>> 7), z | 61); return ((z ^ (z >>> 14)) >>> 0) / 4294967296; };
}

function make(ctx, vols) {
  const a = new AudioSys();
  a._useContext(ctx);
  if (vols) a.setVolumes(vols[0], vols[1], vols[2]);
  return a;
}

window.T = {
  names: SFX_NAMES,

  async sfx(name) {
    const runs = [];
    for (let k = 0; k < 3; k++) {
      let secs = 3, r;
      for (;;) {
        seedRandom(1234 + k * 7919);
        const ctx = new OfflineAudioContext(2, SR * secs, SR);
        const a = make(ctx, [1, 1, 1]);
        a.play(name);
        const st0 = a.debugStats();
        const buf = await ctx.startRendering();
        await sleep(5);
        r = await analyse(buf);
        Object.assign(r, spectrum(buf));
        r.st0 = st0; r.st1 = a.debugStats();
        if (r.dur > secs - 0.15 && secs < 14) { secs = 14; continue; }
        break;
      }
      delete r.secs;
      runs.push(r);
    }
    Math.random = realRandom;
    return runs;
  },

  // makeup gain of a compressor with the engine's settings (keep in sync with core.ts)
  async makeup() {
    const ctx = new OfflineAudioContext(1, SR, SR);
    const o = ctx.createOscillator(); o.frequency.value = 440;
    const g = ctx.createGain(); g.gain.value = 0.02;
    const c = ctx.createDynamicsCompressor();
    c.threshold.value = -10; c.knee.value = 6; c.ratio.value = 16; c.attack.value = 0.003; c.release.value = 0.15;
    o.connect(g); g.connect(c); c.connect(ctx.destination); o.start();
    const b = await ctx.startRendering(); const d = b.getChannelData(0);
    let pk = 0; for (let i = SR / 2; i < SR; i++) pk = Math.max(pk, Math.abs(d[i]));
    return pk / 0.02;
  },

  async units() {
    const out = {};
    // no-op before any context
    const z = new AudioSys(); let threw = '';
    try { z.play('bell'); z.play('nope'); z.setMood('title'); z.setIntensity(2); z.setAmbience({ sea: 1, wind: 1, night: 1, indoor: true }); z.setVolumes(1, 1, 1); z.suspend(); z.resume(); z._pump(); z.debugStats(); } catch (e) { threw = String(e); }
    out.preThrow = threw; out.preReady = z.ready;
    // pending mood/ambience are picked up when the context arrives
    let ctx = new OfflineAudioContext(2, SR, SR);
    z._useContext(ctx); z._pump(0.5);
    out.pendingTracks = z.debugStats().tracks; out.pendingReady = z.ready;
    // rate limit + unknown names + bad options
    ctx = new OfflineAudioContext(2, SR, SR);
    let a = make(ctx, [1, 1, 1]);
    a.play('hit_flesh'); a.play('hit_flesh'); a.play('no_such_sound'); a.play('coin', { vol: 0 }); a.play('coin', { vol: NaN, pitch: NaN, pan: NaN }); a.play('step_sand', { vol: 99, pitch: 99, pan: 99 });
    out.rate = a.debugStats();
    // polyphony cap
    ctx = new OfflineAudioContext(2, SR * 14, SR);
    a = make(ctx, [1, 1, 1]);
    for (let i = 0; i < 40; i++) a.play(SFX_NAMES[i]);
    out.poly = a.debugStats();
    await ctx.startRendering(); await sleep(20);
    out.polyAfter = a.debugStats();
    return out;
  },

  // Run one mood for 'secs', then setMood('none') and render 'tail' more seconds.
  async music(mood, secs, intensity, tail) {
    const total = secs + tail;
    const ctx = new OfflineAudioContext(2, SR * total, SR);
    const a = make(ctx, [1, 1, 1]);
    a.setIntensity(intensity); a.setMood(mood); a._pump(0.15);
    const tl = []; let stopped = false, k = 0;
    for (let t = 0.1; t < total - 0.05; t += 0.1) {
      ctx.suspend(t).then(() => {
        if (!stopped && ctx.currentTime >= secs) { stopped = true; a.setMood('none'); }
        a._pump(ctx.currentTime + 0.15);
        if (k++ % 10 === 0) { const s = a.debugStats(); tl.push([+ctx.currentTime.toFixed(1), s.active, s.nodes]); }
        ctx.resume();
      });
    }
    const buf = await ctx.startRendering();
    await sleep(10);
    const r = await analyse(buf);
    r.tl = tl; r.end = a.debugStats();
    // spectrum of 1.37 s from the middle of the piece
    const mid = new AudioBuffer({ length: 65536, sampleRate: SR, numberOfChannels: 1 });
    mid.copyToChannel(buf.getChannelData(0).subarray(SR * 8, SR * 8 + 65536), 0);
    Object.assign(r, spectrum(mid));
    return r;
  },

  async crossfade() {
    const order = ['title', 'ebb', 'combat', 'boss', 'combat', 'ebb', 'town', 'flood', 'deep', 'ending', 'none'];
    const total = order.length * 2.5 + 3;
    const ctx = new OfflineAudioContext(2, SR * total, SR);
    const a = make(ctx, [1, 1, 1]);
    a.setIntensity(0.8);
    let idx = -1, maxTracks = 0, maxActive = 0;
    for (let t = 0.1; t < total - 0.05; t += 0.1) {
      ctx.suspend(t).then(() => {
        const want = Math.min(order.length - 1, Math.floor(ctx.currentTime / 2.5));
        if (want !== idx) { idx = want; a.setMood(order[idx]); a.setMood(order[idx]); }
        a._pump(ctx.currentTime + 0.15);
        const s = a.debugStats(); maxTracks = Math.max(maxTracks, s.tracks); maxActive = Math.max(maxActive, s.active);
        ctx.resume();
      });
    }
    const buf = await ctx.startRendering(); await sleep(10);
    const r = await analyse(buf);
    r.end = a.debugStats(); r.maxTracks = maxTracks; r.maxActive = maxActive;
    return r;
  },

  // phases: [{ at, amb }]
  async ambience(phases, secs) {
    const ctx = new OfflineAudioContext(2, SR * secs, SR);
    const a = make(ctx, [1, 1, 1]);
    let pi = 0, maxAmb = 0, spawned = 0, lastCreated = 0;
    a.setAmbience(phases[0].amb); a._pump(0.15);
    for (let t = 0.1; t < secs - 0.05; t += 0.1) {
      ctx.suspend(t).then(() => {
        while (pi + 1 < phases.length && ctx.currentTime >= phases[pi + 1].at) { pi++; }
        a.setAmbience(phases[pi].amb);            // called every "frame", like the game does
        a._pump(ctx.currentTime + 0.15);
        const s = a.debugStats(); maxAmb = Math.max(maxAmb, s.ambVoices);
        ctx.resume();
      });
    }
    const buf = await ctx.startRendering(); await sleep(10);
    const r = await analyse(buf);
    r.end = a.debugStats(); r.maxAmb = maxAmb;
    return r;
  },

  // Everything at once with default volumes: combat at full intensity, storm ambience, SFX spam.
  async stress(secs) {
    const ctx = new OfflineAudioContext(2, SR * secs, SR);
    const a = make(ctx, null);
    a.setIntensity(1); a.setMood('boss'); a.setAmbience({ sea: 1, wind: 1, night: 0, indoor: false, rain: 1 }); a._pump(0.15);
    let i = 0, maxSfx = 0, maxActive = 0;
    const loud = ['explode', 'roar', 'hit_crit', 'stagger', 'bell', 'gun_shot', 'ballista', 'parry', 'shanty', 'wave_warn', 'levelup', 'kill'];
    for (let t = 0.05; t < secs - 0.03; t += 0.05) {
      ctx.suspend(t).then(() => {
        const now = ctx.currentTime;
        if (now < secs - 11) {
          a.play(loud[i % loud.length], { pan: (i % 5 - 2) / 2 });
          a.play(SFX_NAMES[(i * 7) % SFX_NAMES.length]);
          a.play(SFX_NAMES[(i * 13 + 3) % SFX_NAMES.length], { vol: 0.5 });
          i++;
        } else if (a.debugStats().mood !== 'none') a.setMood('none');
        a._pump(now + 0.15);
        const s = a.debugStats(); maxSfx = Math.max(maxSfx, s.sfxVoices); maxActive = Math.max(maxActive, s.active);
        ctx.resume();
      });
    }
    const buf = await ctx.startRendering(); await sleep(20);
    let hot = 0; const d = buf.getChannelData(0);
    for (let k = 0; k < d.length; k++) if (Math.abs(d[k]) > 0.7) hot++;
    const r = await analyse(buf);
    r.hot = hot / d.length; r.end = a.debugStats(); r.maxSfx = maxSfx; r.maxActive = maxActive;
    return r;
  },

  // Long run at a low sample rate (mono) to watch for leaks: music changing every 45 s,
  // ambience cycling day/night/indoors, a steady stream of SFX.
  async soak(secs) {
    const sr = 22050;
    const ctx = new OfflineAudioContext(1, sr * secs, sr);
    const a = make(ctx, null);
    const moods = ['combat', 'boss', 'town', 'ebb', 'flood', 'deep', 'title', 'ending'];
    let i = 0; const tl = [];
    a.setIntensity(1); a.setMood('combat'); a._pump(0.15);
    for (let t = 0.1; t < secs - 0.05; t += 0.1) {
      ctx.suspend(t).then(() => {
        const now = ctx.currentTime;
        a.setMood(moods[Math.floor(now / 45) % moods.length]);
        a.setIntensity(0.5 + 0.5 * Math.sin(now / 7));
        const ph = Math.floor(now / 30) % 3;
        a.setAmbience({ sea: 0.5 + 0.5 * Math.sin(now / 20), wind: 0.5, night: ph === 0 ? 0 : 1, indoor: ph === 2 });
        a.play(SFX_NAMES[(i * 11) % SFX_NAMES.length]);
        if (i % 3 === 0) a.play(SFX_NAMES[(i * 5 + 1) % SFX_NAMES.length], { vol: 0.6, pan: -0.5 });
        i++;
        a._pump(now + 0.15);
        if (i % 50 === 0) { const s = a.debugStats(); tl.push([Math.round(now), s.active, s.nodes]); }
        ctx.resume();
      });
    }
    const buf = await ctx.startRendering(); await sleep(20);
    let peak = 0, nan = 0; const d = buf.getChannelData(0);
    for (let k = 0; k < d.length; k++) { const x = d[k]; if (x !== x) nan++; else if (Math.abs(x) > peak) peak = Math.abs(x); }
    return { tl, end: a.debugStats(), peak, nan };
  },

  // Real AudioContext + the real setInterval scheduler, through the exported singleton.
  async realtime() {
    const out = { log: [] };
    audio.setMood('combat'); audio.setIntensity(1); audio.setAmbience({ sea: 0.8, wind: 0.5, night: 0, indoor: false });
    audio.unlock(); audio.unlock();
    for (let i = 0; i < 40 && !audio.ready; i++) { await sleep(50); audio.unlock(); }
    out.ready = audio.ready;
    if (!audio.ready) { out.stats = audio.debugStats(); return out; }
    const node = audio._outputNode(), an = node.context.createAnalyser();
    an.fftSize = 2048; node.connect(an);
    const buf = new Float32Array(2048);
    const level = () => { an.getFloatTimeDomainData(buf); let s = 0, p = 0; for (const x of buf) { s += x * x; p = Math.max(p, Math.abs(x)); } return [Math.sqrt(s / buf.length), p]; };
    let loudPolls = 0, polls = 0, peak = 0; const act = [];
    const run = async (ms, sfx) => {
      const end = performance.now() + ms; let i = 0;
      while (performance.now() < end) {
        if (sfx && i % 3 === 0) audio.play(SFX_NAMES[(i * 5) % SFX_NAMES.length]);
        i++;
        await sleep(100);
        const [r, p] = level(); polls++; if (r > 1e-4) loudPolls++; peak = Math.max(peak, p);
        act.push(audio.debugStats().active);
      }
    };
    const t0 = audio.debugStats().time;
    await run(5000, true);
    out.s1 = audio.debugStats();
    out.advanced = out.s1.time - t0;
    audio.setMood('town');
    await run(5000, false);
    out.s2 = audio.debugStats();
    await run(5000, false);
    out.s3 = audio.debugStats();
    out.loudFrac = loudPolls / polls; out.peak = peak; out.act = act;
    audio.suspend(); await sleep(400);
    out.suspended = audio.debugStats();
    const ts = out.suspended.time; await sleep(300);
    out.frozen = audio.debugStats().time - ts;
    audio.resume(); await sleep(500);
    out.resumed = audio.debugStats();
    audio.setMood('none'); await sleep(2600);
    out.quiet = audio.debugStats();
    return out;
  },
};
window.READY = true;
`;

// ------------------------------------------------------------------ build + serve + browser

async function build(): Promise<void> {
  try { mkdirSync(OUT, { recursive: true }); } catch { OUT = join(tmpdir(), 'wrecklight-audio-check'); mkdirSync(OUT, { recursive: true }); }
  const p = Bun.spawnSync(['bun', 'build', join(ROOT, 'src/audio/audio.ts'), '--outfile', join(OUT, 'audio.js'), '--format', 'esm'], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  if (p.exitCode !== 0) throw new Error('bun build failed: ' + p.stderr.toString());
  writeFileSync(join(OUT, 'harness.js'), HARNESS);
  writeFileSync(join(OUT, 'index.html'), '<!doctype html><meta charset="utf-8"><title>audio check</title><script type="module" src="./harness.js"></script>');
}

interface SfxRun { cen: number; sub: number; peak: number; nan: number; dur: number; dc: number; st: number; rms: number; st0: { errors: number; lastError: string; active: number }; st1: { errors: number; active: number; nodes: number } }
interface SfxRow { cen: number; sub: number; name: string; c: number; trim: number; st: number; peak: number; dur: number; rms: number; ok: boolean }

async function measureSfx(page: Page): Promise<SfxRow[]> {
  const rows: SfxRow[] = [];
  for (const name of SFX_NAMES) {
    const runs = await page.evaluate((n) => (window as unknown as { T: { sfx(n: string): Promise<SfxRun[]> } }).T.sfx(n), name);
    const st = runs.reduce((s, r) => s + r.st, 0) / runs.length;
    const peak = Math.max(...runs.map((r) => r.peak));
    const dur = Math.max(...runs.map((r) => r.dur));
    const rms = runs.reduce((s, r) => s + r.rms, 0) / runs.length;
    let ok = true;
    for (const r of runs) {
      if (r.nan || r.st0.errors || r.st1.errors || r.st1.active !== 0 || r.st1.nodes !== 0 || !(r.peak > 0.01) || r.peak >= 1 || r.dc > 0.01) ok = false;
      if (r.st0.errors) console.log(`  ${name}: error ${r.st0.lastError}`);
    }
    rows.push({ name, c: SFX[name].c, trim: 0, st, peak, dur, rms, ok, cen: runs.reduce((s, r) => s + r.cen, 0) / runs.length, sub: runs.reduce((s, r) => s + r.sub, 0) / runs.length });
  }
  return rows;
}

function writeTrim(trim: Record<string, number>): void {
  const lines = SFX_NAMES.map((n) => `  ${n}: ${trim[n].toFixed(4)},`).join('\n');
  writeFileSync(join(ROOT, 'src/audio/sfx_trim.ts'),
    '// GENERATED by `bun tools/test/audio_check.ts --calibrate` — per-SFX output gain so every recipe\n' +
    '// lands on its loudness class target. Missing names fall back to DEFAULT_TRIM.\n' +
    `export const DEFAULT_TRIM = ${DEFAULT_TRIM};\n` +
    `export const TRIM: Record<string, number> = {\n${lines}\n};\n`);
}

async function main(): Promise<void> {
  // ---- 0. headless (no window, no AudioContext): the module must import and no-op ----
  console.log('== headless (Bun) ==');
  let threw = '';
  try {
    audio.unlock(); audio.play('hit_flesh'); audio.play('nope'); audio.setMood('combat'); audio.setIntensity(0.5);
    audio.setAmbience({ sea: 1, wind: 1, night: 0, indoor: false }); audio.setVolumes(1, 1, 1); audio.suspend(); audio.resume(); audio._pump();
    audio.debugStats(); audio.setMood('none');
  } catch (e) { threw = String(e); }
  check(threw === '', 'headless API threw: ' + threw);
  check(audio.ready === false, 'headless audio.ready should be false');
  check(SFX_NAMES.length === 72 && SFX_NAMES.every((n) => !!SFX[n]), 'every SFX name has a recipe');
  check(Object.keys(SFX).every((n) => SFX_NAMES.includes(n)), 'no recipe missing from SFX_NAMES');
  for (const [n, got, want] of _LINES) check(got === want, `music line ${n}: ${got} steps, want ${want}`);
  console.log('  ok: imports, no-ops, 72 recipes, written lines have the right lengths');

  await build();
  const server = Bun.serve({
    port: 0,
    fetch(req) {
      const p = new URL(req.url).pathname;
      if (p === '/favicon.ico') return new Response(null, { status: 204 });
      const file = join(OUT, p === '/' ? 'index.html' : p.slice(1));
      if (!existsSync(file)) return new Response('not found', { status: 404 });
      return new Response(Bun.file(file), { headers: { 'cache-control': 'no-store' } });
    },
  });
  const launchOpts = { headless: true, args: ['--autoplay-policy=no-user-gesture-required'] };
  const browser = await chromium.launch({ ...launchOpts, channel: 'chrome' }).catch(() => chromium.launch({ ...launchOpts, executablePath: '/usr/bin/google-chrome' }));
  const pageErrors: string[] = [];
  const open = async (): Promise<Page> => {
    const page = await browser.newPage();
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(m.text()); });
    await page.goto(`http://localhost:${server.port}/`);
    await page.waitForFunction(() => (window as unknown as { READY?: boolean }).READY === true, undefined, { timeout: 15000 });
    return page;
  };
  type TWin = { T: Record<string, (...a: unknown[]) => Promise<any>> };
  const call = (page: Page, fn: string, ...args: unknown[]): Promise<any> =>
    page.evaluate(([f, a]) => (window as unknown as TWin).T[f as string](...(a as unknown[])), [fn, args] as const);

  try {
    let page = await open();

    // ---- 1. SFX ----
    let trim: Record<string, number> = {};
    for (const n of SFX_NAMES) trim[n] = TRIM[n] ?? DEFAULT_TRIM;
    let rows = await measureSfx(page);
    if (CALIBRATE) {
      for (let it = 0; it < 6; it++) {
        let worst = 0;
        for (const r of rows) {
          const want = Math.min(Math.pow(10, (TARGET_DB[r.c] - r.st) / 20), PEAK_CAP[r.c] / r.peak);
          worst = Math.max(worst, Math.abs(20 * Math.log10(want)));
          trim[r.name] = Math.min(5, trim[r.name] * want);
        }
        writeTrim(trim);
        console.log(`== calibrate pass ${it + 1}: worst correction ${worst.toFixed(2)} dB ==`);
        await page.close();
        await build();
        page = await open();
        rows = await measureSfx(page);
        if (worst < 0.4) break;
      }
    }
    console.log('== SFX (3 renders each; st = max 125 ms K-weighted RMS, dBFS) ==');
    console.log(`  ${pad('name', 18)}${pad('cls', 4)}${padl('trim', 7)}${padl('st dB', 8)}${padl('rms dB', 8)}${padl('peak', 7)}${padl('dur s', 7)}${padl('cen Hz', 8)}${padl('<150Hz', 8)}`);
    for (const r of rows) {
      console.log(`  ${pad(r.name, 18)}${pad(r.c, 4)}${padl(trim[r.name].toFixed(3), 7)}${padl(f1(r.st), 8)}${padl(f1(r.rms), 8)}${padl(r.peak.toFixed(3), 7)}${padl(r.dur.toFixed(2), 7)}${padl(r.cen.toFixed(0), 8)}${padl((r.sub * 100).toFixed(0) + '%', 8)}${r.ok ? '' : '  <-- BAD'}`);
      check(r.ok, `sfx ${r.name}: silent / clipped / NaN / threw / leaked a voice`);
      check(r.sub < 0.7, `sfx ${r.name}: ${(r.sub * 100).toFixed(0)} % of its energy is below 150 Hz (inaudible on phone speakers)`);
    }
    const sts = rows.map((r) => r.st), lo = Math.min(...sts), hi = Math.max(...sts);
    console.log(`  loudness spread: ${f1(lo)} .. ${f1(hi)} dB  (${f1(hi - lo)} dB), max peak ${Math.max(...rows.map((r) => r.peak)).toFixed(3)}`);
    for (let c = 0; c < 3; c++) {
      const g = rows.filter((r) => r.c === c);
      console.log(`  class ${c}: n=${g.length} mean st ${f1(g.reduce((s, r) => s + r.st, 0) / g.length)} dB (target ${TARGET_DB[c]}), mean peak ${(g.reduce((s, r) => s + r.peak, 0) / g.length).toFixed(2)}`);
    }
    check(hi - lo <= 12, `sfx loudness spread ${f1(hi - lo)} dB > 12 dB`);
    const durOf = (n: string): number => rows.find((r) => r.name === n)!.dur;
    check(durOf('chapter_complete') >= 8 && durOf('chapter_complete') <= 11.5, `chapter_complete lasts ${durOf('chapter_complete').toFixed(1)} s (want 8-10 + tail)`);
    check(durOf('shanty') >= 1.8 && durOf('shanty') <= 3.6, `shanty lasts ${durOf('shanty').toFixed(1)} s`);
    check(durOf('bell') >= 3, `bell tail only ${durOf('bell').toFixed(1)} s`);
    check(durOf('charge') >= 0.55 && durOf('charge') <= 0.9, `charge lasts ${durOf('charge').toFixed(2)} s`);
    for (const n of ['ui_move', 'ui_ok', 'ui_back', 'step_sand', 'step_wet', 'step_wood', 'hit_flesh', 'hit_shell', 'block', 'pickup', 'card_place'])
      check(durOf(n) <= 0.4, `${n} should be short, lasts ${durOf(n).toFixed(2)} s`);

    // ---- 2. unit behaviour ----
    console.log('== engine behaviour ==');
    const mk: number = await call(page, 'makeup');
    const { POST_GAIN } = await import('../../src/audio/core.ts');
    console.log(`  compressor makeup gain x${mk.toFixed(3)}; POST_GAIN ${POST_GAIN} -> quiet-signal chain gain ${(mk * POST_GAIN).toFixed(3)}`);
    check(mk * POST_GAIN > 0.9 && mk * POST_GAIN < 1.6, `unexpected chain gain ${(mk * POST_GAIN).toFixed(2)} (compressor makeup x${mk.toFixed(2)})`);
    const u = await call(page, 'units');
    console.log(`  pre-context: threw='${u.preThrow}' ready=${u.preReady}; pending mood picked up: tracks=${u.pendingTracks} ready=${u.pendingReady}`);
    console.log(`  rate limit: created=${u.rate.created} limited=${u.rate.limited} errors=${u.rate.errors}; polyphony: 40 plays -> ${u.poly.sfxVoices} voices, ${u.poly.stolen} stolen; after render active=${u.polyAfter.active} nodes=${u.polyAfter.nodes}`);
    check(u.preThrow === '' && u.preReady === false, 'calls before a context exists must be silent no-ops');
    check(u.pendingTracks === 1 && u.pendingReady === true, 'mood set before unlock should start when the context arrives');
    check(u.rate.limited === 1 && u.rate.created === 3 && u.rate.errors === 0, `rate limit / bad options: ${JSON.stringify(u.rate)}`);
    check(u.poly.sfxVoices === 20 && u.poly.stolen === 20 && u.poly.errors === 0, `polyphony cap: ${u.poly.sfxVoices} voices, ${u.poly.stolen} stolen`);
    check(u.polyAfter.active === 0 && u.polyAfter.nodes === 0, 'voices left alive after the polyphony test');

    // ---- 3. music ----
    const secs = QUICK ? 24 : 64;
    console.log(`== music (${secs} s per mood at intensity 0.5, then 'none' + 4 s; K-weighted) ==`);
    console.log(`  ${pad('mood', 9)}${padl('rms dB', 8)}${padl('raw dB', 8)}${padl('peak', 7)}${padl('min1s', 8)}${padl('max1s', 8)}${padl('voices mid/late', 17)}${padl('nodes max', 10)}${padl('end act', 8)}${padl('cen Hz', 8)}${padl('<150Hz', 8)}  i=0 / i=1 rms`);
    for (const mood of MOODS) {
      const r = await call(page, 'music', mood, secs, 0.5, 4);
      const body: number[] = r.secs.slice(1, secs - 1);
      const mn = Math.min(...body), mx = Math.max(...body);
      const tl: [number, number, number][] = r.tl.filter((x: number[]) => x[0] < secs);
      const third = Math.floor(tl.length / 3);
      const mid = Math.max(...tl.slice(third, 2 * third).map((x) => x[1])), late = Math.max(...tl.slice(2 * third).map((x) => x[1]));
      const nodesMax = Math.max(...tl.map((x) => x[2]));
      const r0 = await call(page, 'music', mood, QUICK ? 16 : 30, 0, 2.5);
      const r1 = await call(page, 'music', mood, QUICK ? 16 : 30, 1, 2.5);
      console.log(`  ${pad(mood, 9)}${padl(f1(r.rmsAll), 8)}${padl(f1(r.rawAll), 8)}${padl(r.peak.toFixed(3), 7)}${padl(f1(mn), 8)}${padl(f1(mx), 8)}${padl(mid + ' / ' + late, 17)}${padl(nodesMax, 10)}${padl(r.end.active, 8)}${padl(r.cen.toFixed(0), 8)}${padl((r.sub * 100).toFixed(0) + '%', 8)}  ${f1(r0.rmsAll)} / ${f1(r1.rmsAll)}  peak@1 ${r1.peak.toFixed(2)}`);
      check(r.nan === 0 && r.peak < 1 && r1.peak < 1, `music ${mood}: clipped or NaN`);
      check(r.end.errors === 0 && r0.end.errors === 0 && r1.end.errors === 0, `music ${mood}: scheduler threw (${r.end.lastError || r0.end.lastError || r1.end.lastError})`);
      check(mn > -60, `music ${mood}: a silent second (${f1(mn)} dB)`);
      check(late <= mid * 1.25 + 6, `music ${mood}: live voices grow (${mid} -> ${late})`);
      check(r.end.active === 0 && r.end.nodes === 0 && r.end.tracks === 0, `music ${mood}: ${r.end.active} voices / ${r.end.nodes} nodes / ${r.end.tracks} tracks alive after 'none'`);
      check(r0.end.active === 0 && r1.end.active === 0, `music ${mood}: voices alive after 'none' at intensity 0/1`);
      check(r.rmsAll > -34 && r.rmsAll < -18, `music ${mood}: level ${f1(r.rmsAll)} dB outside -34..-18`);
      check(r1.rmsAll >= r0.rmsAll - 1.5, `music ${mood}: intensity 1 is quieter than intensity 0`);
    }
    const xf = await call(page, 'crossfade');
    console.log(`  crossfade chain (10 moods, 2.5 s each): peak ${xf.peak.toFixed(3)}, max tracks ${xf.maxTracks}, max voices ${xf.maxActive}, end active ${xf.end.active}, tracks ${xf.end.tracks}, errors ${xf.end.errors}`);
    check(xf.end.errors === 0 && xf.end.active === 0 && xf.end.tracks === 0 && xf.maxTracks <= 2 && xf.peak < 1 && xf.nan === 0, 'crossfade chain left something behind or clipped');
    check(Math.min(...xf.secs.slice(1, 24)) > -60, 'crossfade chain has a silent second');

    // ---- 4. ambience ----
    console.log('== ambience (20 s each, K-weighted rms dB) ==');
    const beds: [string, object][] = [
      ['sea 1.0', { sea: 1, wind: 0, night: 0, indoor: false }], ['sea 0.0', { sea: 0, wind: 0, night: 0, indoor: false }],
      ['wind 1.0', { sea: 0, wind: 1, night: 0, indoor: false }], ['night 1.0', { sea: 0, wind: 0, night: 1, indoor: false }],
      ['rain 1.0', { sea: 0, wind: 0, night: 0.45, indoor: false, rain: 1 }], ['storm', { sea: 1, wind: 1, night: 1, indoor: false, rain: 1 }],
      ['storm indoor', { sea: 1, wind: 1, night: 1, indoor: true, rain: 1 }],
    ];
    const bedDb: Record<string, number> = {};
    for (const [label, amb] of beds) {
      const r = await call(page, 'ambience', [{ at: 0, amb }], 20);
      bedDb[label] = r.rmsAll;
      console.log(`  ${pad(label, 14)} rms ${padl(f1(r.rmsAll), 6)}  peak ${r.peak.toFixed(3)}  1s min/max ${f1(Math.min(...r.secs.slice(2)))} / ${f1(Math.max(...r.secs.slice(2)))}  one-shots max ${r.maxAmb}`);
      check(r.nan === 0 && r.peak < 1 && r.end.errors === 0, `ambience ${label}: clipped / NaN / threw ${r.end.lastError}`);
      check(r.rmsAll > -62 && r.rmsAll < -22, `ambience ${label}: level ${f1(r.rmsAll)} dB`);
    }
    check(bedDb['sea 1.0'] > bedDb['sea 0.0'] + 6, 'surf should follow `sea`');
    check(bedDb['storm indoor'] < bedDb['storm'] - 6, 'indoor should muffle the storm');
    const day = await call(page, 'ambience', [{ at: 0, amb: { sea: 0.5, wind: 0.3, night: 0, indoor: false } }, { at: 60, amb: { sea: 0.8, wind: 0.3, night: 1, indoor: false } }, { at: 120, amb: { sea: 0.8, wind: 0.3, night: 1, indoor: true } }], 180);
    console.log(`  day -> night -> indoors (180 s): one-shot voices made ${day.end.created}, alive at end ${day.end.active}, errors ${day.end.errors}`);
    check(day.end.created >= 4 && day.end.active <= 2 && day.end.errors === 0, 'ambience one-shots (gulls / creaks) did not behave');

    // ---- 5. full mix ----
    const st = await call(page, 'stress', 20);
    console.log(`== stress mix (boss @1 + storm + 60 SFX/s for 9 s, default volumes) ==`);
    console.log(`  peak ${st.peak.toFixed(3)}  rms ${f1(st.rmsAll)} dB  samples in soft-clip zone ${(st.hot * 100).toFixed(2)} %  max sfx voices ${st.maxSfx}  max voices ${st.maxActive}  stolen ${st.end.stolen}  limited ${st.end.limited}  errors ${st.end.errors}  alive at end ${st.end.active - st.end.ambVoices}`);
    check(st.peak < 1 && st.nan === 0, 'stress mix clipped');
    check(st.maxSfx <= 20, `sfx polyphony exceeded: ${st.maxSfx}`);
    check(st.end.errors === 0, 'stress mix threw: ' + st.end.lastError);
    check(st.end.sfxVoices === 0 && st.end.musicVoices === 0 && st.end.tracks === 0, 'stress mix left voices alive');
    check(st.hot < 0.02, `stress mix spends ${(st.hot * 100).toFixed(1)} % of samples in the soft clipper`);

    // ---- 5b. soak ----
    if (ARGS.has('--soak')) {
      const secs = 900;
      const t0 = Date.now();
      const sk = await call(page, 'soak', secs);
      const tl: [number, number, number][] = sk.tl, third = Math.floor(tl.length / 3);
      const mx = (a: [number, number, number][], k: number): number => Math.max(...a.map((x) => x[k]));
      console.log(`== soak (${secs} simulated s, rendered in ${((Date.now() - t0) / 1000).toFixed(0)} s) ==`);
      console.log(`  voices made ${sk.end.created}, ended ${sk.end.ended}; live voices max first/last third ${mx(tl.slice(0, third), 1)} / ${mx(tl.slice(2 * third), 1)}; live nodes max ${mx(tl.slice(0, third), 2)} / ${mx(tl.slice(2 * third), 2)}; peak ${sk.peak.toFixed(3)}; errors ${sk.end.errors}`);
      check(sk.end.errors === 0 && sk.nan === 0 && sk.peak < 1, 'soak: errors / NaN / clipping ' + sk.end.lastError);
      check(mx(tl.slice(2 * third), 1) <= mx(tl.slice(0, third), 1) * 1.2 + 6, 'soak: live voice count grows over time');
      check(mx(tl.slice(2 * third), 2) <= mx(tl.slice(0, third), 2) * 1.2 + 30, 'soak: live node count grows over time');
    }

    // ---- 6. real time ----
    if (!NO_RT) {
      console.log('== real-time AudioContext (singleton, real 25 ms scheduler; ~20 s) ==');
      const rt = await call(page, 'realtime');
      if (!rt.ready) {
        console.log('  context never reached "running" in this environment: ' + JSON.stringify(rt.stats));
        check(false, 'real-time context did not start');
      } else {
        console.log(`  clock advanced ${rt.advanced.toFixed(2)} s in 5 s; signal present in ${(rt.loudFrac * 100).toFixed(0)} % of polls; analyser peak ${rt.peak.toFixed(3)}`);
        console.log(`  voices alive: combat+sfx ${rt.s1.active}, town@5s ${rt.s2.active}, town@10s ${rt.s3.active}; created ${rt.s3.created}, ended ${rt.s3.ended}, errors ${rt.s3.errors}`);
        console.log(`  suspend: state=${rt.suspended.state} ready=${rt.suspended.ready} clock drift ${rt.frozen.toFixed(3)} s; resume: state=${rt.resumed.state} ready=${rt.resumed.ready}; after 'none': tracks ${rt.quiet.tracks}, music voices ${rt.quiet.musicVoices}`);
        check(rt.advanced > 4, 'audio clock did not advance');
        check(rt.loudFrac > 0.9, 'real-time output was silent');
        check(rt.peak < 1, 'real-time output clipped');
        check(rt.s3.errors === 0, 'real-time scheduler threw: ' + rt.s3.lastError);
        check(rt.s3.active <= rt.s2.active * 1.3 + 6, `real-time voices grow: ${rt.s2.active} -> ${rt.s3.active}`);
        check(rt.s3.created - rt.s2.created > 20, 'scheduler timer is not producing notes');
        check(rt.suspended.ready === false && rt.frozen < 0.02, 'suspend() did not stop the clock');
        check(rt.resumed.ready === true, 'resume() did not restart');
        check(rt.quiet.tracks === 0 && rt.quiet.musicVoices === 0, "music still alive after setMood('none')");
      }
    }
    check(pageErrors.length === 0, 'page errors: ' + pageErrors.slice(0, 3).join(' | '));
  } finally {
    await browser.close();
    server.stop(true);
  }

  console.log(fails.length ? `\n${fails.length} FAILED:\n - ${fails.join('\n - ')}` : '\nALL AUDIO CHECKS PASSED');
  process.exit(fails.length ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(2); });
