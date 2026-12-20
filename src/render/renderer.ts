// GLOAMWICK WebGL2 renderer.
// Pipeline per frame (all at internal low resolution, +1px margin for sub-pixel scrolling):
//   ground chunks (cached textures) -> ground decals -> depth-sorted instanced sprites   => scene (+ emissive mask MRT)
//   lights (banded, Bayer dithered, additive)                                            => lightmap (stores light/2)
//   composite: scene * light, Gloam fog carved by light, void, weather, flash            => final
//   overlay: screen sprites + pixel text (unlit)                                         => final
//   NEAREST integer upscale to the canvas, offset by the camera's fractional remainder.
import { G } from '../core/game';
import {
  type Area, type AtlasData, type Camera, type LightSpec, type RenderEnv, type Renderer, type SpriteOpts, type Vec2,
  HALF_W, HALF_H, Z_PX,
} from '../core/types';
import {
  SPRITE_VS, SPRITE_FS, DECAL_VS, DECAL_FS, LIGHT_VS, LIGHT_FS, BLIT_VS, BLIT_FS, FULL_VS, COMPOSITE_FS,
} from './shaders';
import { buildFont, waitForPixelFont, type PixelFont, FONT_CELL_W, FONT_CELL_H, FONT_COLS, FONT_BASELINE, FONT_LINE } from './font';

/** Renderer + the non-contract extras used by this module's Fx / View (and handy for tools). */
export interface RendererX extends Renderer {
  debugStats(): { sprites: number; draws: number };
  /** numeric id of an atlas frame, -1 when missing (no allocation; warns once per name in dev) */
  frameId(name: string): number;
  /** same as sprite() but by numeric frame id */
  spriteId(id: number, x: number, y: number, z: number, o?: SpriteOpts): void;
  /** solid square of `size` px, world anchored, offset by (ox, oy) px; depth-sorted with sprites */
  dot(x: number, y: number, z: number, size: number, color: number, alpha: number, emissive: boolean, depthBias: number, ox: number, oy: number): void;
  /** procedural slash crescent on the plane parallel to the ground at height z; progress 0..1 */
  crescent(x: number, y: number, z: number, angle: number, arc: number, range: number, color: number, progress: number): void;
  /** screen-edge vignette for this frame (hurt pulse) */
  edge?(color: number, alpha: number): void;
  /** full-screen colour overlay for this frame (screen flash) */
  overlay(color: number, alpha: number): void;
  /** width in internal px of a string at scale 1 */
  textWidth(str: string): number;
  /** the next spriteId() is a character: it never counts as an occluder for see-through silhouettes */
  charNext: boolean;
  /** flat dithered silhouette of a frame, drawn only where a tall standing sprite in front covers it */
  silhouette(id: number, x: number, y: number, z: number, color: number, flipX: boolean, scale: number): void;
  /** device px of the drawing buffer + CSS size, for input mapping / tests */
  readonly deviceW: number; readonly deviceH: number;
}

const MARGIN = 1;
const MAX_SPRITES = 8192, MAX_OVERLAY = 512, MAX_TEXT = 2048, MAX_DECALS = 1024, MAX_LIGHTS = 256;
const MAX_SIL = 48;
const INST = 16;                       // 32-bit words per sprite instance (64 bytes)
const CH = 16, CH_PAD = 12, CH_W = CH * 32 + CH_PAD * 2, CH_H = CH * 16 + CH_PAD * 2, MAX_CHUNKS = 40;
const PX_X = 22.63, PX_Y = 11.32;      // screen px per world unit along the screen axes
const MAXV = 8;                        // max tile variants in the lookup table
const FADE_ALPHA = 0.35;

interface Prog { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
interface Chunk { key: number; cx: number; cy: number; tex: WebGLTexture | null; animated: boolean; tick: number; used: number; valid: boolean }

function packColor(c: number, a255: number): number {
  return ((a255 << 24) | ((c & 0xff) << 16) | (c & 0xff00) | ((c >>> 16) & 0xff)) >>> 0;
}

export function createRenderer(): RendererX {
  let canvas: HTMLCanvasElement;
  let gl: WebGL2RenderingContext;
  let atlas: AtlasData;
  let atlasImage: TexImageSource;
  let lost = false, ready = false;

  // ---- sizes ----
  let devW = 0, devH = 0, cssW = 1, cssH = 1, observedW = 0, observedH = 0, resizePending = true;
  let viewW = 480, viewH = 270, scale = 1, tw = 0, th = 0;

  // ---- frame tables ----
  const frameIds = new Map<string, number>();
  let fr = new Float32Array(0);          // x, y, w, h, ax, ay per frame
  const sizeCache = new Map<string, [number, number]>();
  const warned = new Set<string>();

  // ---- GL objects ----
  let spriteProg: Prog, decalProg: Prog, lightProg: Prog, blitProg: Prog, compProg: Prog;
  let quadBuf: WebGLBuffer, quadVAO: WebGLVertexArrayObject;
  let worldBuf: WebGLBuffer, worldVAO: WebGLVertexArrayObject;
  let ovBuf: WebGLBuffer, ovVAO: WebGLVertexArrayObject;
  let textBuf: WebGLBuffer, textVAO: WebGLVertexArrayObject;
  let chunkBuf: WebGLBuffer, chunkVAO: WebGLVertexArrayObject;
  let decalBuf: WebGLBuffer, decalVAO: WebGLVertexArrayObject;
  let lightBuf: WebGLBuffer, lightVAO: WebGLVertexArrayObject;
  let atlasTex: WebGLTexture, fontTex: WebGLTexture, fogTex: WebGLTexture | null = null;
  let sceneTex: WebGLTexture | null = null, emisTex: WebGLTexture | null = null, lightTex: WebGLTexture | null = null, finalTex: WebGLTexture | null = null;
  let sceneFbo: WebGLFramebuffer | null = null, lightFbo: WebGLFramebuffer | null = null, finalFbo: WebGLFramebuffer | null = null, chunkFbo: WebGLFramebuffer | null = null;

  // ---- CPU staging (preallocated; nothing below allocates per frame) ----
  const stBuf = new ArrayBuffer(MAX_SPRITES * INST * 4), stF = new Float32Array(stBuf), stU = new Uint32Array(stBuf);
  const silBuf = new ArrayBuffer(MAX_SIL * INST * 4), silF = new Float32Array(silBuf), silU = new Uint32Array(silBuf);
  let nSil = 0, charNext = false, silVAO: WebGLVertexArrayObject, silGlBuf: WebGLBuffer, depthRb: WebGLRenderbuffer | null = null;
  const soBuf = new ArrayBuffer(MAX_SPRITES * INST * 4), soF = new Float32Array(soBuf), soU = new Uint32Array(soBuf);
  const keys = new Uint32Array(MAX_SPRITES), idxA = new Uint32Array(MAX_SPRITES), idxB = new Uint32Array(MAX_SPRITES), cnt = new Uint32Array(4096);
  const ovBufC = new ArrayBuffer(MAX_OVERLAY * INST * 4), ovF = new Float32Array(ovBufC), ovU = new Uint32Array(ovBufC);
  const txBufC = new ArrayBuffer(MAX_TEXT * INST * 4), txF = new Float32Array(txBufC), txU = new Uint32Array(txBufC);
  const chBufC = new ArrayBuffer(CH * CH * 5 * INST * 4), chF = new Float32Array(chBufC), chU = new Uint32Array(chBufC);
  const dcF = new Float32Array(MAX_DECALS * 16);
  const ltF = new Float32Array(MAX_LIGHTS * 8);
  let nSprites = 0, nOv = 0, nText = 0, nDecals = 0, nLights = 0;
  let statSprites = 0, statDraws = 0, draws = 0;

  // ---- camera / env for the current frame ----
  let camOX = 0, camOY = 0;      // float world-screen px of the view's top-left
  let camSX = 0, camSY = 0;      // snapped (integer)
  let zoom = 1;
  let env: RenderEnv = { tod: 0.5, ambient: 0xffffff, gloam: 0, fogColor: 0x8f86b8, weather: 'clear', wind: 1 };
  let time = 0, lastTime = 0, frameDt = 0, frameNo = 0;
  let flashColor = 0, flashAlpha = 0, edgeColor = 0, edgeAlpha = 0;
  let rainAmt = 0, mistAmt = 0;

  // ---- area / ground ----
  let area: Area | null = null;
  let tilesVersion = -1, decoVersion = -1, tileTableFor: unknown = null, tileTableLen = -1;
  let tileFrame = new Int32Array(0), fringeFrame = new Int32Array(0);
  let tilePrio = new Float32Array(0), tileAnimated = new Uint8Array(0), tileVariants = new Uint8Array(0);
  const chunkPool: Chunk[] = [];
  const chunkMap = new Map<number, Chunk>();
  const vis: Chunk[] = [];
  let nVis = 0;
  let fogStage = new Uint8Array(0), fogW = 0, fogH = 0, lastFogUpload = -1;
  const frN = new Int32Array(4), frE = new Int32Array(4);

  // ---- deco index ----
  let decoN = 0, decoMaxW = 32, decoMaxH = 48;
  let dX = new Float32Array(0), dY = new Float32Array(0), dZ = new Float32Array(0), dSX = new Float32Array(0), dSY = new Float32Array(0);
  let dFront = new Float32Array(0), dAlpha = new Float32Array(0);
  let dFrame = new Int32Array(0), dFlags = new Uint8Array(0), dTint = new Uint32Array(0), dSlice = new Int32Array(1);
  let slF = new Float32Array(0);     // c0, cw, depth per slice
  let dChunkStart = new Int32Array(1), dChunkItems = new Int32Array(0), dCW = 0, dCH = 0;
  let decoLights: { i: number; l: LightSpec }[] = [];
  const plX = new Float32Array(8), plY = new Float32Array(8), plD = new Float32Array(8);

  let font: PixelFont;

  // =============================================================================================
  // GL setup
  // =============================================================================================
  function compile(type: number, src: string): WebGLShader {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error('[gloamwick] shader compile failed: ' + gl.getShaderInfoLog(s));
    }
    return s;
  }
  function mkProg(vs: string, fs: string, names: string[]): Prog {
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error('[gloamwick] program link failed: ' + gl.getProgramInfoLog(p));
    }
    const u: Record<string, WebGLUniformLocation | null> = {};
    for (let i = 0; i < names.length; i++) u[names[i]] = gl.getUniformLocation(p, names[i]);
    return { p, u };
  }
  function mkTex(w: number, h: number, filter: number, internal: number = gl.RGBA8, format: number = gl.RGBA): WebGLTexture {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (w > 0) gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, gl.UNSIGNED_BYTE, null);
    return t;
  }
  function mkFbo(a0: WebGLTexture, a1: WebGLTexture | null): WebGLFramebuffer {
    const f = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a0, 0);
    if (a1) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, a1, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    }
    return f;
  }
  function cornerAttr(): void {
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }
  function mkSpriteVAO(capacity: number): [WebGLVertexArrayObject, WebGLBuffer] {
    const vao = gl.createVertexArray()!, buf = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    cornerAttr();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, capacity * INST * 4, gl.DYNAMIC_DRAW);
    const stride = INST * 4;
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, stride, i * 16); gl.vertexAttribDivisor(1 + i, 1);
    }
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(4 + i); gl.vertexAttribPointer(4 + i, 4, gl.UNSIGNED_BYTE, i < 3, stride, 48 + i * 4); gl.vertexAttribDivisor(4 + i, 1);
    }
    gl.bindVertexArray(null);
    return [vao, buf];
  }
  function mkFloatVAO(capacity: number, floats: number): [WebGLVertexArrayObject, WebGLBuffer] {
    const vao = gl.createVertexArray()!, buf = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    cornerAttr();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, capacity * floats * 4, gl.DYNAMIC_DRAW);
    const n = floats / 4;
    for (let i = 0; i < n; i++) {
      gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, floats * 4, i * 16); gl.vertexAttribDivisor(1 + i, 1);
    }
    gl.bindVertexArray(null);
    return [vao, buf];
  }

  function initGL(): void {
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.DITHER);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

    spriteProg = mkProg(SPRITE_VS, SPRITE_FS, ['u_cam', 'u_view', 'u_time', 'u_wind', 'u_tex']);
    decalProg = mkProg(DECAL_VS, DECAL_FS, ['u_cam', 'u_view', 'u_bayerOff']);
    lightProg = mkProg(LIGHT_VS, LIGHT_FS, ['u_cam', 'u_view', 'u_bayerOff']);
    blitProg = mkProg(BLIT_VS, BLIT_FS, ['u_rect', 'u_view', 'u_tex']);
    compProg = mkProg(FULL_VS, COMPOSITE_FS, ['u_scene', 'u_emis', 'u_light', 'u_fog', 'u_size', 'u_origin', 'u_area', 'u_ambient',
      'u_fogColor', 'u_time', 'u_gloam', 'u_mist', 'u_rain', 'u_wind', 'u_flash', 'u_edge']);

    quadBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    quadVAO = gl.createVertexArray()!;
    gl.bindVertexArray(quadVAO); cornerAttr(); gl.bindVertexArray(null);
    [worldVAO, worldBuf] = mkSpriteVAO(MAX_SPRITES);
    [ovVAO, ovBuf] = mkSpriteVAO(MAX_OVERLAY);
    [silVAO, silGlBuf] = mkSpriteVAO(MAX_SIL);
    [textVAO, textBuf] = mkSpriteVAO(MAX_TEXT);
    [chunkVAO, chunkBuf] = mkSpriteVAO(CH * CH * 5);
    [decalVAO, decalBuf] = mkFloatVAO(MAX_DECALS, 16);
    [lightVAO, lightBuf] = mkFloatVAO(MAX_LIGHTS, 8);

    atlasTex = mkTex(0, 0, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasImage);
    fontTex = mkTex(0, 0, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, font.canvas);
    chunkFbo = gl.createFramebuffer();
    fogTex = null; fogW = fogH = 0;
    sceneTex = emisTex = lightTex = finalTex = null; tw = th = 0; depthRb = null;
    for (let i = 0; i < chunkPool.length; i++) { chunkPool[i].tex = null; chunkPool[i].valid = false; }
    resizePending = true;
  }

  function allocTargets(): void {
    const w = viewW + MARGIN * 2, h = viewH + MARGIN * 2;
    if (w === tw && h === th && sceneTex) return;
    if (sceneTex) { gl.deleteTexture(sceneTex); gl.deleteTexture(emisTex); gl.deleteTexture(lightTex); gl.deleteTexture(finalTex); }
    if (sceneFbo) { gl.deleteFramebuffer(sceneFbo); gl.deleteFramebuffer(lightFbo); gl.deleteFramebuffer(finalFbo); }
    tw = w; th = h;
    sceneTex = mkTex(w, h, gl.NEAREST); emisTex = mkTex(w, h, gl.NEAREST); lightTex = mkTex(w, h, gl.NEAREST); finalTex = mkTex(w, h, gl.NEAREST);
    sceneFbo = mkFbo(sceneTex, emisTex);
    if (depthRb) gl.deleteRenderbuffer(depthRb);
    depthRb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb);
    lightFbo = mkFbo(lightTex, null); finalFbo = mkFbo(finalTex, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function measureDevice(): void {
    if (observedW > 0 && observedH > 0) {
      devW = observedW; devH = observedH;
      // device-pixel-content-box only ever differs from css*dpr by rounding; a bigger gap means the box ignored the
      // (emulated / zoomed) pixel ratio, so trust css*dpr instead
      const dpr = window.devicePixelRatio || 1, ew = Math.round(cssW * dpr), eh = Math.round(cssH * dpr);
      if (Math.abs(ew - devW) > 2 || Math.abs(eh - devH) > 2) { devW = Math.max(1, ew); devH = Math.max(1, eh); }
    }
    else {
      const r = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      devW = Math.max(1, Math.round(r.width * dpr)); devH = Math.max(1, Math.round(r.height * dpr));
      cssW = Math.max(1, r.width); cssH = Math.max(1, r.height);
    }
  }

  function resize(): void {
    if (!canvas) return;
    measureDevice();
    if (devW < 1) devW = 1; if (devH < 1) devH = 1;
    if (canvas.width !== devW) canvas.width = devW;
    if (canvas.height !== devH) canvas.height = devH;
    // integer device-pixel scale; internal height aims for 216..320 px
    let s = Math.max(1, Math.floor(devH / 270));
    if (devH / s > 320 && devH / (s + 1) >= 200) s++;
    while (Math.ceil(devW / s) > 1024) s++;
    scale = s;
    viewW = Math.max(16, Math.ceil(devW / s)); viewH = Math.max(16, Math.ceil(devH / s));
    resizePending = false;
    if (ready && !lost) allocTargets();
  }

  // =============================================================================================
  // atlas frames
  // =============================================================================================
  function buildFrames(): void {
    frameIds.clear(); sizeCache.clear();
    const names = Object.keys(atlas.frames);
    fr = new Float32Array(names.length * 6);
    for (let i = 0; i < names.length; i++) {
      const f = atlas.frames[names[i]];
      frameIds.set(names[i], i);
      for (let k = 0; k < 6; k++) fr[i * 6 + k] = f[k];
    }
  }
  function warnMissing(name: string): void {
    if (G.dev && !warned.has(name)) { warned.add(name); console.warn('[gloamwick] missing atlas frame:', name); }
  }
  function frameId(name: string): number {
    const id = frameIds.get(name);
    if (id === undefined) { warnMissing(name); return -1; }
    return id;
  }

  // =============================================================================================
  // instance writers
  // =============================================================================================
  function put(f: Float32Array, u: Uint32Array, i: number, sx: number, sy: number, w: number, h: number, u0: number, v0: number,
    ax: number, ay: number, sc: number, rot: number, sway: number, flash: number, tint: number, outline: number, accent: number, flags: number): void {
    const o = i * INST;
    f[o] = sx; f[o + 1] = sy; f[o + 2] = w; f[o + 3] = h; f[o + 4] = u0; f[o + 5] = v0; f[o + 6] = ax; f[o + 7] = ay;
    f[o + 8] = sc; f[o + 9] = rot; f[o + 10] = sway; f[o + 11] = flash;
    u[o + 12] = tint; u[o + 13] = outline; u[o + 14] = accent; u[o + 15] = flags;
  }
  function sortKey(depth: number, z: number): number {
    let d = ((depth + 64) * 128) | 0; if (d < 0) d = 0; else if (d > 262143) d = 262143;
    let q = (z * 4 + 8) | 0; if (q < 0) q = 0; else if (q > 63) q = 63;
    return ((d << 6) | q) >>> 0;
  }
  function a255(a: number): number { return a >= 1 ? 255 : a <= 0 ? 0 : (a * 255 + 0.5) | 0; }

  function pushFrame(id: number, sx: number, sy: number, depth: number, z: number, o: SpriteOpts | undefined): void {
    if (nSprites >= MAX_SPRITES) return;
    const b = id * 6, w = fr[b + 2], h = fr[b + 3];
    let alpha = 1, tint = 0xffffff, flash = 0, sc = 1, flip = 0, accent = 0, emis = 0, outline = 0, rot = 0, sway = 0;
    if (o) {
      if (o.alpha !== undefined) alpha = o.alpha;
      if (o.tint !== undefined) tint = o.tint;
      if (o.flash !== undefined) flash = o.flash;
      if (o.scale !== undefined) sc = o.scale;
      if (o.flipX) flip = 1;
      if (o.accent) accent = o.accent;
      if (o.emissive) emis = 1;
      if (o.outline) outline = o.outline;
      if (o.rot) rot = o.rot;
      if (o.sway) sway = 1;
    }
    if (alpha <= 0.004) return;
    const ext = (w + h) * sc + 6;
    if (sx + ext < camSX || sx - ext > camSX + viewW || sy + ext < camSY || sy - ext > camSY + viewH) return;
    put(stF, stU, nSprites, sx, sy, w, h, fr[b], fr[b + 1], fr[b + 4], fr[b + 5], sc, rot, sway, flash,
      packColor(tint, a255(alpha)), outline ? packColor(outline, 255) : 0, accent ? packColor(accent, 255) : 0,
      (flip << 8) | (emis << 16) | (!charNext && h >= 30 && alpha > 0.85 && emis === 0 && fr[b + 5] >= h * 0.7 ? 1 << 24 : 0));
    keys[nSprites++] = sortKey(depth, z);
  }

  function spriteId(id: number, x: number, y: number, z: number, o?: SpriteOpts): void {
    if (id < 0) return;
    const bias = o && o.depthBias ? o.depthBias : 0;
    pushFrame(id, Math.round((x - y) * HALF_W), Math.round((x + y) * HALF_H - z * Z_PX), x + y + bias, z, o);
    charNext = false;
  }
  function silhouette(id: number, x: number, y: number, z: number, color: number, flipX: boolean, scale: number): void {
    if (id < 0 || nSil >= MAX_SIL) return;
    const b = id * 6, w = fr[b + 2], h = fr[b + 3];
    const sx = Math.round((x - y) * HALF_W), sy = Math.round((x + y) * HALF_H - z * Z_PX), ext = (w + h) * scale + 6;
    if (sx + ext < camSX || sx - ext > camSX + viewW || sy + ext < camSY || sy - ext > camSY + viewH) return;
    put(silF, silU, nSil++, sx, sy, w, h, fr[b], fr[b + 1], fr[b + 4], fr[b + 5], scale, 0, 0, 0,
      packColor(0xffffff, 255), packColor(color, 255), 0, 3 | ((flipX ? 1 : 0) << 8) | (1 << 16) | (2 << 24));
  }
  function sprite(frame: string, x: number, y: number, z: number, o?: SpriteOpts): void {
    const id = frameIds.get(frame);
    if (id === undefined) { warnMissing(frame); return; }
    spriteId(id, x, y, z, o);
  }
  function screenSprite(frame: string, px: number, py: number, o?: SpriteOpts): void {
    const id = frameIds.get(frame);
    if (id === undefined) { warnMissing(frame); return; }
    if (nOv >= MAX_OVERLAY) return;
    const b = id * 6;
    let alpha = 1, tint = 0xffffff, flash = 0, sc = 1, flip = 0, accent = 0, outline = 0, rot = 0;
    if (o) {
      if (o.alpha !== undefined) alpha = o.alpha;
      if (o.tint !== undefined) tint = o.tint;
      if (o.flash !== undefined) flash = o.flash;
      if (o.scale !== undefined) sc = o.scale;
      if (o.flipX) flip = 1;
      if (o.accent) accent = o.accent;
      if (o.outline) outline = o.outline;
      if (o.rot) rot = o.rot;
    }
    put(ovF, ovU, nOv++, Math.round(px), Math.round(py), fr[b + 2], fr[b + 3], fr[b], fr[b + 1], fr[b + 4], fr[b + 5], sc, rot, 0, flash,
      packColor(tint, a255(alpha)), outline ? packColor(outline, 255) : 0, accent ? packColor(accent, 255) : 0, flip << 8);
  }

  function dot(x: number, y: number, z: number, size: number, color: number, alpha: number, emissive: boolean, depthBias: number, ox: number, oy: number): void {
    if (nSprites >= MAX_SPRITES || alpha <= 0.004) return;
    const sx = Math.round((x - y) * HALF_W) + ox, sy = Math.round((x + y) * HALF_H - z * Z_PX) + oy;
    if (sx + 4 < camSX || sx - 4 > camSX + viewW || sy + 4 < camSY || sy - 4 > camSY + viewH) return;
    const half = size >> 1;
    put(stF, stU, nSprites, sx, sy, size, size, 0, 0, half, half, 1, 0, 0, 0, packColor(color, a255(alpha)), 0, 0, 1 | (emissive ? 1 << 16 : 0));
    keys[nSprites++] = sortKey(x + y + depthBias, z);
  }

  function crescent(x: number, y: number, z: number, angle: number, arc: number, range: number, color: number, progress: number): void {
    if (nSprites >= MAX_SPRITES) return;
    const sx = Math.round((x - y) * HALF_W), sy = Math.round((x + y) * HALF_H - z * Z_PX);
    const hw = Math.ceil(range * PX_X) + 1, hh = Math.ceil(range * PX_Y) + 1;
    if (sx + hw < camSX || sx - hw > camSX + viewW || sy + hh < camSY || sy - hh > camSY + viewH) return;
    put(stF, stU, nSprites, sx, sy, hw * 2, hh * 2, range, 0, hw, hh, 1, angle, arc, progress < 0 ? 0 : progress > 1 ? 1 : progress,
      packColor(color, 255), 0, 0, 2 | (1 << 16));
    keys[nSprites++] = sortKey(x + y + 0.35, z);
  }

  function decal(shape: 'circle' | 'ring' | 'cone' | 'rect' | 'line', x: number, y: number,
    p: { r?: number; r2?: number; angle?: number; arc?: number; len?: number; width?: number; color: number; alpha: number; fill?: number }): void {
    if (nDecals >= MAX_DECALS || p.alpha <= 0.004) return;
    let s = 0, r = p.r !== undefined ? p.r : 0.5, r2 = 0, len = 0, wid = 0, bound = r;
    const angle = p.angle !== undefined ? p.angle : 0;
    let arc = p.arc !== undefined ? p.arc : 0;
    if (shape === 'ring') {
      s = 1; r2 = p.r2 !== undefined ? p.r2 : r * 0.82;
      if (r2 > r) { const t = r; r = r2; r2 = t; }
      bound = r;
    } else if (shape === 'cone') {
      s = 2; if (p.r === undefined && p.len !== undefined) r = p.len;
      if (arc <= 0) arc = Math.PI / 3;
      bound = r;
    } else if (shape === 'rect') {
      s = 3; len = p.len !== undefined ? p.len : r * 2; wid = p.width !== undefined ? p.width : len;
      bound = Math.hypot(len, wid) * 0.5;
    } else if (shape === 'line') {
      s = 4; len = p.len !== undefined ? p.len : r; wid = p.width !== undefined ? p.width : 0.4;
      bound = Math.hypot(len, wid * 0.5);
    }
    const sx = Math.round((x - y) * HALF_W), sy = Math.round((x + y) * HALF_H);
    const hx = Math.ceil(bound * PX_X) + 2, hy = Math.ceil(bound * PX_Y) + 2;
    if (sx + hx < camSX || sx - hx > camSX + viewW || sy + hy < camSY || sy - hy > camSY + viewH) return;
    const o = nDecals++ * 16, c = p.color;
    dcF[o] = sx; dcF[o + 1] = sy; dcF[o + 2] = hx; dcF[o + 3] = hy;
    dcF[o + 4] = r; dcF[o + 5] = r2; dcF[o + 6] = angle; dcF[o + 7] = arc;
    dcF[o + 8] = len; dcF[o + 9] = wid; dcF[o + 10] = p.fill !== undefined ? (p.fill < 0 ? 0 : p.fill > 1 ? 1 : p.fill) : -1; dcF[o + 11] = s;
    dcF[o + 12] = ((c >>> 16) & 255) / 255; dcF[o + 13] = ((c >>> 8) & 255) / 255; dcF[o + 14] = (c & 255) / 255; dcF[o + 15] = p.alpha > 1 ? 1 : p.alpha;
  }

  function light(x: number, y: number, z: number, radius: number, color: number, intensity: number): void {
    if (nLights >= MAX_LIGHTS || radius <= 0 || intensity <= 0) return;
    const sx = Math.round((x - y) * HALF_W), sy = Math.round((x + y) * HALF_H - z * Z_PX * 0.45);
    const hx = radius * PX_X + 2, hy = radius * 14.2 + 2;
    if (sx + hx < camSX || sx - hx > camSX + viewW || sy + hy < camSY || sy - hy > camSY + viewH) return;
    const o = nLights++ * 8;
    ltF[o] = sx; ltF[o + 1] = sy; ltF[o + 2] = radius; ltF[o + 3] = 0;
    ltF[o + 4] = ((color >>> 16) & 255) / 255 * intensity; ltF[o + 5] = ((color >>> 8) & 255) / 255 * intensity; ltF[o + 6] = (color & 255) / 255 * intensity; ltF[o + 7] = 0;
  }

  function textWidth(str: string): number {
    let w = 0, best = 0;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c === 10) { if (w > best) best = w; w = 0; continue; }
      w += font.adv[font.index(c)];
    }
    if (w > best) best = w;
    return best > 0 ? best - 1 : 0;
  }
  function lineWidth(str: string, from: number): number {
    let w = 0;
    for (let i = from; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c === 10) break;
      w += font.adv[font.index(c)];
    }
    return w > 0 ? w - 1 : 0;
  }
  function glyphs(str: string, sx: number, sy: number, sc: number, center: boolean, tint: number, outline: number, mode: number): void {
    let penY = sy - FONT_BASELINE * sc, penX = sx - (center ? Math.round(lineWidth(str, 0) * sc * 0.5) : 0);
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c === 10) { penY += FONT_LINE * sc; penX = sx - (center ? Math.round(lineWidth(str, i + 1) * sc * 0.5) : 0); continue; }
      const gi = font.index(c);
      if (c !== 32 && nText < MAX_TEXT) {
        put(txF, txU, nText++, penX, penY, FONT_CELL_W, FONT_CELL_H, (gi % FONT_COLS) * FONT_CELL_W, ((gi / FONT_COLS) | 0) * FONT_CELL_H,
          0, 0, sc, 0, 0, 0, tint, outline, 0, mode);
      }
      penX += font.adv[gi] * sc;
    }
  }
  function text(str: string, x: number, y: number, z: number, color: number,
    o?: { alpha?: number; scale?: number; outline?: boolean; align?: 'center' | 'left' }): void {
    if (!str) return;
    let alpha = 1, sc = 1, outline = true, center = true;
    if (o) {
      if (o.alpha !== undefined) alpha = o.alpha;
      if (o.scale !== undefined) sc = Math.max(1, Math.round(o.scale));
      if (o.outline !== undefined) outline = o.outline;
      if (o.align === 'left') center = false;
    }
    if (alpha <= 0.004) return;
    const sx = Math.round((x - y) * HALF_W), sy = Math.round((x + y) * HALF_H - z * Z_PX);
    if (sx < camSX - 200 || sx > camSX + viewW + 200 || sy < camSY - 40 || sy > camSY + viewH + 40) return;
    const a = a255(alpha);
    if (outline) glyphs(str, sx, sy, sc, center, packColor(0x0d0b14, a), packColor(0x0d0b14, 255), 3);
    glyphs(str, sx, sy, sc, center, packColor(color, a), 0, 0);
  }

  // =============================================================================================
  // area: tile tables, ground chunks, deco index, fog
  // =============================================================================================
  function buildTileTables(): void {
    const tiles = G.tiles || [];
    let maxId = 0;
    for (let i = 0; i < tiles.length; i++) if (tiles[i].id > maxId) maxId = tiles[i].id;
    const n = maxId + 1;
    tileFrame = new Int32Array(n * MAXV).fill(-1);
    fringeFrame = new Int32Array(n * 8).fill(-1);
    tilePrio = new Float32Array(n); tileAnimated = new Uint8Array(n); tileVariants = new Uint8Array(n);
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      tilePrio[t.id] = t.priority; tileAnimated[t.id] = t.animated ? 1 : 0;
      const nv = Math.max(1, Math.min(MAXV, t.variants | 0));
      let found = 0;
      for (let v = 0; v < nv; v++) {
        const id = frameIds.get(`tile/${t.name}/${v}`);
        if (id !== undefined) { tileFrame[t.id * MAXV + v] = id; found = v + 1; }
        else if (t.id !== 0) warnMissing(`tile/${t.name}/${v}`);
      }
      tileVariants[t.id] = found > 0 ? nv : 0;
      // fill gaps with variant 0 so a partially baked terrain still draws
      const base = tileFrame[t.id * MAXV];
      if (base >= 0) for (let v = 0; v < nv; v++) if (tileFrame[t.id * MAXV + v] < 0) tileFrame[t.id * MAXV + v] = base;
      for (let e = 0; e < 4; e++) {
        const a = frameIds.get(`fringe/${t.name}/${e}/0`), b = frameIds.get(`fringe/${t.name}/${e}/1`);
        fringeFrame[t.id * 8 + e * 2] = a !== undefined ? a : -1;
        fringeFrame[t.id * 8 + e * 2 + 1] = b !== undefined ? b : (a !== undefined ? a : -1);
      }
    }
    tileTableFor = G.tiles; tileTableLen = tiles.length;
  }

  function invalidateChunks(): void {
    for (let i = 0; i < chunkPool.length; i++) chunkPool[i].valid = false;
  }

  function getChunk(cx: number, cy: number): Chunk {
    const key = cy * 4096 + cx;
    let c = chunkMap.get(key);
    if (c) return c;
    if (chunkPool.length < MAX_CHUNKS) {
      c = { key, cx, cy, tex: null, animated: false, tick: -1, used: 0, valid: false };
      chunkPool.push(c);
    } else {
      // recycle the least recently used chunk
      let best = 0, bestUsed = Infinity;
      for (let i = 0; i < chunkPool.length; i++) if (chunkPool[i].used < bestUsed) { bestUsed = chunkPool[i].used; best = i; }
      c = chunkPool[best];
      chunkMap.delete(c.key);
      c.key = key; c.cx = cx; c.cy = cy; c.valid = false;
    }
    chunkMap.set(key, c);
    return c;
  }

  function buildChunk(c: Chunk, tick: number): void {
    const a = area!;
    const x0 = c.cx * CH, y0 = c.cy * CH, w = a.w, h = a.h;
    const ground = a.ground, variant = a.variant, nT = tilePrio.length;
    let n = 0, animated = false;
    const fringeVoid = a.outdoor;
    for (let ty = y0; ty < y0 + CH && ty < h; ty++) {
      for (let tx = x0; tx < x0 + CH && tx < w; tx++) {
        const id = ground[ty * w + tx];
        if (id >= nT) continue;
        const nv = tileVariants[id];
        if (nv === 0) continue;
        let v = variant[ty * w + tx] % nv;
        if (tileAnimated[id]) { animated = true; v = (v + tick) % nv; }
        const f = tileFrame[id * MAXV + v];
        if (f < 0) continue;
        const b = f * 6;
        put(chF, chU, n++, (tx - ty) * HALF_W, (tx + ty + 1) * HALF_H, fr[b + 2], fr[b + 3], fr[b], fr[b + 1], fr[b + 4], fr[b + 5], 1, 0, 0, 0, 0xffffffff, 0, 0, 0);
      }
    }
    for (let ty = y0; ty < y0 + CH && ty < h; ty++) {
      for (let tx = x0; tx < x0 + CH && tx < w; tx++) {
        const id = ground[ty * w + tx];
        if (id === 0 && !fringeVoid) continue;
        const p = id < nT ? tilePrio[id] : 0;
        // neighbours: edge 0 = NE (ty-1), 1 = SE (tx+1), 2 = SW (ty+1), 3 = NW (tx-1)
        let k = 0;
        for (let e = 0; e < 4; e++) {
          const nx = e === 1 ? tx + 1 : e === 3 ? tx - 1 : tx, ny = e === 0 ? ty - 1 : e === 2 ? ty + 1 : ty;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const nid = ground[ny * w + nx];
          if (nid === id || nid >= nT || tilePrio[nid] <= p) continue;
          // insertion sort by priority (lowest first, so the boldest terrain ends up on top)
          let j = k++;
          while (j > 0 && tilePrio[frN[j - 1]] > tilePrio[nid]) { frN[j] = frN[j - 1]; frE[j] = frE[j - 1]; j--; }
          frN[j] = nid; frE[j] = e;
        }
        for (let j = 0; j < k; j++) {
          const e = frE[j];
          const vsel = ((tx * 73856093) ^ (ty * 19349663) ^ (e * 83492791)) >>> 0;
          const f = fringeFrame[frN[j] * 8 + e * 2 + ((vsel >>> 3) & 1)];
          if (f < 0) continue;
          const b = f * 6;
          put(chF, chU, n++, (tx - ty) * HALF_W, (tx + ty + 1) * HALF_H, fr[b + 2], fr[b + 3], fr[b], fr[b + 1], fr[b + 4], fr[b + 5], 1, 0, 0, 0, 0xffffffff, 0, 0, 0);
        }
      }
    }
    if (!c.tex) c.tex = mkTex(CH_W, CH_H, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, chunkFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c.tex, 0);
    gl.viewport(0, 0, CH_W, CH_H);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (n > 0) {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(spriteProg.p);
      gl.uniform2f(spriteProg.u.u_cam, (c.cx - c.cy - 1) * 256 - CH_PAD, (c.cx + c.cy) * 128 - CH_PAD);
      gl.uniform2f(spriteProg.u.u_view, CH_W, CH_H);
      gl.uniform1f(spriteProg.u.u_time, 0); gl.uniform1f(spriteProg.u.u_wind, 0);
      gl.uniform1i(spriteProg.u.u_tex, 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      gl.bindVertexArray(chunkVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, chunkBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, chF, 0, n * INST);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      draws++;
    }
    c.animated = animated; c.tick = tick; c.valid = true;
  }

  function updateChunks(): void {
    nVis = 0;
    const a = area;
    if (!a || !a.ground) return;
    if (tileTableFor !== G.tiles || tileTableLen !== (G.tiles ? G.tiles.length : 0)) { buildTileTables(); invalidateChunks(); }
    if (a.tilesVersion !== tilesVersion) { tilesVersion = a.tilesVersion; invalidateChunks(); }
    const tick = Math.floor(time * 4);
    // world bbox of the (padded) view
    const vx0 = camSX - CH_PAD - 2, vx1 = camSX + viewW + CH_PAD + 2, vy0 = camSY - CH_PAD - 2, vy1 = camSY + viewH + CH_PAD + 2;
    const wx0 = (vx0 / 16 + vy0 / 8) * 0.5, wx1 = (vx1 / 16 + vy1 / 8) * 0.5;
    const wy0 = (vy0 / 8 - vx1 / 16) * 0.5, wy1 = (vy1 / 8 - vx0 / 16) * 0.5;
    const ncx = Math.ceil(a.w / CH), ncy = Math.ceil(a.h / CH);
    const cx0 = Math.max(0, Math.floor(wx0 / CH)), cx1 = Math.min(ncx - 1, Math.floor(wx1 / CH));
    const cy0 = Math.max(0, Math.floor(wy0 / CH)), cy1 = Math.min(ncy - 1, Math.floor(wy1 / CH));
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const ox = (cx - cy - 1) * 256 - CH_PAD, oy = (cx + cy) * 128 - CH_PAD;
        if (ox + CH_W < vx0 || ox > vx1 || oy + CH_H < vy0 || oy > vy1) continue;
        const c = getChunk(cx, cy);
        c.used = frameNo;
        if (!c.valid || !c.tex || (c.animated && c.tick !== tick)) buildChunk(c, tick);
        if (nVis < vis.length) vis[nVis] = c; else vis.push(c);
        nVis++;
      }
    }
  }

  function buildDecoIndex(): void {
    const a = area!;
    const decos = a.decos || [];
    const n = decos.length;
    decoN = n; decoVersion = a.decoVersion;
    dX = new Float32Array(n); dY = new Float32Array(n); dZ = new Float32Array(n); dSX = new Float32Array(n); dSY = new Float32Array(n);
    dFront = new Float32Array(n);
    const oldAlpha = dAlpha;
    dAlpha = new Float32Array(n).fill(1);
    if (oldAlpha.length === n) dAlpha.set(oldAlpha);
    dFrame = new Int32Array(n); dFlags = new Uint8Array(n); dTint = new Uint32Array(n); dSlice = new Int32Array(n + 1);
    decoLights = [];
    dCW = Math.max(1, Math.ceil(a.w / CH)); dCH = Math.max(1, Math.ceil(a.h / CH));
    const counts = new Int32Array(dCW * dCH + 1);
    const chunkOf = new Int32Array(n);
    const slices: number[] = [];
    decoMaxW = 32; decoMaxH = 48;
    for (let i = 0; i < n; i++) {
      const d = decos[i];
      const z = d.z || 0;
      dX[i] = d.x; dY[i] = d.y; dZ[i] = z;
      dSX[i] = Math.round((d.x - d.y) * HALF_W); dSY[i] = Math.round((d.x + d.y) * HALF_H - z * Z_PX);
      dFlags[i] = (d.flipX ? 1 : 0) | (d.sway ? 2 : 0) | (d.fadeWhenBehind ? 4 : 0);
      dTint[i] = d.tint !== undefined ? d.tint : 0xffffff;
      const id = frameIds.get(d.frame);
      dSlice[i] = slices.length / 3;
      dFront[i] = d.x + d.y;
      let ccx = Math.floor(d.x / CH), ccy = Math.floor(d.y / CH);
      ccx = ccx < 0 ? 0 : ccx >= dCW ? dCW - 1 : ccx; ccy = ccy < 0 ? 0 : ccy >= dCH ? dCH - 1 : ccy;
      chunkOf[i] = ccy * dCW + ccx; counts[chunkOf[i] + 1]++;
      if (id === undefined) { dFrame[i] = -1; warnMissing(d.frame); continue; }
      dFrame[i] = id;
      const b = id * 6, w = fr[b + 2], h = fr[b + 3], ax = fr[b + 4];
      if (w > decoMaxW) decoMaxW = w; if (h > decoMaxH) decoMaxH = h;
      const meta = atlas.meta ? atlas.meta[d.frame] : undefined;
      let fw = d.fw !== undefined ? d.fw : 0, fh = d.fh !== undefined ? d.fh : 0;
      if (meta && meta.footprint) { if (!fw) fw = meta.footprint[0]; if (!fh) fh = meta.footprint[1]; }
      if (!fw) fw = 1; if (!fh) fh = 1;
      if (d.flipX) { const t = fw; fw = fh; fh = t; }     // mirroring swaps the footprint axes on screen
      const ml = meta ? (meta as { light?: LightSpec }).light : undefined;
      if (ml && typeof ml === 'object' && ml.radius > 0) decoLights.push({ i, l: ml });
      if (fw <= 1 && fh <= 1) {
        slices.push(0, w, d.x + d.y);
      } else {
        // footprint is centred on (x, y); split the sprite into 16px columns, each sorted by the
        // front edge of the footprint in that screen column so actors can walk right round it.
        const x1 = d.x + fw * 0.5, y1 = d.y + fh * 0.5, x0 = d.x - fw * 0.5, y0 = d.y - fh * 0.5;
        const uA = d.x - d.y, uMin = x0 - y1, uMax = x1 - y0;
        dFront[i] = x1 + y1;
        const kMin = Math.floor(-ax / 16), kMax = Math.ceil((w - ax) / 16);
        for (let k = kMin; k < kMax; k++) {
          let c0 = ax + k * 16, c1 = c0 + 16;
          if (c0 < 0) c0 = 0; if (c1 > w) c1 = w;
          if (c1 <= c0) continue;
          let um = ((c0 + c1) * 0.5 - ax) / 16;
          if (d.flipX) um = -um;
          let u = uA + um;
          u = u < uMin ? uMin : u > uMax ? uMax : u;
          const depth = Math.min(2 * x1 - u, 2 * y1 + u) - 0.3;
          slices.push(c0, c1 - c0, depth);
        }
      }
    }
    dSlice[n] = slices.length / 3;
    slF = new Float32Array(slices);
    // counting sort decos into chunks
    for (let i = 0; i < dCW * dCH; i++) counts[i + 1] += counts[i];
    dChunkStart = counts.slice();
    dChunkItems = new Int32Array(n);
    for (let i = 0; i < n; i++) dChunkItems[counts[chunkOf[i]]++] = i;
  }

  function pushDecos(): void {
    const a = area;
    if (!a) return;
    if (a.decoVersion !== decoVersion || (a.decos ? a.decos.length : 0) !== decoN) buildDecoIndex();
    if (decoN === 0) return;
    let np = 0;
    const pl = G.players;
    if (pl) for (let i = 0; i < pl.length && np < 8; i++) {
      const p = pl[i];
      if (!p || p.hidden || p.remove) continue;
      plX[np] = (p.x - p.y) * HALF_W; plY[np] = (p.x + p.y) * HALF_H - p.z * Z_PX; plD[np] = p.x + p.y; np++;
    }
    const fadeK = Math.min(1, frameDt * 9);
    const vx0 = camSX - decoMaxW, vx1 = camSX + viewW + decoMaxW, vy0 = camSY - 24, vy1 = camSY + viewH + decoMaxH;
    const wx0 = (vx0 / 16 + vy0 / 8) * 0.5, wx1 = (vx1 / 16 + vy1 / 8) * 0.5;
    const wy0 = (vy0 / 8 - vx1 / 16) * 0.5, wy1 = (vy1 / 8 - vx0 / 16) * 0.5;
    const cx0 = Math.max(0, Math.floor(wx0 / CH)), cx1 = Math.min(dCW - 1, Math.floor(wx1 / CH));
    const cy0 = Math.max(0, Math.floor(wy0 / CH)), cy1 = Math.min(dCH - 1, Math.floor(wy1 / CH));
    const vr = camSX + viewW, vb = camSY + viewH;
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const ci = cy * dCW + cx;
        for (let q = dChunkStart[ci], qe = dChunkStart[ci + 1]; q < qe; q++) {
          const i = dChunkItems[q];
          const id = dFrame[i];
          if (id < 0) continue;
          const b = id * 6, w = fr[b + 2], h = fr[b + 3], ax = fr[b + 4], ay = fr[b + 5];
          const sx = dSX[i], sy = dSY[i], fl = dFlags[i];
          const flip = fl & 1;
          const left = flip ? sx - (w - ax) : sx - ax, top = sy - ay;
          if (left > vr + 3 || left + w < camSX - 3 || top > vb || top + h < camSY) continue;
          let alpha = 1;
          if ((fl & 4) || h >= 44) {     // every tall prop (tree canopies) fades off a player standing behind it
            let behind = false;
            for (let k = 0; k < np; k++) {
              if (plD[k] < dFront[i] && plX[k] > left + 2 && plX[k] < left + w - 2 && plY[k] > top + 6 && plY[k] - 26 < top + h - 10) { behind = true; break; }
            }
            const target = behind ? FADE_ALPHA : 1;
            alpha = dAlpha[i] += (target - dAlpha[i]) * fadeK;
            if (alpha > 0.995) alpha = 1;
          }
          const tint = packColor(dTint[i], a255(alpha));
          let sway = fl & 2 ? 1 : 0;
          if (sway && h < 30) {
            // low foliage rustles hard as a lamplighter wades through it
            for (let k = 0; k < np; k++) {
              const ddx = plX[k] - sx, ddy = (plY[k] - sy) * 2, dd = ddx * ddx + ddy * ddy;
              if (dd < 196) { const v = 1 + 3.2 * (1 - Math.sqrt(dd) / 14); if (v > sway) sway = v; }
            }
          }
          const z = dZ[i];
          const fbits = (flip << 8) | (h >= 30 ? 1 << 24 : 0);   // tall decos occlude (see silhouette pass)
          for (let s = dSlice[i], se = dSlice[i + 1]; s < se; s++) {
            if (nSprites >= MAX_SPRITES) return;
            const c0 = slF[s * 3], cw = slF[s * 3 + 1];
            put(stF, stU, nSprites, sx, sy, cw, h, fr[b] + c0, fr[b + 1], ax - c0, ay, 1, 0, sway, 0, tint, 0, 0, fbits);
            keys[nSprites++] = sortKey(slF[s * 3 + 2], z);
          }
        }
      }
    }
    for (let i = 0; i < decoLights.length; i++) {
      const dl = decoLights[i], k = dl.i, l = dl.l;
      light(dX[k], dY[k], dZ[k] + (l.z || 0), l.radius, l.color, l.intensity);
    }
  }

  function uploadFog(force: boolean): void {
    const a = area;
    if (!a) return;
    const w = a.w, h = a.h;
    if (!fogTex || fogW !== w || fogH !== h) {
      if (fogTex) gl.deleteTexture(fogTex);
      fogTex = mkTex(0, 0, gl.LINEAR);
      fogW = w; fogH = h;
      fogStage = new Uint8Array(w * h);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, fogStage);
      force = true;
    }
    if (!force && time - lastFogUpload < 0.1 && time >= lastFogUpload) return;
    lastFogUpload = time;
    const fog = a.fog, n = w * h;
    if (fog && fog.length >= n) {
      for (let i = 0; i < n; i++) { const v = fog[i]; fogStage[i] = v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0; }
    } else fogStage.fill(0);
    gl.bindTexture(gl.TEXTURE_2D, fogTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.UNSIGNED_BYTE, fogStage);
  }

  function setArea(a: Area): void {
    area = a;
    tilesVersion = a.tilesVersion; decoVersion = -1;
    chunkMap.clear();
    for (let i = 0; i < chunkPool.length; i++) { chunkPool[i].valid = false; chunkPool[i].key = -1 - i; chunkPool[i].used = 0; }
    dAlpha = new Float32Array(0);
    if (!ready) return;
    buildTileTables();
    buildDecoIndex();
    if (!lost) uploadFog(true);
  }

  // =============================================================================================
  // frame
  // =============================================================================================
  function begin(cam: Camera, e: RenderEnv): void {
    if (resizePending) resize();
    env = e || env;
    const now = performance.now() / 1000;
    frameDt = lastTime > 0 ? Math.min(0.1, Math.max(0, now - lastTime)) : 0;
    lastTime = now;
    time = now % 4096;
    frameNo++;
    zoom = cam.zoom > 1 ? cam.zoom : 1;
    camOX = (cam.x - cam.y) * HALF_W - viewW * 0.5;
    camOY = (cam.x + cam.y) * HALF_H - cam.z * Z_PX - viewH * 0.5;
    camSX = Math.floor(camOX); camSY = Math.floor(camOY);
    nSprites = nOv = nText = nDecals = nLights = 0; nSil = 0; charNext = false;
    flashAlpha = 0; edgeAlpha = 0;
    const tr = env.weather === 'rain' ? 1 : 0, tm = env.weather === 'mist' ? 1 : 0;
    const k = Math.min(1, frameDt * 1.5);
    rainAmt += (tr - rainAmt) * k; mistAmt += (tm - mistAmt) * k;
    if (lastTime === now && frameNo === 1) { rainAmt = tr; mistAmt = tm; }
    pushDecos();
  }

  function sortSprites(n: number): void {
    cnt.fill(0);
    for (let i = 0; i < n; i++) cnt[keys[i] & 4095]++;
    let sum = 0;
    for (let i = 0; i < 4096; i++) { const c = cnt[i]; cnt[i] = sum; sum += c; }
    for (let i = 0; i < n; i++) idxA[cnt[keys[i] & 4095]++] = i;
    cnt.fill(0);
    for (let i = 0; i < n; i++) cnt[keys[i] >>> 12]++;
    sum = 0;
    for (let i = 0; i < 4096; i++) { const c = cnt[i]; cnt[i] = sum; sum += c; }
    for (let j = 0; j < n; j++) { const i = idxA[j]; idxB[cnt[keys[i] >>> 12]++] = i; }
    for (let j = 0; j < n; j++) {
      const s = idxB[j] * INST, d = j * INST;
      for (let k = 0; k < INST; k++) soU[d + k] = stU[s + k];
    }
  }

  function spriteUniforms(cx: number, cy: number): void {
    gl.useProgram(spriteProg.p);
    gl.uniform2f(spriteProg.u.u_cam, cx, cy);
    gl.uniform2f(spriteProg.u.u_view, tw, th);
    gl.uniform1f(spriteProg.u.u_time, time);
    gl.uniform1f(spriteProg.u.u_wind, env.wind);
    gl.uniform1i(spriteProg.u.u_tex, 0);
    gl.activeTexture(gl.TEXTURE0);
  }

  function end(): void {
    statSprites = nSprites;
    if (lost || !ready || gl.isContextLost()) { statDraws = 0; return; }
    if (!sceneTex) allocTargets();
    draws = 0;
    gl.disable(gl.BLEND);
    if (area) { updateChunks(); uploadFog(false); } else nVis = 0;

    const camX = camSX - MARGIN, camY = camSY - MARGIN;
    const bx = ((camX % 4) + 4) % 4, by = ((camY % 4) + 4) % 4;

    // ---- scene ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
    gl.viewport(0, 0, tw, th);
    gl.clearBufferfv(gl.COLOR, 0, CLEAR_SCENE);
    gl.clearBufferfv(gl.COLOR, 1, CLEAR_ZERO);
    gl.enable(gl.BLEND);
    if (nVis > 0) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);     // chunk textures are premultiplied
      gl.useProgram(blitProg.p);
      gl.uniform2f(blitProg.u.u_view, tw, th);
      gl.uniform1i(blitProg.u.u_tex, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(quadVAO);
      for (let i = 0; i < nVis; i++) {
        const c = vis[i];
        gl.bindTexture(gl.TEXTURE_2D, c.tex);
        gl.uniform4f(blitProg.u.u_rect, (c.cx - c.cy - 1) * 256 - CH_PAD - camX, (c.cx + c.cy) * 128 - CH_PAD - camY, CH_W, CH_H);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        draws++;
      }
    }
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (nDecals > 0) {
      gl.useProgram(decalProg.p);
      gl.uniform2f(decalProg.u.u_cam, camX, camY);
      gl.uniform2f(decalProg.u.u_view, tw, th);
      gl.uniform2i(decalProg.u.u_bayerOff, bx, (4 - by) % 4);
      gl.bindVertexArray(decalVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, decalBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dcF, 0, nDecals * 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nDecals);
      draws++;
    }
    if (nSprites > 0) {
      sortSprites(nSprites);
      spriteUniforms(camX, camY);
      gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      gl.bindVertexArray(worldVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, worldBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, soF, 0, nSprites * INST);
      const sil = nSil > 0 && !!depthRb;
      if (sil) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); }
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nSprites);
      draws++;
      if (sil) {
        // see-through silhouettes: pass only where a tall standing sprite nearer the camera wrote depth
        gl.depthFunc(gl.GREATER); gl.depthMask(false);
        gl.bindVertexArray(silVAO);
        gl.bindBuffer(gl.ARRAY_BUFFER, silGlBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, silF, 0, nSil * INST);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nSil);
        draws++;
        gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
      }
    }

    // ---- lightmap ----
    const amb = env.ambient;
    const ar = ((amb >>> 16) & 255) / 255, ag = ((amb >>> 8) & 255) / 255, ab = (amb & 255) / 255;
    gl.bindFramebuffer(gl.FRAMEBUFFER, lightFbo);
    gl.clearColor(ar * 0.5, ag * 0.5, ab * 0.5, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (nLights > 0) {
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(lightProg.p);
      gl.uniform2f(lightProg.u.u_cam, camX, camY);
      gl.uniform2f(lightProg.u.u_view, tw, th);
      gl.uniform2i(lightProg.u.u_bayerOff, bx, (4 - by) % 4);
      gl.bindVertexArray(lightVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, lightBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, ltF, 0, nLights * 8);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nLights);
      draws++;
    }

    // ---- composite ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, finalFbo);
    gl.disable(gl.BLEND);
    gl.useProgram(compProg.p);
    const cu = compProg.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, emisTex);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, lightTex);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, area && fogTex ? fogTex : lightTex);
    gl.uniform1i(cu.u_scene, 0); gl.uniform1i(cu.u_emis, 1); gl.uniform1i(cu.u_light, 2); gl.uniform1i(cu.u_fog, 3);
    gl.uniform2f(cu.u_size, tw, th);
    gl.uniform2f(cu.u_origin, camX, camY);
    if (area && fogTex) gl.uniform2f(cu.u_area, area.w, area.h); else gl.uniform2f(cu.u_area, 0, 0);
    gl.uniform3f(cu.u_ambient, ar, ag, ab);
    const fc = env.fogColor;
    gl.uniform3f(cu.u_fogColor, ((fc >>> 16) & 255) / 255, ((fc >>> 8) & 255) / 255, (fc & 255) / 255);
    gl.uniform1f(cu.u_time, time);
    gl.uniform1f(cu.u_gloam, env.gloam);
    gl.uniform1f(cu.u_mist, mistAmt);
    gl.uniform1f(cu.u_rain, rainAmt);
    gl.uniform1f(cu.u_wind, env.wind);
    gl.uniform4f(cu.u_edge, ((edgeColor >>> 16) & 255) / 255, ((edgeColor >>> 8) & 255) / 255, (edgeColor & 255) / 255, edgeAlpha);
    gl.uniform4f(cu.u_flash, ((flashColor >>> 16) & 255) / 255, ((flashColor >>> 8) & 255) / 255, (flashColor & 255) / 255, flashAlpha);
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    draws++;
    gl.activeTexture(gl.TEXTURE0);

    // ---- overlay (unlit): screen sprites, then text ----
    if (nOv > 0 || nText > 0) {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (nOv > 0) {
        spriteUniforms(-MARGIN, -MARGIN);
        gl.bindTexture(gl.TEXTURE_2D, atlasTex);
        gl.bindVertexArray(ovVAO);
        gl.bindBuffer(gl.ARRAY_BUFFER, ovBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, ovF, 0, nOv * INST);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nOv);
        draws++;
      }
      if (nText > 0) {
        spriteUniforms(camX, camY);
        gl.bindTexture(gl.TEXTURE_2D, fontTex);
        gl.bindVertexArray(textVAO);
        gl.bindBuffer(gl.ARRAY_BUFFER, textBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, txF, 0, nText * INST);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nText);
        draws++;
      }
    }

    // ---- upscale to the canvas (integer scale, sub-pixel camera remainder) ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, devW, devH);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(blitProg.p);
    gl.uniform2f(blitProg.u.u_view, devW, devH);
    gl.uniform1i(blitProg.u.u_tex, 0);
    gl.bindTexture(gl.TEXTURE_2D, finalTex);
    const s = scale * zoom;
    const offX = Math.floor((devW - viewW * scale) / 2), offY = Math.floor((devH - viewH * scale) / 2);
    let rx = offX - (MARGIN + (camOX - camSX)) * scale, ry = offY - (MARGIN + (camOY - camSY)) * scale;
    if (zoom !== 1) { rx = devW * 0.5 + (rx - devW * 0.5) * zoom; ry = devH * 0.5 + (ry - devH * 0.5) * zoom; }
    gl.uniform4f(blitProg.u.u_rect, Math.round(rx), Math.round(ry), tw * s, th * s);
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    draws++;
    gl.bindVertexArray(null);
    statDraws = draws;
  }

  // =============================================================================================
  // mapping helpers
  // =============================================================================================
  function screenToWorld(cssX: number, cssY: number, out: Vec2): Vec2 {
    let dx = cssX * (devW / cssW), dy = cssY * (devH / cssH);
    if (zoom !== 1) { dx = devW * 0.5 + (dx - devW * 0.5) / zoom; dy = devH * 0.5 + (dy - devH * 0.5) / zoom; }
    const offX = Math.floor((devW - viewW * scale) / 2), offY = Math.floor((devH - viewH * scale) / 2);
    const sx = camOX + (dx - offX) / scale, sy = camOY + (dy - offY) / scale;
    out.x = (sx / HALF_W + sy / HALF_H) * 0.5;
    out.y = (sy / HALF_H - sx / HALF_W) * 0.5;
    return out;
  }
  function worldToScreen(x: number, y: number, z: number, out: Vec2): Vec2 {
    const sx = (x - y) * HALF_W, sy = (x + y) * HALF_H - z * Z_PX;
    const offX = Math.floor((devW - viewW * scale) / 2), offY = Math.floor((devH - viewH * scale) / 2);
    let dx = offX + (sx - camOX) * scale, dy = offY + (sy - camOY) * scale;
    if (zoom !== 1) { dx = devW * 0.5 + (dx - devW * 0.5) * zoom; dy = devH * 0.5 + (dy - devH * 0.5) * zoom; }
    out.x = dx * (cssW / devW); out.y = dy * (cssH / devH);
    return out;
  }

  const CLEAR_SCENE = new Float32Array([0, 0, 0, 1]);
  const CLEAR_ZERO = new Float32Array([0, 0, 0, 0]);

  function init(cv: HTMLCanvasElement, at: AtlasData, img: TexImageSource): void {
    canvas = cv; atlas = at; atlasImage = img;
    const lowLatency = !!(G.settings && G.settings.lowLatency);
    const ctx = canvas.getContext('webgl2', {
      alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false,
      powerPreference: 'high-performance', desynchronized: lowLatency, preserveDrawingBuffer: lowLatency,
    });
    if (!ctx) throw new Error('WebGL2 is not available in this browser.');
    gl = ctx;
    buildFrames();
    const haveSilk = (() => { try { return !!document.fonts && document.fonts.check('8px Silkscreen'); } catch { return false; } })();
    font = buildFont(haveSilk ? 'Silkscreen, monospace' : 'monospace');
    initGL();
    ready = true;

    canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); lost = true; });
    canvas.addEventListener('webglcontextrestored', () => {
      try {
        initGL();
        lost = false;
        resize();
        if (area) { const a = area; setArea(a); }
      } catch (err) { console.error('[gloamwick] could not restore the WebGL context', err); }
    });

    // the font usually arrives a beat after boot: rebuild the glyph sheet once it is usable
    waitForPixelFont(1500).then((ok) => {
      if (!ok || font.family.startsWith('Silkscreen')) return;
      font = buildFont('Silkscreen, monospace');
      if (lost || gl.isContextLost()) return;
      gl.bindTexture(gl.TEXTURE_2D, fontTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, font.canvas);
    });

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const en = entries[entries.length - 1];
        const dp = (en as ResizeObserverEntry).devicePixelContentBoxSize;
        const cb = en.contentBoxSize && en.contentBoxSize[0];
        const cw = cb ? cb.inlineSize : en.contentRect.width, chh = cb ? cb.blockSize : en.contentRect.height;
        if (cw > 0 && chh > 0) { cssW = cw; cssH = chh; }
        if (dp && dp[0]) { observedW = Math.max(1, Math.round(dp[0].inlineSize)); observedH = Math.max(1, Math.round(dp[0].blockSize)); }
        else {
          const dpr = window.devicePixelRatio || 1;
          observedW = Math.max(1, Math.round(cw * dpr)); observedH = Math.max(1, Math.round(chh * dpr));
        }
        resizePending = true;
      });
      try { ro.observe(canvas, { box: 'device-pixel-content-box' }); }
      catch { ro.observe(canvas, { box: 'content-box' }); }
    }
    window.addEventListener('resize', () => { resizePending = true; });
    resize();
    if (area) { const a = area; setArea(a); }
  }

  const api: RendererX = {
    init, resize,
    get viewW() { return viewW; }, get viewH() { return viewH; }, get scale() { return scale; },
    get deviceW() { return devW; }, get deviceH() { return devH; },
    setArea, begin, sprite, decal, light, text, screenSprite, end, screenToWorld, worldToScreen,
    hasFrame(name: string): boolean { return frameIds.has(name); },
    frameSize(name: string): [number, number] | null {
      let s = sizeCache.get(name);
      if (s) return s;
      const id = frameIds.get(name);
      if (id === undefined) return null;
      s = [fr[id * 6 + 2], fr[id * 6 + 3]];
      sizeCache.set(name, s);
      return s;
    },
    debugStats() { return { sprites: statSprites, draws: statDraws }; },
    frameId, spriteId, dot, crescent, textWidth, silhouette,
    get charNext() { return charNext; }, set charNext(v: boolean) { charNext = v; },
    edge(color: number, alpha: number): void { if (alpha > edgeAlpha) { edgeColor = color; edgeAlpha = alpha > 1 ? 1 : alpha; } },
    overlay(color: number, alpha: number): void { if (alpha > flashAlpha) { flashColor = color; flashAlpha = alpha > 1 ? 1 : alpha; } },
  };
  return api;
}
