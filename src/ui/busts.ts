import * as THREE from "three";
import { Actor, Team } from "../sim/types";
import { HEROES } from "../sim/data";
import { Renderer } from "../render/renderer";
import { Human } from "../render/rig";
import { FOLK_LOOK, HERO_LOOK, person } from "../render/looks";

const N = 72;
/** Portraits: the same people, the same light, close up. Rendered once, then cached. */
export class Busts {
  private rt: THREE.WebGLRenderTarget; private out: THREE.WebGLRenderTarget; private cam = new THREE.OrthographicCamera(); private scene = new THREE.Scene(); private cache = new Map<string, HTMLCanvasElement[]>(); private st = new WeakMap<HTMLCanvasElement, { f: number; t: number; b: number }>();
  constructor(private r: Renderer) { const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter } as const; this.rt = new THREE.WebGLRenderTarget(N, N, { count: 2, ...near, depthTexture: new THREE.DepthTexture(N, N, THREE.UnsignedIntType) }); this.out = new THREE.WebGLRenderTarget(N, N, { count: 2, ...near, type: THREE.FloatType, depthBuffer: false }); }
  private frames(id: string): HTMLCanvasElement[] {
    const c = this.cache.get(id); if (c) return c; const L = HERO_LOOK[id] ?? FOLK_LOOK[id]; if (!L) return []; const H = HEROES.find((h) => h.id === id); const out: HTMLCanvasElement[] = []; const r = this.r, g = r.gl;
    const e = person({ ...L, bust: true } as typeof L, H ? undefined : undefined, H ? "greatcoat" : undefined); const a = { id: 1, kind: H ? "hero" : "npc", team: Team.Folk, x: 0, z: 0, y: 0, vx: 0, vz: 0, face: 0.32, r: 0.4, alt: 0, hp: 100, max: 100, act: "idle", mv: "", t: 0, dur: 0, speed: 0, phase: 0, scale: 1, burn: 0, frozen: 0, crack: 0, chill: 0, rime: 0, flash: 0, wet: 0, panic: 0, stop: 0, inv: 0, kx: 0, kz: 0, dead: false, look: 0, hits: [], lastHit: 9, npc: H ? undefined : id } as unknown as Actor;
    const h = new Human(e.geo, r.world, 1, e.body); this.scene.add(h.mesh); for (let i = 0; i < 40; i++) h.update(a, 0.05); const top = h.headY, s = (L as any).kid ? 0.34 : 0.36; const cam = this.cam; cam.left = -s; cam.right = s; cam.top = s; cam.bottom = -s; cam.near = 0.1; cam.far = 20; cam.updateProjectionMatrix(); cam.position.set(0, top - 0.2 + 1.1, 8); cam.lookAt(0, top - 0.2, 0); cam.updateMatrixWorld(true); cam.layers.enableAll();
    const U = r.mLight.uniforms, keep: Record<string, any> = {}; for (const k of ["g0", "g1", "gD", "uShOn", "uFogK", "uNight", "uLN"]) keep[k] = U[k]!.value; const px = U.uPx?.value.clone(), inv = U.uInv!.value.clone(), foc = U.uFocus!.value.clone(), en = r.env, sv = [en.sun.clone(), en.sunC.clone(), en.sky.clone(), en.gnd.clone()] as const, l0 = U.uL!.value[0].clone(), c0 = U.uLC!.value[0].clone();
    en.sun.set(-0.5, 0.55, 0.65).normalize(); en.sunC.setRGB(1.15, 0.95, 0.72); en.sky.setRGB(0.42, 0.44, 0.56); en.gnd.setRGB(0.2, 0.17, 0.24);
    for (let f = 0; f < 3; f++) {
      h.expr = f; h.update(a, 0.001); g.setRenderTarget(this.rt); g.setClearColor(0x0a0d14, 0); g.clear(); g.render(this.scene, cam); U.g0!.value = this.rt.textures[0]; U.g1!.value = this.rt.textures[1]; U.gD!.value = this.rt.depthTexture; U.uShOn!.value = 0; U.uFogK!.value = 0; U.uNight!.value = 0; U.uLN!.value = 1; U.uL!.value[0].set(0.9, top - 0.1, 0.9, 3); U.uLC!.value[0].set(0.9, 0.42, 0.14, 0); U.uPx?.value.set(1 / N, 1 / N); U.uInv!.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); U.uFocus!.value.set(0, 0, 0, 99); (r as any).pass(r.mLight, this.out);
      const buf = new Float32Array(N * N * 4); g.readRenderTargetPixels(this.out, 0, 0, N, N, buf); const id2 = new Uint8Array(N * N * 4); g.readRenderTargetPixels(this.rt, 0, 0, N, N, id2, undefined, 1); const c2 = document.createElement("canvas"); c2.width = c2.height = N; const x = c2.getContext("2d")!, I = x.createImageData(N, N); for (let i = 0; i < N * N; i++) { const o = ((N - 1 - ((i / N) | 0)) * N + (i % N)) * 4; const on = id2[i * 4 + 2]! + id2[i * 4]! + id2[i * 4 + 1]! > 0; for (let k = 0; k < 3; k++) { const v = Math.max(0, buf[i * 4 + k]!); I.data[o + k] = Math.min(255, Math.pow(v / (1 + v * 0.25), 0.94) * 268); } I.data[o + 3] = on ? 255 : 0; } x.putImageData(I, 0, 0); out.push(c2);
    }
    for (const k in keep) U[k]!.value = keep[k]; if (px) U.uPx!.value.copy(px); U.uInv!.value.copy(inv); U.uFocus!.value.copy(foc); en.sun.copy(sv[0]); en.sunC.copy(sv[1]); en.sky.copy(sv[2]); en.gnd.copy(sv[3]); U.uL!.value[0].copy(l0); U.uLC!.value[0].copy(c0); h.dispose(); this.scene.clear(); this.cache.set(id, out); return out;
  }
  draw(id: string, c: HTMLCanvasElement, f = 0) { const F = this.frames(id); const x = c.getContext("2d")!; x.clearRect(0, 0, c.width, c.height); if (F[f]) x.drawImage(F[f]!, 0, 0); }
  /** Talk and blink. */
  live(id: string, c: HTMLCanvasElement, talking: boolean, dt: number) { let s = this.st.get(c); if (!s) this.st.set(c, (s = { f: -1, t: 0, b: 2 })); s.t += dt; s.b -= dt; const f = s.b < 0 ? (s.b < -0.12 && (s.b = 1.5 + Math.random() * 3), 1) : talking && Math.floor(s.t * 9) % 2 ? 2 : 0; if (f !== s.f) { s.f = f; this.draw(id, c, f); } }
}
