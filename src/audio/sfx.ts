// Gloamwick SFX recipes. Each recipe layers a few primitives (filtered noise, pitched thumps, FM, partial stacks,
// plucked strings) into the voice it is handed. Levels are relative inside a recipe; overall loudness per id is
// normalised by the calibrated table in trim.ts (target short-term level = `lvl`, dBFS RMS over 50 ms).
import { type V, WHITE as W, PINK as P, BROWN as B, mtof as N, rnd, tone, nz, fm, partials, trem, vib, filt, pluck, glock, wood, bell } from './engine';

export interface Recipe {
  f: (v: V) => void;
  /** reverb send amount */
  wet: number;
  /** loudness target used by the calibration script (dBFS, max 50 ms RMS) */
  lvl: number;
  /** musical stinger: never randomly detuned */
  tonal: boolean;
}
export const RECIPES: Record<string, Recipe> = Object.create(null);
function def(id: string, lvl: number, wet: number, f: (v: V) => void, tonal = false): void { RECIPES[id] = { f, wet, lvl, tonal }; }

// ------------------------------------------------------------------ swings: airy, one shape per weapon family
def('swing_light', -23, 0.05, v => {
  const f = nz(v, W, 'bandpass', 650, 2700, 0.07, 1.3, 0.04, 0.12, 1);
  f.frequency.exponentialRampToValueAtTime(900 * v.p, v.t + 0.17);
  nz(v, W, 'highpass', 5200, 7500, 0.08, 0.7, 0.035, 0.07, 0.14);
});
def('swing_heavy', -20, 0.08, v => {
  const f = nz(v, P, 'bandpass', 220, 1300, 0.13, 1.1, 0.07, 0.2, 1.6);
  f.frequency.exponentialRampToValueAtTime(260 * v.p, v.t + 0.3);
  nz(v, W, 'bandpass', 900, 2400, 0.12, 0.9, 0.08, 0.12, 0.35);
  tone(v, 'sine', 95, 48, 0.22, 0.05, 0.2, 0.5);
});
def('swing_pole', -22, 0.06, v => {
  const f = nz(v, W, 'bandpass', 420, 1700, 0.1, 1.6, 0.05, 0.16, 0.9);
  f.frequency.exponentialRampToValueAtTime(500 * v.p, v.t + 0.24);
  const f2 = nz(v, W, 'bandpass', 600, 2300, 0.08, 2.2, 0.04, 0.12, 0.55, 0.07);
  f2.frequency.exponentialRampToValueAtTime(700 * v.p, v.t + 0.26);
  tone(v, 'triangle', 170, 330, 0.12, 0.04, 0.12, 0.12);                 // the shaft's "whup"
});
def('swing_knife', -25, 0.04, v => {
  nz(v, W, 'bandpass', 2000, 5600, 0.045, 2.4, 0.015, 0.06, 1);
  tone(v, 'sine', 6200, 7400, 0.05, 0.004, 0.05, 0.05);
});
def('bow_draw', -27, 0.04, v => {
  const tr = trem(v, 46, 0.9, 0.5, 0, v.out, 'sawtooth');                // stick-slip creak
  const bp = filt(v, 'bandpass', 780, 5, tr);
  tone(v, 'sawtooth', 62, 96, 0.4, 0.06, 0.12, 0.8, 0, 0.26, bp);
  tone(v, 'triangle', 210, 300, 0.42, 0.1, 0.1, 0.07, 0, 0.26);
  nz(v, P, 'bandpass', 1500, 2200, 0.4, 2, 0.1, 0.1, 0.1, 0, 0.26);
});
def('bow_release', -21, 0.06, v => {
  tone(v, 'triangle', 190, 104, 0.09, 0.001, 0.16, 0.9);                 // string snap
  tone(v, 'sawtooth', 380, 208, 0.07, 0.001, 0.07, 0.2);
  nz(v, W, 'bandpass', 3000, 900, 0.12, 1.2, 0.004, 0.14, 0.6);          // arrow leaving
  nz(v, W, 'highpass', 4000, 4000, 0, 0.7, 0.0005, 0.008, 0.6);
});
def('arrow_hit', -20, 0.06, v => {
  tone(v, 'sine', 230, 120, 0.05, 0.001, 0.09, 1);
  nz(v, W, 'bandpass', 1100, 700, 0.03, 3, 0.0005, 0.04, 0.9);
  nz(v, W, 'highpass', 3500, 3500, 0, 0.7, 0.0005, 0.006, 0.7);
  const tr = trem(v, 58, 0.8, 0.25);                                     // shaft quiver
  tone(v, 'triangle', 330, 300, 0.2, 0.005, 0.2, 0.14, 0.01, 0, tr);
});

// ------------------------------------------------------------------ impacts: physical, each material its own body
def('hit_flesh', -15, 0.05, v => {
  tone(v, 'sine', 150, 52, 0.09, 0.001, 0.14, 1.1);                      // body thud
  tone(v, 'triangle', 96, 60, 0.06, 0.001, 0.08, 0.5);
  nz(v, P, 'lowpass', 900, 300, 0.07, 0.8, 0.001, 0.08, 1.2);            // meat
  nz(v, W, 'bandpass', 1500, 900, 0.04, 1.1, 0.001, 0.045, 0.45);        // wet slap
  nz(v, W, 'highpass', 3200, 3200, 0, 0.7, 0.0004, 0.005, 0.9);          // click transient
});
// layered under the material hit when a blow kills or lands heavy: sub drop + short crack, so weight is felt not heard
def('kill_thump', -12, 0.12, v => {
  tone(v, 'sine', 118, 38, 0.16, 0.001, 0.22, 1.3);
  tone(v, 'triangle', 64, 40, 0.1, 0.001, 0.16, 0.7);
  nz(v, P, 'lowpass', 520, 140, 0.12, 0.8, 0.001, 0.14, 1.1);
  nz(v, W, 'highpass', 2600, 2600, 0, 0.7, 0.0004, 0.008, 0.7);
});
def('hit_weight', -17, 0.04, v => {
  tone(v, 'sine', 96, 44, 0.08, 0.001, 0.1, 1.1);
  nz(v, P, 'lowpass', 380, 160, 0.06, 0.8, 0.001, 0.07, 0.8);
});
def('hit_gloam', -16, 0.22, v => {
  nz(v, P, 'bandpass', 1000, 240, 0.25, 3.2, 0.004, 0.3, 1.5);           // hollow breath
  nz(v, W, 'bandpass', 1900, 520, 0.2, 4, 0.004, 0.22, 0.5);
  tone(v, 'sine', 340, 62, 0.26, 0.002, 0.32, 0.8);                      // the pitch drop
  tone(v, 'triangle', 510, 96, 0.22, 0.002, 0.2, 0.2);
  nz(v, W, 'highpass', 2500, 2500, 0, 0.7, 0.0004, 0.006, 0.5);
});
def('hit_armor', -15, 0.1, v => {
  partials(v, 830, [1, 1.63, 2.71, 3.77, 5.89, 7.3], [1, 0.7, 0.55, 0.4, 0.3, 0.16], 0.22, 0.001, 0.4);
  tone(v, 'square', 415, 400, 0.05, 0.001, 0.05, 0.14);
  tone(v, 'sine', 130, 70, 0.06, 0.001, 0.09, 0.8);
  nz(v, W, 'highpass', 4500, 4500, 0, 0.7, 0.0004, 0.012, 0.9);
  nz(v, W, 'bandpass', 2600, 2000, 0.05, 2, 0.001, 0.06, 0.5);
});
def('hit_wood', -17, 0.05, v => {
  tone(v, 'sine', 200, 138, 0.05, 0.001, 0.09, 1);
  tone(v, 'triangle', 430, 380, 0.03, 0.001, 0.05, 0.35);
  nz(v, W, 'bandpass', 950, 800, 0.03, 4.5, 0.0005, 0.045, 1.2);
  nz(v, W, 'highpass', 3000, 3000, 0, 0.7, 0.0004, 0.005, 0.5);
});
def('hit_stone', -16, 0.08, v => {
  nz(v, W, 'highpass', 2200, 2200, 0, 0.7, 0.0004, 0.03, 1);
  tone(v, 'sine', 540, 370, 0.03, 0.0005, 0.045, 0.6);
  tone(v, 'sine', 96, 60, 0.05, 0.001, 0.08, 0.8);
  nz(v, W, 'bandpass', 1700, 1400, 0.03, 3, 0.0005, 0.035, 0.8);
  for (let i = 0; i < 3; i++) nz(v, W, 'bandpass', rnd(2200, 4200), 2000, 0.02, 5, 0.0005, 0.02, 0.3, 0.05 + i * rnd(0.03, 0.05));   // grit
});
def('hit_crit', -13, 0.2, v => {
  tone(v, 'sine', 170, 48, 0.1, 0.001, 0.18, 1.2);
  nz(v, P, 'lowpass', 1400, 300, 0.08, 0.8, 0.001, 0.1, 1.2);
  nz(v, W, 'highpass', 3000, 3000, 0, 0.7, 0.0004, 0.008, 1);
  partials(v, 2093, [1, 1.5, 2.01, 2.99], [1, 0.5, 0.4, 0.2], 0.6, 0.001, 0.28);     // the bright ring
  nz(v, W, 'highpass', 7000, 9000, 0.1, 0.7, 0.002, 0.12, 0.25);
});
def('block', -17, 0.05, v => {
  tone(v, 'sine', 165, 88, 0.07, 0.001, 0.11, 1);
  tone(v, 'triangle', 300, 240, 0.04, 0.001, 0.05, 0.3);
  nz(v, P, 'lowpass', 600, 350, 0.06, 1, 0.001, 0.08, 1.1);
  nz(v, W, 'bandpass', 1200, 1200, 0, 2, 0.0005, 0.012, 0.4);
});
def('parry', -13, 0.3, v => {
  partials(v, 2637, [1, 1.498, 2.003, 2.76, 3.52], [1, 0.6, 0.5, 0.3, 0.2], 1.0, 0.0008, 0.34);
  tone(v, 'sine', 2644, 2644, 0, 0.001, 0.8, 0.14);                      // beating shimmer in the tail
  nz(v, W, 'highpass', 6500, 9000, 0.05, 0.7, 0.0004, 0.05, 0.5);        // steel "shing"
  nz(v, W, 'highpass', 3000, 3000, 0, 0.7, 0.0003, 0.004, 1);
  tone(v, 'sine', 180, 90, 0.05, 0.001, 0.07, 0.5);
});
def('guard_break', -14, 0.14, v => {
  nz(v, W, 'lowpass', 2600, 260, 0.22, 1, 0.001, 0.28, 1.2);
  tone(v, 'square', 410, 74, 0.24, 0.001, 0.26, 0.3);
  tone(v, 'sine', 120, 42, 0.2, 0.001, 0.3, 1);
  partials(v, 610, [1, 1.7, 2.9, 4.3], [1, 0.6, 0.4, 0.25], 0.2, 0.001, 0.3);
  for (let i = 0; i < 4; i++) nz(v, W, 'bandpass', rnd(1500, 3800), 1200, 0.03, 4, 0.0005, 0.03, 0.4, 0.06 + i * 0.045);
});
def('dodge', -25, 0.04, v => {
  const f = nz(v, P, 'bandpass', 480, 1500, 0.09, 0.9, 0.05, 0.15, 1.4);
  f.frequency.exponentialRampToValueAtTime(380 * v.p, v.t + 0.22);
  nz(v, W, 'highpass', 3800, 5000, 0.1, 0.7, 0.05, 0.08, 0.1);
  tone(v, 'sine', 110, 70, 0.1, 0.02, 0.09, 0.3);
});
def('perfect_dodge', -18, 0.35, v => {
  // reverse swell: everything grows toward a soft cut, then a glint hangs in the air
  nz(v, W, 'bandpass', 700, 3400, 0.26, 1.4, 0.26, 0.05, 0.7);
  tone(v, 'sine', 660, 990, 0.27, 0.26, 0.06, 0.3);
  tone(v, 'sine', 990, 1485, 0.27, 0.26, 0.06, 0.16);
  glock(v, 1976, 0.7, 0.3, 0.27);
  glock(v, 2960, 0.5, 0.16, 0.3);
});

// ------------------------------------------------------------------ footsteps
def('step_grass', -31, 0.02, v => {
  nz(v, W, 'bandpass', 2400, 3400, 0.05, 0.7, 0.012, 0.07, 1);
  nz(v, P, 'lowpass', 300, 200, 0.04, 0.7, 0.002, 0.04, 0.9);
});
def('step_dirt', -30, 0.02, v => {
  nz(v, P, 'lowpass', 750, 380, 0.05, 0.8, 0.002, 0.06, 1.3);
  tone(v, 'sine', 100, 62, 0.04, 0.001, 0.05, 0.5);
  nz(v, W, 'bandpass', 2600, 2600, 0, 1, 0.002, 0.02, 0.15);
});
def('step_stone', -30, 0.06, v => {
  nz(v, W, 'bandpass', 1900, 1500, 0.02, 2.2, 0.0005, 0.03, 1);
  tone(v, 'sine', 310, 250, 0.02, 0.0005, 0.03, 0.4);
  nz(v, W, 'highpass', 4000, 4000, 0, 0.7, 0.0004, 0.005, 0.4);
});
def('step_wood', -29, 0.04, v => {
  tone(v, 'sine', 175, 118, 0.04, 0.001, 0.07, 1);
  nz(v, W, 'bandpass', 620, 520, 0.03, 5, 0.0005, 0.04, 1.2);
  nz(v, W, 'bandpass', 2000, 2000, 0, 1, 0.0005, 0.008, 0.2);
});
def('step_water', -27, 0.06, v => {
  const f = nz(v, W, 'bandpass', 1100, 2800, 0.05, 1.2, 0.006, 0.13, 1);
  f.frequency.exponentialRampToValueAtTime(900 * v.p, v.t + 0.14);
  tone(v, 'sine', 480, 940, 0.05, 0.004, 0.05, 0.25, 0.02);
  nz(v, P, 'lowpass', 400, 300, 0, 0.7, 0.003, 0.06, 0.6);
});
def('step_mud', -29, 0.03, v => {
  const f = nz(v, P, 'lowpass', 380, 980, 0.05, 7, 0.008, 0.1, 1);
  f.frequency.exponentialRampToValueAtTime(260 * v.p, v.t + 0.12);
  tone(v, 'sine', 90, 60, 0.05, 0.002, 0.06, 0.5);
});

// ------------------------------------------------------------------ bodies
def('hurt', -15, 0.08, v => {
  tone(v, 'sine', 130, 50, 0.1, 0.001, 0.16, 1);
  nz(v, P, 'lowpass', 1200, 300, 0.1, 0.8, 0.001, 0.1, 1.1);
  const lp = filt(v, 'lowpass', 1100, 2);
  tone(v, 'sawtooth', 233, 139, 0.16, 0.004, 0.18, 0.4, 0.01, 0, lp);    // the wince
  tone(v, 'sawtooth', 247, 147, 0.16, 0.004, 0.16, 0.25, 0.01, 0, lp);
  nz(v, W, 'highpass', 3000, 3000, 0, 0.7, 0.0004, 0.006, 0.7);
});
def('down', -15, 0.3, v => {
  const lp = filt(v, 'lowpass', 1400, 0.7);
  const o = tone(v, 'triangle', 392, 196, 0.45, 0.01, 0.9, 0.6, 0, 0.1, lp);
  o.frequency.exponentialRampToValueAtTime(98 * v.p, v.t + 0.95);
  tone(v, 'sine', 466, 233, 0.45, 0.01, 0.7, 0.25, 0, 0.1, lp);          // minor colour sinking with it
  tone(v, 'sine', 90, 38, 0.5, 0.002, 0.7, 0.9, 0.05);
  nz(v, P, 'lowpass', 900, 150, 0.8, 0.7, 0.02, 0.9, 0.8);
}, true);
def('revive', -16, 0.35, v => {
  nz(v, W, 'bandpass', 600, 5000, 0.5, 1, 0.35, 0.3, 0.2);
  const ns = [62, 69, 74, 78, 81];
  for (let i = 0; i < ns.length; i++) { pluck(v, ns[i], 0.4, i * 0.075); tone(v, 'sine', N(ns[i]), N(ns[i]), 0, 0.03, 0.7, 0.12, i * 0.075); }
  tone(v, 'sine', 73.4, 110, 0.4, 0.2, 0.5, 0.6);
  glock(v, N(86), 1.2, 0.2, 0.4);
}, true);
def('die_gloam', -16, 0.35, v => {
  nz(v, P, 'bandpass', 1300, 180, 0.6, 4, 0.01, 0.75, 1.6);
  nz(v, W, 'highpass', 2500, 7000, 0.7, 0.7, 0.05, 0.7, 0.14);           // it evaporates upward
  tone(v, 'sine', 420, 55, 0.55, 0.004, 0.65, 0.6);
  const o = tone(v, 'sine', 630, 82, 0.5, 0.004, 0.5, 0.22); vib(v, o, 11, 60, 0.6);
  tone(v, 'sine', 80, 40, 0.2, 0.002, 0.25, 0.6);
});
def('die_beast', -16, 0.12, v => {
  const tr = trem(v, 31, 0.7, 0.6, 0, v.out, 'sawtooth');
  const lp = filt(v, 'lowpass', 1300, 3, tr);
  lp.frequency.exponentialRampToValueAtTime(350, v.t + 0.45);
  tone(v, 'sawtooth', 320, 84, 0.42, 0.01, 0.5, 0.7, 0, 0, lp);
  tone(v, 'square', 162, 43, 0.42, 0.01, 0.45, 0.25, 0, 0, lp);
  nz(v, P, 'bandpass', 900, 400, 0.4, 1.5, 0.01, 0.4, 0.5);
  tone(v, 'sine', 110, 50, 0.1, 0.001, 0.16, 0.7, 0.3);                  // the body drops
});
def('die_folk', -18, 0.1, v => {
  nz(v, P, 'bandpass', 700, 320, 0.3, 1.2, 0.03, 0.35, 1.1);             // breath out
  tone(v, 'sine', 190, 76, 0.25, 0.005, 0.3, 0.4);
  tone(v, 'sine', 105, 50, 0.08, 0.001, 0.14, 0.9, 0.24);
  nz(v, P, 'lowpass', 500, 250, 0.08, 0.8, 0.001, 0.1, 0.9, 0.24);
});
def('stagger', -16, 0.1, v => {
  const o = tone(v, 'triangle', 210, 115, 0.25, 0.002, 0.32, 0.7); vib(v, o, 17, 90, 0.35);
  nz(v, W, 'lowpass', 1800, 400, 0.14, 1.2, 0.001, 0.17, 1);
  tone(v, 'sine', 120, 55, 0.08, 0.001, 0.12, 0.8);
  partials(v, 720, [1, 1.9, 3.1], [1, 0.5, 0.3], 0.12, 0.001, 0.16);
});

// ------------------------------------------------------------------ items, pickups, the lantern
def('flask', -21, 0.05, v => {
  tone(v, 'sine', 950, 1500, 0.02, 0.0005, 0.03, 0.5); nz(v, W, 'bandpass', 2000, 2000, 0, 2, 0.0005, 0.012, 0.6);   // cork
  for (let i = 0; i < 3; i++) {
    const at = 0.09 + i * 0.085, f = 270 + i * 55;
    tone(v, 'sine', f, f * 2.1, 0.06, 0.006, 0.06, 0.8, at);                                                    // glug
    nz(v, P, 'lowpass', 500, 800, 0.06, 2, 0.006, 0.05, 0.35, at);
  }
  glock(v, N(81), 0.5, 0.12, 0.36);
});
def('eat', -22, 0.03, v => {
  for (let i = 0; i < 2; i++) {
    const at = i * 0.13;
    nz(v, W, 'bandpass', 1900 - i * 300, 1100, 0.04, 1.1, 0.002, 0.05, 1, at);
    nz(v, W, 'highpass', 4200, 4200, 0, 0.7, 0.0005, 0.012, 0.5, at);
    tone(v, 'sine', 160, 100, 0.04, 0.002, 0.05, 0.4, at);
  }
});
def('pickup', -23, 0.1, v => {
  tone(v, 'triangle', 660, 885, 0.07, 0.003, 0.12, 0.6);
  tone(v, 'sine', 1320, 1770, 0.07, 0.003, 0.16, 0.3);
  nz(v, W, 'bandpass', 2500, 2500, 0, 2, 0.0005, 0.01, 0.2);
});
// gloamwax: a tiny pluck that climbs a pentatonic ladder while pickups keep coming, and falls back after a pause
const WAX_STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
let waxN = 0, waxLast = -9;
def('pickup_wax', -25, 0.12, v => {
  if (v.t - waxLast > 0.85 || v.t < waxLast) waxN = 0; else if (waxN < WAX_STEPS.length - 1) waxN++;
  waxLast = v.t;
  const f = N(74 + WAX_STEPS[waxN]);
  tone(v, 'sine', f, f, 0, 0.004, 0.16, 0.7);
  tone(v, 'triangle', f * 2, f * 2, 0, 0.003, 0.07, 0.2);
  tone(v, 'sine', f * 0.5, f * 0.5, 0, 0.004, 0.08, 0.2);
  nz(v, W, 'bandpass', 3000, 3000, 0, 2, 0.0005, 0.008, 0.12);
}, true);
def('pickup_rare', -17, 0.35, v => {
  const ns = [81, 86, 90, 93, 98];
  for (let i = 0; i < ns.length; i++) glock(v, N(ns[i]), 0.9, 0.34 - i * 0.03, i * 0.06);
  nz(v, W, 'highpass', 6000, 10000, 0.5, 0.7, 0.2, 0.5, 0.07);
  tone(v, 'sine', N(62), N(62), 0, 0.05, 0.8, 0.22);
  tone(v, 'sine', N(69), N(69), 0, 0.05, 0.8, 0.16);
}, true);
def('coin', -22, 0.1, v => {
  fm(v, 1568, 1568, 0, 2.76, 1.2, 0.1, 0.001, 0.09, 0.5);
  fm(v, 2093, 2093, 0, 2.76, 1.2, 0.1, 0.001, 0.3, 0.5, 0.07);
  nz(v, W, 'highpass', 6000, 6000, 0, 0.7, 0.0005, 0.01, 0.2);
});
def('equip', -22, 0.05, v => {
  nz(v, P, 'bandpass', 1300, 2200, 0.07, 0.9, 0.02, 0.08, 1);                    // cloth / leather
  tone(v, 'sine', 150, 100, 0.04, 0.001, 0.07, 0.7, 0.09);
  partials(v, 2500, [1, 1.47, 2.6], [1, 0.6, 0.3], 0.08, 0.0005, 0.25, 0.1);     // buckle
  nz(v, W, 'highpass', 3500, 3500, 0, 0.7, 0.0004, 0.006, 0.5, 0.1);
});
def('craft', -19, 0.1, v => {
  for (let i = 0; i < 3; i++) {
    const at = i * 0.16, g = i === 2 ? 1 : 0.7;
    tone(v, 'sine', 190, 130, 0.04, 0.001, 0.07, g, at);
    nz(v, W, 'bandpass', 1000, 800, 0.03, 4, 0.0005, 0.04, g, at);
    partials(v, 1850 + i * 90, [1, 1.52, 2.7], [1, 0.5, 0.3], 0.16, 0.0005, 0.22 * g, at);
  }
  glock(v, N(86), 0.6, 0.2, 0.42);
});
def('levelup', -15, 0.35, v => {
  const ns = [74, 78, 81, 86];
  for (let i = 0; i < 4; i++) {
    const at = i * 0.085, last = i === 3;
    pluck(v, ns[i], 0.5, at);
    glock(v, N(ns[i]), last ? 1.6 : 0.5, last ? 0.4 : 0.26, at);
  }
  glock(v, N(90), 1.4, 0.2, 0.3); glock(v, N(93), 1.4, 0.16, 0.34);
  const lp = filt(v, 'lowpass', 1600, 0.5);
  for (const m of [50, 57, 62, 66]) { const o = tone(v, 'sawtooth', N(m), N(m), 0, 0.25, 1.2, 0.07, 0, 0.2, lp); o.detune.value = rnd(-8, 8); }
  nz(v, W, 'highpass', 5000, 11000, 0.6, 0.7, 0.3, 0.6, 0.06);
}, true);
// KINDLE — the signature sound: the wick catches (whoomp), warmth blooms, and the lamp motif climbs out of the flame.
def('kindle', -13, 0.45, v => {
  // 1. flint, then the whoomp
  nz(v, W, 'highpass', 3500, 3500, 0, 0.7, 0.0004, 0.008, 0.5);
  const o = tone(v, 'sine', 56, 104, 0.1, 0.05, 0.6, 1.2, 0.03); o.frequency.exponentialRampToValueAtTime(62 * v.p, v.t + 0.5);
  const f = nz(v, P, 'lowpass', 170, 1700, 0.13, 0.9, 0.07, 0.55, 1.3, 0.03); f.frequency.exponentialRampToValueAtTime(380, v.t + 0.6);
  nz(v, W, 'bandpass', 500, 2400, 0.14, 0.8, 0.09, 0.25, 0.3, 0.03);
  // 2. warmth: a D major bloom that flickers like a flame
  const fl = trem(v, 5.3, 0.16, 3.4), lp = filt(v, 'lowpass', 2100, 0.5, fl);
  const ch = [38, 50, 57, 62, 66, 69], cg = [0.32, 0.3, 0.24, 0.22, 0.18, 0.1];
  for (let i = 0; i < ch.length; i++) {
    tone(v, 'sine', N(ch[i]), N(ch[i]), 0, 0.3, 2.5, cg[i], 0.08, 0.45, lp);
    const t2 = tone(v, 'triangle', N(ch[i]), N(ch[i]), 0, 0.4, 2.2, cg[i] * 0.5, 0.08, 0.4, lp); t2.detune.value = i % 2 ? 6 : -6;
  }
  // 3. the lamp motif, resolved to major, then a rising glitter above it
  const mo = [74, 81, 85, 83, 81], mt = [0.26, 0.36, 0.46, 0.6, 0.68];
  for (let i = 0; i < 5; i++) glock(v, N(mo[i]), 1.3, 0.2 + i * 0.015, mt[i]);
  for (const [m, at, g] of [[86, 0.84, 0.3], [90, 0.88, 0.2], [93, 0.92, 0.17], [98, 1.02, 0.1], [102, 1.12, 0.07], [105, 1.24, 0.05]] as const) glock(v, N(m), 2.2, g, at);
  // 4. shimmer + crackle
  const st = trem(v, 9, 0.5, 2.4, 0.2);
  nz(v, W, 'highpass', 2600, 10500, 1.3, 0.7, 0.8, 1.3, 0.09, 0.2, 0, st);
  for (let i = 0; i < 7; i++) nz(v, W, 'bandpass', rnd(1800, 5200), 1500, 0.02, 3, 0.0005, 0.015, rnd(0.08, 0.22), rnd(0.15, 1.5));
}, true);
def('lamp_out', -19, 0.3, v => {
  nz(v, W, 'bandpass', 2600, 300, 0.22, 0.9, 0.004, 0.26, 0.9);
  tone(v, 'sine', 620, 190, 0.5, 0.004, 0.6, 0.35);
  glock(v, N(69), 0.6, 0.22, 0.02); glock(v, N(65), 0.9, 0.2, 0.2);
  tone(v, 'sine', 90, 50, 0.2, 0.004, 0.3, 0.5);
}, true);
def('snuff', -24, 0.08, v => {
  nz(v, W, 'bandpass', 2300, 380, 0.08, 0.9, 0.003, 0.1, 1);
  nz(v, W, 'highpass', 5000, 8000, 0.2, 0.7, 0.01, 0.22, 0.1);           // wick hiss
  tone(v, 'sine', 300, 160, 0.08, 0.003, 0.08, 0.2);
});
def('shine', -21, 0.25, v => {
  tone(v, 'sine', 880, 880, 0, 0.05, 0.45, 0.4); tone(v, 'sine', 1320, 1320, 0, 0.06, 0.4, 0.25);
  tone(v, 'sine', 1765, 1765, 0, 0.07, 0.35, 0.14);
  nz(v, W, 'highpass', 4000, 9000, 0.1, 0.7, 0.05, 0.14, 0.22);
  nz(v, W, 'bandpass', 1000, 1000, 0, 1.5, 0.0005, 0.012, 0.4);          // shutter click
}, true);

// ------------------------------------------------------------------ lantern arts + elements
def('art_flare', -13, 0.25, v => {
  const f = nz(v, P, 'lowpass', 380, 3400, 0.1, 1, 0.03, 0.5, 1.4); f.frequency.exponentialRampToValueAtTime(600, v.t + 0.5);
  nz(v, W, 'bandpass', 1500, 5000, 0.12, 0.8, 0.04, 0.3, 0.4);
  const lp = filt(v, 'lowpass', 900, 1);
  tone(v, 'sawtooth', 98, 220, 0.12, 0.02, 0.4, 0.5, 0, 0, lp);
  tone(v, 'sine', 70, 40, 0.3, 0.01, 0.45, 1);
  glock(v, N(86), 0.9, 0.2, 0.05); glock(v, N(93), 0.8, 0.14, 0.1);
  for (let i = 0; i < 5; i++) nz(v, W, 'bandpass', rnd(2000, 5000), 1500, 0.02, 3, 0.0005, 0.015, 0.2, rnd(0.1, 0.5));
});
def('art_bolt', -16, 0.2, v => {
  fm(v, 2100, 480, 0.13, 1.41, 3, 0.2, 0.002, 0.2, 0.6);
  tone(v, 'sine', 3100, 900, 0.1, 0.002, 0.13, 0.3);
  nz(v, W, 'highpass', 3500, 7000, 0.06, 0.7, 0.002, 0.07, 0.5);
  glock(v, N(93), 0.5, 0.16, 0.08);
  tone(v, 'sine', 140, 60, 0.08, 0.002, 0.12, 0.6);
});
def('art_ward', -15, 0.4, v => {
  tone(v, 'sine', 110, 110, 0, 0.09, 1.1, 0.8); tone(v, 'sine', 165, 165, 0, 0.11, 1.0, 0.5);
  const o = tone(v, 'sine', 660, 660, 0, 0.1, 1.1, 0.25); vib(v, o, 5, 14, 1.3);
  tone(v, 'sine', 880, 880, 0, 0.14, 0.9, 0.14);
  nz(v, P, 'bandpass', 400, 1400, 0.25, 2, 0.2, 0.5, 0.6);
  bell(v, 440, 1.2, 0.12, 0.05);
}, true);
def('art_step', -19, 0.2, v => {
  nz(v, W, 'bandpass', 320, 4400, 0.1, 1.6, 0.09, 0.03, 0.9);
  nz(v, W, 'bandpass', 4400, 520, 0.16, 1.6, 0.006, 0.18, 0.8, 0.13);
  tone(v, 'sine', 1200, 2500, 0.09, 0.07, 0.03, 0.2);
  tone(v, 'sine', 2500, 900, 0.14, 0.004, 0.16, 0.18, 0.13);
});
def('art_bell', -12, 0.5, v => {
  bell(v, 196, 3.2, 0.5);
  tone(v, 'sine', 80, 38, 0.3, 0.002, 0.6, 1.1);
  const f = nz(v, P, 'lowpass', 300, 2200, 0.08, 0.8, 0.01, 0.45, 0.9); f.frequency.exponentialRampToValueAtTime(300, v.t + 0.45);
}, true);
def('art_swarm', -19, 0.25, v => {
  const tr = trem(v, 27, 0.9, 0.9, 0, v.out, 'triangle');
  nz(v, W, 'bandpass', 2600, 3800, 0.4, 1.5, 0.12, 0.45, 0.8, 0, 0.25, tr);      // wingbeats
  nz(v, P, 'bandpass', 700, 1100, 0.4, 1.2, 0.12, 0.4, 0.5, 0, 0.25, tr);
  for (let i = 0; i < 6; i++) { const f = rnd(2600, 4200); fm(v, f, f * rnd(1.15, 1.4), 0.04, 2, 0.6, 0.1, 0.004, 0.05, 0.22, 0.05 + i * rnd(0.07, 0.13)); }
});
def('fire_start', -18, 0.12, v => {
  const f = nz(v, P, 'lowpass', 280, 2400, 0.14, 1, 0.06, 0.4, 1.3); f.frequency.exponentialRampToValueAtTime(500, v.t + 0.45);
  nz(v, W, 'bandpass', 1200, 3800, 0.16, 0.8, 0.07, 0.22, 0.35);
  tone(v, 'sine', 64, 96, 0.12, 0.05, 0.3, 0.8);
  for (let i = 0; i < 5; i++) nz(v, W, 'bandpass', rnd(1800, 5000), 1500, 0.02, 3, 0.0005, 0.015, 0.25, rnd(0.12, 0.5));
});
def('fire_loop', -25, 0.08, v => {
  const tr = trem(v, 7.3, 0.35, 1.6);
  nz(v, B, 'lowpass', 520, 420, 1.2, 0.7, 0.3, 0.5, 1.4, 0, 0.7, tr);
  nz(v, P, 'bandpass', 1500, 1300, 1.2, 0.8, 0.3, 0.5, 0.25, 0, 0.7, tr);
  for (let i = 0; i < 11; i++) nz(v, W, 'bandpass', rnd(1500, 5500), 1200, 0.02, 3, 0.0005, rnd(0.008, 0.02), rnd(0.15, 0.5), rnd(0.05, 1.3));
});
def('explode', -10, 0.3, v => {
  nz(v, W, 'highpass', 1500, 1500, 0, 0.7, 0.0004, 0.012, 1);
  tone(v, 'sine', 125, 32, 0.4, 0.002, 0.75, 1.5);
  tone(v, 'triangle', 68, 30, 0.3, 0.002, 0.45, 0.6);
  nz(v, P, 'lowpass', 3000, 160, 0.55, 0.8, 0.002, 0.8, 1.6);
  nz(v, W, 'bandpass', 1800, 500, 0.3, 0.7, 0.002, 0.35, 0.5);
  for (let i = 0; i < 6; i++) nz(v, W, 'bandpass', rnd(900, 3200), 700, 0.05, 2.5, 0.001, 0.04, 0.3, rnd(0.15, 0.7));   // debris
});
def('splash', -19, 0.12, v => {
  const f = nz(v, W, 'bandpass', 850, 2900, 0.07, 0.9, 0.012, 0.36, 1); f.frequency.exponentialRampToValueAtTime(650 * v.p, v.t + 0.36);
  nz(v, P, 'lowpass', 500, 220, 0.2, 0.8, 0.005, 0.2, 1);
  for (let i = 0; i < 4; i++) { const b = rnd(380, 700); tone(v, 'sine', b, b * 1.9, 0.05, 0.005, 0.05, 0.22, 0.08 + i * rnd(0.05, 0.09)); }
});
def('shock', -16, 0.12, v => {
  for (let i = 0; i < 4; i++) {
    const at = i * rnd(0.035, 0.06);
    fm(v, 140 + i * 30, 120, 0.04, 7.13, 9, 3, 0.001, 0.05, 0.5, at);
    nz(v, W, 'highpass', 3000, 6000, 0.03, 0.7, 0.0005, 0.03, 0.6, at);
  }
  fm(v, 1900, 700, 0.2, 3.3, 4, 0.5, 0.002, 0.22, 0.18);
});
def('freeze', -18, 0.3, v => {
  partials(v, 3150, [1, 1.34, 1.79, 2.41, 3.06], [1, 0.7, 0.6, 0.4, 0.3], 0.55, 0.001, 0.2);
  nz(v, W, 'highpass', 9000, 3200, 0.4, 0.7, 0.01, 0.45, 0.25);
  for (let i = 0; i < 8; i++) { const f = rnd(2800, 6500); tone(v, 'sine', f, f * 0.97, 0.02, 0.0005, 0.03, 0.2, 0.02 + i * rnd(0.025, 0.05)); }   // ice ticking
  tone(v, 'sine', 420, 180, 0.3, 0.01, 0.35, 0.3);
});

// ------------------------------------------------------------------ UI: subtle, woody (the menu is a leather journal)
def('ui_move', -31, 0.02, v => {
  tone(v, 'sine', 540, 450, 0.02, 0.001, 0.035, 1);
  tone(v, 'sine', 2140, 2000, 0.01, 0.0005, 0.012, 0.2);
  nz(v, W, 'bandpass', 1700, 1700, 0, 6, 0.0005, 0.012, 0.8);
});
def('ui_ok', -26, 0.08, v => { wood(v, N(74), 0.14, 0.7); wood(v, N(81), 0.22, 0.8, 0.075); }, true);
def('ui_back', -27, 0.06, v => { wood(v, N(69), 0.13, 0.7); wood(v, N(62), 0.2, 0.8, 0.07); }, true);
def('ui_open', -25, 0.06, v => {
  nz(v, P, 'bandpass', 800, 2500, 0.13, 0.9, 0.05, 0.12, 0.9);           // leather cover
  tone(v, 'sine', 215, 160, 0.04, 0.001, 0.07, 0.7, 0.12); nz(v, W, 'bandpass', 700, 700, 0, 4, 0.0005, 0.03, 0.6, 0.12);
  wood(v, N(74), 0.2, 0.3, 0.14);
});
def('ui_close', -25, 0.06, v => {
  nz(v, P, 'bandpass', 2300, 700, 0.11, 0.9, 0.03, 0.1, 0.9);
  tone(v, 'sine', 180, 110, 0.05, 0.001, 0.09, 1, 0.1); nz(v, P, 'lowpass', 600, 300, 0.05, 1, 0.001, 0.06, 0.8, 0.1);
});
def('ui_error', -24, 0.04, v => {
  for (let i = 0; i < 2; i++) {
    const at = i * 0.11;
    tone(v, 'triangle', 156, 148, 0.08, 0.002, 0.09, 0.8, at); tone(v, 'triangle', 165, 157, 0.08, 0.002, 0.09, 0.6, at);
    nz(v, W, 'bandpass', 600, 600, 0, 3, 0.0005, 0.02, 0.5, at);
  }
}, true);
def('ui_tab', -28, 0.04, v => {
  nz(v, W, 'bandpass', 3000, 1800, 0.03, 1.5, 0.002, 0.035, 0.7);
  wood(v, N(76), 0.1, 0.5, 0.01);
});
def('page', -26, 0.05, v => {
  const tr = trem(v, 34, 0.5, 0.2);
  const f = nz(v, W, 'bandpass', 2300, 5200, 0.06, 1, 0.03, 0.12, 1, 0, 0, tr); f.frequency.exponentialRampToValueAtTime(1400 * v.p, v.t + 0.16);
  nz(v, P, 'bandpass', 700, 500, 0.04, 1, 0.001, 0.04, 0.4, 0.13);
});
def('quest', -18, 0.35, v => {
  pluck(v, 69, 0.7); pluck(v, 74, 0.8, 0.16); pluck(v, 57, 0.4, 0);
  glock(v, N(81), 0.7, 0.2, 0); glock(v, N(86), 1.2, 0.26, 0.16);
  const lp = filt(v, 'lowpass', 1500, 0.5);
  for (const m of [50, 57, 64]) tone(v, 'triangle', N(m), N(m), 0, 0.2, 1.0, 0.12, 0.1, 0.2, lp);
}, true);
def('quest_done', -15, 0.4, v => {
  const ch = [[55, 67, 71, 74], [57, 69, 73, 76], [50, 74, 78, 81, 86]], at = [0, 0.17, 0.36];
  for (let c = 0; c < 3; c++) for (let i = 0; i < ch[c].length; i++) {
    pluck(v, ch[c][i], 0.42, at[c] + i * 0.012);
    if (i > 0) glock(v, N(ch[c][i] + 12), c === 2 ? 1.6 : 0.5, 0.12, at[c] + i * 0.012);
  }
  const lp = filt(v, 'lowpass', 1800, 0.5);
  for (const m of [50, 57, 62, 66]) tone(v, 'sawtooth', N(m), N(m), 0, 0.3, 1.3, 0.06, 0.36, 0.3, lp);
  nz(v, W, 'highpass', 5000, 10000, 0.6, 0.7, 0.3, 0.7, 0.05, 0.3);
}, true);
def('discover', -17, 0.5, v => {
  const lp = filt(v, 'lowpass', 1700, 0.5);
  for (const m of [50, 57, 64, 69]) {
    tone(v, 'triangle', N(m), N(m), 0, 0.5, 1.4, 0.16, 0, 0.3, lp);
    const o = tone(v, 'sawtooth', N(m), N(m), 0, 0.6, 1.2, 0.05, 0, 0.3, lp); o.detune.value = 9;
  }
  const gl = [62, 64, 67, 69, 72, 74, 76, 79, 81];
  for (let i = 0; i < gl.length; i++) pluck(v, gl[i], 0.3 + i * 0.02, 0.25 + i * 0.065);
  glock(v, N(86), 1.5, 0.2, 0.86);
  nz(v, P, 'bandpass', 500, 2500, 0.8, 1, 0.6, 0.8, 0.18);
}, true);

// ------------------------------------------------------------------ world + creatures
def('door', -20, 0.1, v => {
  const tr = trem(v, 38, 0.95, 0.4, 0, v.out, 'sawtooth'), bp = filt(v, 'bandpass', 720, 5, tr);
  bp.frequency.exponentialRampToValueAtTime(980, v.t + 0.3);
  tone(v, 'sawtooth', 84, 132, 0.3, 0.04, 0.1, 0.9, 0, 0.2, bp);         // hinge creak
  tone(v, 'sine', 150, 95, 0.05, 0.001, 0.1, 1, 0.36);                   // latch + thud
  nz(v, P, 'lowpass', 700, 300, 0.06, 1, 0.001, 0.08, 1, 0.36);
  nz(v, W, 'bandpass', 2200, 2200, 0, 3, 0.0005, 0.01, 0.5, 0.34);
});
def('chest', -18, 0.25, v => {
  nz(v, W, 'bandpass', 2400, 2400, 0, 3, 0.0005, 0.012, 0.7); partials(v, 1900, [1, 1.6, 2.8], [1, 0.5, 0.3], 0.08, 0.0005, 0.2);   // clasp
  const tr = trem(v, 30, 0.9, 0.3, 0.06, v.out, 'sawtooth'), bp = filt(v, 'bandpass', 640, 4, tr);
  tone(v, 'sawtooth', 70, 108, 0.22, 0.03, 0.08, 0.8, 0.06, 0.14, bp);
  tone(v, 'sine', 140, 90, 0.05, 0.001, 0.1, 0.8, 0.3);
  for (const [m, at] of [[74, 0.34], [81, 0.4], [86, 0.46], [90, 0.52]] as const) glock(v, N(m), 0.9, 0.2, at);
}, true);
def('bell', -14, 0.5, v => { bell(v, 293.66, 4.2, 0.5); tone(v, 'sine', 120, 70, 0.04, 0.001, 0.06, 0.4); }, true);
def('howl', -17, 0.5, v => {
  const lp = filt(v, 'lowpass', 1500, 1.5), bp = filt(v, 'bandpass', 950, 3);
  const mk = (type: OscillatorType, g: number, dest: AudioNode, det: number): void => {
    const o = tone(v, type, 290, 520, 0.35, 0.2, 0.7, g, 0, 0.75, dest);
    o.frequency.setValueAtTime(520 * v.p, v.t + 0.75); o.frequency.exponentialRampToValueAtTime(470 * v.p, v.t + 1.1);
    o.frequency.exponentialRampToValueAtTime(300 * v.p, v.t + 1.65); o.detune.value = det; vib(v, o, 5.2, 22, 1.7, 0, 0.4);
  };
  mk('sawtooth', 0.3, lp, 0); mk('triangle', 0.6, lp, 7); mk('sawtooth', 0.3, bp, -5);
  nz(v, P, 'bandpass', 900, 1300, 0.5, 2, 0.25, 0.7, 0.14, 0, 0.6);
});
def('growl', -17, 0.1, v => {
  const tr = trem(v, 23, 0.85, 0.75, 0, v.out, 'sawtooth'), lp = filt(v, 'lowpass', 620, 2.5, tr);
  lp.frequency.linearRampToValueAtTime(900, v.t + 0.3); lp.frequency.linearRampToValueAtTime(420, v.t + 0.7);
  tone(v, 'sawtooth', 66, 82, 0.3, 0.08, 0.3, 1, 0, 0.3, lp).frequency.exponentialRampToValueAtTime(58 * v.p, v.t + 0.7);
  tone(v, 'square', 99, 123, 0.3, 0.08, 0.3, 0.3, 0, 0.3, lp);
  nz(v, P, 'bandpass', 500, 800, 0.3, 1.5, 0.08, 0.3, 0.6, 0, 0.3, tr);
});
def('wail', -17, 0.6, v => {
  const mk = (f: number, g: number, det: number): void => {
    const o = tone(v, 'sine', f, f * 0.72, 0.6, 0.25, 0.8, g, 0, 0.6);
    o.frequency.exponentialRampToValueAtTime(f * 0.9 * v.p, v.t + 1.0); o.frequency.exponentialRampToValueAtTime(f * 0.6 * v.p, v.t + 1.6);
    o.detune.value = det; vib(v, o, 6.3, 35, 1.7, 0, 0.2);
  };
  mk(700, 0.5, 0); mk(707, 0.4, 0); mk(1050, 0.14, 12); mk(495, 0.25, -9);       // a tritone-ish shadow under the cry
  nz(v, P, 'bandpass', 1500, 700, 1.4, 4, 0.3, 0.8, 0.5, 0, 0.5);
});
// Pip the mothling: tiny FM chirps with a little body an octave down so they read as a voice, not a squeak.
function pip(v: V, f0: number, f1: number, d: number, g: number, at: number): void {
  fm(v, f0, f1, d * 0.8, 2.01, 0.9, 0.15, 0.006, d, g, at);
  tone(v, 'sine', f0 * 0.5, f1 * 0.5, d * 0.8, 0.006, d * 0.7, g * 0.25, at);
}
def('chirp', -22, 0.12, v => { pip(v, 2300, 3300, 0.07, 0.8, 0); pip(v, 3000, 2650, 0.09, 0.7, 0.1); });
def('chirp_happy', -21, 0.14, v => {
  pip(v, 2500, 3500, 0.06, 0.7, 0); pip(v, 2900, 4000, 0.06, 0.75, 0.085); pip(v, 3400, 4700, 0.07, 0.8, 0.17);
  const tr = trem(v, 32, 0.8, 0.2, 0.25); fm(v, 4400, 4700, 0.12, 2.01, 0.6, 0.1, 0.01, 0.14, 0.6, 0.26, 0, tr);   // delighted trill
});
def('chirp_sad', -23, 0.16, v => {
  pip(v, 2750, 1950, 0.2, 0.7, 0);
  const o = fm(v, 2250, 1450, 0.26, 2.01, 0.7, 0.1, 0.02, 0.3, 0.6, 0.27); vib(v, o, 9, 40, 0.35, 0.27, 0.08);
  tone(v, 'sine', 1125, 725, 0.26, 0.02, 0.22, 0.15, 0.27);
});
def('boss_roar', -8, 0.45, v => {
  // two growl rates beating against each other so the roar never sounds like a steady tremolo
  const trA = trem(v, 19, 0.8, 2.3, 0, v.out, 'sawtooth'), trB = trem(v, 27.7, 0.7, 2.3, 0, v.out, 'triangle');
  const f1 = filt(v, 'lowpass', 520, 3, trA), f2 = filt(v, 'bandpass', 1100, 2.5, trB);
  f1.frequency.linearRampToValueAtTime(1300, v.t + 0.5); f1.frequency.linearRampToValueAtTime(380, v.t + 2.0);
  f2.frequency.linearRampToValueAtTime(1900, v.t + 0.45); f2.frequency.linearRampToValueAtTime(700, v.t + 2.0);
  const mk = (type: OscillatorType, f: number, g: number, dest: AudioNode): void => {
    const o = tone(v, type, f * 0.8, f * 1.25, 0.4, 0.12, 0.9, g, 0, 0.9, dest);
    o.frequency.setValueAtTime(f * 1.25 * v.p, v.t + 0.9); o.frequency.exponentialRampToValueAtTime(f * 0.55 * v.p, v.t + 1.95);
    vib(v, o, 7.5, 45, 2.0);
  };
  mk('sawtooth', 55, 1, f1); mk('sawtooth', 82.6, 0.7, f1); mk('square', 110.9, 0.4, f1); mk('sawtooth', 166, 0.5, f2); mk('sawtooth', 221, 0.35, f2);
  nz(v, P, 'lowpass', 600, 2400, 0.45, 1, 0.12, 1.0, 1.2, 0, 0.7, trB).frequency.exponentialRampToValueAtTime(400, v.t + 1.9);   // breath
  nz(v, W, 'bandpass', 2400, 1500, 1.5, 1.2, 0.15, 0.9, 0.2, 0, 0.6);
  tone(v, 'sine', 62, 30, 0.9, 0.02, 1.4, 1.3);                          // chest-shaking sub
  nz(v, B, 'lowpass', 140, 90, 1.5, 0.7, 0.05, 1.6, 1.4);
});
def('thunder', -11, 0.4, v => {
  nz(v, W, 'highpass', 1800, 600, 0.08, 0.7, 0.001, 0.12, 1);            // crack
  nz(v, W, 'bandpass', 900, 300, 0.2, 0.8, 0.002, 0.3, 1);
  const tr = trem(v, 3.7, 0.6, 3.4), tr2 = trem(v, 6.1, 0.5, 3.4, 0, tr);
  nz(v, B, 'lowpass', 260, 70, 2.6, 0.7, 0.05, 2.7, 2.4, 0.06, 0.25, tr2);       // rolling rumble
  nz(v, P, 'lowpass', 500, 120, 1.6, 0.7, 0.03, 1.5, 0.8, 0.06, 0.1, tr2);
  tone(v, 'sine', 55, 30, 1.2, 0.01, 1.6, 0.9, 0.05);
});

// ------------------------------------------------------------------ side systems: cards, building, farming, fishing
def('card_play', -24, 0.04, v => {
  nz(v, W, 'bandpass', 3200, 1800, 0.03, 1.2, 0.002, 0.035, 0.8);
  tone(v, 'sine', 210, 150, 0.03, 0.001, 0.05, 0.8, 0.02); nz(v, P, 'lowpass', 700, 400, 0.03, 1, 0.001, 0.04, 0.7, 0.02);
});
def('card_flip', -25, 0.04, v => {
  nz(v, W, 'bandpass', 4200, 2000, 0.04, 1.5, 0.004, 0.04, 0.8);
  nz(v, W, 'bandpass', 2000, 3600, 0.04, 1.5, 0.004, 0.04, 0.6, 0.07);
  tone(v, 'sine', 260, 190, 0.02, 0.001, 0.03, 0.3, 0.1);
});
def('card_win', -19, 0.2, v => {
  const ns = [67, 71, 74, 79];
  for (let i = 0; i < 4; i++) { pluck(v, ns[i], 0.8, i * 0.09, 1); pluck(v, ns[i] - 12, 0.3, i * 0.09, 1); }
  glock(v, N(91), 0.8, 0.25, 0.36); glock(v, N(86), 0.8, 0.14, 0.36);
}, true);
def('card_lose', -20, 0.15, v => {
  const ns = [74, 70, 67];
  for (let i = 0; i < 3; i++) pluck(v, ns[i], 0.8, i * 0.12, 1);
  const lp = filt(v, 'lowpass', 700, 1); tone(v, 'triangle', 196, 139, 0.3, 0.01, 0.35, 0.6, 0.36, 0, lp);
}, true);
def('build', -17, 0.1, v => {
  for (let i = 0; i < 2; i++) {
    const at = i * 0.14;
    tone(v, 'sine', 185, 125, 0.04, 0.001, 0.08, 1, at); nz(v, W, 'bandpass', 1000, 820, 0.03, 4, 0.0005, 0.045, 1, at);
    nz(v, W, 'highpass', 3200, 3200, 0, 0.7, 0.0004, 0.006, 0.5, at);
  }
  tone(v, 'sine', 120, 78, 0.06, 0.001, 0.14, 1.1, 0.3); nz(v, P, 'lowpass', 600, 250, 0.08, 1, 0.001, 0.12, 1, 0.3);   // it settles
  wood(v, N(62), 0.25, 0.3, 0.3);
});
def('build_bad', -22, 0.04, v => {
  const lp = filt(v, 'lowpass', 600, 1);
  tone(v, 'triangle', 131, 120, 0.15, 0.003, 0.18, 0.8, 0, 0, lp); tone(v, 'triangle', 139, 127, 0.15, 0.003, 0.18, 0.7, 0, 0, lp);
  nz(v, W, 'bandpass', 500, 500, 0, 3, 0.0005, 0.03, 0.6);
}, true);
def('plant', -24, 0.06, v => {
  nz(v, P, 'lowpass', 520, 300, 0.05, 0.8, 0.002, 0.06, 1.2); nz(v, P, 'lowpass', 600, 320, 0.05, 0.8, 0.002, 0.06, 1, 0.11);
  tone(v, 'sine', 95, 65, 0.04, 0.001, 0.05, 0.5); nz(v, W, 'bandpass', 2600, 2000, 0.04, 1, 0.004, 0.04, 0.12);
  tone(v, 'triangle', 520, 790, 0.09, 0.006, 0.12, 0.3, 0.2);            // the sprout
});
def('harvest', -21, 0.1, v => {
  nz(v, W, 'highpass', 2800, 2800, 0, 0.7, 0.0004, 0.008, 0.9); tone(v, 'sine', 420, 260, 0.02, 0.0005, 0.03, 0.5);      // snap
  nz(v, W, 'bandpass', 2800, 3800, 0.08, 0.8, 0.02, 0.09, 0.5, 0.03);                                                    // leaves
  pluck(v, 81, 0.5, 0.08); pluck(v, 86, 0.45, 0.16);
});
def('water', -24, 0.06, v => {
  const tr = trem(v, 13, 0.5, 0.8);
  nz(v, W, 'bandpass', 1700, 2300, 0.5, 0.9, 0.08, 0.3, 1, 0, 0.3, tr);
  nz(v, P, 'bandpass', 600, 800, 0.5, 1.2, 0.08, 0.3, 0.6, 0, 0.3, tr);
  for (let i = 0; i < 7; i++) { const b = rnd(450, 1100); tone(v, 'sine', b, b * 1.7, 0.035, 0.004, 0.04, 0.2, rnd(0.05, 0.6)); }
});
def('fish_bite', -19, 0.12, v => {
  tone(v, 'sine', 380, 900, 0.05, 0.004, 0.07, 0.8); nz(v, W, 'bandpass', 1400, 2400, 0.05, 1, 0.004, 0.09, 0.5);   // plop
  wood(v, 1245, 0.07, 0.6, 0.12); wood(v, 1245, 0.09, 0.7, 0.2);                                                      // bobber taps
});
def('fish_catch', -17, 0.2, v => {
  const f = nz(v, W, 'bandpass', 800, 3000, 0.08, 0.9, 0.012, 0.35, 1); f.frequency.exponentialRampToValueAtTime(700, v.t + 0.36);
  nz(v, P, 'lowpass', 500, 250, 0.2, 0.8, 0.005, 0.2, 0.8);
  for (const [m, at] of [[76, 0.14], [81, 0.22], [85, 0.3]] as const) { pluck(v, m, 0.5, at); glock(v, N(m + 12), 0.7, 0.18, at); }
}, true);
def('whistle', -19, 0.25, v => {
  const mk = (f0: number, f1: number, d: number, at: number): void => {
    const o = tone(v, 'sine', f0, f1, d * 0.8, 0.025, 0.06, 0.7, at, d); vib(v, o, 6, 12, d + 0.1, at, 0.08);
    tone(v, 'sine', f0 * 2, f1 * 2, d * 0.8, 0.025, 0.05, 0.06, at, d);
    nz(v, W, 'bandpass', f0 * 1.5, f1 * 1.5, d * 0.8, 6, 0.02, 0.06, 0.25, at, d);     // breath
  };
  mk(1480, 2250, 0.13, 0); mk(2250, 1650, 0.2, 0.2);
});

// ------------------------------------------------------------------ "animalese" dialogue blips: a random vowel per syllable
const VOW = [[800, 1200], [500, 1900], [320, 2300], [500, 900], [350, 750]];
function talk(v: V, base: number): void {
  const vw = VOW[(Math.random() * VOW.length) | 0];
  const f = base * Math.pow(2, ((Math.random() * 7) | 0) / 12 - 0.25), f1 = f * rnd(0.93, 1.1), d = rnd(0.045, 0.07);
  const b1 = filt(v, 'bandpass', vw[0], 5), b2 = filt(v, 'bandpass', vw[1], 7);
  tone(v, 'sawtooth', f, f1, d, 0.006, d, 1, 0, 0.012, b1);
  tone(v, 'sawtooth', f, f1, d, 0.006, d, 0.6, 0, 0.012, b2);
  tone(v, 'triangle', f, f1, d, 0.006, d, 0.35, 0, 0.012);
}
def('talk_low', -25, 0.03, v => talk(v, 130), true);
def('talk_mid', -25, 0.03, v => talk(v, 205), true);
def('talk_high', -25, 0.03, v => talk(v, 330), true);

// ------------------------------------------------------------------ combat cues + misc
def('telegraph', -18, 0.2, v => {
  tone(v, 'triangle', 622, 932, 0.07, 0.004, 0.12, 0.6);                 // rising glint: "look out"
  tone(v, 'sine', 1865, 1976, 0.07, 0.004, 0.2, 0.3);
  nz(v, W, 'highpass', 5500, 8000, 0.05, 0.7, 0.002, 0.06, 0.25);
});
def('charge', -24, 0.1, v => {
  const lp = filt(v, 'lowpass', 240, 4); lp.frequency.exponentialRampToValueAtTime(2000, v.t + 0.75);
  tone(v, 'sawtooth', 104, 208, 0.75, 0.3, 0.12, 0.6, 0, 0.42, lp); tone(v, 'sawtooth', 105, 211, 0.75, 0.3, 0.12, 0.5, 0, 0.42, lp);
  nz(v, W, 'bandpass', 500, 4000, 0.75, 1.5, 0.5, 0.1, 0.25, 0, 0.22);
});
def('charge_full', -18, 0.25, v => {
  glock(v, 1760, 0.4, 0.5); glock(v, 2637, 0.3, 0.3, 0.012);
  tone(v, 'sine', 110, 82, 0.1, 0.003, 0.16, 0.7);
  nz(v, W, 'highpass', 6000, 9000, 0.05, 0.7, 0.002, 0.06, 0.25);
}, true);
def('burrow', -17, 0.1, v => {
  const tr = trem(v, 17, 0.7, 0.8, 0, v.out, 'sawtooth');
  nz(v, B, 'lowpass', 340, 110, 0.6, 1, 0.05, 0.6, 2.2, 0, 0.1, tr);
  nz(v, P, 'bandpass', 900, 350, 0.6, 1, 0.04, 0.5, 0.7, 0, 0.1, tr);
  tone(v, 'sine', 80, 36, 0.6, 0.02, 0.6, 0.8);
  for (let i = 0; i < 6; i++) nz(v, W, 'bandpass', rnd(900, 2600), 700, 0.03, 3, 0.001, 0.03, 0.3, rnd(0.03, 0.6));
});
def('erupt', -12, 0.2, v => {
  tone(v, 'sine', 100, 36, 0.3, 0.002, 0.5, 1.4);
  const f = nz(v, P, 'lowpass', 260, 2800, 0.07, 1, 0.01, 0.45, 1.5); f.frequency.exponentialRampToValueAtTime(350, v.t + 0.45);
  nz(v, W, 'bandpass', 1500, 600, 0.25, 0.8, 0.005, 0.25, 0.5);
  for (let i = 0; i < 8; i++) nz(v, W, 'bandpass', rnd(900, 3000), 700, 0.04, 3, 0.001, 0.035, 0.3, rnd(0.08, 0.75));    // clods raining down
});
def('chain', -20, 0.12, v => {
  for (let i = 0; i < 6; i++) {
    const at = i * rnd(0.03, 0.055), f = rnd(1700, 3300);
    partials(v, f, [1, 1.52, 2.43, 3.3], [1, 0.6, 0.4, 0.2], 0.07, 0.0005, 0.3, at);
    nz(v, W, 'highpass', 4500, 4500, 0, 0.7, 0.0004, 0.006, 0.4, at);
  }
});
def('tick', -30, 0.03, v => {
  tone(v, 'sine', 3200, 2900, 0.006, 0.0004, 0.012, 0.8); nz(v, W, 'bandpass', 4200, 4200, 0, 3, 0.0004, 0.006, 0.6);
  tone(v, 'sine', 800, 760, 0.01, 0.0005, 0.02, 0.3);
});
