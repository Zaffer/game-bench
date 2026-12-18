// WebGL2 renderer: low-res virtual framebuffer, procedural ground, depth-buffered instanced sprites, light buffer.
import { QUAD_VS, GROUND_FS, SPRITE_VS, SPRITE_FS, LIGHT_FS, COMPOSITE_FS, BLIT_FS } from './shaders';
import { variantPalettes, VARIANTS, RAMPS, RAMP } from '../shared/palette';

const STRIDE = 20;
const MAXI = 6000;

class Queue {
  data = new Float32Array(MAXI * STRIDE);
  n = 0;
  reset() { this.n = 0; }
  /** Push a raw instance. Returns false when full. */
  push(x: number, y: number, w: number, h: number, u: number, v: number, uw: number, vh: number, D: number, pal: number, page: number, mode: number,
       r: number, g: number, b: number, a: number, flash: number, dq: number, clipY: number, param: number) {
    if (this.n >= MAXI) return;
    const d = this.data; let o = this.n++ * STRIDE;
    d[o++] = x; d[o++] = y; d[o++] = w; d[o++] = h; d[o++] = u; d[o++] = v; d[o++] = uw; d[o++] = vh;
    d[o++] = D; d[o++] = pal; d[o++] = page; d[o++] = mode; d[o++] = r; d[o++] = g; d[o++] = b; d[o++] = a;
    d[o++] = flash; d[o++] = dq; d[o++] = clipY; d[o] = param;
  }
}

function sh(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    console.error(log, '\n' + src.split('\n').map((l, i) => `${i + 1}: ${l}`).join('\n'));
    throw new Error('shader compile: ' + log);
  }
  return s;
}
function prog(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!; gl.attachShader(p, sh(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
  const u: Record<string, WebGLUniformLocation | null> = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i)!; const name = info.name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}
type Prog = ReturnType<typeof prog>;

export interface Env {
  time: number; tide: number; ambient: [number, number, number]; interior: boolean;
  flash: number; flashCol: [number, number, number]; sat: number; vignette: number;
}

function hex(c: [number, number, number]) { return [c[0] / 255, c[1] / 255, c[2] / 255]; }

export class Renderer {
  gl: WebGL2RenderingContext;
  vw = 480; vh = 270; scale = 4; fbw = 0; fbh = 0;
  zoomBias = 0;
  camX = 0; camY = 0; camIX = 0; camIY = 0;
  shadows = new Queue(); opaque = new Queue(); trans = new Queue(); add = new Queue(); lights = new Queue(); overlay = new Queue();
  reveal = new Float32Array(16);
  private pGround!: Prog; private pSprite!: Prog; private pLight!: Prog; private pComp!: Prog; private pBlit!: Prog;
  private vao!: WebGLVertexArrayObject; private ibuf!: WebGLBuffer; private qvao!: WebGLVertexArrayObject;
  private atlas!: WebGLTexture; private pal!: WebGLTexture; private typeTex!: WebGLTexture; private elevTex!: WebGLTexture;
  private fScene!: WebGLFramebuffer; private tScene!: WebGLTexture; private tDepth!: WebGLTexture;
  private fLight!: WebGLFramebuffer; private tLight!: WebGLTexture;
  private fFinal!: WebGLFramebuffer; private tFinal!: WebGLTexture;
  private mapW = 1; private mapH = 1;
  private tcol = new Float32Array(80 * 3); private wcol = new Float32Array(12);
  pages = 0; fontPage = 0;
  lost = false;

  constructor(public canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', desynchronized: true, preserveDrawingBuffer: false }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error('WebGL2 not available');
    this.gl = gl;
    this.initGL();
  }

  private initGL() {
    const gl = this.gl;
    this.pGround = prog(gl, QUAD_VS, GROUND_FS);
    this.pSprite = prog(gl, SPRITE_VS, SPRITE_FS);
    this.pLight = prog(gl, SPRITE_VS, LIGHT_FS);
    this.pComp = prog(gl, QUAD_VS, COMPOSITE_FS);
    this.pBlit = prog(gl, QUAD_VS, BLIT_FS);
    this.qvao = gl.createVertexArray()!;
    this.vao = gl.createVertexArray()!; gl.bindVertexArray(this.vao);
    this.ibuf = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.ibuf);
    gl.bufferData(gl.ARRAY_BUFFER, MAXI * STRIDE * 4, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);
    // palette texture
    this.pal = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.pal);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, VARIANTS.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, variantPalettes());
    this.nearest(gl.TEXTURE_2D);
    // terrain colours from ramps: [dark, mid, light, accent, wet]
    const R = (name: string, i: number) => hex(RAMPS[RAMP[name]].colors[i]);
    const T: Record<number, number[][]> = {
      1: [R('rope', 2), R('rope', 3), R('rope', 4), R('bone', 4), R('stoneWarm', 2)],            // sand
      3: [R('clothBrown', 1), R('clothBrown', 2), R('stoneWarm', 2), R('glass', 3), R('leather', 2)], // mud
      4: [R('stone', 1), R('stone', 2), R('stone', 3), R('bone', 3), R('slate', 2)],             // rock
      5: [R('stoneWarm', 1), R('stoneWarm', 2), R('stoneWarm', 3), R('bone', 3), R('stone', 2)], // shingle
      6: [R('seagrass', 1), R('seagrass', 2), R('seagrass', 3), R('kelp', 4), R('seagrass', 1)], // seagrass
      7: [R('kelp', 2), R('kelp', 3), R('seagrass', 4), R('oilskin', 4), R('kelp', 2)],          // grass
      8: [R('wood', 1), R('wood', 2), R('wood', 3), R('iron', 2), R('woodWet', 2)],              // planks
      9: [R('stone', 1), R('stone', 2), R('stoneWarm', 3), R('stone', 4), R('slate', 2)],        // cobbles
      10: [R('clothBrown', 2), R('clothBrown', 3), R('rope', 3), R('stone', 3), R('clothBrown', 1)], // dirt path
      11: [R('stoneWarm', 1), R('stoneWarm', 3), R('bone', 3), R('coralPink', 3), R('stone', 2)], // reef
      12: [R('ink', 2), R('slate', 1), R('slate', 2), R('glim', 3), R('ink', 2)],                // trench silt
      13: [R('woodWet', 0), R('woodWet', 1), R('woodWet', 2), R('iron', 2), R('woodWet', 1)],    // interior planks
      14: [R('slate', 1), R('slate', 2), R('stone', 2), R('stone', 3), R('slate', 1)],           // flagstones
      15: [R('leather', 1), R('leather', 2), R('clothBrown', 3), R('kelp', 3), R('leather', 1)], // soil
    };
    for (const k of Object.keys(T)) T[+k].forEach((c, i) => this.tcol.set(c, (+k * 5 + i) * 3));
    this.wcol.set([...[52 / 255, 150 / 255, 150 / 255], ...[30 / 255, 104 / 255, 128 / 255], ...[16 / 255, 52 / 255, 86 / 255], ...[226 / 255, 244 / 255, 236 / 255]]);
    this.typeTex = gl.createTexture()!; this.elevTex = gl.createTexture()!;
    this.fScene = gl.createFramebuffer()!; this.fLight = gl.createFramebuffer()!; this.fFinal = gl.createFramebuffer()!;
    this.tScene = gl.createTexture()!; this.tDepth = gl.createTexture()!; this.tLight = gl.createTexture()!; this.tFinal = gl.createTexture()!;
    this.fbw = 0;
  }

  private nearest(target: number) {
    const gl = this.gl;
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /** Upload atlas pages (ImageBitmap / canvas, all pageSize²) plus a runtime font page. */
  setAtlas(pages: TexImageSource[], pageSize: number, font: TexImageSource) {
    const gl = this.gl;
    this.atlas = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, pageSize, pageSize, pages.length + 1);
    pages.forEach((p, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, pageSize, pageSize, 1, gl.RGBA, gl.UNSIGNED_BYTE, p));
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, pages.length, (font as HTMLCanvasElement).width, (font as HTMLCanvasElement).height, 1, gl.RGBA, gl.UNSIGNED_BYTE, font);
    this.nearest(gl.TEXTURE_2D_ARRAY);
    this.pages = pages.length; this.fontPage = pages.length;
  }

  setMap(w: number, h: number, type: Uint8Array, elev: Float32Array) {
    const gl = this.gl; this.mapW = w; this.mapH = h;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.bindTexture(gl.TEXTURE_2D, this.typeTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, type);
    this.nearest(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, this.elevTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, elev);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  updateMapType(w: number, h: number, type: Uint8Array) {
    const gl = this.gl; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.bindTexture(gl.TEXTURE_2D, this.typeTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.UNSIGNED_BYTE, type);
  }

  /** Recompute virtual resolution from canvas device-pixel size. */
  resize(devW: number, devH: number) {
    const c = this.canvas;
    if (c.width !== devW || c.height !== devH) { c.width = devW; c.height = devH; }
    let s = 1, bd = 1e9; for (let k = 1; k <= 12; k++) { const d = Math.abs(devH / k - 272); if (d < bd) { bd = d; s = k; } }
    s = Math.max(1, s + this.zoomBias);
    while (s > 1 && devW / s < 400) s--;
    s = Math.max(1, s);
    this.scale = s; this.vw = Math.ceil(devW / s); this.vh = Math.ceil(devH / s);
    const fbw = this.vw + 2, fbh = this.vh + 2;
    if (fbw !== this.fbw || fbh !== this.fbh) { this.fbw = fbw; this.fbh = fbh; this.allocFbos(); }
  }

  private allocFbos() {
    const gl = this.gl; const w = this.fbw, h = this.fbh;
    const tex = (t: WebGLTexture, ifmt: number, fmt: number, type: number) => {
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null); this.nearest(gl.TEXTURE_2D);
    };
    tex(this.tScene, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    tex(this.tDepth, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT);
    tex(this.tLight, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    tex(this.tFinal, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fScene);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tScene, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.tDepth, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fLight);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tLight, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fFinal);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tFinal, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.tDepth, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Set camera (world-pixel coords of the view's top-left, float) and reset queues. */
  begin(camX: number, camY: number) {
    // quantise sub-pixel offset to 1/scale so texels stay uniform on screen
    this.camX = Math.round(camX * this.scale) / this.scale; this.camY = Math.round(camY * this.scale) / this.scale;
    this.camIX = Math.floor(this.camX); this.camIY = Math.floor(this.camY);
    this.shadows.reset(); this.opaque.reset(); this.trans.reset(); this.add.reset(); this.lights.reset(); this.overlay.reset();
    this.reveal.fill(0);
  }
  get d0() { return this.camIY / 8 - 24; }

  private drawQueue(q: Queue, p: Prog) {
    if (!q.n) return;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ibuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, q.data, 0, q.n * STRIDE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, q.n);
    void p;
  }

  end(env: Env) {
    const gl = this.gl; if (this.lost) return;
    const fw = this.fbw, fh = this.fbh;
    gl.viewport(0, 0, fw, fh);
    // ---- scene: ground
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fScene);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true);
    gl.useProgram(this.pGround.p); let u = this.pGround.u;
    gl.uniform2f(u.uRes, fw, fh); gl.uniform2f(u.uCam, this.camIX, this.camIY); gl.uniform1f(u.uTime, env.time); gl.uniform1f(u.uTide, env.tide);
    gl.uniform2f(u.uMap, this.mapW, this.mapH); gl.uniform3fv(u.uTC, this.tcol); gl.uniform3fv(u.uWater, this.wcol);
    gl.uniform1f(u.uD0, this.d0); gl.uniform1f(u.uInterior, env.interior ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.typeTex); gl.uniform1i(u.uType, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.elevTex); gl.uniform1i(u.uElev, 1);
    gl.bindVertexArray(this.qvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // ---- scene: opaque sprites
    gl.useProgram(this.pSprite.p); u = this.pSprite.u;
    gl.uniform2f(u.uRes, fw, fh); gl.uniform1f(u.uD0, this.d0); gl.uniform1f(u.uTime, env.time);
    gl.uniform4fv(u.uReveal, this.reveal);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas); gl.uniform1i(u.uAtlas, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.pal); gl.uniform1i(u.uPal, 1);
    gl.bindVertexArray(this.vao);
    // ground decals + shadows (blended, under every sprite)
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.uniform1f(u.uOpaque, 0);
    this.drawQueue(this.shadows, this.pSprite);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.uniform1f(u.uOpaque, 1);
    gl.depthFunc(gl.LEQUAL);
    this.drawQueue(this.opaque, this.pSprite);
    gl.uniform1f(u.uOpaque, 0);
    // ---- translucent (lit)
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
    this.drawQueue(this.trans, this.pSprite);
    // ---- light buffer
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fLight);
    gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.pLight.p); gl.uniform2f(this.pLight.u.uRes, fw, fh);
    this.drawQueue(this.lights, this.pLight);
    // ---- composite → final
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fFinal);
    gl.disable(gl.BLEND);
    gl.useProgram(this.pComp.p); u = this.pComp.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tScene); gl.uniform1i(u.uScene, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tLight); gl.uniform1i(u.uLight, 1);
    gl.uniform3f(u.uAmbient, env.ambient[0], env.ambient[1], env.ambient[2]); gl.uniform2f(u.uRes, fw, fh);
    gl.uniform1f(u.uFlash, env.flash); gl.uniform3f(u.uFlashCol, env.flashCol[0], env.flashCol[1], env.flashCol[2]); gl.uniform1f(u.uSat, env.sat);
    gl.bindVertexArray(this.qvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // ---- additive + overlay (unlit) on final, depth-tested against scene
    gl.useProgram(this.pSprite.p); u = this.pSprite.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.pal);
    gl.bindVertexArray(this.vao); gl.uniform1f(u.uOpaque, 0);
    gl.enable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
    gl.blendFunc(gl.ONE, gl.ONE);
    this.drawQueue(this.add, this.pSprite);
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.drawQueue(this.overlay, this.pSprite);
    gl.depthMask(true);
    // ---- blit to canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(this.pBlit.p); u = this.pBlit.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tFinal); gl.uniform1i(u.uTex, 0);
    const fx = this.camX - this.camIX, fy = this.camY - this.camIY;
    const sw = this.canvas.width / this.scale, shh = this.canvas.height / this.scale;
    gl.uniform4f(u.uRect, fx / fw, 1 - (fy + shh) / fh, sw / fw, shh / fh);
    gl.uniform1f(u.uVig, env.vignette);
    gl.bindVertexArray(this.qvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }
}
