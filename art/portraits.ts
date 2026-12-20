// Dialogue portraits: `portrait/<id>`, 48x48 head-and-shoulders busts painted procedurally (not from the part models:
// a face needs hand-placed pixels at this size). Shared rules: key light from the upper left, warm lantern rim on the
// right-hand silhouette, 1px INK outline, palette ramps only, one signature prop / colour per character.
import type { Frame } from '../tools/bake/api';
import { Px, tone, dith, INK, type RampName, type Rgb } from './px/px';

export const PORTRAIT = 48;
type C2 = [RampName, number];
type G = { hx: number; hy: number; ey: number; my: number; rx: number; ry: number; by: number };
interface Sp {
  id: string;
  skin?: number; skinRamp?: RampName; age?: 0 | 1 | 2; jaw?: number; rx?: number; ry?: number; hy?: number;
  hair?: C2; style?: 'bun' | 'short' | 'long' | 'wild' | 'mop' | 'bald';
  hat?: 'top' | 'slouch' | 'straw' | 'mitre'; hatC?: C2; band?: C2;
  body: C2; bw?: number; collar?: C2; wrap?: boolean;
  brow?: -1 | 0 | 1; thick?: boolean; browC?: C2;
  eye?: 'normal' | 'wide' | 'narrow' | 'glow'; iris?: Rgb;
  mouth?: 'flat' | 'smile' | 'frown' | 'grin' | 'open'; lip?: Rgb;
  beard?: C2; beardStyle?: 'full' | 'stubble' | 'moustache'; beardLen?: number;
  freckles?: boolean; blush?: boolean; bigNose?: boolean;
  back?: (p: Px, g: G) => void; extra?: (p: Px, g: G) => void;
}

const cl = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const sh = (c: C2, d = 0): Rgb => tone(c[0], cl(Math.round(c[1] + d), 0, 4));
/** key light from the upper left on a rounded form: +1 lit .. -2 deep shade */
function lum(x: number, y: number, cx: number, cy: number, rx: number, ry: number): number {
  const l = -0.75 * ((x + 0.5 - cx) / rx) - 0.45 * ((y + 0.5 - cy) / ry);
  return l > 0.5 ? 1 : l > -0.3 ? 0 : l > -0.85 ? -1 : -2;
}
function blob(p: Px, cx: number, cy: number, rx: number, ry: number, c: C2, keep?: (x: number, y: number) => boolean): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
    if (u * u + v * v <= 1 && (!keep || keep(x, y))) p.set(x, y, sh(c, lum(x, y, cx, cy, rx, ry)));
  }
}
/** warm lantern rim on right-facing silhouette edges, then the ink outline */
function finish(p: Px, id: string, fromX = 22): Frame {
  const rim: number[] = [];
  for (let y = 1; y < PORTRAIT - 1; y++) for (let x = fromX; x < PORTRAIT - 1; x++) {
    if (!p.has(x, y)) continue;
    if (!p.has(x + 1, y)) rim.push(x, y, 3);
    else if (!p.has(x, y - 1) && x > fromX + 6 && (x & 1)) rim.push(x, y, 2);
  }
  for (let i = 0; i < rim.length; i += 3) p.set(rim[i], rim[i + 1], tone('flame', rim[i + 2]));
  p.outline(INK);
  return p.frame(`portrait/${id}`, PORTRAIT / 2, PORTRAIT / 2, { noTrim: true });
}

function bust(s: Sp): Frame {
  const p = new Px(PORTRAIT, PORTRAIT);
  const hx = 24, hy = s.hy ?? 22, rx = s.rx ?? 9, ry = s.ry ?? 10.5, jaw = s.jaw ?? 0.3, age = s.age ?? 1;
  const skin: C2 = [s.skinRamp ?? 'skin', 3 + (s.skin ?? 0)];
  const hair: C2 = s.hair ?? ['wood', 1], style = s.style ?? 'short';
  const wide = s.eye === 'wide', ey = hy, my = hy + (age === 0 ? 6 : 7), by = Math.floor(hy + ry + 3);
  const g: G = { hx, hy, ey, my, rx, ry, by };
  const inHead = (x: number, y: number, grow = 0): boolean => {
    const v = (y + 0.5 - hy) / (ry + grow);
    if (v < -1 || v > 1) return false;
    let w = (rx + grow) * Math.sqrt(1 - v * v), cx = hx;
    if (v > 0.2) { const k = (v - 0.2) / 0.8; w *= 1 - jaw * k * k; cx += 1.2 * k; }
    return Math.abs(x + 0.5 - cx) <= w;
  };
  const brimY = Math.round(hy - ry * 0.62);

  // ----- behind the figure -----
  s.back?.(p, g);
  if (style === 'long') for (let y = hy - 2; y <= by + 6; y++) for (let x = hx - rx - 2; x <= hx + rx + 1; x++) p.set(x, y, sh(hair, x < hx - rx + 1 ? 0 : -1));

  // ----- shoulders, neck, collar -----
  const bw = s.bw ?? 17;
  for (let y = by; y < PORTRAIT; y++) {
    const k = y - by, hw = Math.min(bw, 5.5 + k * 2.6 + (k > 2 ? (k - 2) * 1.4 : 0));
    for (let x = Math.round(hx - hw); x < Math.round(hx + hw); x++) p.set(x, y, sh(s.body, x < hx - hw * 0.45 ? 1 : x > hx + hw * 0.3 ? -1 : 0));
  }
  for (let y = Math.floor(hy + ry - 4); y <= by + 3; y++) for (let x = hx - 3; x <= hx + 3; x++) p.set(x, y, sh(skin, x === hx - 3 ? -1 : y <= hy + ry + 2 ? -2 : -1));
  if (s.collar) for (let y = by - (s.wrap ? 2 : 1); y <= by + 3; y++) {
    const hw = 6 + (y - by + 1) * 1.1;
    for (let x = Math.round(hx - hw); x <= Math.round(hx + hw); x++) {
      if (!s.wrap && Math.abs(x + 0.5 - hx - 0.5) < (by + 3 - y) * 0.9) continue;
      p.set(x, y, sh(s.collar, x < hx - 3 ? 1 : x > hx + 4 ? -1 : y === by + 3 ? -1 : 0));
    }
  }

  // ----- head -----
  for (let y = 0; y < PORTRAIT; y++) for (let x = 0; x < PORTRAIT; x++) if (inHead(x, y)) p.set(x, y, sh(skin, lum(x + 3, y + 3, hx, hy, rx, ry)));
  const ex = Math.round(hx - rx) - 1;
  for (let d = 0; d < 3; d++) p.set(ex, hy + d, sh(skin, d === 1 ? -1 : 0));
  p.set(ex - 1, hy, sh(skin, 0)); p.set(ex - 1, hy + 1, sh(skin, 0));
  if (s.hat && s.hat !== 'mitre') for (let y = brimY + 1; y <= brimY + (s.hat === 'straw' ? 3 : 2); y++) for (let x = 0; x < PORTRAIT; x++) if (inHead(x, y)) p.set(x, y, sh(skin, lum(x, y, hx, hy, rx, ry) - 1));

  // eyes + brows
  const dark = sh(skin, -3), white = tone('bone', 4), iris = s.iris ?? INK;
  for (const x0 of [hx - 4, hx + 2]) {
    if (s.eye === 'narrow') { p.hline(x0, x0 + 2, ey - 1, dark); p.set(x0, ey, sh(skin, -1)); p.set(x0 + 1, ey, INK); p.set(x0 + 2, ey, sh(skin, -1)); }
    else if (s.eye === 'glow') { p.rect(x0 - 1, ey - 2, 5, 4, dark); p.rect(x0, ey - 1, 3, 2, iris); p.set(x0 + 1, ey - 1, tone('salt', 4)); }
    else if (wide) { p.hline(x0, x0 + 2, ey - 2, dark); p.rect(x0, ey - 1, 3, 2, white); p.set(x0 + 1, ey - 1, iris); p.set(x0 + 1, ey, iris); p.set(x0 + 2, ey, INK); }
    else { p.hline(x0, x0 + 2, ey - 1, dark); p.set(x0, ey, white); p.set(x0 + 1, ey, iris); p.set(x0 + 2, ey, white); }
    if (age === 2) p.hline(x0, x0 + 2, ey + 1, sh(skin, -1));
    if (s.eye === 'glow') continue;
    const left = x0 < hx, bc = s.browC ? sh(s.browC) : sh(hair, hair[1] >= 3 ? -1 : -3), b0 = ey - 3 - (wide ? 1 : 0), tilt = s.brow ?? 0;
    for (let i = -1; i <= 2; i++) {
      const x = x0 + (left ? i : i + 1), inner = left ? i >= 1 : i <= 0, outer = left ? i === -1 : i === 2;
      const y = b0 + (tilt === 1 && inner ? 1 : 0) + (tilt === -1 && outer ? 1 : 0);
      p.set(x, y, bc); if (s.thick && !outer) p.set(x, y - 1, bc);
    }
  }
  // nose
  p.set(hx, ey + 1, sh(skin, -1)); p.set(hx, ey + 2, sh(skin, -1)); p.set(hx + 1, ey + 3, sh(skin, -1));
  p.set(hx - 1, ey + 2, sh(skin, 1)); p.set(hx - 1, ey + 3, sh(skin, 1)); p.set(hx - 1, ey + 4, sh(skin, -2)); p.set(hx, ey + 4, sh(skin, -2));
  if (s.bigNose) { p.set(hx + 1, ey + 2, sh(skin, -1)); p.set(hx + 1, ey + 4, sh(skin, -2)); p.set(hx, ey + 3, sh(skin, 1)); }
  if (age === 2) {
    p.set(hx - 4, ey + 4, sh(skin, -1)); p.set(hx - 5, ey + 5, sh(skin, -1)); p.set(hx + 3, ey + 4, sh(skin, -2)); p.set(hx + 4, ey + 5, sh(skin, -2));
    for (let x = hx - 3; x <= hx + 2; x += 2) p.set(x, ey - 6, sh(skin, -1));
  }
  if (s.blush) { p.hline(hx - 6, hx - 5, ey + 3, tone('blood', 4)); p.hline(hx + 4, hx + 5, ey + 3, tone('blood', 3)); }
  if (s.freckles) for (const [dx, dy] of [[-5, 3], [-3, 2], [3, 3], [5, 2], [-4, 4]]) p.set(hx + dx, ey + dy, sh(skin, -1));

  // beard (under the mouth)
  if (s.beard) {
    const bs = s.beardStyle ?? 'full', len = s.beardLen ?? 4;
    if (bs === 'moustache') { p.hline(hx - 3, hx + 3, my - 1, sh(s.beard)); p.set(hx - 4, my, sh(s.beard, -1)); p.set(hx + 4, my, sh(s.beard, -1)); p.hline(hx - 3, hx - 1, my - 2, sh(s.beard, 1)); }
    else {
      for (let y = ey + 2; y < PORTRAIT; y++) for (let x = 0; x < PORTRAIT; x++) {
        const u = (x + 0.5 - hx - 0.8) / (rx - 1), v = (y + 0.5 - (hy + ry - 2)) / (len + 1);
        const on = inHead(x, y) ? y >= my - 1 || Math.abs(x + 0.5 - hx) >= rx - 2.5 : bs === 'full' && y > hy && u * u + v * v <= 1;
        if (!on) continue;
        if (bs === 'stubble') { if ((x + y) & 1) p.set(x, y, sh(s.beard, lum(x, y, hx, hy, rx, ry) - 1)); }
        else p.set(x, y, sh(s.beard, lum(x, y, hx, hy + 4, rx, ry) + ((x + y * 2) % 5 === 0 ? -1 : 0)));
      }
    }
  }
  // mouth
  const lip = s.lip ?? dark, mo = s.mouth ?? 'flat', full = !!s.beard && (s.beardStyle ?? 'full') === 'full';
  if (mo === 'grin') { p.hline(hx - 3, hx + 3, my, lip); p.hline(hx - 2, hx + 2, my, white); p.hline(hx - 2, hx + 2, my + 1, lip); p.set(hx - 4, my - 1, lip); p.set(hx + 4, my - 1, lip); }
  else if (mo === 'open') { p.rect(hx - 1, my - 1, 3, 3, tone('slate', 0)); p.hline(hx - 1, hx + 1, my - 1, lip); }
  else {
    p.hline(hx - 2, hx + 2, my, lip);
    if (mo === 'smile') { p.set(hx - 3, my - 1, lip); p.set(hx + 3, my - 1, lip); }
    if (mo === 'frown') { p.set(hx - 3, my + 1, lip); p.set(hx + 3, my + 1, lip); }
    if (!full) p.hline(hx - 1, hx + 1, my + 2, sh(skin, -1));
  }

  // ----- hair -----
  if (style !== 'bald') {
    const frontK = style === 'mop' ? 0.5 : age === 2 ? 0.66 : 0.56, side = style === 'short' ? 1 : style === 'bun' ? 2 : style === 'mop' ? 3 : style === 'wild' ? 4 : 99;
    for (let y = 0; y < PORTRAIT; y++) for (let x = 0; x < PORTRAIT; x++) {
      if (!inHead(x + 0.8, y + 1, 1.6)) continue;
      let lim = hy - ry * frontK + (style === 'mop' ? (x % 3 === 0 ? 2 : x % 3 === 1 ? 1 : 0) : style === 'wild' ? (x & 1) : x < hx - 2 ? 1 : 0);
      if (x < hx - rx + (style === 'long' ? 4 : 3)) lim = hy + side; else if (x > hx + rx - 2) lim = Math.max(lim, hy - 2);
      if (y + 0.5 < lim) p.set(x, y, sh(hair, lum(x, y, hx, hy - 3, rx + 2, ry + 1)));
    }
    if (style === 'bun') blob(p, hx - 4, hy - ry - 2.5, 3.8, 3.6, hair);
    if (style === 'wild') for (let i = 0; i < 7; i++) { const a = Math.PI * (1.0 + i * 0.14); blob(p, hx + Math.cos(a) * (rx + 1.2), hy - 1 + Math.sin(a) * (ry + 1.2), 2.8, 2.8, hair); }
    if (style === 'long') for (let y = hy + 1; y <= by + 4; y++) for (let x = hx - rx - 2; x <= hx - rx; x++) p.set(x, y, sh(hair, x === hx - rx - 2 ? 1 : 0));
  }

  // ----- hats -----
  const hc: C2 = s.hatC ?? ['slate', 1], band: C2 = s.band ?? ['brass', 3];
  const hd = (x: number): number => (x < hx - 3 ? 1 : x > hx + 4 ? -1 : 0);
  if (s.hat === 'top') {
    for (let y = brimY - 12; y <= brimY - 2; y++) for (let x = hx - 7; x <= hx + 7; x++) p.set(x, y, y >= brimY - 4 ? sh(band, hd(x)) : sh(hc, hd(x)));
    for (let y = brimY - 1; y <= brimY; y++) for (let x = hx - 12; x <= hx + 12; x++) p.set(x, y, sh(hc, y === brimY ? -1 : hd(x) + 1));
  } else if (s.hat === 'slouch') {
    blob(p, hx - 0.5, brimY - 1, 8.5, 6.5, hc, (_x, y) => y < brimY - 1);
    p.hline(hx - 5, hx + 4, brimY - 2, sh(band));
    for (let y = brimY - 1; y <= brimY; y++) for (let x = hx - 13; x <= hx + 12; x++) p.set(x, y + (x > hx + 7 ? 1 : x < hx - 10 ? 1 : 0), sh(hc, y === brimY ? -1 : hd(x) + 1));
  } else if (s.hat === 'straw') {
    blob(p, hx, brimY - 2, 7.5, 6.5, hc, (_x, y) => y < brimY - 1);
    for (let y = brimY - 4; y <= brimY + 3; y++) for (let x = 0; x < PORTRAIT; x++) {
      const u = (x + 0.5 - hx) / 18.5, v = (y + 0.5 - (brimY - 0.5)) / 3.2;
      if (u * u + v * v <= 1 && !(y < brimY - 1 && Math.abs(x - hx) < 7)) p.set(x, y, sh(hc, (v > 0.3 ? -1 : 0) + (x < hx - 6 ? 1 : x > hx + 8 ? -1 : 0) + (dith(x, y, 0.25) ? -1 : 0)));
    }
    p.hline(hx - 7, hx + 6, brimY - 3, sh(band)); p.hline(hx - 7, hx + 6, brimY - 2, sh(band, -1));
  } else if (s.hat === 'mitre') {
    const apex = brimY - 14;
    for (let y = apex; y <= brimY; y++) {
      const hw = Math.min(7.5, 0.8 + (y - apex) * 0.75) * (y > brimY - 4 ? 1 : 1);
      for (let x = Math.round(hx - hw); x <= Math.round(hx + hw - 1); x++) p.set(x, y, y >= brimY - 1 ? sh(band, hd(x)) : sh(hc, hd(x)));
    }
    for (let y = apex + 2; y < brimY - 1; y++) p.set(hx, y, sh(band, -1));
    p.hline(hx - 2, hx + 2, brimY - 7, sh(band, -1));
  }

  s.extra?.(p, g);
  return finish(p, s.id);
}

// ---------- signature props ----------
function lantern(p: Px, x: number, y: number, on: boolean): void {
  p.rect(x + 1, y - 2, 3, 1, tone('brass', 2)); p.set(x + 2, y - 3, tone('brass', 3));
  p.rect(x, y - 1, 5, 1, tone('brass', 3)); p.rect(x, y, 5, 6, on ? tone('flame', 2) : tone('slate', 1)); p.rect(x, y + 6, 5, 1, tone('brass', 2));
  p.rect(x, y, 1, 6, tone('brass', 3)); p.rect(x + 4, y, 1, 6, tone('brass', 1));
  if (on) { p.rect(x + 1, y + 1, 3, 4, tone('flame', 3)); p.rect(x + 2, y + 2, 1, 3, tone('flame', 4)); } else { p.set(x + 2, y + 4, tone('flame', 1)); p.set(x + 1, y + 1, tone('slate', 3)); }
}
function shaft(p: Px, x: number, y0: number, y1: number): void { for (let y = y0; y <= y1; y++) { p.set(x, y, tone('wood', 3)); p.set(x + 1, y, tone('wood', 1)); } }

const SPECS: Sp[] = [
  { id: 'sabine', age: 2, hair: ['stone', 3], style: 'bun', body: ['heather', 2], collar: ['bone', 3], mouth: 'smile', lip: tone('blood', 1), blush: true, iris: tone('wood', 1),
    extra: (p, g) => { p.line(g.hx - 9, g.hy - g.ry - 5, g.hx + 1, g.hy - g.ry - 1, tone('wood', 3)); p.set(g.hx + 2, g.hy - g.ry - 1, tone('brass', 4)); p.set(g.hx, g.by + 3, tone('brass', 4)); p.set(g.hx + 1, g.by + 3, tone('brass', 2)); } },
  { id: 'odile', skin: 0, hair: ['slate', 1], style: 'long', body: ['water', 1], collar: ['brass', 3], brow: -1, iris: tone('water', 3), lip: tone('blood', 2), jaw: 0.36,
    extra: p => { lantern(p, 37, 33, false); p.line(39, 30, 39, 27, tone('wood', 2)); } },
  { id: 'brannoch', rx: 9.5, bw: 19, skin: 0, hair: ['wood', 1], style: 'short', beard: ['wood', 1], beardLen: 5, brow: 1, thick: true, eye: 'narrow', mouth: 'frown', bigNose: true, body: ['rust', 1], collar: ['bone', 2], wrap: true,
    extra: (p, g) => { for (let i = 0; i < 7; i++) if (i < 2 || i > 4) p.set(g.hx - 7 + i, g.ey - 5 + i, tone('blood', 3)); for (let x = g.hx - 9; x <= g.hx + 10; x += 2) p.set(x, g.by + 3 + (x & 2 ? 1 : 0), tone('bone', 1)); } },
  { id: 'wren', hair: ['rust', 2], style: 'wild', body: ['forest', 2], collar: ['grass', 3], freckles: true, mouth: 'smile', iris: tone('forest', 3), lip: tone('blood', 2), jaw: 0.36,
    back: (p, g) => { p.line(g.hx - 8, g.hy - 8, g.hx - 14, g.hy - 19, tone('salt', 4)); p.line(g.hx - 7, g.hy - 8, g.hx - 13, g.hy - 19, tone('salt', 2)); p.line(g.hx - 5, g.hy - 10, g.hx - 8, g.hy - 20, tone('blood', 3)); p.line(g.hx - 4, g.hy - 10, g.hx - 7, g.hy - 20, tone('blood', 2)); },
    extra: (p, g) => { p.rect(g.hx - 12, g.by + 4, 3, 2, tone('bone', 4)); p.set(g.hx - 13, g.by + 3, tone('gloam', 4)); p.set(g.hx - 9, g.by + 3, tone('gloam', 4)); p.set(g.hx - 13, g.by + 4, tone('gloam', 3)); p.set(g.hx - 9, g.by + 4, tone('gloam', 3)); } },
  { id: 'marta', rx: 9.5, jaw: 0.18, bw: 18, hair: ['rust', 2], style: 'bun', body: ['stone', 1], thick: true, mouth: 'grin', bigNose: true, iris: tone('wood', 1),
    extra: (p, g) => {
      const y = g.hy - 7;
      p.hline(g.hx - 9, g.hx + 8, y, tone('wood', 1));
      for (const x of [g.hx - 5, g.hx + 2]) { p.rect(x, y - 1, 4, 3, tone('brass', 3)); p.rect(x + 1, y, 2, 1, tone('salt', 3)); p.set(x + 1, y - 1, tone('brass', 4)); p.set(x + 3, y + 1, tone('brass', 1)); }
      for (let yy = g.by + 2; yy < PORTRAIT; yy++) for (let x = g.hx - 6; x <= g.hx + 6; x++) p.set(x, yy, tone('wood', yy === g.by + 2 ? 4 : x < g.hx - 2 ? 3 : 2));
      p.set(g.hx + 5, g.ey + 3, tone('slate', 1)); p.set(g.hx + 4, g.ey + 4, tone('slate', 1)); p.set(g.hx + 5, g.ey + 4, tone('slate', 2));
    } },
  { id: 'finch', hy: 25, rx: 8, ry: 10, jaw: 0.42, skin: 0, hair: ['stone', 2], style: 'short', hat: 'top', hatC: ['slate', 1], body: ['heather', 2], collar: ['bone', 3], brow: -1, mouth: 'flat', bw: 15,
    beard: ['stone', 2], beardStyle: 'moustache',
    extra: (p, g) => {
      for (const x of [g.hx - 5, g.hx + 1]) { p.hline(x, x + 4, g.ey - 2, tone('brass', 4)); p.hline(x, x + 4, g.ey + 2, tone('brass', 2)); p.set(x, g.ey - 1, tone('brass', 3)); p.set(x, g.ey, tone('brass', 3)); p.set(x, g.ey + 1, tone('brass', 3)); p.set(x + 4, g.ey - 1, tone('brass', 2)); p.set(x + 4, g.ey, tone('brass', 2)); p.set(x + 4, g.ey + 1, tone('brass', 2)); }
      p.set(g.hx, g.ey - 1, tone('brass', 3)); p.hline(g.hx - 8, g.hx - 6, g.ey - 1, tone('brass', 2));
      p.rect(g.hx - 1, g.by + 3, 3, 4, tone('bone', 4)); p.set(g.hx, g.by + 4, tone('heather', 3));
    } },
  { id: 'hob', rx: 10, ry: 10.5, jaw: 0.15, bw: 19, style: 'bald', hair: ['rust', 2], beard: ['rust', 2], beardLen: 8, brow: -1, thick: true, mouth: 'smile', bigNose: true, body: ['skin', 2], blush: true,
    extra: (p, g) => { for (let y = g.by + 5; y < PORTRAIT; y++) for (let x = g.hx - 8; x <= g.hx + 8; x++) if (!(Math.abs(x - g.hx) < 7 && y < g.by + 8)) p.set(x, y, tone('wood', x < g.hx - 3 ? 2 : 1)); p.line(g.hx - 8, g.by + 5, g.hx - 11, g.by, tone('wood', 2)); p.line(g.hx + 8, g.by + 5, g.hx + 11, g.by, tone('wood', 1)); } },
  { id: 'greaves', age: 2, skin: 0, hair: ['stone', 2], style: 'short', hat: 'slouch', hatC: ['slate', 1], band: ['dirt', 3], beard: ['stone', 2], beardStyle: 'stubble', brow: 1, thick: true, eye: 'narrow', mouth: 'frown', bigNose: true, body: ['slate', 2], collar: ['dirt', 3],
    back: (p, g) => { shaft(p, 7, 12, 47); p.rect(4, 2, 8, 10, tone('metal', 3)); p.rect(4, 2, 2, 10, tone('metal', 4)); p.rect(10, 2, 2, 10, tone('metal', 2)); p.rect(5, 1, 6, 1, tone('metal', 3)); p.hline(5, 10, 10, tone('dirt', 2)); p.set(6, 9, tone('dirt', 2)); void g; } },
  { id: 'maren', skin: 1, ry: 11, jaw: 0.4, hair: ['stone', 3], style: 'long', body: ['slate', 3], collar: ['brass', 3], iris: tone('gloam', 3), lip: tone('heather', 1), browC: ['stone', 1],
    extra: (p, g) => { for (const x0 of [g.hx - 4, g.hx + 2]) p.hline(x0, x0 + 2, g.ey + 1, tone('heather', 2)); lantern(p, g.hx - 2, g.by + 6, true); p.set(g.hx, g.by + 2, tone('brass', 2)); p.set(g.hx, g.by + 1, tone('brass', 2)); } },
  { id: 'tam', age: 0, hy: 25, rx: 10, ry: 9.5, jaw: 0.14, skin: 0, hair: ['sand', 3], style: 'mop', eye: 'wide', iris: tone('water', 2), mouth: 'grin', freckles: true, blush: true, body: ['water', 3], bw: 13, collar: ['blood', 3], wrap: true, browC: ['sand', 1],
    extra: (p, g) => { p.set(g.hx, g.my, tone('slate', 0)); p.rect(g.hx + 5, g.by + 3, 3, 6, tone('blood', 3)); p.rect(g.hx + 7, g.by + 3, 1, 6, tone('blood', 2)); } },
  { id: 'fenwick', rx: 8.5, jaw: 0.4, skin: -1, hair: ['dirt', 2], style: 'short', hat: 'straw', hatC: ['sand', 3], band: ['rust', 2], beard: ['dirt', 2], beardStyle: 'stubble', mouth: 'flat', bigNose: true, body: ['marsh', 2], collar: ['marsh', 3], bw: 15,
    extra: (p, g) => { p.line(g.hx + 2, g.my, g.hx + 9, g.my + 3, tone('sand', 4)); p.set(g.hx + 10, g.my + 3, tone('marsh', 4)); p.set(g.hx + 10, g.my + 2, tone('marsh', 3)); } },
  { id: 'villager', hair: ['wood', 2], style: 'bun', body: ['dirt', 3], collar: ['heather', 3], wrap: true, mouth: 'smile', lip: tone('blood', 1), iris: tone('wood', 1) },
  { id: 'choirmaster', skinRamp: 'salt', skin: -1, rx: 8, ry: 11.5, jaw: 0.5, style: 'bald', hat: 'mitre', hatC: ['bone', 3], body: ['marsh', 1], collar: ['salt', 2], eye: 'glow', iris: tone('salt', 4), mouth: 'open', bw: 18,
    extra: (p, g) => {
      p.line(g.hx + 2, g.hy - g.ry - 6, g.hx + 4, g.hy - g.ry - 2, INK); p.line(g.hx + 4, g.hy - g.ry - 2, g.hx + 3, g.hy - g.ry + 1, INK);
      p.set(g.hx - 4, g.ey + 4, tone('salt', 0)); p.set(g.hx - 4, g.ey + 5, tone('salt', 0)); p.set(g.hx + 4, g.ey + 4, tone('salt', 0)); p.set(g.hx + 4, g.ey + 5, tone('salt', 0));
      for (let y = 30; y < 38; y += 2) p.set(40, y, tone('brass', 2));
      p.rect(38, 38, 5, 5, tone('brass', 2)); p.rect(38, 38, 1, 5, tone('brass', 3)); p.rect(39, 39, 3, 3, tone('flame', 3)); p.set(40, 40, tone('flame', 4)); p.set(40, 36, tone('flame', 2)); p.set(41, 34, tone('flame', 1));
    } },
];

function pip(): Frame {
  const p = new Px(PORTRAIT, PORTRAIT);
  // wings behind, with the ember eyespots
  for (const s of [-1, 1]) {
    const cx = 24 + s * 13.5;
    blob(p, cx, 27, 8.5, 13, ['gloam', s < 0 ? 2 : 1]);
    p.ring(cx, 27, 8.5, 13, tone('gloam', s < 0 ? 3 : 2));
    p.disc(cx + s * 1.5, 23, 3, tone('flame', 2)); p.disc(cx + s * 1.5, 23, 1.8, tone('flame', 3)); p.set(cx + s * 1.5 - 0.5, 22, tone('flame', 4));
    p.disc(cx + s * 1, 34, 1.6, tone('heather', 3));
    // feathered antennae
    for (let i = 0; i <= 10; i++) {
      const x = 24 + s * (4 + i * 0.9 + (i * i) * 0.03), y = 15 - i * 1.15 + (i * i) * 0.03;
      p.set(x, y, tone('brass', 3)); if (i > 2 && i % 2 === 0) { p.set(x + s, y - 1, tone('brass', 4)); p.set(x - s, y + 1, tone('brass', 2)); }
    }
    p.disc(24 + s * 16.5, 5.5, 1.6, tone('brass', 4));
  }
  blob(p, 24, 44, 12, 8, ['bone', 2]);
  blob(p, 24, 25, 12.5, 11.5, ['bone', 3]);
  for (let x = 11; x <= 37; x++) { const h = 2 + ((x * 7) % 3); for (let y = 34; y < 34 + h + (Math.abs(x - 24) < 9 ? 2 : 0); y++) p.set(x, y, tone('bone', x < 20 ? 4 : x > 30 ? 2 : (x & 1) ? 4 : 3)); }
  for (const s of [-1, 1]) {
    const cx = 24.5 + s * 5.5;
    p.ellipse(cx, 25.5, 3.4, 4, tone('slate', 0)); p.ellipse(cx, 26, 2.4, 2.8, tone('gloam', 1));
    p.rect(cx - 2, 23, 2, 2, tone('salt', 4)); p.set(cx + 1, 28, tone('gloam', 4));
    p.hline(cx + s * 5 - 1, cx + s * 5, 30, tone('heather', 4));
  }
  p.set(23, 31, tone('bone', 1)); p.set(24, 32, tone('bone', 1)); p.set(25, 31, tone('bone', 1)); p.set(24, 30, tone('bone', 1));
  return finish(p, 'pip', 26);
}

export const PORTRAIT_IDS: string[] = ['pip', ...SPECS.map(s => s.id)];
export function portraitFrames(): Frame[] { return [pip(), ...SPECS.map(bust)]; }
