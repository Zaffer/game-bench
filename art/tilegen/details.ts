// Ground detail overlays (`detail/<kind>/<i>`): tiny hand-placed pixel clusters worldgen can scatter on top of
// terrain. All <= 16x12, anchored at their ground point (flat things: centre; standing things: base).
import { RAMPS as R } from '../palette';
import { toFrame } from './core';
import type { Frame } from '../../tools/bake/api';

interface Spec { name: string; ax: number; ay: number; key: Record<string, number>; rows: string[]; hint: string }

const SPECS: Spec[] = [
  { name: 'detail/pebbles/0', ax: 5, ay: 3, hint: 'dirt path rock cave sand',
    key: { l: R.stone[2], m: R.stone[1], d: R.slate[0] }, rows: [
      '...ll.....',
      '..lmmd.l..',
      '...dd.lmd.',
      '.l.....d..',
      'lmd.......',
    ] },
  { name: 'detail/pebbles/1', ax: 4, ay: 3, hint: 'dirt path rock cave sand',
    key: { h: R.stone[3], l: R.stone[2], m: R.stone[1], d: R.slate[0] }, rows: [
      '..hll....',
      '.lmmmd...',
      '.mmmdd.l.',
      '..ddd.lmd',
      '.......d.',
    ] },
  { name: 'detail/puddle/0', ax: 7, ay: 3, hint: 'path dirt mud cobble',
    key: { d: R.slate[0], k: R.water[0], w: R.water[1], g: R.water[3], s: R.water[2] }, rows: [
      '....dddddd....',
      '..ddkkkkkkdd..',
      '.dkkkksgkkkkk.',
      '.kkwkkkkkkkkk.',
      '..kkkkkkwwkk..',
      '....kkkkkk....',
    ] },
  { name: 'detail/puddle/1', ax: 4, ay: 2, hint: 'path dirt mud cobble',
    key: { d: R.slate[0], k: R.water[0], w: R.water[1], g: R.water[3] }, rows: [
      '..dddd...',
      '.dkkgkkk.',
      '.kkkkkwk.',
      '...kkkk..',
    ] },
  { name: 'detail/flowers/0', ax: 4, ay: 5, hint: 'grass meadow moor',
    key: { p: R.heather[3], P: R.heather[4], q: R.heather[2], s: R.grass[2], t: R.grass[3] }, rows: [
      '...p.....',
      '..qPq..p.',
      '...t..qp.',
      '.p.s...t.',
      '.t.s...s.',
      '.s.......',
    ] },
  { name: 'detail/flowers/1', ax: 4, ay: 5, hint: 'grass meadow',
    key: { b: R.brass[3], B: R.brass[4], w: R.bone[3], W: R.bone[4], s: R.grass[2], t: R.grass[3] }, rows: [
      '.b....w..',
      '.t...wWw.',
      '.s.b..t..',
      '...t..s..',
      'b..s.....',
      't........',
    ] },
  { name: 'detail/bones/0', ax: 5, ay: 3, hint: 'cave gloamrot cinder moor',
    key: { C: R.bone[3], c: R.bone[2], d: R.bone[0] }, rows: [
      '.cC.......',
      '..ccC...c.',
      '..d.ccdCc.',
      '.....dCd..',
      '.Cc..c....',
      '..d.......',
    ] },
  { name: 'detail/lily/0', ax: 3, ay: 2, hint: 'water shallows',
    key: { f: R.forest[2], g: R.grass[2], l: R.forest[3], d: R.forest[0] }, rows: [
      '.fggl..',
      'fggggl.',
      'fgg.gg.',
      '.ffgg..',
      '..dd...',
    ] },
  { name: 'detail/lily/1', ax: 4, ay: 2, hint: 'water shallows',
    key: { f: R.forest[2], g: R.grass[2], l: R.forest[3], d: R.forest[0], P: R.heather[4], p: R.heather[3], W: R.bone[4] }, rows: [
      '..fggl...',
      '.fgPWgl..',
      '.fggpgg..',
      '..ffgg.fg',
      '...dd..ff',
    ] },
  { name: 'detail/reeds/0', ax: 3, ay: 9, hint: 'marsh shallows mud',
    key: { M: R.marsh[3], m: R.marsh[2], k: R.marsh[1], h: R.wood[2], H: R.wood[1], d: R.marsh[0] }, rows: [
      '...M...',
      '...m.h.',
      '.M.m.H.',
      '.m.m.H.',
      '.m.k.m.',
      '.k.kMm.',
      '.k.kmk.',
      '.kdkmk.',
      '..dkkd.',
      '..dddd.',
    ] },
  { name: 'detail/cracks/0', ax: 6, ay: 3, hint: 'rock cave flagstone cobble',
    key: { k: R.slate[0], l: R.stone[2] }, rows: [
      '......kk....',
      '....kk..k...',
      '..kk.l...kk.',
      'kk..k......k',
      '.....kk.....',
      '.......k....',
    ] },
  { name: 'detail/cracks/1', ax: 5, ay: 3, hint: 'rock cave flagstone cobble',
    key: { k: R.slate[0], l: R.stone[2] }, rows: [
      '.k........',
      '..kk......',
      '....kk.kk.',
      '.....lk...',
      '......k...',
      '.....kk...',
      '...kk.....',
    ] },
  { name: 'detail/leaves/0', ax: 4, ay: 3, hint: 'litter grass path',
    key: { r: R.rust[2], d: R.rust[1], b: R.brass[1], w: R.wood[2] }, rows: [
      '.rr....b.',
      'rrd...bb.',
      '....w....',
      '...rrd..w',
      '....d..ww',
    ] },
  { name: 'detail/tuft/0', ax: 3, ay: 5, hint: 'grass meadow path dirt',
    key: { G: R.grass[3], g: R.grass[2], k: R.grass[1], d: R.grass[0] }, rows: [
      '..G...g',
      '.g.g.G.',
      '.g.gkg.',
      '.kgkg.g',
      '..kgkk.',
      '..dkdd.',
    ] },
];

/** Cart ruts: two parallel broken 2:1 wheel lines. `flip` = false runs along world x, true along world y. */
function ruts(name: string, flip: boolean): Frame {
  const w = 16, h = 12, px = new Int32Array(w * h).fill(-1);
  for (let lane = 0; lane < 2; lane++) for (let x = 0; x < w; x++) {
    const y = (x >> 1) + lane * 4;
    if (y >= h) continue;
    const gap = ((x + lane * 5) % 9) >= 7;       // a broken line, the two lanes out of phase
    if (gap) continue;
    const sx = flip ? w - 1 - x : x;
    px[y * w + sx] = R.dirt[0];
    if (((x + lane * 3) % 5) === 1 && y + 1 < h) px[(y + 1) * w + sx] = R.dirt[1];
  }
  return toFrame(name, w, h, px, 8, 6);
}

export function detailFrames(): Frame[] {
  const out: Frame[] = [];
  for (const s of SPECS) {
    const w = Math.max(...s.rows.map(r => r.length)), h = s.rows.length;
    const px = new Int32Array(w * h).fill(-1);
    s.rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const c = s.key[row[x]]; if (c !== undefined) px[y * w + x] = c; } });
    const f = toFrame(s.name, w, h, px, s.ax, s.ay);
    f.meta = { on: s.hint };
    out.push(f);
  }
  const r0 = ruts('detail/ruts/0', false), r1 = ruts('detail/ruts/1', true);
  r0.meta = { on: 'path dirt mud' }; r1.meta = { on: 'path dirt mud' };
  out.push(r0, r1);
  return out;
}
/** Every detail frame name, for worldgen. */
export const DETAIL_NAMES: string[] = [...SPECS.map(s => s.name), 'detail/ruts/0', 'detail/ruts/1'];
