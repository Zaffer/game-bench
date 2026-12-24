import * as THREE from "three";
import { Actor, Team } from "../sim/types";
import { HEROES } from "../sim/data";
import { Renderer } from "../render/renderer";
import { Human } from "../render/rig";
import { HD } from "../render/shaders";
import { FACES, paintFace } from "./faces";
import type { View } from "../render/view";
import { FOLK_LOOK, HERO_LOOK, person } from "../render/looks";

const N = 72;
/** Where to stand for each beast: aim height, half-width of the picture, which way it faces. */
const FRAME: Record<string, [number, number, number]> = { hare: [0.22, 0.42, 0.9], nipper: [0.4, 0.6, 0.6], wolf: [0.6, 0.85, 0.75], snuffer: [0.7, 1, 0.5], firedog: [0.4, 0.62, 0.6], hollow: [0.95, 0.95, 0.35], dog: [0.35, 0.5, 0.7], warden: [1.05, 1.05, 0.4], ox: [1, 1.6, 0.85], heron: [1, 1.15, 0.6], abbot: [1.2, 1.3, 0.5], mother: [1.4, 2.6, 0.7] };
/** Portraits: the same people, the same light, close up. Rendered once, then cached. */
export class Busts {
  private rt: THREE.WebGLRenderTarget; private out: THREE.WebGLRenderTarget; private cam = new THREE.OrthographicCamera(); private scene = new THREE.Scene(); private cache = new Map<string, HTMLCanvasElement[]>(); private st = new WeakMap<HTMLCanvasElement, { f: number; t: number; b: number }>();
  constructor(private r: Renderer, private view: View) { const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter } as const; this.rt = new THREE.WebGLRenderTarget(N, N, { count: 2, ...near, depthTexture: new THREE.DepthTexture(N, N, THREE.UnsignedIntType) }); this.out = new THREE.WebGLRenderTarget(N, N, { count: 2, ...near, type: THREE.FloatType, depthBuffer: false }); }
  private frames(id: string): HTMLCanvasElement[] {
    const c = this.cache.get(id); if (c) return c; if (FACES[id]) { const O = [0, 1, 2].map((f) => { const k = document.createElement("canvas"); k.width = k.height = 64; k.getContext("2d")!.putImageData(new ImageData(paintFace(id, f)!, 64, 64), 0, 0); return k; }); this.cache.set(id, O); return O; } const L = HERO_LOOK[id] ?? FOLK_LOOK[id]; if (!L) return []; const H = HEROES.find((h) => h.id === id); const r = this.r;
    const e = person({ ...L, bust: true, pack: undefined, carry: "none", tool: undefined } as typeof L, H ? undefined : undefined, H ? "greatcoat" : undefined); const a = { id: 1, kind: H ? "hero" : "npc", team: Team.Folk, x: 0, z: 0, y: 0, vx: 0, vz: 0, face: 0.32, r: 0.4, alt: 0, hp: 100, max: 100, act: "idle", mv: "", t: 0, dur: 0, speed: 0, phase: 0, scale: 1, burn: 0, frozen: 0, crack: 0, chill: 0, rime: 0, flash: 0, wet: 0, panic: 0, stop: 0, inv: 0, kx: 0, kz: 0, dead: false, look: 0, hits: [], lastHit: 9, npc: H ? undefined : id } as unknown as Actor;
    const h = new Human(e.geo, r.world, 1, e.body); this.scene.add(h.mesh); for (let i = 0; i < 40; i++) h.update(a, 0.05); const top = h.headY, s = (L as any).kid ? 0.34 : 0.36; const cam = this.cam; cam.left = -s; cam.right = s; cam.top = s; cam.bottom = -s; cam.near = 0.1; cam.far = 20; cam.updateProjectionMatrix(); cam.position.set(0, top - 0.2 + 1.1, 8); cam.lookAt(0, top - 0.2, 0); cam.updateMatrixWorld(true); cam.layers.enableAll();
const F = this.shoot(3, top, (f) => { h.expr = f; h.update(a, 0.001); }); h.dispose(); this.scene.clear(); this.cache.set(id, F); return F;
  }
  /** Lights and photographs whatever is in the scene. */
  private shoot(n: number, top: number, pose: (f: number) => void): HTMLCanvasElement[] {
    const out: HTMLCanvasElement[] = [], r = this.r, g = r.gl, cam = this.cam, hd = HD.value; HD.value = 0; // portraits are small pictures whichever look is on
    const U = r.mLight.uniforms, keep: Record<string, any> = {}; for (const k of ["g0", "g1", "gD", "uShOn", "uFogK", "uNight", "uLN"]) keep[k] = U[k]!.value; const px = U.uPx?.value.clone(), inv = U.uInv!.value.clone(), foc = U.uFocus!.value.clone(), en = r.env, sv = [en.sun.clone(), en.sunC.clone(), en.sky.clone(), en.gnd.clone()] as const, l0 = U.uL!.value[0].clone(), c0 = U.uLC!.value[0].clone();
    en.sun.set(-0.5, 0.55, 0.65).normalize(); en.sunC.setRGB(1.15, 0.95, 0.72); en.sky.setRGB(0.42, 0.44, 0.56); en.gnd.setRGB(0.2, 0.17, 0.24);
    for (let f = 0; f < n; f++) {
      pose(f); g.setRenderTarget(this.rt); g.setClearColor(0x0a0d14, 0); g.clear(); g.render(this.scene, cam); U.g0!.value = this.rt.textures[0]; U.g1!.value = this.rt.textures[1]; U.gD!.value = this.rt.depthTexture; U.uShOn!.value = 0; U.uFogK!.value = 0; U.uNight!.value = 0; U.uLN!.value = 1; U.uL!.value[0].set(0.9, top - 0.1, 0.9, 3); U.uLC!.value[0].set(0.9, 0.42, 0.14, 0); U.uPx?.value.set(1 / N, 1 / N); U.uInv!.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); U.uFocus!.value.set(0, 0, 0, 99); (r as any).pass(r.mLight, this.out);
      const buf = new Float32Array(N * N * 4); g.readRenderTargetPixels(this.out, 0, 0, N, N, buf); const id2 = new Uint8Array(N * N * 4); g.readRenderTargetPixels(this.rt, 0, 0, N, N, id2, undefined, 1); const c2 = document.createElement("canvas"); c2.width = c2.height = N; const x = c2.getContext("2d")!, I = x.createImageData(N, N); for (let i = 0; i < N * N; i++) { const o = ((N - 1 - ((i / N) | 0)) * N + (i % N)) * 4; const on = id2[i * 4 + 2]! + id2[i * 4]! + id2[i * 4 + 1]! > 0; for (let k = 0; k < 3; k++) { const v = Math.max(0, buf[i * 4 + k]!); I.data[o + k] = Math.min(255, Math.pow(v / (1 + v * 0.25), 0.94) * 268); } I.data[o + 3] = on ? 255 : 0; } x.putImageData(I, 0, 0); out.push(c2);
    }
    HD.value = hd; for (const k in keep) U[k]!.value = keep[k]; if (px) U.uPx!.value.copy(px); U.uInv!.value.copy(inv); U.uFocus!.value.copy(foc); en.sun.copy(sv[0]); en.sunC.copy(sv[1]); en.sky.copy(sv[2]); en.gnd.copy(sv[3]); U.uL!.value[0].copy(l0); U.uLC!.value[0].copy(c0); return out;
  }
  /** Card pictures: a person's bust, or the beast itself, caught mid-stride. */
  card(id: string, c: HTMLCanvasElement) {
    if (id.startsWith("n:")) { const w = id.slice(2); this.draw(w === "tamfolk" ? "tam" : w, c); return; } const K = "c:" + id; let F = this.cache.get(K);
    if (!F) { const S = FRAME[id] ?? [0.9, 1, 0.6]; const a = { id: 3, kind: id, team: Team.Cold, x: 0, z: 0, y: 0, vx: 0, vz: 0, face: S[2], r: 0.4, alt: 0, hp: 100, max: 100, act: "idle", mv: "", t: 0, dur: 1, speed: 0, phase: 0, scale: 1, burn: 0, frozen: 0, crack: 0, chill: 0, rime: 0, flash: 0, wet: 0, panic: 0, stop: 0, inv: 0, kx: 0, kz: 0, dead: false, look: 0, hits: [], lastHit: 9 } as unknown as Actor; if (id === "mother") a.boss = { nodes: Array.from({ length: 12 }, (_, i) => ({ x: Math.sin(i * 0.35) * i * 0.35, z: -i * 0.85, r: [1.5, 1.6, 1.75, 1.8, 1.7, 1.5, 1.25, 1, 0.8, 0.6, 0.45, 0.3][i]!, hot: 1 })), active: true, phase: 1, t: 0, data: {}, arena: { x: 0, z: 0, r: 9 } } as unknown as Actor["boss"];
      const h = this.view.make(a); if (!h) return; this.scene.add(h.mesh); for (let i = 0; i < 40; i++) h.update(a, 0.05); const s = S[1]!, y = S[0]!, cam = this.cam; cam.left = -s; cam.right = s; cam.top = s; cam.bottom = -s; cam.near = 0.1; cam.far = 40; cam.updateProjectionMatrix(); cam.position.set(0, y + 3.4, 14); cam.lookAt(0, y, 0); cam.updateMatrixWorld(true); cam.layers.enableAll(); F = this.shoot(1, y + 0.4, () => h.update(a, 0.001)); h.dispose(); this.scene.clear(); this.cache.set(K, F); }
    const x = c.getContext("2d")!; x.clearRect(0, 0, c.width, c.height); if (F[0]) x.drawImage(F[0], 0, 0);
  }
  /** The whole bearer, in what they are wearing. */
  body(p: Actor, c: HTMLCanvasElement) {
    const pl = p.pl!, K = "b:" + [pl.hero, pl.tool, pl.coat].join(); let F = this.cache.get(K);
    if (!F) { const a = { ...p, x: 0, z: 0, y: 0, vx: 0, vz: 0, face: 0.42, act: "idle", mv: "", t: 0, speed: 0, flash: 0, chill: 0, burn: 0, wet: 0, frozen: 0, stop: 0, alt: 0, lastHit: 9, dead: false, pl: { ...pl, combatT: 9 } } as unknown as Actor; const h = this.view.make(a); if (!h) return; this.scene.add(h.mesh); for (let i = 0; i < 40; i++) h.update(a, 0.05); const s = 1.02 * Math.max(1, p.scale), y = 0.9, cam = this.cam; cam.left = -s; cam.right = s; cam.top = s; cam.bottom = -s; cam.near = 0.1; cam.far = 40; cam.updateProjectionMatrix(); cam.position.set(0, y + 5, 14); cam.lookAt(0, y, 0); cam.updateMatrixWorld(true); cam.layers.enableAll(); F = this.shoot(1, y + 0.5, () => h.update(a, 0.001)); h.dispose(); this.scene.clear(); this.cache.set(K, F); }
    const x = c.getContext("2d")!; x.clearRect(0, 0, c.width, c.height); if (F[0]) x.drawImage(F[0], 0, 0);
  }
  /** A bearer nobody has picked yet, standing ready. */
  figure(id: string, c: HTMLCanvasElement) { const H = HEROES.find((h) => h.id === id); if (!H) return; this.body({ id: 1, kind: "hero", team: Team.Players, x: 0, z: 0, y: 0, vx: 0, vz: 0, kx: 0, kz: 0, face: 0.4, r: 0.4, alt: 0, hp: 100, max: 100, act: "idle", mv: "", t: 0, dur: 0, speed: 0, phase: 0, scale: 1, burn: 0, frozen: 0, crack: 0, chill: 0, rime: 0, flash: 0, wet: 0, panic: 0, stop: 0, inv: 0, dead: false, look: 0, hits: [], lastHit: 9, pl: { hero: id, tool: H.tool, coat: "guild", mods: {}, coals: 5, maxCoals: 5, combatT: 9, teeter: 0, slot: 0, tempers: [], buffs: {}, combo: 0 } } as unknown as Actor, c); }
  draw(id: string, c: HTMLCanvasElement, f = 0) { const F = this.frames(id); if (F[f] && c.width !== F[f]!.width) c.width = c.height = F[f]!.width; const x = c.getContext("2d")!; x.clearRect(0, 0, c.width, c.height); if (F[f]) x.drawImage(F[f]!, 0, 0); }
  /** Talk and blink. */
  live(id: string, c: HTMLCanvasElement, talking: boolean, dt: number) { let s = this.st.get(c); if (!s) this.st.set(c, (s = { f: -1, t: 0, b: 2 })); s.t += dt; s.b -= dt; const f = s.b < 0 ? (s.b < -0.12 && (s.b = 1.5 + Math.random() * 3), 1) : talking && Math.floor(s.t * 9) % 2 ? 2 : 0; if (f !== s.f) { s.f = f; this.draw(id, c, f); } }
}
