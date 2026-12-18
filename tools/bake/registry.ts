import type { Scene, RenderOpts } from './sdf';
export interface AnimDef { n: number; fps: number; loop: boolean }
export interface ModelDef {
  name: string;
  anims: Record<string, AnimDef>;
  /** 8 (facing 0 = +x world/east, increasing clockwise on screen toward +y/south) or 1 */
  dirs: number;
  opts: RenderOpts;
  /** blob shadow radius in world units (0/undefined = none) */
  shadow?: number;
  build: (s: Scene, anim: string, frame: number, n: number, facing: number) => void;
}
export const MODELS: ModelDef[] = [];
export function reg(m: ModelDef) {
  if (MODELS.some((x) => x.name === m.name)) throw new Error('duplicate model ' + m.name);
  MODELS.push(m);
}
/** Static single-frame prop helper. */
export function prop(name: string, cw: number, ch: number, build: (s: Scene, frame: number, n: number) => void, o: { frames?: number; fps?: number; ay?: number; ax?: number; shadow?: number; dq?: number } = {}) {
  reg({ name, anims: { idle: { n: o.frames ?? 1, fps: o.fps ?? 6, loop: true } }, dirs: 1, opts: { cw, ch, ax: o.ax, ay: o.ay ?? Math.floor(ch * 0.8), dq: o.dq }, shadow: o.shadow, build: (s, _a, f, n) => build(s, f, n) });
}
