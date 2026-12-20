// FX sprites painted in code: animated sets `<set>/<anim>/0/<i>` (dirs 1), particle sprites `fx/<kind>`, projectiles,
// emotes, pickups, tracks, shadows, markers and the light cookie. Palette ramps only, no anti-aliasing.
import type { BakeSource, Frame } from '../tools/bake/api';
import type { AnimMeta } from '../src/core/types';
import { Px, ascii, dith, rng, softEllipse, teardrop, tone, INK, TAU, type RampName } from './px/px';

type Paint = (i: number, n: number) => Px;
interface SetDef { set: string; anim: string; n: number; fps: number; loop: boolean; ax: number; ay: number; paint: Paint }

// ---------- painters ----------
function flame(p: Px, cx: number, base: number, w: number, h: number, ph: number, ramp: RampName = 'flame'): void {
  const layers: [number, number, number][] = [[1, 1, 1], [0.8, 0.84, 2], [0.54, 0.62, 3], [0.28, 0.36, 4]];
  for (const [kw, kh, t] of layers) {
    const hh = Math.max(2, Math.round(h * kh * (1 + 0.07 * Math.sin(ph * 2 + t))));
    for (let r = 0; r < hh; r++) {
      const tt = (r + 0.5) / hh;
      const half = teardrop(tt) * (w / 2) * kw * (1 + 0.14 * Math.sin(ph + tt * 5));
      const c = cx + Math.sin(ph + tt * 3.2) * tt * w * 0.16;
      const x0 = Math.round(c - half), x1 = Math.round(c + half) - 1;
      if (x1 >= x0) p.hline(x0, x1, base - r, tone(ramp, t));
    }
  }
}
/** dissolve: drop pixels by ordered dither, v = fraction kept */
function fade(p: Px, v: number): Px { return v >= 1 ? p : p.cut((x, y) => !dith(x, y, v)); }
/** blobs flying outward from a centre and shrinking (dust pops, smoke, bursts) */
function puff(p: Px, cx: number, cy: number, t: number, o: { k: number; r0: number; r1: number; blob: number; ramp: RampName; rise?: number; seed?: number; flat?: number }): void {
  const rnd = rng(o.seed ?? 7);
  for (let k = 0; k < o.k; k++) {
    const a = (k / o.k) * TAU + rnd() * 0.8, d = o.r0 + (o.r1 - o.r0) * (1 - (1 - t) * (1 - t)) * (0.7 + rnd() * 0.5);
    const r = Math.max(0.6, o.blob * (1 - t * 0.75) * (0.7 + rnd() * 0.6));
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * (o.flat ?? 0.7) - (o.rise ?? 0) * t;
    p.disc(x, y + 0.5, r, tone(o.ramp, 1));
    p.disc(x, y, r, tone(o.ramp, 3));
    if (r > 1.6) p.disc(x - 0.5, y - 0.6, r * 0.5, tone(o.ramp, 4));
  }
}
/** iso-flattened expanding ring that thins out as it grows */
function isoRing(p: Px, cx: number, cy: number, rx: number, t: number, hi: number, lo: number): void {
  const keep = (x: number, y: number) => dith(x, y, 1.15 - t);
  if (rx > 3) p.ring(cx, cy, rx - 1.5, (rx - 1.5) / 2, lo, 255, (x, y) => dith(x + 1, y, 0.8 - t));
  p.ring(cx, cy, rx, rx / 2, hi, 255, keep);
}
function star(p: Px, cx: number, cy: number, r: number, c: number, core: number, diag = 0.6): void {
  p.line(cx - r, cy, cx + r, cy, c); p.line(cx, cy - r, cx, cy + r, c);
  const d = Math.round(r * diag);
  if (d > 0) { p.line(cx - d, cy - d, cx + d, cy + d, c); p.line(cx - d, cy + d, cx + d, cy - d, c); }
  p.set(cx, cy, core);
  if (r > 2) { p.set(cx - 1, cy, core); p.set(cx + 1, cy, core); p.set(cx, cy - 1, core); p.set(cx, cy + 1, core); }
}
const cv = (w: number, h: number) => new Px(w, h);

// ---------- animated sets ----------
const SETS: SetDef[] = [
  { set: 'fx_flame', anim: 'burn', n: 6, fps: 10, loop: true, ax: 6, ay: 15, paint: (i, n) => { const p = cv(12, 16); flame(p, 6, 15, 9, 13, (i / n) * TAU); return p; } },
  { set: 'fx_flame', anim: 'big', n: 6, fps: 10, loop: true, ax: 9, ay: 23, paint: (i, n) => {
    const p = cv(18, 24), ph = (i / n) * TAU;
    flame(p, 5, 23, 7, 12, ph + 2); flame(p, 13, 23, 7, 13, ph + 4); flame(p, 9, 23, 13, 21, ph);
    const r = rng(11 + i); for (let k = 0; k < 2; k++) p.set(4 + r() * 10, 2 + r() * 6, tone('flame', 3));
    return p;
  } },
  { set: 'fx_fire_tile', anim: 'burn', n: 6, fps: 10, loop: true, ax: 13, ay: 13, paint: (i, n) => {
    const p = cv(26, 18), ph = (i / n) * TAU;
    softEllipse(p, 13, 13, 12, 4.5, tone('flame', 0), 255, 0.6);
    softEllipse(p, 13, 13, 8, 2.6, tone('flame', 1), 255, 0.5);
    flame(p, 6, 13, 6, 8, ph + 1); flame(p, 19, 13, 6, 9, ph + 3); flame(p, 15, 11, 5, 7, ph + 5);
    flame(p, 9, 16, 7, 11, ph + 2.2); flame(p, 16, 16, 6, 9, ph + 4.1);
    return p;
  } },
  { set: 'fx_smoke', anim: 'puff', n: 6, fps: 8, loop: false, ax: 10, ay: 20, paint: (i, n) => { const t = i / (n - 1), p = cv(20, 24); puff(p, 10, 17 - t * 2, t * 0.7, { k: 5, r0: 1, r1: 5, blob: 3.6, ramp: 'stone', rise: 9, seed: 3 }); return fade(p, 1.25 - t); } },
  { set: 'fx_poof', anim: 'pop', n: 5, fps: 12, loop: false, ax: 11, ay: 11, paint: (i, n) => { const t = i / (n - 1), p = cv(22, 16); puff(p, 11, 9, t, { k: 7, r0: 2, r1: 9, blob: 3, ramp: 'sand', rise: 2, seed: 5, flat: 0.5 }); return fade(p, 1.3 - t); } },
  { set: 'fx_spark', anim: 'hit', n: 4, fps: 16, loop: false, ax: 8, ay: 8, paint: i => {
    const p = cv(17, 17);
    if (i === 0) { star(p, 8, 8, 3, tone('flame', 4), tone('salt', 4)); }
    else if (i === 1) { star(p, 8, 8, 7, tone('flame', 3), tone('salt', 4), 0.55); star(p, 8, 8, 4, tone('flame', 4), tone('salt', 4)); }
    else if (i === 2) { star(p, 8, 8, 7, tone('flame', 2), tone('flame', 4), 0.6); p.cut((x, y) => Math.hypot(x - 8, y - 8) < 2.5); star(p, 8, 8, 1, tone('flame', 4), tone('salt', 4), 0); }
    else { for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; p.set(8 + Math.round(Math.cos(a) * 7), 8 + Math.round(Math.sin(a) * 7), tone('flame', k & 1 ? 2 : 3)); } }
    return p;
  } },
  { set: 'fx_gloam', anim: 'wisp', n: 6, fps: 8, loop: true, ax: 10, ay: 14, paint: (i, n) => {
    const p = cv(20, 16), ph = (i / n) * TAU;
    for (let s = 0; s <= 26; s++) {
      const t = s / 26, x = 3 + t * 14, y = 12 - t * 8 + Math.sin(ph + t * 5) * 2.2 * (0.3 + t), r = 2.6 * Math.sin(Math.PI * (0.12 + t * 0.85));
      softEllipse(p, x, y, r + 0.6, r * 0.8 + 0.4, tone('gloam', t > 0.6 ? 3 : 2), 255, 0.45);
    }
    for (let s = 6; s <= 22; s += 2) { const t = s / 26; p.over(3 + t * 14, 12 - t * 8 + Math.sin(ph + t * 5) * 2.2 * (0.3 + t) - 1, tone('gloam', 4)); }
    return p;
  } },
  { set: 'fx_gloam', anim: 'burst', n: 6, fps: 12, loop: false, ax: 13, ay: 16, paint: (i, n) => { const t = i / (n - 1), p = cv(26, 26); puff(p, 13, 14, t, { k: 8, r0: 2, r1: 10, blob: 3.4, ramp: 'gloam', rise: 5, seed: 9, flat: 0.8 }); if (i < 2) star(p, 13, 13, 3 + i * 2, tone('gloam', 4), tone('salt', 4)); return fade(p, 1.3 - t); } },
  { set: 'fx_ripple', anim: 'ring', n: 6, fps: 10, loop: false, ax: 14, ay: 8, paint: (i, n) => { const t = i / (n - 1), p = cv(29, 17); isoRing(p, 14, 8, 2 + t * 11, t, tone('salt', 4), tone('water', 3)); return p; } },
  { set: 'fx_light', anim: 'pulse', n: 6, fps: 12, loop: false, ax: 20, ay: 11, paint: (i, n) => { const t = i / (n - 1), p = cv(41, 23); isoRing(p, 20, 11, 3 + t * 16, t, tone('flame', 4), tone('flame', 3)); if (i < 2) softEllipse(p, 20, 11, 5 - i * 2, 2.5 - i, tone('flame', 4), 255, 0.4); return p; } },
  { set: 'fx_kindle', anim: 'rise', n: 8, fps: 12, loop: false, ax: 8, ay: 27, paint: (i, n) => {
    const t = i / (n - 1), p = cv(17, 29);
    for (let k = 0; k < 9; k++) {
      const tk = t * 1.25 - k * 0.07; if (tk < 0 || tk > 1) continue;
      const y = 27 - tk * 25, x = 8 + Math.sin(tk * 7 + k * 2.1) * 6 * (1 - tk * 0.6);
      const c = tone('flame', tk < 0.35 ? 4 : tk < 0.7 ? 3 : 2);
      p.set(x, y, c); if (tk < 0.5) { p.set(x, y + 1, tone('flame', 2)); if (k % 3 === 0) { p.set(x - 1, y, c); p.set(x + 1, y, c); p.set(x, y - 1, c); } }
    }
    if (i < 3) softEllipse(p, 8, 26, 6 - i * 1.5, 2, tone('flame', 3), 255, 0.3);
    return p;
  } },
  { set: 'fx_heal', anim: 'rise', n: 6, fps: 10, loop: false, ax: 8, ay: 21, paint: (i, n) => {
    const t = i / (n - 1), p = cv(17, 23), r = rng(21);
    for (let k = 0; k < 5; k++) {
      const x = 2 + Math.round(r() * 12), y0 = 20 - r() * 6, tk = t - k * 0.08; if (tk < 0 || tk > 0.95) continue;
      const y = Math.round(y0 - tk * 14), c = tone('grass', tk > 0.7 ? 3 : 4);
      p.set(x, y, tone('salt', 4)); if (tk < 0.75) { p.set(x - 1, y, c); p.set(x + 1, y, c); p.set(x, y - 1, c); p.set(x, y + 1, c); }
    }
    return p;
  } },
  { set: 'fx_stun', anim: 'stars', n: 4, fps: 8, loop: true, ax: 9, ay: 5, paint: (i, n) => {
    const p = cv(19, 11);
    p.ring(9, 5, 7, 2.5, tone('brass', 2), 255, (x, y) => dith(x, y, 0.45));
    for (let k = 0; k < 3; k++) { const a = (i / n + k) / 3 * TAU, x = Math.round(9 + Math.cos(a) * 7), y = Math.round(5 + Math.sin(a) * 2.5); if (Math.sin(a) > -0.2) star(p, x, y, 2, tone('brass', 4), tone('salt', 4), 0); else p.set(x, y, tone('brass', 3)); }
    return p;
  } },
  { set: 'fx_zzz', anim: 'float', n: 4, fps: 3, loop: true, ax: 2, ay: 15, paint: i => {
    const p = cv(15, 17), z = (x: number, y: number, s: number, c: number) => { p.hline(x, x + s, y, c); p.line(x + s, y, x, y + s, c); p.hline(x, x + s, y + s, c); };
    const b = i % 2;
    if (i >= 0) z(1, 11 - b, 3, tone('salt', 4));
    if (i >= 1) z(6, 6 - b, 3, tone('salt', 3));
    if (i >= 2) z(10, 1 + b, 2, tone('salt', 3));
    return p.outline(INK);
  } },
  { set: 'fx_bolt', anim: 'fly', n: 4, fps: 14, loop: true, ax: 13, ay: 4, paint: i => {
    const p = cv(18, 9), w = [0, 1, 0, -1][i];
    for (let x = 0; x < 12; x++) { const t = x / 12, hw = t * 2.2, y = 4 + Math.round(Math.sin(x * 0.9 + i * 1.6) * (1 - t) * 1.4); for (let d = -Math.round(hw); d <= Math.round(hw); d++) if (t > 0.35 || dith(x + i, y + d, 0.35 + t)) p.set(x, y + d, tone('flame', t < 0.4 ? 1 : t < 0.75 ? 2 : 3)); }
    p.disc(13, 4, 3 + (w ? 0.4 : 0), tone('flame', 3)); p.disc(13.5, 4, 1.8, tone('flame', 4)); p.set(14, 4 + w, tone('salt', 4));
    return p;
  } },
  { set: 'fx_shock', anim: 'arc', n: 4, fps: 16, loop: false, ax: 10, ay: 10, paint: i => {
    const p = cv(21, 21), r = rng(31 + i * 7);
    for (let k = 0; k < 3; k++) {
      let a = r() * TAU, x = 10, y = 10;
      for (let s = 0; s < 3 + (i < 3 ? 1 : 0); s++) { a += (r() - 0.5) * 2.2; const nx = x + Math.cos(a) * 3.2, ny = y + Math.sin(a) * 3.2; p.line(x, y, nx, ny, tone(i === 3 ? 'water' : 'salt', i === 3 ? 3 : 4)); x = nx; y = ny; }
      p.set(x, y, tone('salt', 4));
    }
    if (i < 2) p.disc(10, 10, 1.6 - i * 0.6, tone('salt', 4));
    return p.outline(tone('water', i < 3 ? 2 : 1));
  } },
  { set: 'fx_frost', anim: 'shard', n: 4, fps: 10, loop: false, ax: 9, ay: 15, paint: i => {
    const p = cv(19, 18), k = [0.45, 0.8, 1, 1][i];
    const spike = (bx: number, tx: number, h: number, w: number) => { for (let r = 0; r < h * k; r++) { const t = r / (h * k), hw = w * (1 - t), c = bx + (tx - bx) * t; p.hline(Math.round(c - hw), Math.round(c + hw), 15 - r, tone('salt', 3)); p.set(Math.round(c - hw), 15 - r, tone('salt', 4)); p.set(Math.round(c + hw), 15 - r, tone('salt', 2)); } };
    spike(5, 2, 9, 1.6); spike(13, 16, 10, 1.6); spike(9, 9, 15, 2.4);
    p.outline(tone('salt', 0));
    return i === 3 ? fade(p, 0.55) : p;
  } },
  { set: 'fx_ward', anim: 'dome', n: 6, fps: 8, loop: true, ax: 20, ay: 21, paint: (i, n) => {
    const p = cv(41, 29), ph = i / n;
    for (let y = 0; y < 29; y++) for (let x = 0; x < 41; x++) {
      const u = (x - 20) / 20, top = 21 - Math.sqrt(Math.max(0, 1 - u * u)) * 20, bot = 21 + Math.sqrt(Math.max(0, 1 - u * u)) * 7;
      if (Math.abs(u) > 1 || y < top || y > bot) continue;
      const edge = Math.min(y - top, 3) / 3, rim = y - top < 1.2 || bot - y < 1 ? 1 : 0;
      const band = ((y + x * 0.5) / 29 + ph) % 1, sh = band < 0.14 ? 0.35 : 0;
      if (rim) p.set(x, y, tone('flame', 4)); else if (dith(x + i, y, 0.16 + (1 - edge) * 0.4 + sh)) p.set(x, y, tone('brass', y < 21 ? 4 : 3));
    }
    return p;
  } },
];

// ---------- particle sprites: fx/<kind> (ParticleKind in src/core/types.ts) ----------
const PARTICLES: Record<string, [string, string]> = {
  spark: ['flame', '.5.\n545\n.5.'], blood: ['blood', '.4.\n443\n.3.'], dust: ['sand', '.44.\n4543\n.33.'], ember: ['flame', '45\n34'],
  smoke: ['stone', '.44.\n4543\n4433\n.33.'], leaf: ['grass', '..45\n.443\n343.\n2...'], splash: ['salt water', '.5.\n4d4\n.d.'],
  wax: ['gloam salt', '.e.\n5e5\n455\n.4.'], gloam: ['gloam', '.44.\n4543\n3443\n.33.'], light: ['flame', '..5..\n.555.\n55555\n.555.\n..5..'],
  shard: ['salt', '.5\n54\n43\n3.'], heart: ['blood', '.5.4.\n54444\n.444.\n..3..'], note: ['salt', '.55\n.5.\n.5.\n55.\n55.'],
  star: ['brass', '..5..\n.555.\n55555\n.545.\n.4.4.'], feather: ['bone', '...5\n..54\n.54.\n34..\n3...'], bubble: ['salt', '.44.\n4*.4\n4..3\n.33.'],
};

// ---------- static frames ----------
function arrow(d: number): Px {
  const p = cv(17, 17), a = d * Math.PI / 4, wx = Math.cos(a), wy = Math.sin(a);
  let sx = wx - wy, sy = (wx + wy) / 2; const l = Math.hypot(sx, sy); sx /= l; sy /= l;
  const L = d % 2 ? 6 : 6.5, tx = 8 + sx * L, ty = 8 + sy * L, bx = 8 - sx * L, by = 8 - sy * L;
  p.line(bx, by, tx, ty, tone('wood', 4));
  p.set(Math.round(bx), Math.round(by), tone('bone', 4)); p.set(Math.round(bx + sx), Math.round(by + sy), tone('bone', 4));
  p.set(Math.round(bx - sy * 1.2 + sx), Math.round(by + sx * 1.2 + sy), tone('bone', 3)); p.set(Math.round(bx + sy * 1.2 + sx), Math.round(by - sx * 1.2 + sy), tone('bone', 3));
  p.set(Math.round(tx), Math.round(ty), tone('metal', 4)); p.set(Math.round(tx - sx), Math.round(ty - sy), tone('metal', 4));
  p.set(Math.round(tx - sx * 1.6 - sy), Math.round(ty - sy * 1.6 + sx), tone('metal', 3)); p.set(Math.round(tx - sx * 1.6 + sy), Math.round(ty - sy * 1.6 - sx), tone('metal', 3));
  return p.outline(INK);
}
const A = (art: string, ramps: string, outline: number | null = INK): Px => {
  const rows = art.split('\n').filter(r => r.trim()).map(r => r.trim());
  const w = Math.max(...rows.map(r => r.length)) + 2, p = cv(w, rows.length + 2);
  p.blit(ascii(rows.join('\n'), ramps), 1, 1);
  return outline === null ? p : p.outline(outline);
};
const PICK = A(`
  .cdddc...
  dd..3.dd.
  d...3...d
  ....3....
  ....3....
  ....2....
  ....2....
  ....2....
  ....1....`, 'wood metal');
const EMOTES: Record<string, [string, string]> = {
  heart: ['blood', '.44.44.\n4544444\n4444443\n.44443.\n..443..\n...3...'],
  alert: ['flame', '.55.\n.55.\n.54.\n.44.\n.44.\n....\n.44.\n.43.'],
  question: ['salt', '.555.\n55.55\n...54\n..54.\n..44.\n.....\n..44.\n..43.'],
  anger: ['blood', '44...44\n4.....4\n..5.5..\n.......\n..5.5..\n4.....4\n44...44'],
  note: ['water salt', '..eeee\n..e..e\n..e..e\n..e..e\n.ee.ee\n4ee4ee\n.4..4.'],
  sweat: ['water salt', '..e..\n..e..\n.e5e.\n.e55e\ne*554\ne5554\n.444.'],
  skull: ['bone', '.5555.\n555555\n5#55#5\n5#55#5\n.5445.\n.4#4#.\n.4444.'],
  sleep: ['salt', '5555...\n..5....\n.5..444\n5555..4\n.....4.\n....444'],
};
const STATIC: [string, () => Px, ('c' | 'b' | [number, number])?][] = [
  ['proj/spit', () => { const p = cv(9, 9); p.disc(4, 4, 2.6, tone('marsh', 3)); p.disc(3.5, 3.5, 1.2, tone('marsh', 4)); p.set(3, 3, tone('salt', 4)); p.set(7, 6, tone('marsh', 3)); return p.outline(INK); }],
  ['proj/oilpot', () => A('..+..\n..2..\n.444.\n44543\n44443\n43433\n.333.', 'rust')],
  ['proj/bell', () => A('..5..\n.455.\n.4553\n44553\n44543\n44443\n..e..', 'brass metal')],
  ['pickup/wax_s', () => A('.e.\n5*5\n.4.', 'gloam salt', tone('gloam', 1))],
  ['pickup/wax_m', () => A('..e..\n.5*e.\n55ee5\n45554\n.444.', 'gloam salt', tone('gloam', 1)), 'b'],
  ['pickup/wax_l', () => A('...e...\n..5*e..\n.5**ee.\n55eee55\n5555554\n4555544\n.44443.', 'gloam salt', tone('gloam', 1)), 'b'],
  ['pickup/bag', () => A('..3443..\n...bb...\n..3443..\n.344443.\n34454432\n34444432\n33444322\n.332222.', 'dirt wood'), 'b'],
  ['pickup/bag_rare', () => A('..3443..\n...ee...\n..3443..\n.34e443.\n344e4432\n34444432\n33444322\n.332222.', 'heather brass'), 'b'],
  ['pickup/heart', () => A('.44.44.\n4*44444\n4444443\n.44443.\n..443..\n...3...', 'blood'), 'b'],
  ['track/paw', () => A('.1.1.\n1...1\n.111.\n.111.', 'dirt', null)],
  ['track/hoof', () => A('11.11\n11.11\n1...1', 'dirt', null)],
  ['track/boot', () => A('.11..\n111..\n.111.\n.....\n..11.', 'dirt', null)],
  ['mark/footprint_glow', () => { const p = cv(11, 7); softEllipse(p, 5, 3, 5, 3, tone('gloam', 3), 255, 0.2); p.blit(ascii('55.55\n55.55\n5...5', 'salt'), 3, 2); return p; }],
  ['shadow/blob_s', () => softEllipse(cv(13, 7), 6.5, 3.5, 6, 3, INK, 255, 0.5, 0.9)],
  ['shadow/blob_m', () => softEllipse(cv(21, 11), 10.5, 5.5, 10, 5, INK, 255, 0.55, 0.9)],
  ['shadow/blob_l', () => softEllipse(cv(35, 19), 17.5, 9.5, 17, 9, INK, 255, 0.6, 0.9)],
  ['marker/ring', () => { const p = cv(29, 15); p.ring(14, 7, 13, 6.5, tone('accent', 4)); p.ring(14, 7, 12, 5.5, tone('accent', 2), 255, (x, y) => dith(x, y, 0.5)); return p; }],
  ['marker/arrow', () => A('5555555\n.55555.\n..555..\n...5...', 'accent'), 'b'],
  ['light/cookie', () => { const p = cv(64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const d = Math.hypot(x - 31.5, y - 31.5) / 32; if (d < 1 && dith(x, y, Math.pow(1 - d, 1.4) * 1.25)) p.set(x, y, 0xffffff); } return p; }],
];

function build(): Frame[] {
  const out: Frame[] = [];
  for (const s of SETS) for (let i = 0; i < s.n; i++) {
    const p = s.paint(i, s.n);
    if (p.count() === 0) p.set(s.ax, s.ay, tone('stone', 2), 1);
    out.push(p.frame(`${s.set}/${s.anim}/0/${i}`, s.ax, s.ay));
  }
  for (const [kind, [ramps, art]] of Object.entries(PARTICLES)) { const p = ascii(art, ramps); out.push(p.frame(`fx/${kind}`, p.w >> 1, p.h >> 1)); }
  for (let d = 0; d < 8; d++) out.push(arrow(d).frame(`proj/arrow/${d}`, 8, 8));
  let pk = PICK; for (let k = 0; k < 4; k++) { out.push(pk.frame(`proj/pick/${k}`, pk.w >> 1, pk.h >> 1)); pk = pk.rot90(); }
  for (const [id, [ramps, art]] of Object.entries(EMOTES)) { const p = A(art, ramps); out.push(p.frame(`emote/${id}`, p.w >> 1, p.h - 1)); }
  for (const [name, mk, anchor] of STATIC) { const p = mk(); out.push(p.frame(name, p.w >> 1, anchor === 'b' ? p.h - 1 : p.h >> 1)); }
  // aliases other modules look up
  const by = new Map(out.map(f => [f.name, f]));
  const alias = (name: string, from: string) => { const f = by.get(from); if (f && !by.has(name)) out.push({ ...f, name, data: f.data.slice() }); };
  alias('pickup/wax', 'pickup/wax_m'); alias('fx/fog/0/0', 'fx_gloam/wisp/0/0');
  return out;
}

export const FX_SETS: string[] = [...new Set(SETS.map(s => s.set))];
export const source: BakeSource = {
  name: 'fx',
  frames: build,
  anims: () => {
    const out: Record<string, Record<string, AnimMeta>> = {};
    for (const s of SETS) (out[s.set] ??= {})[s.anim] = { frames: s.n, fps: s.fps, loop: s.loop, dirs: 1 };
    return out;
  },
};
