// Light sources: street lamps, waylamps (checkpoints), braziers, candles, campfires, the beacon lens.
import type { Part } from '../../tools/bake/api';
import { type PropDef, type M, m, lit, box, cyl, cone, ell, beam, onWall, fire, candle, ring } from './kit';

export const defs: PropDef[] = [];
const P = (id: string, parts: Part[], o: Partial<PropDef> = {}) => defs.push({ id: 'prop/' + id, parts, ...o });

const IRON = m('metal', -1);
/** square lantern: iron cage around a glass box. z0 = underside. `on` = lamplit. Returns parts; top at z0 + h + cap. */
export function lantern(x: number, y: number, z0: number, w: number, h: number, on: boolean, frame: M = IRON, capM: M = IRON): Part[] {
  const g = w * 0.5, p: Part[] = [];
  p.push(box(x, y, z0, w + 0.08, w + 0.08, 0.05, frame));
  p.push(box(x, y, z0 + 0.05, w, w, h, on ? lit('flame', 3) : m('slate', -1)));
  if (on) {
    p.push(box(x, y + g, z0 + 0.05, w * 0.5, 0.012, h * 0.62, lit('flame', 4)), box(x + g, y, z0 + 0.05, 0.012, w * 0.5, h * 0.62, lit('flame', 4)));
    p.push(box(x, y + g, z0 + 0.05 + h * 0.84, w, 0.012, h * 0.16, lit('flame', 2)), box(x + g, y, z0 + 0.05 + h * 0.84, 0.012, w, h * 0.16, lit('flame', 2)));
  } else {
    p.push(box(x - w * 0.12, y + g, z0 + 0.05 + h * 0.5, w * 0.2, 0.012, h * 0.3, m('slate', 1)));
  }
  for (const [cx, cy] of [[g, g], [-g, g], [g, -g]] as const) p.push(box(x + cx, y + cy, z0 + 0.05, 0.035, 0.035, h, frame));
  p.push(box(x, y, z0 + 0.05 + h, w + 0.1, w + 0.1, 0.04, frame));
  p.push(cone(x, y, z0 + 0.09 + h, w + 0.16, w * 0.62, capM));
  return p;
}

// ---------- village street lamp ----------
function lampPost(on: boolean): Part[] {
  return [
    box(0, 0, 0, 0.4, 0.4, 0.1, m('stone', -1)), box(0, 0, 0.1, 0.26, 0.26, 0.2, IRON), cyl(0, 0, 0.3, 0.17, 0.08, m('metal', 0)),
    cyl(0, 0, 0.38, 0.09, 1.2, IRON), cyl(0, 0, 0.95, 0.13, 0.06, m('metal', 0)),
    // ladder bar + scroll brackets under the lantern
    box(0, 0, 1.4, 0.42, 0.045, 0.045, IRON), cyl(0, 0, 1.52, 0.14, 0.06, m('metal', 0)),
    beam([0.11, 0, 1.44], [0.16, 0, 1.62], 0.035, IRON, 'box'), beam([-0.11, 0, 1.44], [-0.16, 0, 1.62], 0.035, IRON, 'box'),
    ...lantern(0, 0, 1.6, 0.3, 0.36, on),
    ell(0, 0, 2.27, 0.08, 0.08, 0.1, m('brass', 0)),
  ];
}
P('lamp_post_lit', lampPost(true), { glow: [0, 0, 1.85] });
P('lamp_post_unlit', lampPost(false));

// ---------- waylamp: cairn shrine + great brass lantern (the checkpoint) ----------
function waylamp(on: boolean): Part[] {
  const B = (b = 0) => m('brass', b);
  const p: Part[] = [
    // cairn: flat stones, each a little skewed
    ell(0, 0, 0.1, 1.0, 0.94, 0.26, m('stone', -1)), box(0.03, -0.02, 0.1, 0.7, 0.66, 0.2, m('stone', -1), [14, 0, 0]),
    box(-0.02, 0.02, 0.28, 0.6, 0.56, 0.17, m('stone', 0), [-9, 0, 0]), box(0.02, 0, 0.44, 0.48, 0.46, 0.14, m('stone', -1), [22, 0, 0]),
    box(0, 0, 0.57, 0.38, 0.38, 0.09, m('stone', 0), [4, 0, 0]),
    ell(0.42, 0.3, 0.07, 0.26, 0.22, 0.16, m('stone', -1)), ell(-0.34, 0.42, 0.06, 0.22, 0.2, 0.14, m('stone', 0)), ell(0.5, -0.2, 0.06, 0.2, 0.2, 0.13, m('stone', -1)),
    // moss + a prayer ribbon weighted under the top stone
    ell(-0.24, 0.2, 0.3, 0.26, 0.2, 0.1, m('grass', -1)),
    onWall('y', 0.1, 0.23, 0.26, 0.07, 0.2, 0.012, m('heather', 0)), onWall('x', -0.06, 0.24, 0.22, 0.07, 0.24, 0.012, m('heather', 1)),
    // lantern foot
    cyl(0, 0, 0.66, 0.4, 0.05, B(-2)), cyl(0, 0, 0.71, 0.3, 0.05, B(-1)),
    // glass drum
    cyl(0, 0, 0.76, 0.4, 0.44, on ? lit('flame', 3) : m('gloam', -1)),
  ];
  if (on) {
    p.push(ell(0.1, 0.1, 0.96, 0.26, 0.26, 0.34, lit('flame', 4)));                // the wick's heart, pressed to the glass
    p.push(cyl(0, 0, 0.76, 0.405, 0.07, lit('flame', 2)), cyl(0, 0, 1.13, 0.405, 0.07, lit('flame', 2)));
  } else {
    p.push(ell(0.1, 0.12, 1.0, 0.16, 0.16, 0.22, m('gloam', 1)));                    // cold glint
  }
  // cage: four dark brass ribs + a hoop
  p.push(...ring(4, 0.205, (x, y) => box(x, y, 0.76, 0.045, 0.045, 0.44, B(-2)), 0.3));
  p.push(cyl(0, 0, 0.96, 0.42, 0.035, B(-2)));
  // crown, flared cap, carrying ring
  p.push(cyl(0, 0, 1.2, 0.5, 0.05, B(-1)), cone(0, 0, 1.25, 0.56, 0.26, B(-1)), cyl(0, 0, 1.42, 0.15, 0.08, B(-1)));
  p.push(beam([-0.1, 0, 1.48], [-0.1, 0, 1.66], 0.04, B(-1), 'box'), beam([0.1, 0, 1.48], [0.1, 0, 1.66], 0.04, B(-1), 'box'), box(0, 0, 1.65, 0.24, 0.04, 0.045, B(0)));
  // offerings: candle stubs on the cairn steps, a coin
  p.push(...candle(0.3, 0.12, 0.28, 0.1, on), ...candle(-0.12, 0.33, 0.2, 0.14, on), ...candle(0.36, -0.14, 0.2, 0.07, false));
  p.push(cyl(0.16, 0.36, 0.2, 0.07, 0.015, B(1)));
  return p;
}
P('waylamp_lit', waylamp(true), { glow: [0, 0, 1.0] });
P('waylamp_unlit', waylamp(false));

// ---------- brazier ----------
function brazier(on: boolean): Part[] {
  const p: Part[] = [
    ...ring(3, 0.26, (x, y) => beam([x, y, 0], [x * 0.35, y * 0.35, 0.66], 0.06, IRON, 'box'), 0.5),
    cyl(0, 0, 0.3, 0.3, 0.04, IRON),
    cone(0, 0, 0.5, 0.2, -0.0001, IRON), cyl(0, 0, 0.6, 0.4, 0.06, IRON), cyl(0, 0, 0.66, 0.54, 0.14, m('metal', -1)), cyl(0, 0, 0.8, 0.6, 0.045, m('metal', 0)),
    cyl(0, 0, 0.83, 0.5, 0.03, on ? lit('flame', 1) : m('slate', -2)),
  ].filter(q => q.size[2] > 0);
  if (on) p.push(ell(0.05, 0.05, 0.86, 0.3, 0.3, 0.08, lit('flame', 2)), ...fire(-0.03, -0.03, 0.84, 0.36), ell(-0.14, 0.1, 0.87, 0.1, 0.1, 0.06, lit('flame', 3)));
  else p.push(ell(0.06, 0.02, 0.86, 0.16, 0.14, 0.08, m('slate', -1)), ell(-0.1, 0.08, 0.86, 0.14, 0.12, 0.07, m('slate', 0)));
  return p;
}
P('brazier_lit', brazier(true), { glow: [0, 0, 1.0] });
P('brazier_unlit', brazier(false));

// ---------- candle cluster ----------
P('candles', [
  ell(0, 0, 0.015, 0.5, 0.46, 0.05, m('bone', -1)),
  ...candle(0, 0, 0.02, 0.34, true, 0.09), ...candle(0.14, 0.08, 0.02, 0.2, true, 0.08), ...candle(-0.1, 0.14, 0.02, 0.26, true, 0.08),
  ...candle(0.06, 0.2, 0.02, 0.1, true, 0.07), ...candle(-0.16, -0.04, 0.02, 0.15, true, 0.07), ...candle(0.2, -0.08, 0.02, 0.12, true, 0.07),
], { glow: [0, 0, 0.35] });

// ---------- campfire ----------
function campfire(on: boolean): Part[] {
  const p: Part[] = [
    ell(0, 0, 0.01, 0.8, 0.8, 0.04, m(on ? 'dirt' : 'slate', -1)),
    ...ring(8, 0.37, (x, y, i) => ell(x, y, 0.06, i % 2 ? 0.2 : 0.16, i % 2 ? 0.17 : 0.2, i % 3 ? 0.14 : 0.18, m('stone', i % 2 ? -1 : 0)), 0.3),
  ];
  const lg = m('wood', on ? -1 : -2);
  p.push(beam([-0.24, -0.1, 0.05], [0.14, 0.1, 0.24], 0.1, lg), beam([0.22, -0.16, 0.05], [-0.1, 0.1, 0.26], 0.1, lg), beam([0, 0.26, 0.05], [0, -0.1, 0.28], 0.1, lg));
  if (on) p.push(ell(0, 0, 0.07, 0.34, 0.34, 0.1, lit('flame', 1)), ...fire(-0.04, -0.04, 0.12, 0.4), ell(0.16, 0.02, 0.1, 0.1, 0.1, 0.06, lit('flame', 3)));
  else p.push(ell(0.02, 0.02, 0.06, 0.34, 0.34, 0.08, m('slate', 0)), ell(0.08, 0.1, 0.09, 0.1, 0.1, 0.05, m('bone', -1)));
  return p;
}
P('campfire_lit', campfire(true), { glow: [0, 0, 0.4] });
P('campfire_unlit', campfire(false));

// ---------- the beacon lens: brass-and-glass beehive on a geared turntable ----------
{
  const B = (b = 0) => m('brass', b), G = (b = 0) => m('salt', b);
  const p: Part[] = [
    cyl(0, 0, 0, 1.6, 0.16, m('stone', -1)), cyl(0, 0, 0.16, 1.3, 0.2, B(-1)), cyl(0, 0, 0.36, 1.42, 0.07, B(0)),
    ...ring(12, 0.71, (x, y) => box(x, y, 0.36, 0.09, 0.09, 0.1, B(-1))),
    cyl(0, 0, 0.43, 1.0, 0.14, B(-1)),
    // glass beehive: three drums stepping inward
    cyl(0, 0, 0.57, 1.02, 0.34, G(-2)), cyl(0, 0, 0.91, 1.12, 0.62, G(-1)), cyl(0, 0, 1.53, 1.0, 0.3, G(-2)), cyl(0, 0, 1.83, 0.74, 0.2, G(-2)),
    // brass hoops
    cyl(0, 0, 0.88, 1.16, 0.05, B(0)), cyl(0, 0, 1.52, 1.16, 0.05, B(0)), cyl(0, 0, 1.82, 1.03, 0.04, B(-1)), cyl(0, 0, 2.02, 0.78, 0.05, B(0)),
    // ribs
    ...ring(8, 0.57, (x, y) => box(x, y, 0.57, 0.05, 0.05, 0.97, B(-1)), 0.2),
    // bullseyes on the two camera-facing sides, each cupping an ember of the old flame
    ell(0, 0.55, 1.22, 0.46, 0.1, 0.5, G(1)), ell(0, 0.58, 1.22, 0.26, 0.08, 0.28, lit('salt', 4)), ell(0, 0.6, 1.22, 0.12, 0.06, 0.13, lit('flame', 3)),
    ell(0.55, 0, 1.22, 0.1, 0.46, 0.5, G(0)), ell(0.58, 0, 1.22, 0.08, 0.26, 0.28, lit('salt', 3)), ell(0.6, 0, 1.22, 0.06, 0.12, 0.13, lit('flame', 2)),
    // crown
    cone(0, 0, 2.07, 0.8, 0.34, B(-1)), cyl(0, 0, 2.36, 0.12, 0.12, B(0)), ell(0, 0, 2.54, 0.16, 0.16, 0.16, B(1)),
  ];
  P('beacon_lens', p, { footprint: [2, 2], glow: [0, 0, 1.25] });
}
export { onWall };
