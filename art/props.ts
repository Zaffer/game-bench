// GLOAMWICK props & buildings — static frames baked from primitive models (art/propmodels/*).
//
// Conventions for consumers:
//   * Every frame is anchored at its ground-contact point = the CENTRE of its footprint rectangle.
//     A prop covering tiles [tx, tx+fw) x [ty, ty+fh) is placed at (tx + fw/2, ty + fh/2).
//   * meta.footprint = [fw, fh] (tiles along x, along y) is present for anything wider than one tile.
//   * meta.glow = [x, y, z] (model space, world units) marks the light source of lit props (put the LightSpec there).
//   * meta.height = model height in world units; meta.flat = true for ground-hugging pieces (bridges, rails).
//   * "_x" pieces run along world x (screen down-right), "_y" along world y (screen down-left). Wall-like pieces
//     tile seamlessly: neighbouring segments share no outline on their joints.
import type { BakeSource, Frame, Part } from '../tools/bake/api';
import { renderParts, trimFrame } from '../tools/bake/render';
import type { PropDef } from './propmodels/kit';
import { defs as nature } from './propmodels/nature';
import { defs as walls } from './propmodels/walls';
import { defs as lights } from './propmodels/lights';
import { defs as village } from './propmodels/village';
import { defs as buildings } from './propmodels/buildings';
import { defs as dungeon } from './propmodels/dungeon';
import { defs as farm } from './propmodels/farm';

export const PROP_GROUPS: Record<string, PropDef[]> = { nature, walls, lights, buildings, village, dungeon, farm };
export const PROP_DEFS: PropDef[] = Object.values(PROP_GROUPS).flat();

const PX = 23.2;   // conservative px per world unit for bounding spheres
function extent(parts: Part[], yaw: number, shadow: boolean) {
  const c = Math.cos((yaw * Math.PI) / 180), s = Math.sin((yaw * Math.PI) / 180);
  let x0 = 0, y0 = 0, x1 = 0, y1 = 0, top = 0;
  for (const p of parts) {
    const x = p.pos[0] * c - p.pos[1] * s, y = p.pos[0] * s + p.pos[1] * c, z = p.pos[2];
    const r = Math.hypot(p.size[0], p.size[1], p.size[2]) * 0.5;
    const sx = (x - y) * 16, sy = (x + y) * 8 - z * 20, rr = r * PX + 3;
    x0 = Math.min(x0, sx - rr); x1 = Math.max(x1, sx + rr); y0 = Math.min(y0, sy - rr); y1 = Math.max(y1, sy + rr);
    top = Math.max(top, z + p.size[2] * 0.5);
    if (shadow) { const zt = Math.max(0, z + r); x1 = Math.max(x1, sx + rr + zt * 12); y0 = Math.min(y0, (x + y) * 8 - rr - zt * 4); y1 = Math.max(y1, (x + y) * 8 + rr); }
  }
  return { x0: Math.floor(x0), y0: Math.floor(y0), x1: Math.ceil(x1), y1: Math.ceil(y1), top };
}

/** Screen offsets of the neighbouring segments a tiling piece joins onto. */
const NEIGHBOURS: Record<string, [number, number][]> = {
  x: [[16, 8], [-16, -8]], y: [[-16, 8], [16, -8]], xy: [[16, 8], [-16, -8], [-16, 8], [16, -8]],
};

export function bakeProp(d: PropDef): Frame {
  const yaw = d.yaw ?? 0, shadow = !!d.shadow;
  const e = extent(d.parts, yaw, shadow);
  const w = e.x1 - e.x0 + 2, h = e.y1 - e.y0 + 2, ax = -e.x0 + 1, ay = -e.y0 + 1;
  const r = renderParts(d.parts, { w, h, ax, ay, yaw, shadow, outline: true });
  if (d.tile) {
    // Joints between segments must stay clean: drop every outer-outline pixel that a neighbouring segment's body would
    // touch, so rows read as one continuous wall while the free top/bottom edges keep their line.
    const body = renderParts(d.parts, { w, h, ax, ay, yaw, outline: false });
    const A = r.data, B = body.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (A[i + 3] === 0 || B[i + 3] !== 0) continue;   // not an outer-outline pixel
      for (const [ox, oy] of NEIGHBOURS[d.tile]) {
        const nx = x - ox, ny = y - oy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        if (B[(ny * w + nx) * 4 + 3] !== 0) { A[i + 3] = 0; A[i] = A[i + 1] = A[i + 2] = 0; break; }
      }
    }
  }
  const f = trimFrame({ name: d.id, w: r.w, h: r.h, data: r.data, ax: Math.round(r.ax), ay: Math.round(r.ay) } as Frame);
  const meta: Record<string, unknown> = { height: Math.round(e.top * 100) / 100 };
  if (d.footprint && (d.footprint[0] > 1 || d.footprint[1] > 1)) meta.footprint = d.footprint;
  if (d.glow) meta.glow = d.glow;
  if (d.flat) meta.flat = true;
  if (d.tile) meta.tile = d.tile;
  f.meta = meta;
  return f;
}

export const source: BakeSource = {
  name: 'props',
  frames(): Frame[] {
    const seen = new Set<string>();
    return PROP_DEFS.map(d => {
      if (seen.has(d.id)) throw new Error(`[props] duplicate frame id ${d.id}`);
      seen.add(d.id);
      return bakeProp(d);
    });
  },
};
