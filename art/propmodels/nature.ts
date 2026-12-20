// Nature props: trees, undergrowth, rocks, fungi.
import type { Part } from '../../tools/bake/api';
import type { RampName } from '../palette';
import { type PropDef, m, lit, box, cyl, cone, ell, cap, beam, rnd, ring } from './kit';

export const defs: PropDef[] = [];
const P = (id: string, parts: Part[], o: Partial<PropDef> = {}) => defs.push({ id: 'prop/' + id, parts, ...o });

// ---------- trees ----------
const BARK = m('wood', -1);
function roots(d: number, mat = BARK): Part[] {
  return [cone(0, 0, 0, d * 2.1, d * 1.4, mat), ell(d * 0.7, d * 0.5, 0.03, d * 1.1, d * 0.6, 0.12, mat), ell(-d * 0.5, d * 0.8, 0.03, d * 0.7, d * 1.0, 0.12, mat)];
}
/** canopy = one dark under-mass, a few mid lobes, and lit caps pulled toward the light (screen upper-left = -x+y, +z) */
function canopy(cx: number, cy: number, cz: number, r: number, hgt: number, ramp: RampName, seed: number, lobes = 4): Part[] {
  const R = rnd(seed), p: Part[] = [];
  p.push(ell(cx, cy, cz, r * 2, r * 2, hgt, m(ramp, -1)));
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + R(0, 0.8), rr = r * R(0.55, 0.75), s = r * R(0.85, 1.1);
    p.push(ell(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, cz - hgt * R(0.08, 0.22), s, s, hgt * R(0.5, 0.62), m(ramp, -1)));
  }
  // lit caps: upper-left
  p.push(ell(cx - r * 0.3, cy + r * 0.12, cz + hgt * 0.3, r * 1.15, r * 1.15, hgt * 0.5, m(ramp, 0)));
  p.push(ell(cx - r * 0.62, cy + r * 0.5, cz + hgt * 0.02, r * 0.8, r * 0.8, hgt * 0.42, m(ramp, 0)));
  p.push(ell(cx + r * 0.42, cy - r * 0.3, cz + hgt * 0.2, r * 0.75, r * 0.75, hgt * 0.36, m(ramp, 0)));
  p.push(ell(cx - r * 0.48, cy + r * 0.26, cz + hgt * 0.42, r * 0.6, r * 0.6, hgt * 0.26, m(ramp, 1)));
  return p;
}
P('oak_a', [
  ...roots(0.36), cyl(0, 0, 0, 0.36, 1.5, BARK),
  beam([0, 0, 1.0], [0.55, -0.15, 1.75], 0.17, BARK), beam([0, 0, 0.95], [-0.35, 0.5, 1.7], 0.17, BARK),
  ...canopy(0, 0, 2.2, 1.25, 1.9, 'forest', 11, 5),
], { shadow: true });
P('oak_b', [
  ...roots(0.42), cyl(0, 0, 0, 0.42, 1.1, BARK),
  beam([0, 0, 0.9], [0.7, 0.1, 1.7], 0.22, BARK), beam([0, 0, 0.9], [-0.55, -0.1, 1.8], 0.2, BARK), beam([0, 0, 0.8], [0.1, 0.6, 1.5], 0.16, BARK),
  ...canopy(0.5, 0.05, 2.15, 1.0, 1.6, 'forest', 23, 4),
  ...canopy(-0.55, 0.1, 2.35, 0.95, 1.7, 'forest', 31, 4),
  ell(0.1, 0.55, 1.75, 1.1, 1.1, 0.8, m('forest', -1)),
], { shadow: true });

function pine(h: number, w: number, tiers: number, seed: number): Part[] {
  const R = rnd(seed), p: Part[] = [cone(0, 0, 0, 0.5, 0.35, BARK), cyl(0, 0, 0, 0.24, h * 0.3, BARK)];
  const z0 = h * 0.15, sp = (h - z0) / (tiers + 0.9), th = sp * 1.9;
  for (let i = 0; i < tiers; i++) {
    const d = w * Math.pow(0.8, i), z = z0 + i * sp, ox = R(-0.04, 0.04), oy = R(-0.04, 0.04);
    p.push(cone(ox, oy, z, d, th, m('forest', -1)));
    // a lit shelf on the light side of each skirt
    p.push(cone(ox - d * 0.09, oy + d * 0.09, z + th * 0.1, d * 0.74, th * 0.72, m('forest', 0)));
    p.push(ell(ox - d * 0.3, oy + d * 0.26, z + th * 0.12, d * 0.3, d * 0.3, th * 0.14, m('forest', 1)));
  }
  return p;
}
P('pine_a', pine(3.5, 1.7, 4, 3), { shadow: true });
P('pine_b', pine(2.7, 1.45, 3, 7), { shadow: true });

{ // marsh willow: leaning forked trunk, lumpy crown, ragged curtain of drooping strands
  const R = rnd(5), tk = m('dirt', 0), p: Part[] = [...roots(0.36, tk), beam([0, 0, 0], [0.14, -0.1, 1.45], 0.36, tk),
    beam([0.12, -0.08, 1.2], [0.65, 0.15, 2.0], 0.18, tk), beam([0.12, -0.08, 1.2], [-0.5, 0.25, 2.05], 0.18, tk)];
  p.push(ell(0.1, 0, 2.45, 1.7, 1.7, 1.1, m('marsh', -1)), ell(0.62, -0.1, 2.2, 1.1, 1.1, 0.8, m('marsh', -1)), ell(-0.5, 0.3, 2.2, 1.1, 1.1, 0.8, m('marsh', -1)), ell(0.35, 0.55, 2.1, 1.0, 1.0, 0.7, m('marsh', -1)));
  p.push(ell(-0.2, 0.15, 2.72, 1.1, 1.1, 0.6, m('marsh', 0)), ell(-0.62, 0.42, 2.38, 0.66, 0.66, 0.4, m('marsh', 0)), ell(-0.3, 0.25, 2.92, 0.5, 0.5, 0.24, m('marsh', 1)));
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + R(0, 0.2), rr = i % 2 ? R(0.95, 1.12) : R(0.6, 0.85), len = i % 2 ? R(0.9, 1.6) : R(0.6, 1.1);
    const x = 0.1 + Math.cos(a) * rr, y = Math.sin(a) * rr;
    const front = Math.cos(a) + Math.sin(a) > -0.4, lightSide = Math.sin(a) - Math.cos(a) > 0.3;
    if (!front && i % 2 === 0) continue;
    p.push(cap(x, y, 2.3 - len, R(0.13, 0.2), len, m('marsh', front ? (lightSide ? (i % 4 === 1 ? 1 : 0) : (i % 3 ? -1 : 0)) : -2)));
  }
  P('willow_a', p, { shadow: true });
}

function deadTree(seed: number, h: number, lean: number): Part[] {
  const R = rnd(seed), mat = m('dirt', 0), p: Part[] = [...roots(0.3, mat)];
  const top: [number, number, number] = [lean, -lean * 0.4, h];
  p.push(beam([0, 0, 0], [top[0] * 0.5, top[1] * 0.5, h * 0.55], 0.3, mat), beam([top[0] * 0.5, top[1] * 0.5, h * 0.5], top, 0.18, mat, 'cone'));
  for (let i = 0; i < 4; i++) {
    const t = 0.4 + i * 0.13, bx = top[0] * t * 0.9, by = top[1] * t * 0.9, bz = h * t;
    const a = i * 2.3 + R(0, 0.6), l = R(0.55, 0.95) * (1 - t * 0.4);
    const ex = bx + Math.cos(a) * l, ey = by + Math.sin(a) * l, ez = bz + l * R(0.5, 0.9);
    p.push(beam([bx, by, bz], [ex, ey, ez], 0.11, mat));
    p.push(beam([ex, ey, ez], [ex + Math.cos(a + 0.7) * l * 0.5, ey + Math.sin(a + 0.7) * l * 0.5, ez + l * 0.45], 0.07, mat));
  }
  return p;
}
P('dead_tree_a', deadTree(2, 2.6, 0.3));
P('dead_tree_b', [...deadTree(9, 2.0, -0.35), ell(0.14, 0.12, 0.6, 0.16, 0.16, 0.22, m('slate', -2))]);

{ // birch: pale banded trunk, small airy crown
  const p: Part[] = [cone(0, 0, 0, 0.34, 0.25, m('bone', -1)), beam([0, 0, 0], [0.08, 0, 2.3], 0.16, m('bone', 0))];
  for (const z of [0.35, 0.8, 1.15, 1.6]) p.push(cyl(0.012 + z * 0.035, 0.012, z, 0.165, 0.05, m('slate', -1)));
  p.push(beam([0.06, 0, 1.6], [0.45, 0.1, 2.1], 0.07, m('bone', -1)), beam([0.05, 0, 1.4], [-0.35, 0.25, 1.95], 0.07, m('bone', -1)));
  p.push(ell(0.08, 0, 2.45, 1.0, 1.0, 0.9, m('grass', -1)), ell(0.5, 0.1, 2.15, 0.7, 0.7, 0.55, m('grass', -1)), ell(-0.35, 0.3, 2.05, 0.7, 0.7, 0.5, m('grass', -1)));
  p.push(ell(-0.1, 0.12, 2.68, 0.7, 0.7, 0.5, m('grass', 0)), ell(-0.42, 0.36, 2.16, 0.45, 0.45, 0.3, m('grass', 0)), ell(-0.18, 0.2, 2.82, 0.36, 0.36, 0.22, m('grass', 1)));
  P('birch_a', p, { shadow: true });
}

P('stump', [
  ...roots(0.42), cyl(0, 0, 0, 0.46, 0.36, BARK), cyl(0, 0, 0.36, 0.42, 0.03, m('wood', 1)), cyl(0.02, 0.02, 0.385, 0.2, 0.012, m('wood', 0)),
  ell(-0.16, 0.2, 0.2, 0.16, 0.16, 0.1, m('grass', 0)),
]);
P('log', [
  beam([-0.55, -0.1, 0.17], [0.5, 0.12, 0.17], 0.34, BARK), cyl(0.5, 0.12, 0, 0, 0, BARK),
  { shape: 'cylinder', pos: [0.515, 0.124, 0.17], size: [0.3, 0.3, 0.03], rot: [12, 90, 0], mat: m('wood', 1) },
  { shape: 'cylinder', pos: [0.532, 0.128, 0.17], size: [0.13, 0.13, 0.02], rot: [12, 90, 0], mat: m('wood', 0) },
  beam([-0.1, 0.05, 0.28], [-0.2, 0.3, 0.5], 0.08, BARK),
  ell(-0.3, -0.04, 0.33, 0.4, 0.26, 0.1, m('grass', 0)), ell(0.15, 0.2, 0.06, 0.2, 0.2, 0.1, m('grass', -1)),
].filter(p => p.size[2] > 0));

// ---------- undergrowth ----------
P('bush_a', [
  ell(0, 0, 0.3, 0.85, 0.85, 0.62, m('forest', -1)), ell(0.25, -0.18, 0.32, 0.55, 0.55, 0.5, m('forest', -1)), ell(-0.22, 0.25, 0.3, 0.55, 0.55, 0.5, m('forest', -1)),
  ell(-0.12, 0.08, 0.46, 0.55, 0.55, 0.34, m('forest', 0)), ell(-0.2, 0.16, 0.54, 0.26, 0.26, 0.16, m('forest', 1)),
]);
P('bush_b', [
  ell(0, 0, 0.26, 0.75, 0.75, 0.52, m('grass', -1)), ell(0.3, 0.05, 0.22, 0.5, 0.5, 0.42, m('grass', -1)), ell(-0.2, 0.26, 0.24, 0.5, 0.5, 0.44, m('grass', -1)),
  ell(-0.1, 0.1, 0.4, 0.46, 0.46, 0.28, m('grass', 0)),
  ...[[0.3, 0.26, 0.3], [-0.05, 0.4, 0.26], [0.36, -0.06, 0.4], [-0.3, 0.3, 0.42], [0.1, 0.3, 0.46]].map(([x, y, z]) => ell(x, y, z, 0.09, 0.09, 0.09, m('heather', 1))),
]);
{ // bramble: dark arching canes with pale thorns
  const R = rnd(14), p: Part[] = [ell(0, 0, 0.22, 0.9, 0.9, 0.46, m('forest', -2)), ell(0.2, 0.15, 0.2, 0.55, 0.6, 0.4, m('heather', -2))];
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + R(0, 0.4), r0 = R(0.05, 0.2), r1 = R(0.42, 0.58), zt = R(0.45, 0.7);
    const x0 = Math.cos(a) * r0, y0 = Math.sin(a) * r0, x1 = Math.cos(a) * r1, y1 = Math.sin(a) * r1;
    const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
    p.push(beam([x0, y0, 0.1], [xm, ym, zt], 0.06, m('heather', -1)), beam([xm, ym, zt], [x1, y1, 0.1], 0.06, m('heather', -1)));
    p.push(cone(xm, ym, zt, 0.07, 0.14, m('bone', 0)), cone((xm + x1) / 2, (ym + y1) / 2, zt * 0.6, 0.06, 0.12, m('bone', -1)));
  }
  p.push(ell(0.3, 0.25, 0.3, 0.09, 0.09, 0.09, m('blood', 0)), ell(-0.1, 0.38, 0.24, 0.09, 0.09, 0.09, m('blood', 0)));
  P('bramble', p);
}
function tuft(seed: number, n: number, ramp: RampName, hgt: number, spread: number): Part[] {
  const R = rnd(seed), p: Part[] = [];
  for (let i = 0; i < n; i++) {
    const a = R(0, Math.PI * 2), r = Math.sqrt(R()) * spread, x = Math.cos(a) * r, y = Math.sin(a) * r, h = hgt * R(0.55, 1.05);
    const lx = x + Math.cos(a) * h * 0.22, ly = y + Math.sin(a) * h * 0.22;
    p.push(beam([x, y, 0], [lx, ly, h], 0.09, m(ramp, R() < 0.3 ? 1 : R() < 0.5 ? -1 : 0), 'cone'));
  }
  return p;
}
P('tallgrass_a', tuft(41, 13, 'grass', 0.62, 0.3));
P('tallgrass_b', [...tuft(57, 10, 'marsh', 0.72, 0.28), ...tuft(58, 5, 'grass', 0.45, 0.32)]);
function reeds(seed: number, n: number): Part[] {
  const R = rnd(seed), p: Part[] = [];
  for (let i = 0; i < n; i++) {
    const a = R(0, 6.28), r = Math.sqrt(R()) * 0.3, x = Math.cos(a) * r, y = Math.sin(a) * r, h = R(0.8, 1.35), lx = x + R(-0.08, 0.08), ly = y + R(-0.08, 0.08);
    p.push(beam([x, y, 0], [lx, ly, h], 0.05, m('marsh', R() < 0.4 ? 1 : 0)));
    if (i % 2 === 0) p.push(cap(lx, ly, h - 0.08, 0.1, 0.26, m('wood', -1)));
    else p.push(beam([x, y, 0], [x + R(-0.25, 0.25), y + R(-0.25, 0.25), h * 0.6], 0.07, m('marsh', -1), 'cone'));
  }
  return p;
}
P('reeds_a', reeds(61, 7));
P('reeds_b', reeds(67, 5));
P('flowers_a', (() => {
  const R = rnd(71), p: Part[] = [...tuft(72, 6, 'grass', 0.25, 0.3)];
  const cols: RampName[] = ['heather', 'bone', 'heather', 'salt', 'heather', 'bone'];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + R(0, 0.5), r = R(0.08, 0.32), x = Math.cos(a) * r, y = Math.sin(a) * r, h = R(0.18, 0.34);
    p.push(cyl(x, y, 0, 0.035, h, m('grass', 0)), ell(x, y, h + 0.03, 0.12, 0.12, 0.09, m(cols[i], 1)), ell(x, y, h + 0.065, 0.05, 0.05, 0.04, m('brass', 1)));
  }
  return p;
})());

// ---------- rocks ----------
P('rock_a', [
  ell(0, 0, 0.16, 0.6, 0.5, 0.42, m('stone', 0)), box(0.02, -0.03, 0.05, 0.36, 0.3, 0.3, m('stone', 0), [25, 8, 0]), ell(0.2, 0.16, 0.08, 0.3, 0.26, 0.2, m('stone', -1)),
]);
P('rock_b', [
  box(0, 0, 0, 0.42, 0.36, 0.34, m('stone', 0), [35, 0, 10]), ell(-0.14, 0.12, 0.1, 0.36, 0.3, 0.26, m('stone', 0)), ell(0.2, 0.1, 0.06, 0.24, 0.2, 0.16, m('stone', -1)),
  ell(-0.26, 0.28, 0.04, 0.16, 0.14, 0.1, m('stone', -1)),
]);
P('rock_big', [
  ell(0, 0, 0.45, 1.45, 1.3, 1.15, m('stone', 0)), box(-0.1, -0.1, 0.3, 0.8, 0.7, 0.9, m('stone', 0), [30, 10, 6]),
  ell(0.5, 0.3, 0.26, 0.8, 0.7, 0.6, m('stone', -1)), ell(-0.45, 0.4, 0.22, 0.7, 0.6, 0.52, m('stone', 0)), box(0.3, -0.35, 0.1, 0.5, 0.5, 0.6, m('stone', -1), [50, 0, 12]),
  ell(0.2, 0.62, 0.1, 0.4, 0.34, 0.26, m('stone', -1)), ell(-0.2, 0.05, 1.0, 0.6, 0.5, 0.16, m('grass', -1)),
], { footprint: [2, 2] });
P('boulder_moss', [
  ell(0, 0, 0.3, 0.9, 0.8, 0.75, m('stone', 0)), ell(0.24, 0.2, 0.14, 0.5, 0.44, 0.36, m('stone', -1)),
  ell(-0.08, 0.04, 0.58, 0.66, 0.58, 0.26, m('grass', 0)), ell(-0.26, 0.2, 0.44, 0.36, 0.34, 0.24, m('grass', -1)), ell(-0.14, 0.1, 0.68, 0.3, 0.26, 0.1, m('grass', 1)),
  ell(0.22, -0.12, 0.56, 0.26, 0.24, 0.14, m('grass', -1)),
]);

// ---------- glimmercaps ----------
export function glimmercap(x: number, y: number, h: number, d: number, bright = 3): Part[] {
  return [cyl(x, y, 0, d * 0.32, h, m('bone', -1)), ell(x, y, h, d, d, d * 0.62, lit('salt', bright - 1)), ell(x - d * 0.08, y + d * 0.04, h + d * 0.12, d * 0.62, d * 0.62, d * 0.34, lit('salt', bright)),
    ell(x - d * 0.14, y + d * 0.08, h + d * 0.22, d * 0.24, d * 0.24, d * 0.12, lit('salt', Math.min(4, bright + 1)))];
}
P('mushrooms_glow', [
  ...glimmercap(0, 0, 0.26, 0.3), ...glimmercap(0.22, 0.12, 0.14, 0.2), ...glimmercap(-0.18, 0.2, 0.18, 0.22), ...glimmercap(0.08, 0.3, 0.08, 0.14), ...glimmercap(-0.24, -0.12, 0.1, 0.15),
  ell(0, 0.05, 0.02, 0.6, 0.6, 0.06, m('forest', -2)),
], { glow: [0, 0, 0.3] });

export { ring };
