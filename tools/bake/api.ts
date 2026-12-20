// Contract between art sources and the atlas packer. Integrator-owned.
import type { AnimMeta } from '../../src/core/types';
/** One baked image. `data` is RGBA8 (non-premultiplied), row-major, w*h*4. (ax, ay) = anchor pixel inside this frame. */
export interface Frame { name: string; w: number; h: number; data: Uint8ClampedArray; ax: number; ay: number; meta?: Record<string, unknown> }
/** An art module. `frames()` may be slow (it runs at build time only). */
export interface BakeSource {
  name: string;
  frames(): Frame[];
  anims?(): Record<string, Record<string, AnimMeta>>;
}

// ---------- primitive-model DSL (implemented by tools/bake/render.ts, used by art/*.ts) ----------
// Model space = world units (1 = one tile edge ≈ 22.6 px on screen), x/y on the ground plane, z up, origin = ground-contact anchor.
// The camera is the game's fixed 2:1 dimetric view; `yaw` rotates the model about z (0 = facing +x, i.e. toward screen SE).
import type { RampName } from '../../art/palette';
export interface Mat {
  ramp: RampName;
  /** write alpha=254 so the renderer recolours it per player */
  accent?: boolean;
  /** ignore lighting: always use this ramp index (glowing things) */
  emissive?: number;
  /** bias the lit tone -2..2 (e.g. dark cloth) */
  bias?: number;
  /** ordered-dither between bands for large flat surfaces */
  dither?: boolean;
}
export interface Part {
  shape: 'box' | 'ellipsoid' | 'cylinder' | 'cone' | 'capsule';
  /** centre of the part */
  pos: [number, number, number];
  /** full extents along local x,y,z (cylinder/cone/capsule axis = local z) */
  size: [number, number, number];
  /** intrinsic rotation in degrees: yaw (about z), then pitch (about y), then roll (about x) */
  rot?: [number, number, number];
  mat: Mat | RampName;
}
export interface RenderOpts {
  /** output frame size in px (before trimming) and where the model origin lands inside it */
  w: number; h: number; ax: number; ay: number;
  yaw?: number;            // degrees
  outline?: boolean;       // default true
  shadow?: boolean;        // bake a soft dithered ground shadow (props only; characters get runtime blob shadows)
}
export type RenderPartsFn = (parts: Part[], opts: RenderOpts) => { w: number; h: number; data: Uint8ClampedArray; ax: number; ay: number };
