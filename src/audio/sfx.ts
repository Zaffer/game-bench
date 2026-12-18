// WRECKLIGHT SFX recipes. Each is a few layered oscillators / filtered-noise bursts built on a Voice.
// (v, t, p): voice, start time, pitch factor (caller pitch x small random variation).
// Output level is normalised per recipe by sfx_trim.ts (generated from measurements), so the
// peak numbers here only set the balance *between layers* of one sound.

import { Voice, envAD, envASR, relTail, sweep, mtof as hz } from './core.ts';

export interface Recipe {
  /** loudness class: 0 small (ui, steps), 1 normal, 2 big */
  c: 0 | 1 | 2;
  f: (v: Voice, t: number, p: number) => void;
  /** reverb send 0..1 */
  rev?: number;
  /** steal priority (higher = kept longer) */
  prio?: number;
  /** random pitch variation, +- fraction (default 0.05) */
  vary?: number;
}

const R = Math.random;
const rr = (a: number, b: number): number => a + R() * (b - a);

/** Gull cry: 2-4 descending "kee-ow" arcs. Shared with the ambience. */
export function gullCry(v: Voice, t: number, p: number): void {
  const n = 2 + ((R() * 3) | 0);
  let ct = t;
  for (let i = 0; i < n; i++) {
    const d = (i === 0 ? 0.26 : 0.17) + R() * 0.08;
    const f = (1020 + R() * 160) * p * (1 - i * 0.035);
    const bp = v.filt('bandpass', 2300 * p, 2.2);
    const g = v.gain(0, bp);
    envASR(g.gain, ct, 1, 0.03, d - 0.08, 0.05);
    const o = v.osc('sawtooth', f, ct, d + relTail(0.05), g);
    o.frequency.setValueAtTime(f * 0.72, ct);
    o.frequency.linearRampToValueAtTime(f * 1.22, ct + d * 0.3);
    o.frequency.linearRampToValueAtTime(f * 0.82, ct + d);
    v.lfo('sine', 27, 30, ct, d + 0.1, o.frequency);
    ct += d + 0.05 + R() * 0.06;
  }
}

/** Slow wood creak (ambience + doors). */
export function creak(v: Voice, t: number, p: number, dur: number): void {
  const bp = v.filt('bandpass', 760 * p, 7);
  bp.frequency.setValueAtTime(620 * p, t);
  bp.frequency.linearRampToValueAtTime(980 * p, t + dur * 0.6);
  bp.frequency.linearRampToValueAtTime(700 * p, t + dur);
  const g = v.gain(0.7, bp);
  v.lfo('sawtooth', 9 + R() * 6, 0.3, t, dur + 0.05, g.gain);      // stick-slip stutter
  const o = v.tone('sawtooth', 58 * p, 58 * p, t, dur, 5, dur * 0.3, g);
  o.frequency.setValueAtTime(52 * p, t);
  o.frequency.linearRampToValueAtTime(78 * p, t + dur * 0.55);
  o.frequency.linearRampToValueAtTime(60 * p, t + dur);
}

export function drip(v: Voice, t: number, p: number): void {
  v.tone('sine', 880 * p, 1750 * p, t, 0.06, 0.7, 0.002);
  v.tone('sine', 1800 * p, 2700 * p, t + 0.012, 0.04, 0.2, 0.002);
}

function drumHit(v: Voice, t: number, pk: number, f = 1): void {
  v.tone('sine', 150 * f, 70 * f, t, 0.26, pk * 0.7, 0.002);
  v.tone('triangle', 230 * f, 120 * f, t, 0.09, pk * 0.35, 0.002);
  v.nz('pink', 'lowpass', 1400, 300, 0.8, t, 0.07, pk * 0.6, 0.001);
}

export const SFX: Record<string, Recipe> = {
  // ---------------------------------------------------------------- combat
  swing_light: { c: 1, f(v, t, p) {
    v.nz('white', 'bandpass', 520 * p, 2500 * p, 1.6, t, 0.15, 0.9, 0.05);
    v.nz('white', 'highpass', 5000, 7000, 0.7, t + 0.02, 0.1, 0.1, 0.04);
  } },
  swing_heavy: { c: 1, f(v, t, p) {
    v.nz('pink', 'bandpass', 260 * p, 1500 * p, 1.3, t, 0.3, 1.2, 0.13);
    v.nz('white', 'bandpass', 800 * p, 2400 * p, 2, t + 0.08, 0.18, 0.45, 0.08);
    v.tone('sine', 110 * p, 70 * p, t + 0.05, 0.25, 0.12, 0.1);
  } },
  hit_flesh: { c: 1, f(v, t, p) {
    v.tone('sine', 230 * p, 70 * p, t, 0.11, 0.8, 0.002);
    v.nz('white', 'lowpass', 2600 * p, 400, 0.8, t, 0.08, 0.9, 0.002);
    v.nz('pink', 'bandpass', 900 * p, 600 * p, 3, t + 0.012, 0.06, 0.45, 0.004);
  } },
  hit_shell: { c: 1, f(v, t, p) {
    v.nz('white', 'bandpass', 2700 * p, 1800 * p, 3.5, t, 0.035, 1, 0.001);
    v.tone('triangle', 950 * p, 520 * p, t, 0.06, 0.6, 0.001);
    v.tone('sine', 1750 * p, 1650 * p, t, 0.09, 0.25, 0.001);
    v.tone('sine', 180 * p, 95 * p, t, 0.08, 0.3, 0.002);
  } },
  hit_metal: { c: 1, rev: 0.15, f(v, t, p) {
    const f = 830 * p;
    v.nz('white', 'highpass', 3500, 3500, 0.7, t, 0.02, 0.7, 0.001);
    v.tone('sine', f, f * 0.995, t, 0.28, 0.5, 0.001);
    v.tone('sine', f * 1.58, f * 1.575, t, 0.22, 0.35, 0.001);
    v.tone('sine', f * 2.63, f * 2.62, t, 0.16, 0.25, 0.001);
    v.tone('sine', f * 3.9, f * 3.88, t, 0.1, 0.12, 0.001);
    v.tone('square', f * 0.5, f * 0.48, t, 0.05, 0.2, 0.001);
    v.tone('sine', 170, 90, t, 0.06, 0.5, 0.002);
  } },
  hit_crit: { c: 2, f(v, t, p) {
    v.tone('sine', 230 * p, 45 * p, t, 0.16, 1.1, 0.002);
    v.nz('white', 'lowpass', 5000, 500, 0.8, t, 0.1, 0.9, 0.001);
    v.nz('white', 'highpass', 4000, 4000, 0.7, t, 0.05, 0.5, 0.001);
    v.tone('sine', 1900 * p, 2700 * p, t + 0.01, 0.2, 0.3, 0.002);
    v.tone('triangle', 2850 * p, 4000 * p, t + 0.03, 0.16, 0.14, 0.002);
  } },
  kill: { c: 1, f(v, t, p) {
    const lp = v.filt('lowpass', 1800, 1);
    sweep(lp.frequency, t, 1800, 250, 0.3);
    v.tone('sawtooth', 320 * p, 55 * p, t, 0.3, 0.6, 0.003, lp);
    v.nz('white', 'lowpass', 3500, 250, 0.8, t, 0.28, 0.6, 0.002);
    v.tone('sine', 140 * p, 50 * p, t, 0.2, 0.8, 0.002);
    v.tone('triangle', 880 * p, 880 * p, t + 0.06, 0.22, 0.22, 0.003);
    v.tone('triangle', 1320 * p, 1320 * p, t + 0.11, 0.25, 0.18, 0.003);
  } },
  parry: { c: 2, rev: 0.2, f(v, t, p) {
    v.nz('white', 'highpass', 5000, 5000, 0.7, t, 0.025, 0.8, 0.001);
    v.tone('sine', 2150 * p, 2140 * p, t, 0.5, 0.45, 0.001);
    v.tone('sine', 3230 * p, 3210 * p, t, 0.38, 0.3, 0.001);
    v.tone('sine', 4810 * p, 4790 * p, t, 0.25, 0.18, 0.001);
    v.tone('square', 1075 * p, 1060 * p, t, 0.06, 0.25, 0.001);
    v.tone('sine', 260, 140, t, 0.05, 0.5, 0.001);
  } },
  block: { c: 1, f(v, t, p) {
    v.tone('sine', 185 * p, 95 * p, t, 0.12, 0.8, 0.002);
    v.nz('pink', 'bandpass', 800 * p, 520 * p, 1.2, t, 0.07, 0.8, 0.002);
    v.tone('triangle', 430 * p, 300 * p, t, 0.06, 0.5, 0.001);
  } },
  dodge: { c: 0, f(v, t, p) {
    v.nz('pink', 'bandpass', 1300 * p, 420 * p, 1.1, t, 0.22, 1, 0.05);
    v.nz('white', 'highpass', 3500, 3500, 0.7, t + 0.02, 0.12, 0.06, 0.05);
  } },
  stagger: { c: 2, f(v, t, p) {
    v.tone('sine', 170 * p, 55 * p, t, 0.22, 0.75, 0.002);
    v.nz('white', 'lowpass', 3000, 350, 0.8, t, 0.13, 1.2, 0.001);
    v.nz('white', 'highpass', 3500, 3500, 0.7, t, 0.16, 0.5, 0.001);
    v.tone('triangle', 720 * p, 190 * p, t, 0.16, 0.7, 0.002);
    v.tone('square', 1440 * p, 380 * p, t, 0.1, 0.12, 0.002);
  } },
  charge: { c: 1, f(v, t, p) {
    const d = 0.6;
    const lp = v.filt('lowpass', 300, 3);
    sweep(lp.frequency, t, 300, 3600, d);
    const tr = v.gain(0.75, lp);
    const l = v.lfo('square', 8, 0.25, t, d + 0.1, tr.gain);
    sweep(l.frequency, t, 8, 34, d);
    const o1 = v.tone('sawtooth', 110 * p, 110 * p, t, d + 0.06, 1, d, tr);
    const o2 = v.tone('sawtooth', 111.5 * p, 111.5 * p, t, d + 0.06, 1, d, tr);
    sweep(o1.frequency, t, 110 * p, 440 * p, d); sweep(o2.frequency, t, 111.5 * p, 447 * p, d);
    const o3 = v.tone('sine', 220 * p, 220 * p, t, d + 0.06, 0.5, d);
    sweep(o3.frequency, t, 220 * p, 880 * p, d);
    v.nz('white', 'highpass', 2000, 7000, 0.7, t, d + 0.06, 0.25, d);
  } },
  hurt: { c: 1, f(v, t, p) {
    const bp = v.filt('bandpass', 780 * p, 3.5);
    sweep(bp.frequency, t, 900 * p, 520 * p, 0.16);
    v.tone('sawtooth', 235 * p, 135 * p, t, 0.17, 1.6, 0.008, bp);
    v.tone('sine', 170, 75, t, 0.09, 0.45, 0.002);
    v.nz('white', 'lowpass', 3000, 600, 0.8, t, 0.05, 0.6, 0.001);
    v.tone('square', 440 * p, 220 * p, t, 0.08, 0.12, 0.002);
  } },
  down: { c: 2, rev: 0.25, vary: 0.02, f(v, t, p) {
    const lp = v.filt('lowpass', 1600, 0.8);
    const ns = [69, 65, 62, 57];
    for (let i = 0; i < 4; i++) {
      const f = hz(ns[i]) * p, ti = t + i * 0.14;
      v.tone('triangle', f, f * 0.97, ti, i === 3 ? 0.6 : 0.3, 0.5, 0.01, lp);
      v.tone('sine', f * 0.5, f * 0.48, ti, 0.3, 0.3, 0.01, lp);
    }
    v.tone('sine', 130, 60, t, 0.5, 0.35, 0.01);
    v.nz('pink', 'lowpass', 900, 250, 0.8, t, 0.5, 0.3, 0.02);
  } },
  revive: { c: 1, rev: 0.25, vary: 0.02, f(v, t, p) {
    const ns = [62, 69, 74, 78, 81];
    for (let i = 0; i < 5; i++) {
      const f = hz(ns[i]) * p, ti = t + i * 0.07;
      v.tone('triangle', f, f, ti, 0.32, 0.4, 0.008);
      v.tone('sine', f * 2, f * 2, ti, 0.25, 0.15, 0.008);
    }
    v.nz('white', 'highpass', 6000, 6000, 0.7, t + 0.2, 0.4, 0.07, 0.15);
  } },
  levelup: { c: 2, rev: 0.3, prio: 2, vary: 0.01, f(v, t, p) {
    const lp = v.filt('lowpass', 4200, 0.8);
    const ar = [62, 66, 69, 74];
    for (let i = 0; i < 4; i++) {
      const f = hz(ar[i]) * p, ti = t + i * 0.075;
      v.tone('triangle', f, f, ti, 0.25, 0.45, 0.006, lp);
      v.tone('square', f, f, ti, 0.12, 0.1, 0.006, lp);
    }
    const tc = t + 0.32, ch = [74, 78, 81, 86];
    for (let i = 0; i < 4; i++) {
      const f = hz(ch[i]) * p;
      v.tone('triangle', f, f, tc, 0.85, 0.3, 0.01, lp);
      v.tone('sine', f * 2, f * 2, tc, 0.6, 0.1, 0.01);
    }
    v.reed([hz(62) * p, hz(69) * p], tc, 0.45, 0.6, 1, 0.03, 0.25);
    v.tone('sine', hz(50) * p, hz(50) * p, tc, 0.6, 0.4, 0.01);
    v.nz('white', 'highpass', 7000, 7000, 0.7, t + 0.3, 0.5, 0.08, 0.06);
  } },

  // ---------------------------------------------------------------- movement / water
  step_sand: { c: 0, vary: 0.12, f(v, t, p) {
    v.nz('pink', 'bandpass', 1200 * p, 800 * p, 0.9, t, 0.07, 0.8, 0.008);
    v.nz('white', 'bandpass', 3200 * p, 2600 * p, 1, t + 0.015 + R() * 0.02, 0.04, 0.12, 0.005);
  } },
  step_wet: { c: 0, vary: 0.12, f(v, t, p) {
    v.nz('white', 'bandpass', 1900 * p, 750 * p, 2.2, t, 0.09, 0.8, 0.006);
    v.tone('sine', 280 * p, 520 * p, t + 0.02, 0.05, 0.4, 0.008);
    v.nz('white', 'highpass', 4500, 4500, 0.7, t, 0.05, 0.15, 0.004);
  } },
  step_wood: { c: 0, vary: 0.1, f(v, t, p) {
    v.tone('sine', 195 * p, 140 * p, t, 0.07, 1, 0.002);
    v.tone('triangle', 430 * p, 400 * p, t, 0.035, 0.4, 0.001);
    v.nz('white', 'lowpass', 1400, 600, 0.8, t, 0.025, 0.5, 0.001);
  } },
  splash: { c: 1, vary: 0.1, f(v, t, p) {
    v.nz('white', 'lowpass', 5500 * p, 800, 0.8, t, 0.45, 0.9, 0.012);
    v.nz('white', 'bandpass', 2600 * p, 1500, 1.5, t, 0.12, 0.5, 0.004);
    v.tone('sine', 150, 70, t, 0.1, 0.5, 0.004);
    for (let i = 0; i < 3; i++) {
      const f = rr(350, 850) * p;
      v.tone('sine', f, f * 1.8, t + 0.08 + i * 0.07 + R() * 0.04, 0.05, 0.25, 0.008);
    }
  } },
  wade: { c: 0, vary: 0.1, f(v, t, p) {
    v.nz('pink', 'bandpass', 550 * p, 1100 * p, 1.2, t, 0.32, 1, 0.1);
    v.nz('white', 'bandpass', 2200, 1400, 1.5, t + 0.08, 0.2, 0.3, 0.06);
    v.tone('sine', 300 * p, 560 * p, t + 0.12 + R() * 0.08, 0.05, 0.2, 0.01);
  } },
  tide_turn: { c: 2, rev: 0.3, prio: 2, f(v, t, p) {
    const g = v.gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + 1.5);
    g.gain.exponentialRampToValueAtTime(0.001, t + 3.2);
    g.gain.linearRampToValueAtTime(0, t + 3.22);
    const f = v.filt('lowpass', 280, 0.8, g);
    f.frequency.setValueAtTime(280, t);
    f.frequency.exponentialRampToValueAtTime(2600 * p, t + 1.5);
    f.frequency.exponentialRampToValueAtTime(350, t + 3.2);
    v.noise('pink', t, 3.25, f);
    v.nz('brown', 'lowpass', 260, 140, 0.8, t, 3.0, 0.25, 1.4);
    v.nz('white', 'highpass', 4000, 4000, 0.7, t + 1.0, 1.6, 0.2, 0.6);
  } },

  // ---------------------------------------------------------------- items / world
  pickup: { c: 0, f(v, t, p) {
    v.tone('triangle', 700 * p, 1050 * p, t, 0.07, 0.6, 0.004);
    v.tone('sine', 1400 * p, 1400 * p, t + 0.05, 0.1, 0.4, 0.004);
  } },
  coin: { c: 0, f(v, t, p) {
    v.fm(1568 * p, 2.4, 0.6, t, 0.12, 0.5, 0.001);
    v.fm(2093 * p, 2.4, 0.6, t + 0.07, 0.3, 0.5, 0.001);
    v.nz('white', 'highpass', 7000, 7000, 0.7, t, 0.015, 0.2, 0.001);
  } },
  crate_open: { c: 1, f(v, t, p) {
    v.nz('white', 'bandpass', 2600, 2600, 4, t, 0.015, 0.7, 0.001);
    creak(v, t + 0.03, p * 1.15, 0.25);
    v.tone('sine', 170 * p, 95 * p, t + 0.3, 0.1, 0.5, 0.002);
    v.tone('triangle', 340 * p, 240 * p, t + 0.3, 0.05, 0.4, 0.002);
    v.nz('pink', 'lowpass', 1800, 450, 0.8, t + 0.3, 0.06, 0.6, 0.002);
  } },
  equip: { c: 0, f(v, t, p) {
    v.nz('white', 'bandpass', 3200 * p, 1800 * p, 1.2, t, 0.09, 0.5, 0.02);
    v.tone('sine', 2500 * p, 2400 * p, t + 0.07, 0.04, 0.3, 0.001);
    v.nz('white', 'bandpass', 4200, 4200, 5, t + 0.07, 0.015, 0.5, 0.001);
    v.tone('sine', 210 * p, 120 * p, t + 0.07, 0.07, 0.7, 0.002);
  } },
  flask: { c: 1, f(v, t, p) {
    v.tone('sine', 900 * p, 380 * p, t, 0.04, 0.7, 0.001);
    v.nz('white', 'bandpass', 1800, 1800, 2, t, 0.02, 0.4, 0.001);
    for (let i = 0; i < 3; i++) {
      const f = (230 + i * 40) * p;
      v.tone('sine', f, f * 1.9, t + 0.09 + i * 0.085, 0.07, 0.8, 0.012);
    }
    v.tone('sine', 880 * p, 1320 * p, t + 0.36, 0.18, 0.15, 0.02);
  } },
  door: { c: 1, f(v, t, p) {
    creak(v, t, p * 1.1, 0.2);
    const tc = t + 0.2;
    v.tone('sine', 170 * p, 95 * p, tc, 0.1, 0.55, 0.002);
    v.tone('triangle', 330 * p, 230 * p, tc, 0.05, 0.4, 0.002);
    v.nz('pink', 'lowpass', 1500, 450, 0.8, tc, 0.05, 0.6, 0.001);
    v.nz('white', 'bandpass', 2500, 2500, 4, tc + 0.03, 0.012, 0.3, 0.001);
  } },
  break_wood: { c: 1, vary: 0.1, f(v, t, p) {
    v.nz('white', 'lowpass', 3800 * p, 500, 0.8, t, 0.07, 1, 0.001);
    v.nz('pink', 'bandpass', 850 * p, 500 * p, 2.2, t, 0.1, 0.6, 0.001);
    v.tone('sine', 150 * p, 80 * p, t, 0.1, 0.35, 0.002);
    v.tone('triangle', 390 * p, 250 * p, t, 0.06, 0.6, 0.001);
    for (let i = 0; i < 4; i++) {
      const f = rr(1800, 4300);
      v.nz('white', 'bandpass', f, f, 3, t + 0.04 + R() * 0.22, 0.02, 0.4, 0.001);
    }
  } },
  break_shell: { c: 1, vary: 0.1, f(v, t, p) {
    v.nz('white', 'bandpass', 3000 * p, 2200 * p, 0.8, t, 0.08, 1, 0.001);
    v.tone('sine', 2350 * p, 1800 * p, t, 0.06, 0.5, 0.001);
    v.tone('triangle', 700 * p, 420 * p, t, 0.06, 0.8, 0.001);
    v.tone('sine', 130, 80, t, 0.06, 0.5, 0.002);
    for (let i = 0; i < 4; i++) {
      const f = rr(3800, 6300);
      v.nz('white', 'bandpass', f, f, 6, t + 0.03 + R() * 0.18, 0.015, 0.5, 0.001);
    }
  } },
  bell: { c: 2, rev: 0.5, prio: 3, vary: 0.006, f(v, t, p) {
    const f = 146.83 * p;
    v.bell(f, t, 6.5, 1, 2.3);
    v.tone('sine', f * 3.0, f * 3.0, t, 1.8, 0.2, 0.002);
    v.tone('sine', f * 5.33, f * 5.33, t, 0.9, 0.12, 0.001);
    v.tone('sine', f * 6.8, f * 6.8, t, 0.5, 0.08, 0.001);
    v.nz('pink', 'lowpass', 1400, 300, 0.8, t, 0.08, 0.4, 0.002);
  } },
  beacon_light: { c: 2, rev: 0.3, prio: 2, vary: 0.02, f(v, t, p) {
    v.nz('pink', 'lowpass', 300, 3200, 0.8, t, 0.6, 1.0, 0.3);
    v.nz('white', 'bandpass', 800, 2400, 1, t + 0.1, 0.5, 0.4, 0.25);
    v.tone('sine', 90, 60, t + 0.25, 0.4, 0.5, 0.05);
    for (let i = 0; i < 5; i++) {
      const f = rr(3000, 6000);
      v.nz('white', 'highpass', f, f, 0.7, t + 0.35 + R() * 0.5, 0.012, 0.3, 0.001);
    }
    v.ping(hz(81) * p, t + 0.4, 1.6, 0.4);
    v.ping(hz(86) * p, t + 0.55, 2.0, 0.4);
    v.ping(hz(90) * p, t + 0.7, 2.2, 0.3);
  } },
  fire_whoosh: { c: 1, f(v, t, p) {
    v.nz('pink', 'bandpass', 350 * p, 1900 * p, 0.9, t, 0.5, 1.1, 0.16);
    v.nz('brown', 'lowpass', 400, 150, 0.8, t, 0.5, 0.3, 0.1);
    v.nz('white', 'highpass', 3500, 3500, 0.7, t + 0.1, 0.35, 0.15, 0.1);
  } },
  explode: { c: 2, rev: 0.35, prio: 2, vary: 0.08, f(v, t, p) {
    const sh = v.shaper(3);
    v.tone('sine', 150 * p, 40, t, 0.55, 0.45, 0.003, sh);
    v.nz('brown', 'lowpass', 2800, 120, 0.8, t, 0.9, 0.3, 0.004, sh);
    v.nz('white', 'lowpass', 6500, 350, 0.8, t, 0.4, 1.0, 0.002, sh);       // body crack
    v.nz('white', 'highpass', 2500, 2500, 0.7, t, 0.15, 1.2, 0.001);
    v.nz('pink', 'bandpass', 1100, 350, 0.8, t + 0.05, 0.7, 0.8, 0.05);     // debris rolling off
  } },
  zap: { c: 1, vary: 0.1, f(v, t, p) {
    const bp = v.filt('bandpass', 2400 * p, 1.2);
    const o = v.tone('sawtooth', 1300 * p, 180 * p, t, 0.22, 0.9, 0.002, bp);
    v.lfo('square', rr(68, 88), 500, t, 0.26, o.detune);
    v.nz('white', 'highpass', 5000, 5000, 0.7, t, 0.2, 0.3, 0.002);
    v.tone('square', 95, 90, t, 0.15, 0.2, 0.002);
    for (let i = 0; i < 3; i++) v.nz('white', 'bandpass', 6000, 6000, 3, t + 0.03 + i * 0.05 + R() * 0.02, 0.012, 0.5, 0.001);
  } },
  net: { c: 1, f(v, t, p) {
    v.nz('white', 'bandpass', 700 * p, 5200 * p, 2, t, 0.13, 0.8, 0.1);
    v.nz('white', 'highpass', 2800, 2800, 0.7, t + 0.13, 0.03, 1, 0.001);
    v.tone('triangle', 260 * p, 120 * p, t + 0.13, 0.07, 0.6, 0.002);
    v.nz('pink', 'bandpass', 500, 300, 1, t + 0.15, 0.15, 0.3, 0.01);
  } },
  flare: { c: 1, rev: 0.15, f(v, t, p) {
    v.nz('white', 'highpass', 3500, 6000, 0.7, t, 0.14, 0.4, 0.1);
    v.tone('sine', 650 * p, 1900 * p, t + 0.12, 0.09, 0.8, 0.002);
    v.nz('white', 'bandpass', 3000 * p, 5000, 0.8, t + 0.12, 0.06, 1, 0.001);
    v.tone('sine', 120, 60, t + 0.12, 0.08, 0.6, 0.002);
    v.nz('white', 'highpass', 5000, 4000, 0.7, t + 0.16, 0.55, 0.3, 0.02);
    v.tone('sine', 2900 * p, 2500 * p, t + 0.14, 0.4, 0.07, 0.01);
  } },
  gun_shot: { c: 2, f(v, t, p) {
    v.tone('sine', 170 * p, 62 * p, t, 0.09, 1.1, 0.001);
    v.nz('white', 'lowpass', 2200, 500, 0.8, t, 0.05, 0.8, 0.001);
    const o = v.tone('triangle', 310 * p, 235 * p, t + 0.01, 0.32, 0.5, 0.002);
    v.lfo('sine', 34, 28, t, 0.36, o.frequency);
    const bp = v.filt('bandpass', 1200, 4);
    sweep(bp.frequency, t, 1300, 600, 0.25);
    v.tone('sawtooth', 155 * p, 118 * p, t + 0.01, 0.25, 0.5, 0.002, bp);
    v.nz('white', 'bandpass', 1500, 4000, 1.5, t + 0.02, 0.12, 0.3, 0.03);
  } },
  gun_reload: { c: 0, f(v, t, p) {
    for (let i = 0; i < 3; i++) {
      const ct = t + i * 0.065, f = (2300 + i * 250) * p;
      v.nz('white', 'bandpass', f, f, 5, ct, 0.014, 0.6, 0.001);
      v.tone('triangle', 1100 * p, 900 * p, ct, 0.015, 0.2, 0.001);
    }
    const tc = t + 0.25;
    v.tone('sine', 250 * p, 150 * p, tc, 0.07, 0.9, 0.001);
    v.nz('white', 'bandpass', 1300, 1300, 2, tc, 0.03, 0.6, 0.001);
    v.tone('sine', 1900 * p, 1850 * p, tc, 0.08, 0.12, 0.001);
  } },
  harpoon_hit: { c: 1, f(v, t, p) {
    v.tone('sine', 210 * p, 75 * p, t, 0.1, 1, 0.001);
    v.nz('white', 'bandpass', 1600 * p, 900, 1.5, t, 0.045, 0.8, 0.001);
    const o = v.tone('sine', 1450 * p, 1380 * p, t + 0.005, 0.25, 0.18, 0.002);
    v.lfo('sine', 45, 60, t, 0.3, o.detune);
    v.tone('triangle', 520 * p, 380 * p, t, 0.05, 0.3, 0.001);
  } },
  ballista: { c: 2, f(v, t, p) {
    v.tone('sine', 135 * p, 55 * p, t, 0.2, 0.6, 0.002);
    v.nz('pink', 'lowpass', 2000, 350, 0.8, t, 0.08, 0.6, 0.001);
    const lp = v.filt('lowpass', 1500, 2);
    const o = v.tone('sawtooth', 142 * p, 104 * p, t + 0.01, 0.45, 1.1, 0.003, lp);
    v.lfo('sine', 22, 60, t, 0.5, o.detune);
    v.nz('white', 'bandpass', 500, 2600, 1.3, t + 0.03, 0.3, 0.6, 0.12);
    v.tone('triangle', 380 * p, 300 * p, t, 0.06, 0.6, 0.001);
  } },
  build: { c: 1, vary: 0.08, f(v, t, p) {
    for (let i = 0; i < 2; i++) {
      const tb = t + i * (0.17 + R() * 0.02), q = p * (1 + i * 0.06);
      v.tone('triangle', 330 * q, 210 * q, tb, 0.06, 1, 0.001);
      v.nz('white', 'bandpass', 1900 * q, 1900 * q, 2, tb, 0.02, 0.8, 0.001);
      v.tone('sine', 640 * q, 610 * q, tb, 0.08, 0.3, 0.001);
      v.tone('sine', 120, 70, tb, 0.06, 0.6, 0.001);
    }
  } },
  plant: { c: 0, f(v, t, p) {
    v.nz('pink', 'lowpass', 800 * p, 300, 0.8, t, 0.09, 1, 0.005);
    v.tone('sine', 160 * p, 90 * p, t, 0.06, 0.3, 0.003);
    v.nz('white', 'highpass', 3000, 3000, 0.7, t + 0.04, 0.08, 0.12, 0.02);
  } },
  harvest: { c: 0, f(v, t, p) {
    v.nz('white', 'bandpass', 3000 * p, 2000 * p, 2, t, 0.035, 0.9, 0.001);
    v.nz('white', 'highpass', 2500, 2500, 0.7, t + 0.03, 0.14, 0.2, 0.03);
    v.tone('triangle', 720 * p, 1080 * p, t + 0.05, 0.1, 0.4, 0.005);
  } },
  eat: { c: 0, vary: 0.1, f(v, t, p) {
    for (let i = 0; i < 2; i++) {
      const te = t + i * 0.13;
      v.nz('white', 'bandpass', rr(1400, 1900) * p, 900 * p, 1.6, te, 0.06, 1, 0.003);
      v.tone('sine', 190 * p, 140 * p, te, 0.05, 0.4, 0.004);
    }
  } },

  // ---------------------------------------------------------------- UI
  ui_move: { c: 0, vary: 0.02, f(v, t, p) {
    v.tone('triangle', 620 * p, 590 * p, t, 0.055, 0.7, 0.002);
    v.tone('sine', 1240 * p, 1200 * p, t, 0.03, 0.2, 0.002);
    v.nz('white', 'bandpass', 2400, 2400, 2, t, 0.012, 0.25, 0.001);
  } },
  ui_ok: { c: 0, vary: 0.01, f(v, t, p) {
    v.tone('triangle', hz(74) * p, hz(74) * p, t, 0.07, 0.6, 0.003);
    v.tone('triangle', hz(81) * p, hz(81) * p, t + 0.06, 0.14, 0.6, 0.003);
    v.tone('sine', hz(93) * p, hz(93) * p, t + 0.06, 0.1, 0.12, 0.003);
  } },
  ui_back: { c: 0, vary: 0.01, f(v, t, p) {
    v.tone('triangle', hz(76) * p, hz(76) * p, t, 0.06, 0.55, 0.003);
    v.tone('triangle', hz(69) * p, hz(69) * p, t + 0.055, 0.12, 0.55, 0.003);
  } },
  ui_error: { c: 0, vary: 0.01, f(v, t, p) {
    const lp = v.filt('lowpass', 700, 1);
    for (let i = 0; i < 2; i++) {
      const tb = t + i * 0.12;
      v.tone('square', 150 * p, 145 * p, tb, 0.09, 0.5, 0.003, lp);
      v.tone('square', 158 * p, 154 * p, tb, 0.09, 0.5, 0.003, lp);
    }
  } },
  card_place: { c: 0, f(v, t, p) {
    v.nz('white', 'bandpass', 2900 * p, 1800 * p, 1.2, t, 0.045, 0.9, 0.001);
    v.tone('sine', 260 * p, 170 * p, t, 0.06, 0.6, 0.001);
  } },
  card_flip: { c: 0, f(v, t, p) {
    v.nz('white', 'bandpass', 1500 * p, 3600 * p, 1, t, 0.06, 0.6, 0.03);
    v.nz('white', 'bandpass', 3500 * p, 2500 * p, 1.5, t + 0.06, 0.03, 0.8, 0.001);
  } },
  card_win: { c: 1, rev: 0.2, vary: 0.01, f(v, t, p) {
    const ns = [69, 74, 78, 81];
    for (let i = 0; i < 4; i++) {
      const f = hz(ns[i]) * p, ti = t + i * 0.08, d = i === 3 ? 0.4 : 0.14;
      v.tone('triangle', f, f, ti, d, 0.5, 0.005);
      v.reed([f], ti, d * 0.6, 0.5, 1.2, 0.01, 0.08);
    }
  } },
  card_lose: { c: 1, vary: 0.01, f(v, t, p) {
    const lp = v.filt('lowpass', 1000, 0.8);
    const ns = [69, 65, 62];
    for (let i = 0; i < 3; i++) {
      const f = hz(ns[i]) * p, ti = t + i * 0.13;
      v.tone('triangle', f, f * 0.98, ti, i === 2 ? 0.4 : 0.16, 0.6, 0.006, lp);
      v.reed([f * 0.5], ti, i === 2 ? 0.25 : 0.1, 0.5, 0.6, 0.02, 0.1, 7, lp);
    }
  } },

  // ---------------------------------------------------------------- creatures
  crab_click: { c: 0, vary: 0.12, f(v, t, p) {
    const n = R() < 0.3 ? 3 : 2, gap = rr(0.05, 0.08);
    for (let i = 0; i < n; i++) {
      const ct = t + i * gap, f = 3300 * p * (1 + i * 0.12);
      v.nz('white', 'bandpass', f, f * 0.8, 5, ct, 0.03, 0.9, 0.001);
      v.tone('triangle', 1900 * p, 1400 * p, ct, 0.035, 0.5, 0.001);
      v.tone('sine', 640 * p, 520 * p, ct, 0.03, 0.3, 0.001);
    }
  } },
  gull_cry: { c: 1, vary: 0.1, f(v, t, p) { gullCry(v, t, p); } },
  spit: { c: 1, vary: 0.1, f(v, t, p) {
    v.tone('sine', 520 * p, 190 * p, t, 0.08, 0.8, 0.002);
    v.nz('white', 'bandpass', 1700 * p, 650 * p, 2, t, 0.09, 1, 0.003);
    v.nz('white', 'highpass', 4000, 4000, 0.7, t, 0.02, 0.3, 0.001);
  } },
  eel_hiss: { c: 1, vary: 0.08, f(v, t, p) {
    const g = v.gain(0.65);
    v.lfo('sine', 27, 0.35, t, 0.6, g.gain);
    v.nz('white', 'bandpass', 4200 * p, 6500 * p, 1.2, t, 0.5, 1, 0.08, g);
    v.nz('white', 'highpass', 7000, 7000, 0.7, t, 0.5, 0.3, 0.1, g);
    const lp = v.filt('lowpass', 400, 0.7);
    v.tone('sawtooth', 98 * p, 110 * p, t, 0.45, 0.25, 0.05, lp);
  } },
  jelly_pop: { c: 1, vary: 0.12, f(v, t, p) {
    v.tone('sine', 320 * p, 950 * p, t, 0.05, 0.9, 0.002);
    v.nz('white', 'lowpass', 3500, 700, 1, t + 0.03, 0.05, 0.9, 0.001);
    v.nz('pink', 'bandpass', 1300 * p, 700, 2, t + 0.05, 0.14, 0.5, 0.01);
    v.tone('sine', 480 * p, 900 * p, t + 0.1, 0.04, 0.25, 0.005);
  } },
  roar: { c: 2, rev: 0.4, prio: 3, vary: 0.04, f(v, t, p) {
    const d = 1.6;
    const sh = v.shaper(4);
    const f1 = v.filt('bandpass', 420, 1.8, sh);
    f1.frequency.setValueAtTime(300, t);
    f1.frequency.linearRampToValueAtTime(720, t + 0.35);
    f1.frequency.linearRampToValueAtTime(260, t + d);
    const f2 = v.filt('lowpass', 500, 0.7, v.gain(0.2, sh));
    const f3 = v.filt('bandpass', 1300, 2.5, v.gain(0.9, sh));               // snarl
    f3.frequency.setValueAtTime(1150, t);
    f3.frequency.linearRampToValueAtTime(1750, t + 0.35);
    f3.frequency.linearRampToValueAtTime(900, t + d);
    const g = v.gain(0, f1);
    g.connect(f2); g.connect(f3);
    envASR(g.gain, t, 1, 0.12, d - 0.55, 0.4);
    const rough = v.gain(0.65, g);
    v.lfo('sawtooth', 31 * p, 0.35, t, d + 0.3, rough.gain);
    const life = d + 0.3;
    const fs = [65 * p, 98 * p, 32.5 * p];
    for (let i = 0; i < 3; i++) {
      const o = v.osc(i === 2 ? 'square' : 'sawtooth', fs[i], t, life, rough);
      o.frequency.setValueAtTime(fs[i], t);
      o.frequency.linearRampToValueAtTime(fs[i] * 1.42, t + 0.3);
      o.frequency.linearRampToValueAtTime(fs[i] * 0.74, t + d);
    }
    v.nz('pink', 'bandpass', 500, 1300, 0.9, t, d, 0.5, 0.2, sh);
    const s = v.sus('sine', 44, t, d - 0.4, 0.16, 0.1, 0.4);
    s.frequency.setValueAtTime(44, t);
    s.frequency.linearRampToValueAtTime(34, t + d);
  } },
  wearer_moan: { c: 1, rev: 0.35, vary: 0.1, f(v, t, p) {
    const d = rr(1.0, 1.3);
    // diving-helmet resonances
    const f1 = v.filt('bandpass', 330, 9);
    const f2 = v.filt('bandpass', 880, 7);
    const g = v.gain(0, f1);
    g.connect(f2);
    envASR(g.gain, t, 1, 0.18, d - 0.5, 0.3);
    const life = d + 0.3;
    const o = v.osc('sawtooth', 96 * p, t, life, g);
    o.frequency.setValueAtTime(88 * p, t);
    o.frequency.linearRampToValueAtTime(104 * p, t + d * 0.3);
    o.frequency.linearRampToValueAtTime(74 * p, t + d);
    v.lfo('sine', 5.5, 3.5, t, life, o.frequency);
    const sub = v.gain(0.5, g);
    const o2 = v.osc('square', 48 * p, t, life, sub);
    o2.frequency.setValueAtTime(44 * p, t);
    o2.frequency.linearRampToValueAtTime(52 * p, t + d * 0.3);
    o2.frequency.linearRampToValueAtTime(37 * p, t + d);
    v.nz('pink', 'bandpass', 600, 400, 2, t, d, 0.3, 0.2, f1);
    for (let i = 0; i < 3; i++) {
      const f = rr(400, 800);
      v.tone('sine', f, f * 1.7, t + rr(0.2, d), 0.05, 0.07, 0.01);
    }
  } },
  lure_hum: { c: 1, rev: 0.3, f(v, t, p) {
    const g = v.gain(0.7);
    v.lfo('sine', 6.5, 0.3, t, 1.2, g.gain);
    v.sus('sine', 220 * p, t, 0.6, 0.5, 0.25, 0.3, g);
    v.sus('sine', 331 * p, t, 0.6, 0.35, 0.25, 0.3, g);
    v.sus('triangle', 443 * p, t, 0.6, 0.2, 0.25, 0.3, g);
    v.sus('sine', 1765 * p, t + 0.1, 0.4, 0.06, 0.2, 0.3, g);
  } },
  pet_happy: { c: 0, vary: 0.08, f(v, t, p) {
    for (let i = 0; i < 3; i++) {
      const tc = t + i * 0.095, f = (1700 + i * 180 + R() * 120) * p;
      const o = v.tone('sine', f, f, tc, 0.075, 0.7, 0.008);
      o.frequency.setValueAtTime(f, tc);
      o.frequency.linearRampToValueAtTime(f * 1.45, tc + 0.03);
      o.frequency.linearRampToValueAtTime(f * 1.1, tc + 0.075);
      v.tone('triangle', f * 2, f * 2.6, tc, 0.05, 0.15, 0.008);
    }
  } },
  whistle: { c: 1, rev: 0.2, f(v, t, p) {
    const g = v.gain(0);
    const e = g.gain;
    e.setValueAtTime(0, t); e.linearRampToValueAtTime(1, t + 0.03); e.linearRampToValueAtTime(0.8, t + 0.16);
    e.linearRampToValueAtTime(0.15, t + 0.19); e.linearRampToValueAtTime(1, t + 0.23); e.linearRampToValueAtTime(0, t + 0.45);
    const o = v.osc('sine', 1500 * p, t, 0.48, g);
    o.frequency.setValueAtTime(1450 * p, t);
    o.frequency.exponentialRampToValueAtTime(2150 * p, t + 0.16);
    o.frequency.setValueAtTime(2150 * p, t + 0.2);
    o.frequency.exponentialRampToValueAtTime(1650 * p, t + 0.42);
    v.lfo('sine', 6, 18, t, 0.48, o.frequency);
    v.nz('white', 'bandpass', 1500 * p, 2100 * p, 5, t, 0.42, 0.25, 0.05);
  } },

  // ---------------------------------------------------------------- fishing
  fish_cast: { c: 1, f(v, t, p) {
    v.nz('white', 'bandpass', 900 * p, 4500 * p, 2.5, t, 0.16, 0.8, 0.11);
    const g = v.gain(0.5);
    const l = v.lfo('square', 52, 0.5, t + 0.12, 0.36, g.gain);
    sweep(l.frequency, t + 0.12, 52, 26, 0.32);
    v.nz('white', 'bandpass', 2600, 1700, 6, t + 0.12, 0.32, 0.5, 0.03, g);
    const tp = t + 0.5;
    v.tone('sine', 420 * p, 180 * p, tp, 0.08, 0.8, 0.003);
    v.nz('white', 'bandpass', 2200, 1200, 1.5, tp, 0.1, 0.4, 0.005);
    v.tone('sine', 500, 900, tp + 0.07, 0.04, 0.2, 0.005);
  } },
  fish_bite: { c: 1, f(v, t, p) {
    v.tone('sine', 560 * p, 230 * p, t, 0.09, 0.9, 0.003);
    v.nz('white', 'bandpass', 2000, 1200, 1.5, t, 0.07, 0.4, 0.004);
    v.tone('triangle', 1320 * p, 1320 * p, t + 0.1, 0.07, 0.5, 0.002);
    v.tone('triangle', 1320 * p, 1320 * p, t + 0.19, 0.1, 0.5, 0.002);
  } },
  fish_reel: { c: 0, f(v, t, p) {
    const g = v.gain(0.5);
    const l = v.lfo('square', 24 * p, 0.5, t, 0.42, g.gain);
    sweep(l.frequency, t, 24 * p, 42 * p, 0.38);
    v.nz('white', 'bandpass', 2100 * p, 2600 * p, 5, t, 0.38, 1, 0.02, g);
    v.tone('triangle', 700 * p, 950 * p, t, 0.38, 0.12, 0.05, g);
  } },
  fish_catch: { c: 1, rev: 0.2, f(v, t, p) {
    v.nz('white', 'lowpass', 5000, 900, 0.8, t, 0.3, 0.8, 0.008);
    v.tone('sine', 300, 700, t + 0.06, 0.05, 0.3, 0.008);
    v.ping(hz(81) * p, t + 0.12, 0.5, 0.45);
    v.ping(hz(86) * p, t + 0.22, 0.8, 0.45);
  } },

  // ---------------------------------------------------------------- stings / signals
  shanty: { c: 2, rev: 0.25, prio: 2, vary: 0.004, f(v, t, p) {
    // "Heave! - ho! - and a - HO": Dm | G | C Am | D5
    const b = 0.25, H = (m: number): number => hz(m) * p;
    v.reed([H(50), H(62), H(65), H(69)], t, 0.42, 0.8, 0.9, 0.03, 0.1);
    v.reed([H(43), H(62), H(67), H(71)], t + 2 * b, 0.4, 0.8, 0.9, 0.03, 0.1);
    v.reed([H(48), H(60), H(64), H(67)], t + 4 * b, 0.2, 0.7, 0.9, 0.02, 0.08);
    v.reed([H(45), H(60), H(64), H(69)], t + 5 * b, 0.2, 0.7, 0.9, 0.02, 0.08);
    v.reed([H(38), H(50), H(57), H(62), H(69)], t + 6 * b, 0.6, 1, 1, 0.03, 0.22);
    const mel = [69, 74, 74, 71, 72, 69, 74], md = [0.2, 0.22, 0.2, 0.2, 0.2, 0.2, 0.6];
    for (let i = 0; i < 7; i++) v.reed([H(mel[i]), H(mel[i] + 12)], t + i * b, md[i], i === 6 ? 0.9 : 0.7, 1.5, 0.015, 0.1, 9);
    drumHit(v, t, 0.9); drumHit(v, t + 2 * b, 0.8); drumHit(v, t + 4 * b, 0.6, 1.2); drumHit(v, t + 5 * b, 0.6, 1.2); drumHit(v, t + 6 * b, 1.0);
  } },
  story_sting: { c: 2, rev: 0.5, prio: 3, vary: 0.01, f(v, t, p) {
    const ti = t + 1.85;
    const lp = v.filt('lowpass', 110, 1.5);
    lp.frequency.setValueAtTime(110, t);
    lp.frequency.exponentialRampToValueAtTime(1100, ti);
    lp.frequency.exponentialRampToValueAtTime(200, t + 3.2);
    const g = v.gain(0, lp);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.6);
    g.gain.linearRampToValueAtTime(0.8, ti);
    g.gain.setTargetAtTime(0, ti + 0.05, 0.35);
    const fs = [73.42 * p, 73.42 * p * 1.008, 103.83 * p, 155.56 * p, 146.83 * p * 0.996];
    for (let i = 0; i < 5; i++) v.osc('sawtooth', fs[i], t, 3.6, g);
    v.sus('sine', 55 * p, t, 1.8, 0.3, 1.6, 0.8);
    v.nz('pink', 'bandpass', 300, 2000, 0.8, t, 1.86, 0.2, 1.8);
    v.tone('sine', 110, 45, ti, 0.8, 0.6, 0.003);
    v.nz('pink', 'lowpass', 1200, 150, 0.8, ti, 0.7, 0.5, 0.003);
    v.bell(146.83 * p, ti, 3.5, 0.45, 0.8);
  } },
  quest: { c: 1, rev: 0.4, vary: 0.006, f(v, t, p) {
    v.ping(hz(81) * p, t, 0.9, 0.5);
    v.ping(hz(86) * p, t + 0.13, 1.0, 0.5);
    v.ping(hz(88) * p, t + 0.26, 1.4, 0.5);
    v.tone('sine', hz(62) * p, hz(62) * p, t, 1.0, 0.15, 0.05);
  } },
  chapter_complete: { c: 2, rev: 0.4, prio: 5, vary: 0, f(v, t, p) {
    // The theme's head harmonised bright (D | G | Em | A) landing on a long D major: ~9.5 s.
    const q = 0.44, H = (m: number): number => hz(m) * p;
    const bars: number[][] = [[38, 50, 57, 62, 66], [43, 55, 59, 62, 67], [40, 52, 59, 64, 67], [45, 57, 61, 64, 69]];
    for (let i = 0; i < 4; i++) {
      const tb = t + i * 3 * q;
      v.reed(bars[i].map(H), tb, 3 * q - 0.06, 0.75, 0.8, 0.07, 0.2);
      drumHit(v, tb, 0.7, 0.85);
    }
    // melody: D A G | A C B | A G E | E F# A | D
    const mel = [74, 81, 79, 81, 84, 83, 81, 79, 76, 76, 78, 81];
    const dur = [1, 1.5, 0.5, 1, 1, 1, 1.5, 0.5, 1, 1, 1, 1];
    let tm = t;
    for (let i = 0; i < mel.length; i++) {
      v.reed([H(mel[i]), H(mel[i] - 12)], tm, dur[i] * q * 0.94, 0.8, 1.5, 0.03, 0.14, 9);
      tm += dur[i] * q;
    }
    // drum roll into the last chord
    for (let i = 0; i < 4; i++) drumHit(v, tm - (4 - i) * q * 0.25, 0.5 + i * 0.15, 1.1);
    const hold = 2.6;
    v.reed([H(38), H(50), H(57), H(62), H(66), H(69)], tm, hold, 1.1, 0.85, 0.06, 0.7);
    v.reed([H(86), H(74)], tm, hold, 0.9, 1.5, 0.04, 0.7, 9);
    drumHit(v, tm, 1.1, 0.8);
    v.bell(H(62), tm, 4.2, 0.9, 1);
    v.bell(H(50), t, 3, 0.5, 0.8);
    // bittersweet afterthought: the theme's falling close, plucked
    const tail = [81, 79, 76, 74], core = v.core;
    for (let i = 0; i < 4; i++) {
      const g = v.gain(0.5 - i * 0.05);
      v.buf(core.pluckBuf(tail[i]), tm + 0.9 + i * q * 0.75, g);
    }
  } },
  wave_warn: { c: 2, rev: 0.35, prio: 2, vary: 0.01, f(v, t, p) {
    const d = 1.4, f = 146.83 * p;
    const lp = v.filt('lowpass', 500, 1.2);
    lp.frequency.setValueAtTime(350, t);
    lp.frequency.linearRampToValueAtTime(1600, t + 0.25);
    lp.frequency.linearRampToValueAtTime(1100, t + d);
    const g = v.gain(0, lp);
    envASR(g.gain, t, 0.5, 0.09, d - 0.09, 0.3);
    const life = d + relTail(0.3);
    const fs = [f, f * 1.006, f * 1.5, f * 0.5];
    for (let i = 0; i < 4; i++) {
      const o = v.osc(i === 3 ? 'square' : 'sawtooth', fs[i], t, life, i === 3 ? v.gain(0.35, g) : g);
      o.frequency.setValueAtTime(fs[i] * 0.93, t);
      o.frequency.linearRampToValueAtTime(fs[i], t + 0.13);
      o.frequency.setValueAtTime(fs[i], t + d - 0.2);
      o.frequency.linearRampToValueAtTime(fs[i] * 0.96, t + d + 0.3);
    }
    v.nz('pink', 'bandpass', 700, 700, 1, t, d, 0.08, 0.1);
  } },
};
