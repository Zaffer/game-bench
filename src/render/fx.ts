// Fx: pooled particles, slash crescents, floating text, ground telegraphs, trauma screen shake, screen flash.
// Everything lives in preallocated pools; update()/draw() never allocate.
import { G } from '../core/game';
import type { Entity, Fx, ParticleKind, Renderer } from '../core/types';
import type { RendererX } from './renderer';

/** Fx + the camera-shake offset (internal px) that this module's View applies to the camera. */
export interface FxX extends Fx {
  readonly shakeX: number; readonly shakeY: number;
  /** screen-edge vignette pulse (player hurt): reads as pain without washing out the fight */
  edge(color: number, alpha: number, dur: number): void;
  /** 4-ray impact star at a hit point; size in px (3..9) */
  impact(x: number, y: number, z: number, color: number, size: number): void;
}

const MAXP = 2048, PS = 12;     // particle stride: x y z vx vy vz life maxLife size seed grav drag
const MAX_SLASH = 32, MAX_TEXT = 48, MAX_TELE = 48, MAX_IMP = 24, IMP_T = 0.1;

const K_SPARK = 0, K_BLOOD = 1, K_DUST = 2, K_EMBER = 3, K_SMOKE = 4, K_LEAF = 5, K_SPLASH = 6, K_WAX = 7, K_GLOAM = 8,
  K_LIGHT = 9, K_SHARD = 10, K_HEART = 11, K_NOTE = 12, K_STAR = 13, K_FEATHER = 14, K_BUBBLE = 15;
const KIND_INDEX: Record<ParticleKind, number> = {
  spark: K_SPARK, blood: K_BLOOD, dust: K_DUST, ember: K_EMBER, smoke: K_SMOKE, leaf: K_LEAF, splash: K_SPLASH, wax: K_WAX,
  gloam: K_GLOAM, light: K_LIGHT, shard: K_SHARD, heart: K_HEART, note: K_NOTE, star: K_STAR, feather: K_FEATHER, bubble: K_BUBBLE,
};
const KIND_NAMES: ParticleKind[] = ['spark', 'blood', 'dust', 'ember', 'smoke', 'leaf', 'splash', 'wax', 'gloam', 'light', 'shard',
  'heart', 'note', 'star', 'feather', 'bubble'];

interface KindDef {
  speed: number; up: number; life: number; grav: number; drag: number; size: number;
  colors: number[]; emissive: boolean;
  /** ground behaviour: 0 = die, 1 = stick (blood, wax), 2 = bounce (shards, sparks) */
  ground: number;
}
// Colours come straight from the master palette ramps.
const KINDS: KindDef[] = [
  /* spark   */ { speed: 5.2, up: 3.0, life: 0.34, grav: 11, drag: 2.2, size: 1, colors: [0xffe08a, 0xf5a93b, 0xf2ead2], emissive: true, ground: 2 },
  /* blood   */ { speed: 2.6, up: 2.6, life: 0.75, grav: 13, drag: 1.4, size: 2, colors: [0x8f1f33, 0xc7383e, 0x56142a], emissive: false, ground: 1 },
  /* dust    */ { speed: 1.3, up: 0.5, life: 0.5, grav: -0.5, drag: 4.5, size: 2, colors: [0x9c8a80, 0x735846, 0xcfc0a8], emissive: false, ground: 0 },
  /* ember   */ { speed: 0.6, up: 1.3, life: 1.5, grav: -0.9, drag: 1.1, size: 1, colors: [0xf5a93b, 0xde6f1c, 0xffe08a], emissive: true, ground: 0 },
  /* smoke   */ { speed: 0.4, up: 0.9, life: 1.4, grav: -0.6, drag: 1.3, size: 2, colors: [0x34344a, 0x555a70, 0x262436], emissive: false, ground: 0 },
  /* leaf    */ { speed: 1.2, up: 1.4, life: 1.9, grav: 2.4, drag: 2.6, size: 2, colors: [0x4f8042, 0x2f5a35, 0x86a854, 0x8d431c], emissive: false, ground: 1 },
  /* splash  */ { speed: 2.2, up: 3.6, life: 0.5, grav: 13, drag: 1.0, size: 2, colors: [0x7ab8c8, 0x3a7ea8, 0xe3f4f1], emissive: false, ground: 0 },
  /* wax     */ { speed: 1.4, up: 2.4, life: 0.95, grav: 11, drag: 1.0, size: 2, colors: [0xf2ead2, 0xf7e07a, 0xcfc0a8], emissive: false, ground: 1 },
  /* gloam   */ { speed: 0.7, up: 0.7, life: 1.25, grav: -0.5, drag: 1.6, size: 2, colors: [0x7a5bb0, 0x49367d, 0xb79ae0], emissive: false, ground: 0 },
  /* light   */ { speed: 0.5, up: 0.8, life: 1.0, grav: -0.7, drag: 2.0, size: 1, colors: [0xffe08a, 0xf2ead2, 0xf7e07a], emissive: true, ground: 0 },
  /* shard   */ { speed: 4.0, up: 3.2, life: 0.75, grav: 15, drag: 0.8, size: 2, colors: [0x8189a0, 0xb5bcc9, 0x555a70], emissive: false, ground: 2 },
  /* heart   */ { speed: 0.3, up: 1.1, life: 1.25, grav: -0.25, drag: 2.0, size: 1, colors: [0xef6e5a, 0xd593ae], emissive: true, ground: 0 },
  /* note    */ { speed: 0.35, up: 1.0, life: 1.3, grav: -0.2, drag: 2.0, size: 1, colors: [0xf7e07a, 0xe3f4f1, 0x7ab8c8], emissive: true, ground: 0 },
  /* star    */ { speed: 2.0, up: 1.6, life: 0.6, grav: 0, drag: 3.2, size: 1, colors: [0xf2ead2, 0xf7e07a, 0xffe08a], emissive: true, ground: 0 },
  /* feather */ { speed: 1.0, up: 1.6, life: 2.1, grav: 1.7, drag: 3.0, size: 2, colors: [0xf2ead2, 0xcfc0a8, 0xb5bcc9], emissive: false, ground: 1 },
  /* bubble  */ { speed: 0.4, up: 1.0, life: 1.0, grav: -1.3, drag: 2.2, size: 2, colors: [0x7ab8c8, 0x9fcbd3, 0x3a7ea8], emissive: false, ground: 0 },
];

// visual-only randomness: never touches the gameplay rng (keeps sim deterministic)
let rs = 0x9e3779b9;
function rnd(): number { rs ^= rs << 13; rs >>>= 0; rs ^= rs >>> 17; rs ^= rs << 5; rs >>>= 0; return rs / 4294967296; }
function hash1(n: number): number { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function smoothNoise(t: number, seed: number): number {
  const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f);
  return (hash1(i + seed) * (1 - u) + hash1(i + 1 + seed) * u) * 2 - 1;
}

export function createFx(): FxX {
  // ---- particles ----
  const pf = new Float32Array(MAXP * PS), pColor = new Uint32Array(MAXP), pKind = new Uint8Array(MAXP), pFrame = new Int32Array(MAXP);
  let pn = 0;
  // ---- slashes ----
  const sf = new Float32Array(MAX_SLASH * 8), sColor = new Uint32Array(MAX_SLASH);   // x y z angle arc range life maxLife
  let sn = 0;
  // ---- float texts ----
  const tStr: string[] = new Array(MAX_TEXT).fill('');
  const tf = new Float32Array(MAX_TEXT * 7), tColor = new Uint32Array(MAX_TEXT), tBig = new Uint8Array(MAX_TEXT);   // x y z life maxLife drift _
  let tn = 0;
  // ---- telegraphs ----
  const gf = new Float32Array(MAX_TELE * 10), gColor = new Uint32Array(MAX_TELE), gShape = new Uint8Array(MAX_TELE);  // x y r r2 angle arc len width t dur
  const gFollow: (Entity | null)[] = new Array(MAX_TELE).fill(null);
  const gHas = new Uint8Array(MAX_TELE);    // bit0 r, bit1 r2, bit2 arc, bit3 len, bit4 width
  let gn = 0;
  const SHAPES = ['circle', 'ring', 'cone', 'rect', 'line'] as const;
  const dp: { r?: number; r2?: number; angle?: number; arc?: number; len?: number; width?: number; color: number; alpha: number; fill?: number } =
    { color: 0, alpha: 1 };
  const topt = { alpha: 1, scale: 1, outline: true, align: 'center' as const };
  // ---- shake / flash ----
  let trauma = 0, kickX = 0, kickY = 0, shakeT = 0, shakeX = 0, shakeY = 0;
  let flColor = 0, flAlpha = 0, flDur = 0, flT = 0;
  let egColor = 0, egAlpha = 0, egDur = 0, egT = 0;
  const imf = new Float32Array(MAX_IMP * 5), imColor = new Uint32Array(MAX_IMP);   // x y z size life
  let imn = 0;
  let clock = 0;
  // ---- optional atlas frames for particle kinds (fx/<kind> or fx_<kind>) ----
  let framesFor: unknown = null;
  const kindFrame = new Int32Array(KINDS.length).fill(-1);

  function localPlayers(): number {
    let n = 0;
    const pl = G.players;
    if (pl) for (let i = 0; i < pl.length; i++) { const p = pl[i].player; if (p && p.local) n++; }
    return n < 1 ? 1 : n;
  }

  function update(dt: number): void {
    if (dt <= 0) return;
    clock += dt;
    // particles
    for (let i = 0; i < pn;) {
      const o = i * PS;
      const life = pf[o + 6] - dt;
      if (life <= 0) {
        // swap-remove
        pn--;
        if (i !== pn) { pf.copyWithin(o, pn * PS, pn * PS + PS); pColor[i] = pColor[pn]; pKind[i] = pKind[pn]; pFrame[i] = pFrame[pn]; }
        continue;
      }
      pf[o + 6] = life;
      const kind = pKind[i], seed = pf[o + 9];
      const drag = Math.max(0, 1 - pf[o + 11] * dt);
      let vx = pf[o + 3] * drag, vy = pf[o + 4] * drag, vz = pf[o + 5] - pf[o + 10] * dt;
      if (kind === K_LEAF || kind === K_FEATHER) {
        // flutter: falls slowly, slides side to side along the screen's horizontal
        const s = Math.sin(clock * (kind === K_LEAF ? 5.5 : 3.4) + seed * 40) * (kind === K_LEAF ? 0.9 : 1.3);
        vx += s * dt * 2.2; vy -= s * dt * 2.2;
        if (vz < -0.8) vz = -0.8;
      } else if (kind === K_EMBER || kind === K_GLOAM || kind === K_LIGHT || kind === K_HEART || kind === K_NOTE || kind === K_BUBBLE || kind === K_SMOKE) {
        const s = Math.sin(clock * 3.1 + seed * 50) * 0.55;
        vx += s * dt; vy -= s * dt;
        vz *= Math.max(0, 1 - 1.2 * dt);
        if (vz > 1.6) vz = 1.6;
      }
      let z = pf[o + 2] + vz * dt;
      if (z <= 0 && vz < 0) {
        const g = KINDS[kind].ground;
        z = 0;
        if (g === 2 && vz < -1.2) { vz = -vz * 0.38; vx *= 0.55; vy *= 0.55; }
        else if (g === 1) { vz = 0; vx = 0; vy = 0; pf[o + 10] = 0; }
        else if (g === 0 && pf[o + 10] > 0) { pf[o + 6] = Math.min(pf[o + 6], 0.05); vz = 0; }
        else { vz = 0; vx *= 0.5; vy *= 0.5; }
      }
      pf[o] += vx * dt; pf[o + 1] += vy * dt; pf[o + 2] = z;
      pf[o + 3] = vx; pf[o + 4] = vy; pf[o + 5] = vz;
      i++;
    }
    // slashes
    for (let i = 0; i < sn;) {
      const o = i * 8;
      sf[o + 6] -= dt;
      if (sf[o + 6] <= 0) { sn--; if (i !== sn) { sf.copyWithin(o, sn * 8, sn * 8 + 8); sColor[i] = sColor[sn]; } continue; }
      i++;
    }
    // float texts
    for (let i = 0; i < tn;) {
      const o = i * 7;
      tf[o + 3] -= dt;
      if (tf[o + 3] <= 0) {
        tn--;
        if (i !== tn) { tf.copyWithin(o, tn * 7, tn * 7 + 7); tColor[i] = tColor[tn]; tBig[i] = tBig[tn]; tStr[i] = tStr[tn]; }
        tStr[tn] = '';
        continue;
      }
      i++;
    }
    // telegraphs
    for (let i = 0; i < gn;) {
      const o = i * 10;
      gf[o + 8] += dt;
      const f = gFollow[i];
      if (f) {
        if (f.remove || f.dead) gf[o + 8] = gf[o + 9] + 1;
        else { gf[o] = f.x; gf[o + 1] = f.y; }
      }
      if (gf[o + 8] >= gf[o + 9] + 0.07) {
        gn--;
        if (i !== gn) { gf.copyWithin(o, gn * 10, gn * 10 + 10); gColor[i] = gColor[gn]; gShape[i] = gShape[gn]; gFollow[i] = gFollow[gn]; gHas[i] = gHas[gn]; }
        gFollow[gn] = null;
        continue;
      }
      i++;
    }
    // shake: trauma decays linearly; offset = trauma^2 * smooth noise + a decaying directional kick
    if (trauma > 0 || kickX !== 0 || kickY !== 0) {
      trauma = Math.max(0, trauma - 1.6 * dt);
      shakeT += dt * 31;
      const amt = trauma * trauma * (G.settings ? G.settings.shake : 1);
      const kd = Math.exp(-dt * 16);
      kickX *= kd; kickY *= kd;
      if (Math.abs(kickX) < 0.02) kickX = 0;
      if (Math.abs(kickY) < 0.02) kickY = 0;
      shakeX = smoothNoise(shakeT, 11.3) * 5.5 * amt + kickX;
      shakeY = smoothNoise(shakeT, 47.9) * 4.5 * amt + kickY;
    } else { shakeX = 0; shakeY = 0; }
    if (flT > 0) flT = Math.max(0, flT - dt);
    if (egT > 0) egT = Math.max(0, egT - dt);
    for (let i = 0; i < imn;) {
      const o = i * 5;
      imf[o + 4] -= dt;
      if (imf[o + 4] <= 0) { imn--; if (i !== imn) { imf.copyWithin(o, imn * 5, imn * 5 + 5); imColor[i] = imColor[imn]; } continue; }
      i++;
    }
  }
  function edge(color: number, alpha: number, dur: number): void {
    if (egT > 0 && alpha < egAlpha * (egT / egDur)) return;
    egColor = color; egAlpha = alpha; egDur = dur > 0.01 ? dur : 0.01; egT = egDur;
  }
  function impact(x: number, y: number, z: number, color: number, size: number): void {
    let i = imn;
    if (imn < MAX_IMP) imn++; else i = 0;
    const o = i * 5;
    imf[o] = x; imf[o + 1] = y; imf[o + 2] = z; imf[o + 3] = size; imf[o + 4] = IMP_T;
    imColor[i] = color;
  }

  function shake(t: number, dirX?: number, dirY?: number): void {
    const k = 1 / Math.sqrt(localPlayers());
    trauma = Math.min(1, trauma + t * k);
    if (dirX !== undefined && dirY !== undefined && (dirX !== 0 || dirY !== 0)) {
      // world direction -> screen direction
      const u = (dirX - dirY) * 2, v = dirX + dirY, m = Math.hypot(u, v) || 1;
      const amp = Math.min(1, t) * 5 * k * (G.settings ? G.settings.shake : 1);
      kickX += (u / m) * amp; kickY += (v / m) * amp;
      const km = Math.hypot(kickX, kickY);
      if (km > 7) { kickX *= 7 / km; kickY *= 7 / km; }
    }
  }

  function burst(kind: ParticleKind, x: number, y: number, z: number, n: number,
    opts?: { speed?: number; dirX?: number; dirY?: number; spread?: number; color?: number; life?: number; up?: number; size?: number }): void {
    const ki = KIND_INDEX[kind];
    if (ki === undefined) return;
    const def = KINDS[ki];
    const speed = opts && opts.speed !== undefined ? opts.speed : def.speed;
    const up = opts && opts.up !== undefined ? opts.up : def.up;
    const life = opts && opts.life !== undefined ? opts.life : def.life;
    const size = opts && opts.size !== undefined ? opts.size : def.size;
    const hasDir = !!opts && opts.dirX !== undefined && opts.dirY !== undefined && (opts.dirX !== 0 || opts.dirY !== 0);
    const base = hasDir ? Math.atan2(opts!.dirY!, opts!.dirX!) : 0;
    const spread = opts && opts.spread !== undefined ? opts.spread : hasDir ? 1.1 : Math.PI * 2;
    for (let j = 0; j < n; j++) {
      let i = pn;
      if (pn < MAXP) pn++; else i = (rnd() * MAXP) | 0;     // pool full: overwrite a random particle
      const o = i * PS;
      const a = base + (rnd() - 0.5) * spread;
      const sp = speed * (0.35 + 0.65 * rnd());
      pf[o] = x + (rnd() - 0.5) * 0.12; pf[o + 1] = y + (rnd() - 0.5) * 0.12; pf[o + 2] = z < 0 ? 0 : z;
      pf[o + 3] = Math.cos(a) * sp; pf[o + 4] = Math.sin(a) * sp; pf[o + 5] = up * (0.4 + 0.6 * rnd());
      const l = life * (0.6 + 0.4 * rnd());
      pf[o + 6] = l; pf[o + 7] = l; pf[o + 8] = size; pf[o + 9] = rnd(); pf[o + 10] = def.grav; pf[o + 11] = def.drag;
      pColor[i] = opts && opts.color !== undefined ? opts.color : def.colors[(rnd() * def.colors.length) | 0];
      pKind[i] = ki; pFrame[i] = kindFrame[ki];
    }
  }

  function slash(x: number, y: number, z: number, angle: number, arc: number, range: number, color: number, life?: number): void {
    let i = sn;
    if (sn < MAX_SLASH) sn++; else i = 0;
    const o = i * 8, l = life !== undefined && life > 0 ? life : 0.12;
    sf[o] = x; sf[o + 1] = y; sf[o + 2] = z; sf[o + 3] = angle; sf[o + 4] = arc; sf[o + 5] = range; sf[o + 6] = l; sf[o + 7] = l;
    sColor[i] = color;
  }

  function floatText(str: string, x: number, y: number, z: number, color: number, opts?: { big?: boolean; life?: number }): void {
    // one readable text per event: an identical label on the same spot within 0.4 s is dropped, and anything else
    // arriving while earlier texts are still young is stacked above them instead of drawn through them
    let stack = 0;
    for (let k = 0; k < tn; k++) {
      const q = k * 7, dx = tf[q] - x, dy = tf[q + 1] - y;
      if (dx * dx + dy * dy > 1.0) continue;
      const age = tf[q + 4] - tf[q + 3];
      if (age < 0.4 && tStr[k] === str) return;
      if (age < 0.5) stack += tBig[k] ? 2 : 1;
    }
    if (stack > 5) stack = 5;
    z += stack * 0.36;
    let i = tn;
    if (tn < MAX_TEXT) tn++; else {
      // recycle the oldest (least remaining life)
      let best = 0, bl = Infinity;
      for (let k = 0; k < MAX_TEXT; k++) if (tf[k * 7 + 3] < bl) { bl = tf[k * 7 + 3]; best = k; }
      i = best;
    }
    const o = i * 7, l = opts && opts.life !== undefined ? opts.life : 0.9;
    tStr[i] = str;
    tf[o] = x; tf[o + 1] = y; tf[o + 2] = z; tf[o + 3] = l; tf[o + 4] = l; tf[o + 5] = (rnd() - 0.5) * 0.3; tf[o + 6] = 0;
    tColor[i] = color; tBig[i] = opts && opts.big ? 1 : 0;
  }

  function telegraph(shape: 'circle' | 'cone' | 'rect' | 'line' | 'ring', x: number, y: number,
    p: { r?: number; r2?: number; angle?: number; arc?: number; len?: number; width?: number; color?: number }, dur: number, follow?: Entity): void {
    let i = gn;
    if (gn < MAX_TELE) gn++; else i = 0;
    const o = i * 10;
    gf[o] = x; gf[o + 1] = y; gf[o + 2] = p.r !== undefined ? p.r : 0; gf[o + 3] = p.r2 !== undefined ? p.r2 : 0;
    gf[o + 4] = p.angle !== undefined ? p.angle : 0; gf[o + 5] = p.arc !== undefined ? p.arc : 0;
    gf[o + 6] = p.len !== undefined ? p.len : 0; gf[o + 7] = p.width !== undefined ? p.width : 0;
    gf[o + 8] = 0; gf[o + 9] = dur > 0.01 ? dur : 0.01;
    gHas[i] = (p.r !== undefined ? 1 : 0) | (p.r2 !== undefined ? 2 : 0) | (p.arc !== undefined ? 4 : 0) | (p.len !== undefined ? 8 : 0) | (p.width !== undefined ? 16 : 0);
    gColor[i] = p.color !== undefined ? p.color : 0xc7383e;
    gShape[i] = shape === 'circle' ? 0 : shape === 'ring' ? 1 : shape === 'cone' ? 2 : shape === 'rect' ? 3 : 4;
    gFollow[i] = follow || null;
  }

  function screenFlash(color: number, alpha: number, dur: number): void {
    flColor = color; flAlpha = alpha; flDur = dur > 0.01 ? dur : 0.01; flT = flDur;
  }

  function resolveFrames(rx: RendererX): void {
    framesFor = G.atlas;
    for (let k = 0; k < KINDS.length; k++) {
      const name = KIND_NAMES[k];
      let id = -1;
      if (rx.hasFrame(`fx/${name}`)) id = rx.frameId(`fx/${name}`);
      else if (rx.hasFrame(`fx_${name}`)) id = rx.frameId(`fx_${name}`);
      else if (rx.hasFrame(`fx/${name}/0`)) id = rx.frameId(`fx/${name}/0`);
      kindFrame[k] = id;
    }
  }
  const sopt = { alpha: 1, tint: 0xffffff, emissive: false, depthBias: 0.2, scale: 1 };

  function draw(r: Renderer): void {
    const rx = r as RendererX;
    if (!rx.dot) return;      // foreign renderer: nothing we can batch
    if (framesFor !== G.atlas) resolveFrames(rx);

    // telegraphs (ground decals that fill 0 -> 1)
    for (let i = 0; i < gn; i++) {
      const o = i * 10, h = gHas[i];
      const t = gf[o + 8], dur = gf[o + 9];
      const fill = t >= dur ? 1 : t / dur;
      dp.r = h & 1 ? gf[o + 2] : undefined; dp.r2 = h & 2 ? gf[o + 3] : undefined;
      dp.angle = gf[o + 4]; dp.arc = h & 4 ? gf[o + 5] : undefined;
      dp.len = h & 8 ? gf[o + 6] : undefined; dp.width = h & 16 ? gf[o + 7] : undefined;
      dp.color = gColor[i]; dp.fill = fill;
      // quick fade-in, a hot blink as it completes
      dp.alpha = t >= dur ? 1 : Math.min(1, t / 0.08) * (0.62 + 0.14 * Math.sin(clock * 14 + i));
      rx.decal(SHAPES[gShape[i]], gf[o], gf[o + 1], dp);
    }

    // particles
    for (let i = 0; i < pn; i++) {
      const o = i * PS, kind = pKind[i], def = KINDS[kind];
      const lf = pf[o + 6] / pf[o + 7];      // 1 -> 0
      const x = pf[o], y = pf[o + 1], z = pf[o + 2], seed = pf[o + 9], col = pColor[i];
      let size = pf[o + 8] | 0, alpha = 1;
      if (pFrame[i] >= 0) {
        sopt.alpha = lf < 0.3 ? lf / 0.3 : 1; sopt.tint = 0xffffff; sopt.emissive = def.emissive;
        rx.spriteId(pFrame[i], x, y, z, sopt);
        continue;
      }
      switch (kind) {
        case K_SPARK:
          if (lf < 0.35 && hash1(seed * 91 + Math.floor(clock * 40)) < 0.4) continue;
          rx.dot(x, y, z, size, lf > 0.6 ? 0xf2ead2 : col, 1, true, 0.2, 0, 0);
          break;
        case K_EMBER:
        case K_LIGHT:
          if (hash1(seed * 57 + Math.floor(clock * 14)) < 0.22) continue;       // flicker
          rx.dot(x, y, z, size, col, lf < 0.25 ? lf * 4 : 1, true, 0.2, 0, 0);
          if (kind === K_LIGHT && lf > 0.55) { rx.dot(x, y, z, 1, col, 0.6, true, 0.2, -1, 0); rx.dot(x, y, z, 1, col, 0.6, true, 0.2, 1, 0); }
          break;
        case K_DUST:
          if (lf < 0.45 && size > 1) size = 1;
          rx.dot(x, y, z, size, col, 0.3 + 0.5 * lf, false, 0.1, 0, 0);
          break;
        case K_SMOKE:
          if (lf < 0.55) size += 1;
          rx.dot(x, y, z, size, col, 0.75 * lf, false, 0.2, 0, 0);
          break;
        case K_GLOAM:
          if (lf < 0.4 && size > 1) size = 1;
          rx.dot(x, y, z, size, col, 0.35 + 0.6 * lf, false, 0.2, 0, 0);
          break;
        case K_BLOOD:
        case K_WAX:
        case K_SPLASH:
        case K_SHARD:
          if (size > 1 && (seed < 0.45 || lf < 0.4)) size = 1;      // mixed sizes, shrink as they age
          alpha = lf < 0.2 ? lf * 5 : 1;
          rx.dot(x, y, z, size, col, alpha, false, z <= 0 ? -0.4 : 0.2, 0, 0);
          break;
        case K_LEAF:
        case K_FEATHER: {
          alpha = lf < 0.2 ? lf * 5 : 1;
          const tilt = Math.sin(clock * 6 + seed * 40) > 0 ? 1 : 0;
          rx.dot(x, y, z, 1, col, alpha, false, 0.2, 0, 0);
          rx.dot(x, y, z, 1, col, alpha, false, 0.2, 1, tilt ? -1 : 0);
          if (kind === K_FEATHER) rx.dot(x, y, z, 1, col, alpha, false, 0.2, -1, tilt ? 1 : 0);
          break;
        }
        case K_HEART:
          alpha = lf < 0.25 ? lf * 4 : 1;
          rx.dot(x, y, z, 1, col, alpha, true, 0.3, -1, -1); rx.dot(x, y, z, 1, col, alpha, true, 0.3, 1, -1);
          rx.dot(x, y, z, 3, col, alpha, true, 0.3, 0, 0); rx.dot(x, y, z, 1, col, alpha, true, 0.3, 0, 2);
          rx.dot(x, y, z, 1, 0xf2ead2, alpha, true, 0.3, -1, -1);
          break;
        case K_NOTE:
          alpha = lf < 0.25 ? lf * 4 : 1;
          rx.dot(x, y, z, 2, col, alpha, true, 0.3, 0, 0);
          rx.dot(x, y, z, 1, col, alpha, true, 0.3, 1, -1); rx.dot(x, y, z, 1, col, alpha, true, 0.3, 1, -2); rx.dot(x, y, z, 1, col, alpha, true, 0.3, 1, -3);
          rx.dot(x, y, z, 1, col, alpha, true, 0.3, 2, -3);
          break;
        case K_STAR: {
          const tw = hash1(seed * 33 + Math.floor(clock * 16)) < 0.5;
          rx.dot(x, y, z, 1, 0xf2ead2, 1, true, 0.3, 0, 0);
          if (tw || lf > 0.6) {
            rx.dot(x, y, z, 1, col, lf, true, 0.3, -1, 0); rx.dot(x, y, z, 1, col, lf, true, 0.3, 1, 0);
            rx.dot(x, y, z, 1, col, lf, true, 0.3, 0, -1); rx.dot(x, y, z, 1, col, lf, true, 0.3, 0, 1);
          }
          break;
        }
        case K_BUBBLE:
          if (lf < 0.12) {       // pop
            rx.dot(x, y, z, 1, 0xe3f4f1, 1, false, 0.2, -2, 0); rx.dot(x, y, z, 1, 0xe3f4f1, 1, false, 0.2, 2, 0);
            rx.dot(x, y, z, 1, 0xe3f4f1, 1, false, 0.2, 0, -2); rx.dot(x, y, z, 1, 0xe3f4f1, 1, false, 0.2, 0, 2);
          } else {
            rx.dot(x, y, z, 2, col, 0.75, false, 0.2, 0, 0);
            rx.dot(x, y, z, 1, 0xe3f4f1, 1, false, 0.2, -1, -1);
          }
          break;
        default:
          rx.dot(x, y, z, size, col, lf, def.emissive, 0.2, 0, 0);
      }
    }

    // slash crescents
    for (let i = 0; i < sn; i++) {
      const o = i * 8;
      rx.crescent(sf[o], sf[o + 1], sf[o + 2], sf[o + 3], sf[o + 4], sf[o + 5], sColor[i], 1 - sf[o + 6] / sf[o + 7]);
    }

    // floating texts: pop up fast, settle, fade out over the last third
    for (let i = 0; i < tn; i++) {
      const o = i * 7;
      const t = 1 - tf[o + 3] / tf[o + 4];
      const e = 1 - (1 - t) * (1 - t) * (1 - t);
      topt.alpha = t > 0.66 ? Math.max(0, 1 - (t - 0.66) / 0.34) : 1;
      topt.scale = tBig[i] ? 2 : 1;
      const dr = tf[o + 5] * e;
      rx.text(tStr[i], tf[o] + dr, tf[o + 1] - dr, tf[o + 2] + e * (tBig[i] ? 1.0 : 0.8), tColor[i], topt);
    }

    // impact stars: four rays that shoot out and thin over ~100 ms (always emissive: they read at night)
    for (let i = 0; i < imn; i++) {
      const o = i * 5, u = 1 - imf[o + 4] / IMP_T, sz = imf[o + 3];
      const x = imf[o], y = imf[o + 1], z = imf[o + 2], col = u < 0.35 ? 0xffffff : imColor[i];
      const r0 = (sz * u * 0.9) | 0, r1 = (sz * (0.45 + 0.55 * u)) | 0;
      if (u < 0.5) rx.dot(x, y, z, u < 0.25 ? 3 : 2, 0xffffff, 1, true, 0.4, -1, -1);
      for (let d = r0; d <= r1; d++) {
        rx.dot(x, y, z, 1, col, 1, true, 0.4, d, 0); rx.dot(x, y, z, 1, col, 1, true, 0.4, -d, 0);
        rx.dot(x, y, z, 1, col, 1, true, 0.4, 0, d); rx.dot(x, y, z, 1, col, 1, true, 0.4, 0, -d);
        if (sz > 5 && d * 0.7 >= 1) { const k = (d * 0.7) | 0; rx.dot(x, y, z, 1, col, 1, true, 0.4, k, k); rx.dot(x, y, z, 1, col, 1, true, 0.4, -k, k); rx.dot(x, y, z, 1, col, 1, true, 0.4, k, -k); rx.dot(x, y, z, 1, col, 1, true, 0.4, -k, -k); }
      }
    }

    if (flT > 0) rx.overlay(flColor, flAlpha * (flT / flDur));
    if (egT > 0 && rx.edge) rx.edge(egColor, egAlpha * (egT / egDur));
  }

  function clear(): void {
    pn = 0; sn = 0; gn = 0; imn = 0; egT = 0;
    for (let i = 0; i < tn; i++) tStr[i] = '';
    tn = 0;
    for (let i = 0; i < MAX_TELE; i++) gFollow[i] = null;
    trauma = 0; kickX = kickY = 0; shakeX = shakeY = 0; flT = 0;
  }

  return {
    update, shake, burst, slash, floatText, telegraph, screenFlash, draw, clear, edge, impact,
    get shakeX() { return shakeX; }, get shakeY() { return shakeY; },
  };
}
