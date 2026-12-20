// Buildings: village houses, inn, smithy, chandlery, the beacon tower and the sunken chapel.
// All are centred on their footprint; long walls face +y (screen left), gable ends face +x (screen right) unless flipped.
import type { Part } from '../../tools/bake/api';
import { xform } from '../../tools/bake/render';
import { type PropDef, m, lit, box, cyl, cone, ell, beam, flipXY, onWall, win, door, house, gable, chimney, candle, fire, ring, move } from './kit';
import { lantern } from './lights';

export const defs: PropDef[] = [];
const P = (id: string, parts: Part[], o: Partial<PropDef> = {}) => defs.push({ id: 'prop/' + id, parts, shadow: true, ...o });

const PLASTER = m('bone', 0), DAUB = m('sand', -1), FIELDSTONE = m('stone', -1);
/** tiny wall lantern: a lit pane under a dark hood */
function mini(x: number, y: number, z: number, on = true): Part[] {
  return [box(x, y, z, 0.11, 0.11, 0.15, on ? lit('flame', 3) : m('slate', -1)), box(x, y, z + 0.04, 0.115, 0.115, 0.06, on ? lit('flame', 4) : m('slate', -1)), box(x, y, z + 0.15, 0.17, 0.17, 0.05, m('metal', -2)), box(x, y, z - 0.03, 0.13, 0.13, 0.03, m('metal', -2))];
}
/** a doorstep + a little wall lantern beside a door on the +y wall */
function porch(u: number, at: number, on = true): Part[] {
  return [box(u, at + 0.16, 0, 0.66, 0.32, 0.1, m('stone', 0)), box(u + 0.42, at + 0.07, 1.14, 0.03, 0.14, 0.03, m('metal', -2)), ...mini(u + 0.42, at + 0.12, 0.92, on)];
}

// ---------- house_a: 3x3 timber-framed house ----------
{
  const L = 2.5, S = 2.3, H = 1.5, R = 1.6;
  P('house_a', [
    ...house({ L, S, wallH: H, rise: R, wall: PLASTER }),
    onWall('y', 0.15, S / 2, 0.28, 0.1, H - 0.38, 0.03, m('wood', -1)),                 // mid post
    beam([0.2, S / 2 + 0.015, 0.3], [1.2, S / 2 + 0.015, 1.36], 0.08, m('wood', -1), 'box', 0.03),   // brace
    ...door('y', -0.62, S / 2, 0.28, 0.52, 0.9), ...porch(-0.62, S / 2),
    ...win('y', 0.68, S / 2, 0.66, 0.52, 0.5), ...win('x', -0.05, L / 2, 0.66, 0.56, 0.5),
    ...win('x', 0, L / 2, H + 0.5, 0.3, 0.34, false),
    ...chimney(-0.5, -0.5, H + 0.3, H + R + 0.5, 0.36, true),
    // woodpile + water butt against the gable wall
    ...[0, 1, 2].map(i => beam([L / 2 + 0.12, 0.62 + i * 0.13 - (i === 2 ? 0.2 : 0), i === 2 ? 0.18 : 0.07], [L / 2 + 0.52, 0.62 + i * 0.13 - (i === 2 ? 0.2 : 0), i === 2 ? 0.18 : 0.07], 0.13, m('wood', i ? 0 : -1))),
    cyl(L / 2 + 0.2, -0.78, 0, 0.32, 0.46, m('wood', -1)), cyl(L / 2 + 0.2, -0.78, 0.3, 0.34, 0.05, m('metal', -1)), cyl(L / 2 + 0.2, -0.78, 0.44, 0.26, 0.03, m('water', 0)),
  ], { footprint: [3, 3], glow: [0.68, S / 2 + 0.3, 0.9] });
}

// ---------- house_b: 3x2 fieldstone longhouse with an outside stack ----------
{
  const L = 2.5, S = 1.56, H = 1.32, R = 1.2;
  P('house_b', [
    ...house({ L, S, wallH: H, rise: R, wall: FIELDSTONE, frame: false, gable: m('wood', -1) }),
    ...[[-0.9, 0.5, 0], [0.1, 0.34, -2], [0.95, 0.8, 0], [-0.2, 0.95, -2], [0.5, 0.4, 0]].map(([u, z, b]) => onWall('y', u, S / 2, z, 0.3, 0.18, 0.02, m('stone', b))),
    onWall('y', 0, S / 2, H - 0.1, L, 0.1, 0.03, m('wood', -1)), onWall('x', 0, L / 2, H - 0.1, S, 0.1, 0.03, m('wood', -1)),
    ...door('y', 0.7, S / 2, 0.28, 0.5, 0.84), ...porch(0.7, S / 2, false).slice(0, 1),
    ...win('y', -0.5, S / 2, 0.6, 0.6, 0.46),
    // external chimney on the gable end
    box(L / 2 + 0.16, -0.1, 0, 0.36, 0.6, H + 0.2, m('stone', -1)), box(L / 2 + 0.14, -0.1, H + 0.2, 0.3, 0.4, R + 0.25, m('stone', -1)),
    box(L / 2 + 0.14, -0.1, H + R + 0.45, 0.38, 0.48, 0.07, m('stone', 0)), box(L / 2 + 0.14, -0.1, H + R + 0.52, 0.18, 0.24, 0.07, m('slate', -2)),
    ...win('x', 0.46, L / 2, 0.66, 0.34, 0.42),
    ell(-1.0, S / 2 + 0.2, 0.14, 0.4, 0.3, 0.3, m('forest', -1)), ell(-1.08, S / 2 + 0.24, 0.24, 0.2, 0.16, 0.14, m('forest', 0)),
  ], { footprint: [3, 2], glow: [-0.5, S / 2 + 0.3, 0.85] });
}

// ---------- house_c: 2x2 cottage, gable to the lane ----------
{
  const L = 1.62, S = 1.5, H = 1.12, R = 1.15;
  P('house_c', flipXY([
    ...house({ L, S, wallH: H, rise: R, wall: DAUB, roof: m('slate', -1) }),
    ...door('x', 0.3, L / 2, 0.28, 0.44, 0.78), box(L / 2 + 0.14, 0.3, 0, 0.28, 0.56, 0.09, m('stone', 0)),
    ...win('x', -0.36, L / 2, 0.6, 0.3, 0.36), ...win('x', 0, L / 2, H + 0.3, 0.26, 0.28),
    ...win('y', 0.1, S / 2, 0.58, 0.44, 0.4),
    ...chimney(-0.35, 0.3, H + 0.2, H + R + 0.36, 0.28),
    ell(0.6, S / 2 + 0.14, 0.12, 0.34, 0.26, 0.26, m('grass', -1)), ell(-0.5, S / 2 + 0.12, 0.1, 0.3, 0.22, 0.2, m('heather', -1)),
  ]), { footprint: [2, 2], glow: [L / 2 + 0.3, 0, 0.8] });
}

// ---------- the inn: 4x3, two storeys, jettied, swinging candle sign ----------
{
  const L = 3.5, S = 2.5, H = 2.55, R = 1.7, J = 1.32;
  const p: Part[] = [
    ...house({ L, S, wallH: H, rise: R, wall: PLASTER, plinth: 0.34 }),
    // jetty: the upper floor oversails on a heavy bressummer
    box(0, 0, J, L + 0.16, S + 0.16, 0.13, m('wood', -1)),
    ...[-1.4, -0.7, 0, 0.7, 1.4].map(u => box(u, S / 2 + 0.06, J - 0.1, 0.09, 0.12, 0.1, m('wood', -2))),
    ...[-1.75 / 2, 1.75 / 2].flatMap(u => [onWall('y', u, S / 2, 0.34, 0.1, H - 0.44, 0.03, m('wood', -1))]),
    // ground floor: door flanked by tap-room windows
    ...door('y', 0, S / 2, 0.34, 0.6, 0.92), ...porch(0, S / 2), ...mini(-0.42, S / 2 + 0.12, 0.92),
    ...win('y', -1.2, S / 2, 0.62, 0.66, 0.52), ...win('y', 1.2, S / 2, 0.62, 0.66, 0.52),
    ...win('x', 0.1, L / 2, 0.62, 0.7, 0.52),
    // upper floor
    ...win('y', -1.2, S / 2, J + 0.4, 0.44, 0.46), ...win('y', 0, S / 2, J + 0.4, 0.44, 0.46, false), ...win('y', 1.2, S / 2, J + 0.4, 0.44, 0.46),
    ...win('x', -0.5, L / 2, J + 0.4, 0.4, 0.46, false), ...win('x', 0.5, L / 2, J + 0.4, 0.4, 0.46),
    ...win('x', 0, L / 2, H + 0.55, 0.3, 0.36),
    ...chimney(-1.0, -0.55, H + 0.3, H + R + 0.55, 0.4, true), ...chimney(1.1, -0.6, H + 0.2, H + R + 0.3, 0.32),
    // sign: iron bracket off the gable, board with a painted candle
    box(L / 2 + 0.32, 0.95, 2.02, 0.64, 0.05, 0.05, m('metal', -1)), beam([L / 2, 0.95, 1.72], [L / 2 + 0.4, 0.95, 2.02], 0.04, m('metal', -1), 'box'),
    box(L / 2 + 0.2, 0.95, 1.92, 0.025, 0.025, 0.1, m('metal', -1)), box(L / 2 + 0.52, 0.95, 1.92, 0.025, 0.025, 0.1, m('metal', -1)),
    box(L / 2 + 0.36, 0.95, 1.5, 0.46, 0.06, 0.42, m('wood', 0)), box(L / 2 + 0.36, 0.95, 1.48, 0.52, 0.04, 0.03, m('brass', 0)), box(L / 2 + 0.36, 0.95, 1.91, 0.52, 0.04, 0.03, m('brass', 0)),
    box(L / 2 + 0.36, 0.985, 1.56, 0.08, 0.012, 0.18, m('bone', 1)), box(L / 2 + 0.36, 0.985, 1.75, 0.1, 0.014, 0.1, lit('flame', 3)), box(L / 2 + 0.36, 0.988, 1.76, 0.05, 0.014, 0.05, lit('flame', 4)),
    // casks and a bench out front
    cyl(-1.62, S / 2 + 0.28, 0, 0.36, 0.5, m('wood', -1)), cyl(-1.62, S / 2 + 0.28, 0.14, 0.38, 0.045, m('metal', -1)), cyl(-1.62, S / 2 + 0.28, 0.36, 0.38, 0.045, m('metal', -1)), cyl(-1.62, S / 2 + 0.28, 0.5, 0.3, 0.02, m('wood', 0)),
    box(1.2, S / 2 + 0.3, 0.24, 0.8, 0.2, 0.05, m('wood', 0)), box(0.88, S / 2 + 0.3, 0, 0.06, 0.18, 0.24, m('wood', -1)), box(1.52, S / 2 + 0.3, 0, 0.06, 0.18, 0.24, m('wood', -1)),
  ];
  P('inn', p, { footprint: [4, 3], glow: [0, S / 2 + 0.4, 1.0] });
}

// ---------- smithy: 3x3, open gable front with the forge glowing inside ----------
{
  const L = 2.5, S = 2.4, H = 1.55, R = 1.4, T = 0.22, ST = m('stone', -1), DARK = m('slate', -2);
  const p: Part[] = [
    box(0, 0, 0, L, S, 0.05, m('dirt', -1)),
    box(-L / 2 + T / 2, 0, 0, T, S, H, ST), box(0, -S / 2 + T / 2, 0, L, T, H, ST), box(0, S / 2 - T / 2, 0, L, T, H, ST),
    // sooty interior faces
    box(-L / 2 + T + 0.01, 0, 0.05, 0.02, S - T * 2, H - 0.05, DARK), box(0, -S / 2 + T + 0.01, 0.05, L - T, 0.02, H - 0.05, DARK),
    // stonework on the long outer wall + a shuttered window
    ...[[-0.8, 0.3, 0], [0.2, 0.5, -2], [0.85, 0.2, 0], [-0.3, 0.95, -2], [0.6, 1.05, 0], [-0.95, 1.1, 0]].map(([u, z, b]) => onWall('y', u, S / 2, z, 0.34, 0.2, 0.02, m('stone', b))),
    ...win('y', -0.15, S / 2, 0.62, 0.42, 0.4),
    // open front: posts, lintel, hanging horseshoe
    box(L / 2 - 0.08, S / 2 - 0.1, 0, 0.18, 0.2, H, m('wood', -1)), box(L / 2 - 0.08, -S / 2 + 0.1, 0, 0.18, 0.2, H, m('wood', -1)), box(L / 2 - 0.06, 0, H - 0.16, 0.16, S, 0.18, m('wood', -1)),
    onWall('x', 0, L / 2 + 0.02, H + 0.36, 0.2, 0.2, 0.03, m('metal', 0)), onWall('x', 0, L / 2 + 0.02, H + 0.36, 0.09, 0.14, 0.04, m('wood', -2)),
    ...gable(L, S, H, R, { gable: m('wood', -2), roof: m('slate', -1) }),
    // forge: stone hearth, bed of coals, hood + stack through the roof
    box(0.45, -0.55, 0, 0.9, 0.8, 0.55, m('stone', 0)), box(0.45, -0.55, 0.55, 0.96, 0.86, 0.07, m('stone', -1)),
    box(0.5, -0.5, 0.62, 0.66, 0.56, 0.05, lit('flame', 1)), ell(0.56, -0.44, 0.68, 0.5, 0.42, 0.12, lit('flame', 2)), ell(0.64, -0.36, 0.7, 0.3, 0.26, 0.1, lit('flame', 3)), ell(0.7, -0.3, 0.71, 0.14, 0.12, 0.07, lit('flame', 4)),
    box(0.9, -0.14, 0.3, 0.012, 0.3, 0.2, lit('flame', 1)),
    box(0.05, -0.75, 1.15, 0.5, 0.4, 0.4, DARK), ...chimney(0.05, -0.75, H, H + R + 0.5, 0.44, true),
    // anvil on its block, quench tub, hammer
    cyl(0.75, 0.42, 0, 0.36, 0.3, m('wood', -1)), box(0.75, 0.42, 0.3, 0.16, 0.2, 0.1, m('metal', -1)), box(0.75, 0.42, 0.4, 0.2, 0.44, 0.11, m('metal', 0)),
    beam([0.75, 0.62, 0.455], [0.75, 0.82, 0.455], 0.1, m('metal', 0), 'cone'),
    cyl(1.0, -0.86, 0, 0.34, 0.36, m('wood', -1)), cyl(1.0, -0.86, 0.2, 0.36, 0.04, m('metal', -1)), cyl(1.0, -0.86, 0.34, 0.28, 0.03, m('water', -1)),
    beam([0.5, 0.8, 0.06], [0.2, 0.62, 0.06], 0.05, m('wood', 0)), box(0.2, 0.62, 0.02, 0.1, 0.16, 0.1, m('metal', -1)),
    // sign of the trade out front: a grindstone
    cyl(L / 2 + 0.3, 0.9, 0, 0, 0, ST),
  ].filter(q => q.size[2] > 0);
  P('smithy', flipXY(p), { footprint: [3, 3], glow: [-0.4, 0.7, 0.8] });
}

// ---------- chandlery: 3x2 candle shop ----------
{
  const L = 2.5, S = 1.56, H = 1.36, R = 1.15;
  const p: Part[] = [
    ...house({ L, S, wallH: H, rise: R, wall: DAUB }),
    ...door('y', -0.82, S / 2, 0.28, 0.46, 0.84), box(-0.82, S / 2 + 0.14, 0, 0.56, 0.28, 0.09, m('stone', 0)),
    // bay shop window crowded with candles
    onWall('y', 0.38, S / 2, 0.5, 1.2, 0.72, 0.05, m('wood', -1)),
    onWall('y', 0.38, S / 2, 0.56, 1.08, 0.6, 0.07, lit('flame', 3)), onWall('y', 0.38, S / 2, 0.56, 1.08, 0.14, 0.075, lit('flame', 2)),
    ...[-0.02, 0.2, 0.42, 0.62, 0.8].flatMap((u, i) => [onWall('y', u, S / 2, 0.6, 0.07, 0.16 + (i % 3) * 0.07, 0.08, m('bone', 0)), onWall('y', u, S / 2, 0.78 + (i % 3) * 0.07, 0.06, 0.08, 0.085, lit('flame', 4))]),
    onWall('y', 0.11, S / 2, 0.56, 0.04, 0.6, 0.09, m('wood', -1)), onWall('y', 0.65, S / 2, 0.56, 0.04, 0.6, 0.09, m('wood', -1)),
    onWall('y', 0.38, S / 2, 0.48, 1.26, 0.06, 0.14, m('wood', 0)),
    // striped awning
    ...[0, 1, 2, 3, 4].map(i => ({ shape: 'box' as const, pos: [-0.14 + i * 0.26, S / 2 + 0.22, 1.2] as [number, number, number], size: [0.26, 0.5, 0.04] as [number, number, number], rot: [0, 0, -24] as [number, number, number], mat: m(i % 2 ? 'bone' : 'heather', i % 2 ? -1 : 0) })),
    ...win('x', 0, L / 2, 0.62, 0.5, 0.46), ...win('x', 0, L / 2, H + 0.3, 0.26, 0.28, false),
    ...chimney(-0.7, -0.35, H + 0.2, H + R + 0.4, 0.3),
    // dipping rack by the gable: rows of tapers hung to dry
    box(L / 2 + 0.36, -0.36, 0, 0.06, 0.06, 0.95, m('wood', -1)), box(L / 2 + 0.36, 0.5, 0, 0.06, 0.06, 0.95, m('wood', -1)),
    ...[0.9, 0.58].flatMap(z => [box(L / 2 + 0.36, 0.07, z, 0.05, 0.92, 0.05, m('wood', 0)), ...[-0.26, -0.1, 0.06, 0.22, 0.38].map(v => box(L / 2 + 0.38, v, z - 0.24, 0.05, 0.05, 0.24, m('bone', z > 0.7 ? 1 : 0)))]),
    // hanging sign: a fat candle
    box(L / 2 + 0.25, 0.62, 1.42, 0.5, 0.04, 0.04, m('metal', -1)), box(L / 2 + 0.34, 0.62, 1.04, 0.3, 0.05, 0.34, m('wood', 0)),
    box(L / 2 + 0.34, 0.65, 1.08, 0.08, 0.012, 0.15, m('bone', 1)), box(L / 2 + 0.34, 0.65, 1.24, 0.08, 0.014, 0.08, lit('flame', 3)),
  ];
  P('chandlery', p, { footprint: [3, 2], glow: [0.38, S / 2 + 0.3, 0.86] });
}

// ---------- beacon tower: the lighthouse, 3x3, dark lamp room ----------
{
  const ST = (b = -1) => m('stone', b), IR = m('metal', -1);
  const drums: [number, number, number, number][] = [[0.3, 1.45, 2.36, -1], [1.75, 1.3, 2.2, -1], [3.05, 1.25, 2.04, -1], [4.3, 0.95, 1.9, -1]];
  const p: Part[] = [
    cyl(0, 0, 0, 2.8, 0.14, ST(-2)), cyl(0, 0, 0.14, 2.6, 0.16, ST(-1)),
    ...drums.map(([z, h, d, b]) => cyl(0, 0, z, d, h, ST(b))),
    // string courses + one faded band of old signal paint
    ...drums.map(([z, , d]) => cyl(0, 0, z - 0.02, d + 0.1, 0.08, ST(0))),
    cyl(0, 0, 3.4, 2.07, 0.5, m('rust', -1)),
    // door with steps, facing the lane (+y)
    box(0, 1.16, 0.3, 0.74, 0.14, 1.1, ST(0)), box(0, 1.2, 0.3, 0.52, 0.12, 0.92, m('wood', -1)), box(0, 1.22, 0.56, 0.52, 0.1, 0.05, IR), box(0, 1.22, 0.98, 0.52, 0.1, 0.05, IR),
    box(0, 1.42, 0, 0.8, 0.3, 0.2, ST(0)), box(0, 1.6, 0, 0.8, 0.3, 0.1, ST(-1)),
    // slit windows climbing the stair
    ...([[0.98, 0.5, 1.5], [0.2, 1.06, 2.5], [0.9, 0.42, 3.55], [0.3, 0.9, 4.5]] as const).flatMap(([x, y, z]) => [box(x, y, z, 0.26, 0.26, 0.46, ST(0)), box(x * 1.04, y * 1.04, z + 0.04, 0.2, 0.2, 0.36, m('slate', -2))]),
    // gallery: corbels, deck, iron rail
    cyl(0, 0, 5.2, 2.1, 0.12, ST(-2)), cyl(0, 0, 5.32, 2.5, 0.12, ST(0)),
    ...ring(16, 1.19, (x, y) => box(x, y, 5.44, 0.05, 0.05, 0.4, IR)),
    ...ring(16, 1.19, (x, y, i, a) => beam([x, y, 5.82], [Math.cos(a + Math.PI / 8) * 1.19, Math.sin(a + Math.PI / 8) * 1.19, 5.82], 0.045, IR, 'box')),
    // lamp room: dead glass in an iron cage
    cyl(0, 0, 5.44, 1.5, 0.3, IR), cyl(0, 0, 5.74, 1.36, 0.95, m('slate', -1)),
    ...ring(8, 0.69, (x, y) => box(x, y, 5.74, 0.07, 0.07, 0.95, IR), 0.2),
    cyl(0, 0, 6.2, 1.4, 0.05, IR),
    box(0.3, 0.62, 5.95, 0.16, 0.02, 0.4, m('slate', 1)), box(0.64, 0.22, 6.05, 0.02, 0.12, 0.3, m('slate', 0)),
    cyl(0, 0, 6.69, 1.6, 0.1, IR), cone(0, 0, 6.79, 1.7, 0.85, m('slate', -1)), cyl(0, 0, 7.5, 0.16, 0.16, IR), ell(0, 0, 7.74, 0.22, 0.22, 0.22, m('brass', -1)), cone(0, 0, 7.82, 0.08, 0.36, IR),
    // rocks + sea-thrift at the foot
    ell(1.1, -0.6, 0.12, 0.5, 0.4, 0.3, ST(-1)), ell(-0.9, 1.0, 0.1, 0.44, 0.36, 0.26, ST(-1)), ell(1.3, 0.3, 0.08, 0.3, 0.26, 0.2, ST(0)), ell(-0.6, 1.26, 0.1, 0.26, 0.2, 0.2, m('grass', -1)),
  ];
  P('beacon_tower', p, { footprint: [3, 3], glow: [0, 0, 6.2] });
}

// ---------- the sunken chapel: 4x4, listing into the marsh, bell tower at the back ----------
{
  const ST = (b = -1) => m('stone', b);
  const L = 2.5, S = 1.9, H = 1.45, R = 1.45;
  const lancet = (face: 'x' | 'y', u: number, at: number, z: number, glow = true): Part[] => [
    onWall(face, u, at, z - 0.04, 0.3, 0.66, 0.03, ST(0)), onWall(face, u, at, z, 0.2, 0.5, 0.045, glow ? lit('gloam', 2) : m('slate', -2)),
    ...(glow ? [onWall(face, u, at, z + 0.08, 0.1, 0.26, 0.05, lit('gloam', 3))] : []), onWall(face, u, at, z + 0.5, 0.12, 0.1, 0.045, glow ? lit('gloam', 2) : m('slate', -2)),
  ];
  const nave: Part[] = [
    ...house({ L, S, wallH: H, rise: R, wall: ST(-1), frame: false, plinth: 0.5 }),
    ...[[-0.9, 0.7, 0], [0.1, 1.05, -2], [0.75, 0.62, 0]].map(([u, z, b]) => onWall('y', u, S / 2, z, 0.3, 0.16, 0.02, ST(b))),
    // buttresses
    ...[-0.75, 0.25].map(u => box(u, S / 2 + 0.1, 0, 0.22, 0.24, H * 0.8, ST(-1))), ...[-0.75, 0.25].map(u => box(u, S / 2 + 0.07, H * 0.8, 0.22, 0.16, 0.14, ST(0))),
    ...lancet('y', -0.25, S / 2, 0.66), ...lancet('y', 0.78, S / 2, 0.66, false),
    // west door + rose window on the gable
    onWall('x', 0, L / 2, 0.36, 0.7, 0.94, 0.03, ST(0)), ...door('x', 0, L / 2, 0.36, 0.5, 0.84, m('wood', -2)),
    { shape: 'cylinder', pos: [L / 2 + 0.02, 0, H + 0.42], size: [0.46, 0.46, 0.05], rot: [0, 90, 0], mat: ST(0) },
    { shape: 'cylinder', pos: [L / 2 + 0.035, 0, H + 0.42], size: [0.32, 0.32, 0.05], rot: [0, 90, 0], mat: lit('gloam', 2) },
    { shape: 'cylinder', pos: [L / 2 + 0.045, 0, H + 0.42], size: [0.14, 0.14, 0.05], rot: [0, 90, 0], mat: lit('gloam', 3) },
    // a stone cross on the gable peak, snapped
    box(L / 2 + 0.05, 0, H + R + 0.1, 0.1, 0.1, 0.3, ST(0)), box(L / 2 + 0.05, 0.05, H + R + 0.26, 0.1, 0.22, 0.09, ST(0)),
  ];
  const TW = 1.25, TH = 3.5, tx = -L / 2 - TW / 2 + 0.2;
  const tower: Part[] = [
    box(tx, 0, 0, TW + 0.12, TW + 0.12, 0.6, ST(-2)), box(tx, 0, 0.6, TW, TW, TH - 0.6, ST(-1)),
    box(tx, 0, 2.2, TW + 0.08, TW + 0.08, 0.1, ST(0)), box(tx, 0, TH, TW + 0.14, TW + 0.14, 0.12, ST(0)),
    ...[[0.2, 1.0, 0], [-0.25, 1.6, -2], [0.3, 1.9, 0]].map(([u, z, b]) => onWall('y', tx + u, TW / 2, z, 0.3, 0.16, 0.02, ST(b))),
    ...lancet('y', tx, TW / 2, 1.1, false),
    // belfry openings with the cracked bell hanging dark inside
    onWall('y', tx, TW / 2, 2.5, 0.6, 0.8, 0.02, m('slate', -2)), onWall('x', 0, tx + TW / 2, 2.5, 0.6, 0.8, 0.02, m('slate', -2)),
    onWall('y', tx, TW / 2, 2.66, 0.34, 0.4, 0.035, m('brass', -2)), onWall('y', tx, TW / 2, 2.6, 0.42, 0.1, 0.04, m('brass', -2)), onWall('y', tx + 0.06, TW / 2, 2.7, 0.035, 0.3, 0.045, m('slate', -2)),
    onWall('x', 0, tx + TW / 2, 2.66, 0.34, 0.4, 0.035, m('brass', -1)), onWall('x', 0, tx + TW / 2, 2.6, 0.42, 0.1, 0.04, m('brass', -1)),
    // broach spire, slates slipping
    ...move(gable(TW + 0.1, TW + 0.1, 0, 1.5, { gable: ST(-1), over: 0.1, overEnd: 0.06 }), tx, 0, TH + 0.12),
    box(tx, 0, TH + 1.66, 0.07, 0.07, 0.4, m('metal', -1)), box(tx, 0, TH + 1.88, 0.07, 0.26, 0.06, m('metal', -1)),
  ];
  // the whole church lists toward the camera and has sunk past its plinth
  const sunk = xform([...nave, ...tower], { rot: [0, 2.5, 4], pos: [0.45, -0.1, -0.42] });
  const marsh: Part[] = [
    ell(0.5, 1.3, 0.0, 2.6, 1.3, 0.06, m('water', -2)), ell(1.9, 0.1, 0.0, 1.0, 2.0, 0.06, m('water', -2)),
    ell(-0.3, 1.2, 0.04, 0.8, 0.5, 0.2, m('marsh', -1)), ell(1.0, 1.15, 0.03, 0.7, 0.4, 0.16, m('marsh', 0)), ell(1.9, 0.5, 0.03, 0.5, 0.6, 0.16, m('marsh', -1)), ell(1.85, -0.6, 0.03, 0.5, 0.5, 0.14, m('marsh', -1)),
    ell(-1.5, 0.9, 0.05, 0.8, 0.5, 0.24, m('marsh', -1)),
    ...([[0.2, 1.55], [0.32, 1.48], [1.5, 1.2], [2.0, 0.9], [2.08, 1.0], [-0.9, 1.4], [1.95, -0.2]] as const).flatMap(([x, y], i) => [beam([x, y, 0], [x + 0.04, y, 0.5 + (i % 3) * 0.14], 0.05, m('marsh', i % 2)), cyl(x + 0.04, y, 0.46 + (i % 3) * 0.14, 0.09, 0.16, m('wood', -1))]),
    // a drowned headstone and a guttered candle
    box(1.2, 1.5, 0, 0.3, 0.1, 0.34, ST(0), [0, 0, 12]), ...candle(0.9, 1.6, 0, 0.1, false),
  ];
  P('chapel', [...sunk, ...marsh], { footprint: [4, 4], glow: [-0.2, 1.0, 0.7] });
}
export { cone, fire };
