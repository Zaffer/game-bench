// Cliffs, walls, fences: 1x1 pieces that tile seamlessly in rows.
import type { Part } from '../../tools/bake/api';
import { type PropDef, m, lit, box, cyl, cone, ell, beam, flipXY, onWall, rnd } from './kit';

export const defs: PropDef[] = [];
const P = (id: string, parts: Part[], o: Partial<PropDef> = {}) => defs.push({ id: 'prop/' + id, parts, ...o });

// ---------- cliffs: stratified rock, joins on all four sides ----------
const CLIFF_H = 1.9;
function strata(top = CLIFF_H): Part[] {
  // shared by every cliff piece so strata lines run unbroken along a row
  const bands: [number, number, number][] = [[0, 0.42, -1], [0.42, 0.14, 0], [0.56, 0.5, -1], [1.06, 0.1, -2], [1.16, 0.46, -1], [1.62, top - 1.62, 0]];
  return bands.map(([z, h, b]) => box(0, 0, z, 1, 1, h, m('stone', b)));
}
function lumps(seed: number, n: number): Part[] {
  const R = rnd(seed), p: Part[] = [];
  for (let i = 0; i < n; i++) {
    const onY = i % 2 === 0, u = R(-0.26, 0.26), z = R(0.25, 1.4), w = R(0.26, 0.46), h = R(0.3, 0.6), out = R(0.14, 0.26);
    const mat = m('stone', i % 3 === 0 ? 0 : -1);
    p.push(onY ? ell(u, 0.5, z, w, out, h, mat) : ell(0.5, u, z, out, w, h, mat));
  }
  // angular outcrops + a crack per face
  p.push(box(R(-0.2, 0.2), 0.5, R(0.5, 0.9), 0.3, 0.12, 0.4, m('stone', 0), [R(-25, 25), 0, 0]), box(0.5, R(-0.2, 0.2), R(0.3, 1.0), 0.12, 0.3, 0.44, m('stone', -1), [R(-25, 25), 0, 0]));
  p.push(onWall('y', R(-0.3, 0.3), 0.5, R(0.2, 0.6), 0.045, R(0.5, 0.9), 0.012, m('slate', -2)), onWall('x', R(-0.3, 0.3), 0.5, R(0.3, 0.8), 0.045, R(0.4, 0.8), 0.012, m('slate', -2)));
  // scree at the foot, kept clear of the joints
  p.push(ell(R(-0.2, 0.2), 0.58, 0.07, 0.36, 0.24, 0.2, m('stone', -1)), ell(0.58, R(-0.2, 0.2), 0.06, 0.24, 0.3, 0.18, m('stone', -1)), ell(R(-0.3, 0.3), 0.62, 0.04, 0.16, 0.14, 0.1, m('stone', 0)));
  return p;
}
P('cliff_a', [...strata(), ...lumps(3, 6), ell(-0.1, 0.05, CLIFF_H, 0.5, 0.4, 0.05, m('grass', -1))], { tile: 'xy' });
P('cliff_b', [...strata(), ...lumps(8, 5), onWall('y', 0.12, 0.5, 0.5, 0.05, 0.9, 0.012, m('slate', -2)), onWall('y', 0.18, 0.5, 1.05, 0.05, 0.5, 0.012, m('slate', -2)),
  ell(0.1, -0.1, CLIFF_H, 0.6, 0.5, 0.06, m('grass', -1)), ell(0.3, 0.42, CLIFF_H - 0.04, 0.3, 0.22, 0.16, m('grass', 0)), ell(-0.2, 0.47, CLIFF_H - 0.12, 0.2, 0.14, 0.3, m('grass', -1))], { tile: 'xy' });
P('cliff_corner', [...strata(CLIFF_H + 0.12),
  cyl(0.24, 0.24, 0, 0.72, 0.42, m('stone', -1)), cyl(0.24, 0.24, 0.42, 0.76, 0.14, m('stone', 0)), cyl(0.24, 0.24, 0.56, 0.66, 0.5, m('stone', -1)),
  cyl(0.24, 0.24, 1.06, 0.6, 0.1, m('stone', -2)), cyl(0.24, 0.24, 1.16, 0.56, 0.5, m('stone', -1)), cyl(0.24, 0.24, 1.66, 0.5, 0.2, m('stone', 0)),
  ell(0.5, 0.52, 0.08, 0.34, 0.3, 0.2, m('stone', -1)), ell(0, 0, CLIFF_H + 0.12, 0.5, 0.5, 0.05, m('grass', -1)),
], { tile: 'xy' });

// ---------- dry-stone field wall ----------
function stoneWall(): Part[] {
  const p: Part[] = [box(0, 0, 0, 1, 0.42, 0.86, m('stone', -1))];
  // face stones (proud of the +y face), then a row of coping stones
  const st: [number, number, number, number, number][] = [[-0.3, 0.06, 0.34, 0.22, 0], [0.16, 0.08, 0.4, 0.2, -2], [-0.08, 0.34, 0.36, 0.2, 0], [0.34, 0.36, 0.26, 0.2, -1], [-0.36, 0.38, 0.2, 0.18, -2], [0.08, 0.6, 0.4, 0.2, 0], [-0.3, 0.62, 0.3, 0.18, -1]];
  for (const [u, z, w, h, b] of st) p.push(onWall('y', u, 0.21, z, w, h, 0.02, m('stone', b)));
  for (let i = 0; i < 4; i++) p.push(box(-0.375 + i * 0.25, 0, 0.86, 0.25, 0.48, i % 2 ? 0.12 : 0.17, m('stone', i % 2 ? -1 : 0)));
  p.push(ell(0.2, 0.2, 0.9, 0.24, 0.16, 0.1, m('grass', -1)));
  return p;
}
P('stonewall_x', stoneWall(), { tile: 'x' });
P('stonewall_y', flipXY(stoneWall()), { tile: 'y' });
P('stonewall_post', [
  box(0, 0, 0, 0.6, 0.6, 0.18, m('stone', -1)), box(0, 0, 0.18, 0.5, 0.5, 1.0, m('stone', -1)),
  onWall('y', -0.08, 0.25, 0.3, 0.26, 0.2, 0.02, m('stone', 0)), onWall('y', 0.1, 0.25, 0.7, 0.24, 0.2, 0.02, m('stone', -2)), onWall('x', 0.05, 0.25, 0.45, 0.26, 0.22, 0.02, m('stone', -2)), onWall('x', -0.08, 0.25, 0.85, 0.22, 0.18, 0.02, m('stone', 0)),
  box(0, 0, 1.18, 0.62, 0.62, 0.1, m('stone', 0)), box(0, 0, 1.28, 0.4, 0.4, 0.1, m('stone', 0)), ell(0, 0, 1.44, 0.24, 0.24, 0.2, m('stone', 0)),
]);

// ---------- log palisade ----------
function palisade(): Part[] {
  const p: Part[] = [], hs = [1.62, 1.5, 1.7, 1.56];
  for (let i = 0; i < 4; i++) {
    const x = -0.375 + i * 0.25;
    p.push(cyl(x, 0, 0, 0.25, hs[i], m('wood', i % 2 ? -1 : -2)), cone(x, 0, hs[i], 0.25, 0.3, m('wood', i % 2 ? 0 : -1)));
  }
  p.push(box(0, 0.13, 1.02, 1, 0.07, 0.1, m('wood', 0)), box(0, 0.13, 0.4, 1, 0.07, 0.1, m('wood', 0)));
  for (let i = 0; i < 4; i += 2) p.push(box(-0.375 + i * 0.25, 0.17, 1.0, 0.07, 0.02, 0.14, m('bone', -1)));
  return p;
}
P('palisade_x', palisade(), { tile: 'x' });
P('palisade_y', flipXY(palisade()), { tile: 'y' });

// ---------- field fence ----------
function fence(): Part[] {
  return [
    box(0, 0, 0, 0.13, 0.13, 0.82, m('wood', -1)), cone(0, 0, 0.82, 0.16, 0.12, m('wood', 0)),
    box(0, 0.07, 0.56, 1, 0.045, 0.1, m('wood', 0)), box(0, 0.07, 0.24, 1, 0.045, 0.1, m('wood', 0)),
  ];
}
P('fence_x', fence(), { tile: 'x' });
P('fence_y', flipXY(fence()), { tile: 'y' });

// ---------- clipped hedge ----------
{
  const R = rnd(21), p: Part[] = [box(0, 0, 0, 1, 1, 0.82, m('forest', -1))];
  for (let i = 0; i < 6; i++) p.push(ell(R(-0.3, 0.3), R(-0.3, 0.3), 0.82, R(0.3, 0.44), R(0.3, 0.44), 0.2, m('forest', i % 2 ? 0 : -1)));
  for (let i = 0; i < 5; i++) p.push(ell(R(-0.32, 0.32), 0.5, R(0.2, 0.66), 0.3, 0.1, 0.24, m('forest', i % 2 ? 0 : -2)), ell(0.5, R(-0.32, 0.32), R(0.2, 0.66), 0.1, 0.3, 0.24, m('forest', i % 2 ? -1 : -2)));
  P('hedge', p, { tile: 'xy' });
}

// ---------- dungeon masonry ----------
function dungeonWall(): Part[] {
  const p: Part[] = [box(0, 0, 0, 1, 0.7, 0.3, m('stone', -2)), box(0, 0, 0.3, 1, 0.6, 1.75, m('slate', 0)), box(0, 0, 2.05, 1, 0.7, 0.15, m('stone', -1))];
  // staggered ashlar courses on the +y face
  const rows = 5, ch = 1.75 / rows;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? 0.25 : 0;
    // odd courses are offset half a block: the split block is drawn as two halves so each segment stays inside its tile
    const blocks: [number, number][] = off ? [[-0.39, 0.19], [0, 0.44], [0.39, 0.19]] : [[-0.25, 0.44], [0.25, 0.44]];
    blocks.forEach(([u, w], k) => {
      const tone = (r * 2 + k) % 5 === 0 ? 1 : (r + k) % 3 === 0 ? -1 : 0;
      p.push(onWall('y', u, 0.3, 0.3 + r * ch + 0.03, w, ch - 0.06, 0.016, m('slate', off && k !== 1 ? -1 : tone)));
    });
  }
  p.push(onWall('y', -0.3, 0.3, 0.34, 0.2, 0.1, 0.03, m('gloam', -1)));
  return p;
}
P('dungeon_wall_x', dungeonWall(), { tile: 'x' });
P('dungeon_wall_y', flipXY(dungeonWall()), { tile: 'y' });
P('dungeon_pillar', [
  box(0, 0, 0, 0.72, 0.72, 0.16, m('stone', -2)), box(0, 0, 0.16, 0.6, 0.6, 0.14, m('stone', -1)),
  cyl(0, 0, 0.3, 0.44, 1.5, m('slate', 1)), cyl(0, 0, 0.36, 0.5, 0.06, m('stone', -1)), cyl(0, 0, 1.68, 0.5, 0.06, m('stone', -1)),
  box(0, 0, 1.8, 0.6, 0.6, 0.14, m('stone', -1)), box(0, 0, 1.94, 0.74, 0.74, 0.16, m('stone', 0)),
  onWall('y', 0.05, 0.22, 0.7, 0.04, 0.6, 0.01, m('slate', -2)),
]);

// ---------- mine ----------
{
  const R = rnd(33), p: Part[] = [];
  const bands: [number, number, number][] = [[0, 0.5, -1], [0.5, 0.4, 0], [0.9, 0.16, -2], [1.06, 0.6, -1], [1.66, 0.34, 0]];
  for (const [z, h, b] of bands) p.push(box(0, 0, z, 1, 1, h, m('dirt', b)));
  for (let i = 0; i < 7; i++) {
    const onY = i % 2 === 0, u = R(-0.26, 0.26), z = R(0.25, 1.6), w = R(0.24, 0.42), h = R(0.24, 0.5), out = R(0.12, 0.22), mat = m(i % 3 ? 'dirt' : 'stone', i % 2 ? -1 : 0);
    p.push(onY ? ell(u, 0.5, z, w, out, h, mat) : ell(0.5, u, z, out, w, h, mat));
  }
  p.push(ell(-0.1, 0.58, 0.06, 0.3, 0.22, 0.18, m('dirt', 0)), ell(0.58, 0.1, 0.06, 0.22, 0.3, 0.16, m('stone', -1)));
  // a seam of ore that catches the lantern
  p.push(onWall('y', -0.12, 0.5, 0.98, 0.14, 0.07, 0.03, m('brass', 0)), onWall('y', 0.1, 0.5, 0.92, 0.1, 0.06, 0.03, m('brass', 1)), onWall('x', 0.1, 0.5, 0.96, 0.12, 0.07, 0.03, m('brass', 0)));
  P('mine_wall', p, { tile: 'xy' });
}
P('mine_support', [
  box(-0.4, 0, 0, 0.17, 0.17, 1.85, m('wood', -1)), box(0.4, 0, 0, 0.17, 0.17, 1.85, m('wood', -1)),
  box(0, 0, 1.85, 1.08, 0.22, 0.2, m('wood', 0)),
  beam([-0.4, 0.02, 1.35], [-0.08, 0.02, 1.85], 0.1, m('wood', -1), 'box'), beam([0.4, 0.02, 1.35], [0.08, 0.02, 1.85], 0.1, m('wood', -1), 'box'),
  box(-0.4, 0, 0, 0.26, 0.26, 0.1, m('stone', -1)), box(0.4, 0, 0, 0.26, 0.26, 0.1, m('stone', -1)),
  box(0.12, 0.12, 1.5, 0.02, 0.02, 0.35, m('metal', -1)), box(0.12, 0.12, 1.32, 0.13, 0.13, 0.2, m('metal', -1)), box(0.12, 0.12, 1.35, 0.1, 0.14, 0.13, m('slate', -1)), box(0.12, 0.12, 1.35, 0.14, 0.1, 0.13, m('slate', -1)),
]);
export { lit, beam };
