import * as THREE from "three";
import { TAU, clamp, damp, dampAng, easeIn, easeOut, lerp, sat, wrap } from "../core/math";
import { Actor } from "../sim/types";
import { KINDS, TOOLS } from "../sim/data";
import * as S from "./shaders";

const V = THREE.Vector3, M = THREE.Matrix4;
export const NB = 28;
/** Anything that draws an actor. Bones are rebuilt from scratch every frame from what the sim says it is doing. */
export abstract class Rig {
  mesh: THREE.Mesh; bones: THREE.Matrix4[] = Array.from({ length: NB }, () => new M()); U: Record<string, THREE.IUniform>; seen = true; root = new M(); t = Math.random() * 9; jit = 0; frost = 0; dissolve = 0; flash = 0;
  constructor(geo: THREE.BufferGeometry, world: Record<string, THREE.IUniform>, id: number) {
    this.U = { ...world, uBones: { value: this.bones }, uId: { value: new THREE.Vector4(1 + (id % 251), 1, 0, 0) }, uTintAdd: { value: new THREE.Vector4(0, 0, 0, 0) }, uFrost: { value: new THREE.Vector4(0, 0, 0, 0) } };
    const mat = new THREE.RawShaderMaterial({ uniforms: this.U, vertexShader: S.solidVS("#define BONES").replace("#version 300 es\n", ""), fragmentShader: S.solidFS("#define BONES").replace("#version 300 es\n", ""), glslVersion: THREE.GLSL3, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, mat); this.mesh.frustumCulled = false;
  }
  veil?: THREE.Mesh;
  /** The see-through copy of a player, for when a hollow or a tree stands in front. */
  addVeil(slot: number) { const m = new THREE.RawShaderMaterial({ uniforms: { ...this.U, uCh: { value: new THREE.Vector4(+(slot === 0), +(slot === 1), +(slot === 2), +(slot === 3)) } }, vertexShader: S.solidVS("#define BONES").replace("#version 300 es\n", ""), fragmentShader: S.veilFS.replace("#version 300 es\n", ""), glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }); this.veil = new THREE.Mesh(this.mesh.geometry, m); this.veil.frustumCulled = false; this.veil.renderOrder = -2; return this.veil; }
  setGeo(g: THREE.BufferGeometry) { this.mesh.geometry = g; }
  dispose() { (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); if (this.veil) { (this.veil.material as THREE.Material).dispose(); this.veil.removeFromParent(); } }
  /** Common look: frost crust, burning, hit flash, melting away. */
  protected surface(a: Actor, dt: number) {
    const f = this.U.uFrost!.value as THREE.Vector4, ti = this.U.uTintAdd!.value as THREE.Vector4; const want = a.frozen > 0 ? 1 : sat(a.chill / 130) + (a.rime > 0 ? 0.85 : 0); this.frost = damp(this.frost, Math.min(1, want), 9, dt); f.x = this.frost; f.y = a.burn > 0 ? 1 : 0; this.flash = (a.kind === "mother" ? a.flash * 0.3 : a.boss ? a.flash * 0.7 : a.flash); f.z = clamp(this.flash * 1.1 - 0.25, 0, 0.85);
    if (a.frozen > 0) ti.set(0.62, 0.85, 1, 0.42); else if (a.crack > 0) ti.set(1, 0.95, 0.8, 0.16 + 0.12 * Math.sin(this.t * 14)); else if (a.burn > 0) ti.set(1, 0.4, 0.1, 0.2 + 0.1 * Math.sin(this.t * 21)); else ti.w = damp(ti.w, 0, 12, dt);
    this.dissolve = a.dead ? (a.mv === "rest" ? sat(a.t / 1.6) : a.boss ? sat((a.t - 3) / 2.6) : sat((a.t - 1.1) / 1.1)) : 0; f.w = this.dissolve; if (a.dead && a.mv === "rest") f.y = 1; this.jit = a.stop > 0.01 && !a.pl ? Math.sin(this.t * 190) * 0.045 : 0;
  }
  abstract update(a: Actor, dt: number): void;
}

/* ---- small bone maths, no allocation ---- */
const q1 = new THREE.Quaternion(), v1 = new V(), v2 = new V(), v3 = new V(), v4 = new V(), v5 = new V(), DOWN = new V(0, -1, 0), e1 = new THREE.Euler(), one = new V(1, 1, 1), sc = new V();
export const trs = (m: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1) => m.compose(v1.set(x, y, z), q1.setFromEuler(e1.set(rx, ry, rz, "YXZ")), sc.set(s, s, s));
/** Bone whose geometry hangs down -y from A towards B, stretched to fit if asked. */
export const along = (m: THREE.Matrix4, A: THREE.Vector3, B: THREE.Vector3, len = 0) => { v5.copy(B).sub(A); const L = v5.length() || 1e-4; v5.divideScalar(L); q1.setFromUnitVectors(DOWN, v5); const k = len ? L / len : 1; return m.compose(A, q1, sc.set(1, k, 1)); };
/** Bone with +y along a direction. */
const UPV = new V(0, 1, 0);
export const pointing = (m: THREE.Matrix4, A: THREE.Vector3, dx: number, dy: number, dz: number, roll = 0, sy = 1) => { v5.set(dx, dy, dz).normalize(); q1.setFromUnitVectors(UPV, v5); m.compose(A, q1, sc.set(1, sy, 1)); if (roll) m.multiply(tmpM.makeRotationY(roll)); return m; };
const tmpM = new M();
/** Two-bone IK. Writes the joint into `out`; pole says which way the joint bends. */
export function ik(A: THREE.Vector3, T: THREE.Vector3, l1: number, l2: number, px: number, py: number, pz: number, out: THREE.Vector3) {
  v2.copy(T).sub(A); let d = v2.length(); const mx = l1 + l2 - 0.002; if (d > mx) { T.copy(A).addScaledVector(v2, mx / d); v2.copy(T).sub(A); d = mx; } d = Math.max(d, Math.abs(l1 - l2) + 0.01); v2.normalize(); const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); v3.set(px, py, pz); v3.addScaledVector(v2, -v3.dot(v2)).normalize(); return out.copy(A).addScaledVector(v2, a).addScaledVector(v3, h);
}

/* ------------------------------------------------ people ------------------------------------------------ */
/** Pose slots. Everything an animation can say about a body. */
const enum P { hx, hy, hz, hyaw, hpit, hrol, cyaw, cpit, crol, nyaw, npit, nrol, rx, ry, rz, lx, ly, lz, wx, wy, wz, ox, oy, oz, frx, fry, frz, flx, fly, flz, two, spin, fall, chain, lid, squash, N }
type Pose = Float32Array;
export interface Carry { two: boolean; grip: number; ready: number[]; calm: number[]; chain?: boolean; dual?: boolean; gun?: boolean }
export const CARRY: Record<string, Carry> = {
  slicebar: { two: true, grip: 0.5, ready: [-0.24, 0.84, 0.06, 0.35, 0.32, 1], calm: [-0.2, 0.98, 0.2, -0.22, 0.9, -0.5] }, maul: { two: true, grip: 0.34, ready: [-0.26, 0.86, 0.12, 0.3, 0.75, 0.35], calm: [-0.2, 1.0, 0.22, -0.3, 0.8, -0.62] },
  hatchets: { two: false, grip: 0, ready: [-0.3, 0.86, 0.24, 0.1, 0.75, 0.6], calm: [-0.29, 0.72, 0.08, 0, -0.25, 1], dual: true }, censer: { two: false, grip: 0, ready: [-0.3, 1.02, 0.3, 0, -1, 0.1], calm: [-0.28, 0.92, 0.16, 0, -1, 0.05], chain: true }, rivetgun: { two: true, grip: 0.42, ready: [-0.2, 0.92, 0.1, 0.12, 0.02, 1], calm: [-0.18, 0.84, 0.14, 0.5, -0.45, 0.7], gun: true },
  pole: { two: true, grip: 0.45, ready: [-0.22, 0.86, 0.1, 0.25, 0.45, 1], calm: [-0.28, 0.9, 0.12, 0, 1, 0.12] }, staff: { two: false, grip: 0, ready: [-0.32, 1.0, 0.24, 0.02, 1, 0.1], calm: [-0.32, 1.0, 0.22, 0, 1, 0.04] }, axe: { two: false, grip: 0, ready: [-0.32, 0.9, 0.2, 0.1, 0.8, 0.5], calm: [-0.3, 0.72, 0.05, 0, -0.3, 1] }, bow: { two: true, grip: 0.3, ready: [-0.18, 1.0, 0.16, 0.15, 0.05, 1], calm: [-0.18, 0.86, 0.16, 0.6, -0.4, 0.6], gun: true }, shears: { two: true, grip: 0.3, ready: [-0.24, 0.8, 0.16, 0.2, 0.1, 1], calm: [-0.24, 0.72, 0.1, 0.1, -0.7, 0.7] }, none: { two: false, grip: 0, ready: [-0.28, 0.84, 0.2, 0, -1, 0.1], calm: [-0.26, 0.68, 0.04, 0, -1, 0.1] },
};
export interface Body { carry: string; scale: number; hip: number; hunch: number; idle?: "npc" | "float" | "limp"; arms?: number }
const A = { a: new V(), b: new V(), c: new V(), d: new V(), e: new V(), f: new V() };
const TH = 0.35, SH = 0.33, UA = 0.27, FA = 0.27;

const SQ = new THREE.Matrix4(), SQ2 = new THREE.Matrix4();
export class Human extends Rig {
  p: Pose = new Float32Array(P.N); q: Pose = new Float32Array(P.N); ph = 0; first = true; lag = 0; sway = 0; swv = 0; cx = 0; cz = 0; cvx = 0; cvz = 0; calmT = 0; face = 0; muzzle = new V(); hand = new V(); tip = new V(); headY = 1.6; coal = 1; leanZ = 0; leanX = 0; talk = 0; blink = 0; expr = 0;
  constructor(geo: THREE.BufferGeometry, world: Record<string, THREE.IUniform>, id: number, public body: Body) { super(geo, world, id); this.p[P.hy] = body.hip; }
  update(a: Actor, dt: number) {
    this.t += dt; this.surface(a, dt); const b = this.body, live = a.stop <= 0 && a.frozen <= 0; const h = live ? dt : 0; const p = this.p, q = this.q; const rate = this.pose(a, q, h); if (this.first) { p.set(q); this.first = false; this.face = a.face; } const k = 1 - Math.exp(-rate * h); for (let i = 0; i < P.N; i++) p[i] = p[i]! + (q[i]! - p[i]!) * (i === P.spin ? 1 : k); this.face = dampAng(this.face, a.face, a.pl ? 60 : 24, dt);
    const s = b.scale * a.scale, B = this.bones, R = this.root; const lay = p[P.fall]!; trs(R, a.x + this.jit, a.y + a.alt + 0.02, a.z, 0, this.face + p[P.spin]!, 0, s); if (lay > 0.01) { R.multiply(trs(tmpM, 0, 0.13 * lay, 0, -lay, 0, lay * 0.25)); }
    const sq = 1 + p[P.squash]!; if (Math.abs(sq - 1) > 0.002) R.multiply(tmpM.makeScale(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)));
    // Springy secondary motion for cloth and chains, in local space.
    const c = Math.cos(this.face), sn = Math.sin(this.face), vf = a.vx * sn + a.vz * c + (a.kx * sn + a.kz * c) * 0.6, vs = a.vx * c - a.vz * sn; this.lag = damp(this.lag, clamp(vf * 0.13, -0.5, 1.15), 9, dt); this.swv += ((-vf * 0.035 - this.sway) * 90 - this.swv * 7) * h; this.sway += this.swv * h;
    const hip = trs(B[1]!, p[P.hx]!, p[P.hy]!, p[P.hz]!, p[P.hpit]!, p[P.hyaw]!, p[P.hrol]!); const ch = B[2]!.multiplyMatrices(hip, trs(tmpM, 0, 0.16, 0, p[P.cpit]! + b.hunch, p[P.cyaw]!, p[P.crol]!)); B[3]!.multiplyMatrices(ch, trs(tmpM, 0, 0.4, 0.02 + b.hunch * 0.06, p[P.npit]! - b.hunch * 0.7, p[P.nyaw]!, p[P.nrol]!));
    B[0]!.identity(); const hR = A.a.set(p[P.rx]!, p[P.ry]!, p[P.rz]!), wd = A.f.set(p[P.wx]!, p[P.wy]!, p[P.wz]!).normalize(); const two = p[P.two]!; const cr = CARRY[b.carry]!;
    const sR = A.b.set(-0.215, 0.31, 0).applyMatrix4(ch), el = A.c; ik(sR, hR, UA, FA, -0.8, -0.5, -0.7, el); along(B[4]!, sR, el); along(B[5]!, el, hR); this.hand.copy(hR);
    const len = p[P.chain]!; if (cr.chain) { const dx = wd.x + this.sway * 0.6 * (1 - sat(len - 0.6)), dy = wd.y, dz = wd.z + this.sway * (1 - sat(len - 0.6)); pointing(B[12]!, hR, dx, dy, dz, 0, len); v4.set(dx, dy, dz).normalize(); trs(B[21]!, hR.x + v4.x * len, Math.max(0.16, hR.y + v4.y * len), hR.z + v4.z * len, dz * 0.5, 0, -dx * 0.5); this.tip.set(hR.x + v4.x * len, Math.max(0.16, hR.y + v4.y * len), hR.z + v4.z * len); } else { pointing(B[12]!, hR, wd.x, wd.y, wd.z, 0); this.tip.copy(hR).addScaledVector(wd, 1.2); }
    const hL = A.d.set(p[P.lx]!, p[P.ly]!, p[P.lz]!); if (two > 0.01) { v4.copy(hR).addScaledVector(wd, cr.grip); hL.lerp(v4, two); } const sL = A.b.set(0.215, 0.31, 0).applyMatrix4(ch); ik(sL, hL, UA, FA, 0.8, -0.5, -0.7, el); along(B[6]!, sL, el); along(B[7]!, el, hL);
    if (cr.dual) pointing(B[13]!, hL, p[P.ox]!, p[P.oy]!, p[P.oz]!); else pointing(B[13]!, hL, p[P.ox]!, p[P.oy]!, p[P.oz]!);
    // The lid rides on the back until it is needed.
    const g = p[P.lid]!; trs(B[22]!, 0.12, 0.16, -0.24, 0, Math.PI, 0.2); B[22]!.premultiply(ch); if (g > 0.01) { trs(tmpM2, hL.x * 0.6, hL.y + 0.06, hL.z + 0.12, -0.12, 0, 0); mix(B[22]!, tmpM2, sat(g)); }
    for (let i = 0; i < 2; i++) { const sx = i ? 1 : -1, hp = A.b.set(sx * 0.1, 0, 0).applyMatrix4(hip), ft = A.d.set(p[(i ? P.flx : P.frx) as number]!, p[(i ? P.fly : P.fry) as number]! + 0.09, p[(i ? P.flz : P.frz) as number]!); ik(hp, ft, TH, SH, sx * 0.25, 0, 1, el); along(B[8 + i * 2]!, hp, el); along(B[9 + i * 2]!, el, ft); }
    // cloth
    const fl = this.lag + Math.sin(this.t * 5 + a.id) * 0.03; B[14]!.multiplyMatrices(hip, trs(tmpM, 0, 0.06, -0.12, clamp(fl, -0.15, 1.2) + p[P.hpit]! * -0.6 + 0.06, 0, vs * -0.03)); B[17]!.multiplyMatrices(ch, trs(tmpM, 0.05, 0.36, -0.13, clamp(this.lag * 1.25 + 0.12 + Math.sin(this.t * 7) * 0.08, 0, 1.5), 0.2, Math.sin(this.t * 4.3) * 0.15)); B[18]!.multiplyMatrices(B[17]!, trs(tmpM, 0, -0.26, 0, Math.sin(this.t * 7 - 1.1) * 0.25 + this.lag * 0.2, 0, 0));
    trs(tmpM, 0, 0.1, -0.02, 0, 0, 0, Math.max(0.02, this.coal)); B[19]!.multiplyMatrices(ch, trs(tmpM2, 0, 0.2, -0.26)).multiply(tmpM); B[20]!.copy(B[3]!); this.muzzle.copy(this.tip).applyMatrix4(R); this.hand.applyMatrix4(R);
    for (let i = 1; i < 23; i++) B[i]!.premultiply(R); if (a.act === "fish") for (const i of [12, 13, 21]) B[i]!.makeScale(0, 0, 0); this.cheat(a, B[3]!); v1.set(0, 0.45, 0).applyMatrix4(B[3]!); this.headY = v1.y; B[24]!.copy(B[3]!).multiply(SQ.makeScale(this.expr === 1 ? 1 : 0, 1, this.expr === 1 ? 1 : 0)); B[25]!.copy(B[3]!).multiply(SQ.makeScale(this.expr === 2 ? 1 : 0, 1, this.expr === 2 ? 1 : 0)); B[26]!.copy(B[3]!).multiply(SQ.makeScale(this.expr === 2 ? 0 : 1, 1, this.expr === 2 ? 0 : 1));
  }

  /** The camera looks down on hats. Heads tip back and round toward it a little, so that people have faces. */
  private cheatY = 0; private cheatP = 0;
  private cheat(a: Actor, H: THREE.Matrix4) {
    const f = wrap(a.face), toward = Math.cos(f), alive = !a.dead && a.act !== "down" && a.act !== "rest"; const wantP = alive ? (toward > 0 ? 0.5 : 0.5 * Math.max(0, 1 + toward * 1.6)) : 0, wantY = alive && toward > -0.75 ? -Math.sign(f) * Math.min(Math.abs(f), a.pl && this.calmT > 1.2 && a.speed < 0.3 ? 1.2 : 0.55) * sat((toward + 0.75) * 2) : 0; this.cheatP += (wantP - this.cheatP) * 0.2; this.cheatY += (wantY - this.cheatY) * 0.2;
    const x = H.elements[12]!, y = H.elements[13]!, z = H.elements[14]!; H.elements[12] = H.elements[13] = H.elements[14] = 0; H.premultiply(SQ2.makeRotationY(this.cheatY)).premultiply(SQ2.makeRotationX(-this.cheatP)).multiply(SQ2.makeScale(1.14, 1.14, 1.14)); H.elements[12] = x; H.elements[13] = y; H.elements[14] = z;
  }
  /** What the body should be doing. Returns how hard to chase it. */
  private pose(a: Actor, q: Pose, dt: number): number {
    const b = this.body, cr = CARRY[b.carry]!, pl = a.pl, c = Math.cos(a.face), sn = Math.sin(a.face), v = Math.hypot(a.vx, a.vz), act = a.act; let vf = v > 0.05 ? (a.vx * sn + a.vz * c) / v : 1, vs = v > 0.05 ? (a.vx * c - a.vz * sn) / v : 0; const combat = pl ? pl.combatT < 4 : !a.npc && (a.squad ? a.squad.state === "fight" : !!a.boss); this.calmT = combat ? 0 : this.calmT + dt; const cm = combat ? 0 : sat(this.calmT * 2); const W = combat ? cr.ready : cr.calm;
    q.fill(0); const br = Math.sin(this.t * 2 + a.id), hip = b.hip; q[P.hy] = hip - 0.03 + br * 0.006; q[P.rx] = W[0]!; q[P.ry] = W[1]! + br * 0.012; q[P.rz] = W[2]!; q[P.wx] = W[3]!; q[P.wy] = W[4]!; q[P.wz] = W[5]!; q[P.two] = cr.two && (combat || cr.gun || b.carry === "pole" && false) ? 1 : 0; q[P.chain] = 0.55; q[P.lx] = combat ? 0.27 : 0.27; q[P.ly] = (combat ? 0.88 : 0.68) + br * 0.012; q[P.lz] = combat ? 0.2 : 0.03; q[P.ox] = cr.dual ? 0.1 : 0; q[P.oy] = cr.dual ? (combat ? 0.75 : -0.25) : 1; q[P.oz] = cr.dual ? (combat ? 0.6 : 1) : 0; q[P.nyaw] = Math.sin(this.t * 0.6 + a.id) * 0.18 * cm;
    const st = combat ? 0.19 : 0.12; q[P.frx] = -st; q[P.frz] = combat ? -0.16 : -0.02; q[P.flx] = st; q[P.flz] = combat ? 0.17 : 0.04; if (combat) { q[P.hy]! -= 0.05; q[P.cyaw] = -0.22; q[P.nyaw] = 0.2; q[P.cpit] = 0.1; } let rate = 16;
    if (b.idle === "limp") { q[P.lx] = 0.24; q[P.ly] = 0.66; q[P.lz] = 0.16; if (!combat) q[P.npit] = 0.45; q[P.crol] = Math.sin(this.t * 0.9 + a.id) * 0.07; }
    // legs
    const moving = v > 0.35 && act !== "dash"; if (moving) {
      const stride = 1.15 + v * 0.23, A2 = stride * 0.215, run = sat((v - 2.6) / 2.4), limp = b.idle === "limp" ? 0.55 : 1; this.ph += (v * dt * TAU) / stride / (b.scale * a.scale); const f = this.ph; for (let i = 0; i < 2; i++) { const o = f + (i ? Math.PI : 0), al = Math.cos(o) * A2 * (i ? limp : 1), up = Math.max(0, -Math.sin(o)) * (0.1 + run * 0.17) * (i ? limp : 1); const X = i ? P.flx : P.frx; q[X] = (i ? 1 : -1) * (0.1 + (1 - run) * 0.03) + vs * al; q[X + 1] = up; q[X + 2] = vf * al - run * 0.06; }
      q[P.hy] = hip - 0.045 + Math.abs(Math.sin(f)) * (0.03 + run * 0.055); q[P.hpit] = (0.06 + run * 0.16) * vf; q[P.hrol] = -vs * run * 0.12 + Math.cos(f) * 0.03; q[P.cyaw] = (combat ? -0.15 : 0) + Math.cos(f) * (0.1 + run * 0.16) * vf; q[P.hyaw] = -Math.cos(f) * 0.12 * vf; q[P.npit] = -run * 0.12; const sw = Math.cos(f) * A2 * (0.5 + run * 0.5); if (!q[P.two]) { q[P.lz] = 0.06 + sw * vf; q[P.ly] = 0.76 + run * 0.12 + Math.abs(sw) * 0.12; q[P.lx] = 0.27; } if (b.carry !== "staff" && !(cr.two && !combat)) { q[P.rz]! += -sw * 0.5; q[P.ry]! += Math.abs(Math.sin(f)) * 0.05; } else if (cr.two) q[P.ry]! += Math.abs(Math.sin(f)) * 0.035; if (b.idle === "limp") { q[P.crol] = Math.cos(f) * 0.13; q[P.cpit] = 0.18; q[P.lx] = 0.24; q[P.lz] = 0.32; q[P.ly] = 0.9; if (b.carry === "none") { q[P.rx] = -0.24; q[P.rz] = 0.36; q[P.ry] = 0.95; } } rate = 26;
    }
    if (b.idle === "float") { q[P.hy] = hip + 0.05 + Math.sin(this.t * 1.7 + a.id) * 0.04; q[P.hpit] = 0.1 * vf * sat(v / 2); }
    if (pl?.carryEgg) { this.hold(q); q[P.hpit]! -= 0.08; }
    if (a.alt > 0.3 && act !== "hit") { q[P.fry] = 0.16; q[P.fly] = 0.06; q[P.frz] = 0.12; q[P.flz] = -0.18; }

    /* acts */
    switch (act) {
      case "atk": { const T = TOOLS[pl!.tool]!, n = pl!.last, m = n === "dsh" ? T.dash : n === "hvy" || n === "spin" ? T.heavy : n === "chg" ? T.charged : T.chain[+n[1]!]!; const s = a.dur / m.dur, L = leadOf(m, s), h0 = m.h0 * s - L, h1 = m.h1 * s - L; this.attack(q, m.pose, sat(a.t / Math.max(0.01, h0)), sat((a.t - h0) / (h1 - h0)), sat((a.t - h1) / (a.dur - h1)), a, n === "chg"); return a.t < h0 ? 55 : a.t < h1 ? 90 : 22; }
      case "wind": case "hit": case "rec": { const e = KINDS[a.kind]?.atk[a.mv]; if (!e) break; const pose = e.pose ?? DEF[a.mv] ?? (e.shape === "line" ? "thrust" : "sweepR"); const u = sat(a.t / Math.max(0.01, a.dur)); this.attack(q, pose === "sweepR" && b.carry === "none" ? "rake" : pose, act === "wind" ? Math.min(1, u * 1.5) : 1, act === "wind" ? 0 : act === "hit" ? u : 1, act === "rec" ? u : 0, a, false); if (act === "wind" && u > 0.6) q[P.squash]! -= 0.03; return act === "wind" ? 17 : act === "hit" ? 70 : 10; }
      case "dash": case "side": case "hop": { const bk = a.mv === "b" ? -1 : 1, u = sat(a.t / 0.25); q[P.hpit] = 0.72 * bk; q[P.hy] = hip - 0.2; q[P.npit] = -0.4 * bk; q[P.frx] = -0.12; q[P.flx] = 0.12; q[P.frz] = -0.42 + u * 0.3; q[P.fry] = 0.12; q[P.flz] = 0.36 - u * 0.5; q[P.fly] = 0.14; q[P.lx] = 0.32; q[P.ly] = 0.72; q[P.lz] = -0.2; q[P.rz]! -= 0.2; q[P.squash] = -0.07; return 70; }
      case "charge": { const T = TOOLS[pl!.tool]!, full = pl!.charge >= T.chargeT; this.attack(q, T.spin ? "spinhold" : T.charged.pose === "spin" && full ? "spin" : T.heavy.pose, 1, 0, 0, a, true); const sh = full ? 0.012 : 0.004 + pl!.charge * 0.008; q[P.rx]! += Math.sin(this.t * 60) * sh; q[P.ry]! += Math.cos(this.t * 71) * sh; if (moving) { /* keep legs */ } return 20; }
      case "guard": q[P.lid] = 1; q[P.two] = 0; q[P.lx] = 0.1; q[P.ly] = 1.02; q[P.lz] = 0.42; q[P.hy]! -= 0.1; q[P.hpit]! += 0.16; q[P.cyaw] = -0.35; q[P.nyaw] = 0.3; q[P.rx] = -0.34; q[P.ry] = 0.8; q[P.rz] = -0.12; if (cr.two) { q[P.wx] = 0.1; q[P.wy] = 0.45; q[P.wz] = -1; } if (a.lastHit < 0.15 || a.stop > 0) q[P.lz]! -= 0.14; return 60;
      case "aim": q[P.two] = 0; q[P.rx] = -0.34; q[P.ry] = 1.35; q[P.rz] = -0.24; q[P.wy] = -1; q[P.wz] = -0.4; q[P.lx] = 0.16; q[P.ly] = 1.2; q[P.lz] = 0.46; q[P.cyaw] = -0.6; q[P.nyaw] = 0.55; q[P.cpit] = -0.12; return 40;
      case "throw": { q[P.two] = 0; const u = sat(a.t / 0.1); q[P.rx] = lerp(-0.3, 0.1, u); q[P.ry] = lerp(1.5, 0.8, u); q[P.rz] = lerp(-0.1, 0.5, u); q[P.cyaw] = lerp(-0.6, 0.6, u); q[P.cpit] = 0.25; q[P.lz] = -0.2; q[P.wy] = -0.4; q[P.wz] = 1; return 60; }
      case "cast": this.cast(q, a.mv, sat(a.t / 0.2), a); return 34;
      case "stoke": { q[P.two] = 0; q[P.hy] = hip - 0.16; q[P.cpit] = 0.38; q[P.npit] = 0.22; const r = Math.sin(this.t * 24) * 0.04; q[P.rx] = -0.09 + r; q[P.lx] = 0.09 - r; q[P.ry] = q[P.ly] = 1.02; q[P.rz] = q[P.lz] = 0.4; q[P.wx] = 0; q[P.wy] = 0.9; q[P.wz] = -0.7; return 22; }
      case "hug": { q[P.two] = 0; q[P.rx] = -0.2; q[P.lx] = 0.2; q[P.ry] = 1.02; q[P.ly] = 1.12; q[P.rz] = q[P.lz] = 0.46; q[P.cpit] = 0.22; q[P.nrol] = 0.3; q[P.npit] = 0.1; q[P.crol] = Math.sin(this.t * 3) * 0.05; q[P.wx] = 0; q[P.wy] = -1; q[P.wz] = 0.2; return 14; }
      case "down": { q[P.two] = 0; const u = sat(a.t / 0.35); q[P.fall] = 1.42 * easeOut(u); q[P.hy] = hip - 0.36 * u; q[P.frz] = 0.38; q[P.flz] = 0.3; q[P.fry] = 0.2; q[P.fly] = 0.1; q[P.cpit] = 0.5; q[P.npit] = 0.4; q[P.rx] = -0.12; q[P.ry] = 0.75; q[P.rz] = 0.34; q[P.lx] = 0.14; q[P.ly] = 0.7; q[P.lz] = 0.34; q[P.wy] = -0.3; q[P.wx] = -1; return 14; }
      case "held": q[P.two] = 0; q[P.hy] = hip + 0.12; q[P.rx] = -0.4; q[P.lx] = 0.4; q[P.ry] = 1.2 + Math.sin(this.t * 22) * 0.1; q[P.ly] = 1.2 + Math.cos(this.t * 19) * 0.1; q[P.rz] = q[P.lz] = 0.3; q[P.npit] = -0.4; q[P.fry] = 0.2 + Math.sin(this.t * 17) * 0.12; q[P.fly] = 0.2 - Math.sin(this.t * 17) * 0.12; return 26;
      case "stagger": q[P.two] = 0; q[P.cpit] = -0.4; q[P.npit] = -0.35; q[P.hpit] = -0.18; q[P.hz] = -0.08; q[P.rx] = -0.45; q[P.lx] = 0.45; q[P.ry] = 1.1; q[P.ly] = 1.05; q[P.rz] = q[P.lz] = 0.12; q[P.frz] = 0.16; q[P.flz] = -0.26; return 40;
      case "crack": { const w = Math.sin(this.t * 5) * 0.09; q[P.two] = 0; q[P.hy] = hip - 0.27; q[P.cpit] = 0.42; q[P.npit] = 0.35; q[P.crol] = w; q[P.nrol] = -w * 2; q[P.rx] = -0.22; q[P.ry] = 0.42; q[P.rz] = 0.3; q[P.lx] = 0.24; q[P.ly] = 0.46; q[P.lz] = 0.24; q[P.frz] = -0.34; q[P.flz] = 0.2; q[P.wx] = -0.4; q[P.wy] = -0.5; q[P.wz] = 0.7; return 12; }
      case "dead": { const u = sat(a.t / 0.42); q[P.two] = 0; if (a.mv === "rest") { this.kneel(q); return 9; } q[P.fall] = 1.5 * easeIn(u); q[P.hy] = hip - 0.5 * u + 0.05; q[P.cpit] = -0.25; q[P.npit] = -0.3; q[P.rx] = -0.55; q[P.lx] = 0.5; q[P.ry] = 1.15; q[P.ly] = 0.95; q[P.rz] = -0.05; q[P.lz] = 0; q[P.frz] = 0.1; q[P.flz] = 0.22; q[P.wx] = -1; q[P.wy] = 0.2; q[P.wz] = 0; return 16; }
      case "watch": { if (a.npc?.[0] !== "w") break; const n = +a.npc[1]!; q[P.two] = 0; q[P.hy] = hip - 0.02; q[P.crol] = 0; q[P.nyaw] = 0; q[P.rx] = -0.32; q[P.ry] = 1; q[P.rz] = 0.22; q[P.wx] = 0; q[P.wy] = 1; q[P.wz] = 0.05; q[P.lx] = 0.24; q[P.ly] = 0.66; q[P.lz] = 0.06; if (n === 0) { q[P.lx] = 0.52; q[P.ly] = 1.22; q[P.lz] = 0.34; q[P.npit] = -0.12; } else if (n === 1) q[P.npit] = 0.12; else if (n === 2) { q[P.lid] = 1; q[P.lx] = 0.14; q[P.ly] = 0.92; q[P.lz] = 0.36; q[P.wy] = -1; q[P.ry] = 0.7; } else if (n === 3) { q[P.crol] = -0.2; q[P.hrol] = -0.12; q[P.npit] = 0.5; q[P.nrol] = -0.2; q[P.cpit] = 0.16; } else q[P.nyaw] = -0.5; return 30; }
      case "seat": { q[P.two] = 0; q[P.hy] = hip - 0.36; q[P.frz] = 0.5; q[P.flz] = 0.44; q[P.fry] = 0.02; q[P.fly] = 0.03; q[P.frx] = -0.15; q[P.flx] = 0.17; const n = a.npc ? +a.npc[1]! : 0; q[P.cpit] = 0.14 + Math.sin(this.t * 1.1 + a.id) * 0.02; q[P.npit] = n === 3 ? 0.55 : 0.12; q[P.nrol] = n === 3 ? 0.25 : 0; q[P.nyaw] = n === 3 ? 0 : Math.sin(this.t * 0.31 + n * 2) > 0.4 ? 0.6 * (n % 2 ? 1 : -1) : 0; q[P.rx] = -0.2; q[P.ry] = 0.66; q[P.rz] = 0.34; q[P.lx] = 0.16; q[P.ly] = 0.66; q[P.lz] = 0.36; q[P.wx] = 0.15; q[P.wy] = 1; q[P.wz] = -0.35; return 7; }
      case "rest": this.kneel(q); return 5;
      case "yield": this.kneel(q); q[P.rx] = -0.3; q[P.lx] = 0.3; q[P.ry] = q[P.ly] = 1.3 + Math.sin(this.t * 9) * 0.015; q[P.rz] = q[P.lz] = 0.12; q[P.cpit] = 0; q[P.npit] = -0.1; q[P.wy] = -1; return 9;
      case "beg": q[P.two] = 0; q[P.rx] = -0.08; q[P.ry] = 1.12 + Math.sin(this.t * 2.2) * 0.04; q[P.rz] = 0.56; q[P.lx] = 0.24; q[P.ly] = 0.62; q[P.lz] = 0.08; q[P.cpit] = 0.22; q[P.npit] = 0.05; q[P.wy] = -1; return 5;
      case "warm": q[P.two] = 0; q[P.rx] = -0.13; q[P.lx] = 0.13; q[P.ry] = q[P.ly] = 0.86; q[P.rz] = q[P.lz] = 0.5; q[P.cpit] = 0.3; q[P.npit] = 0.2; q[P.hy]! -= 0.1; q[P.wy] = -1; return 5;
      case "fish": { const f = pl?.fish, haul = f?.ph === "haul", land = f?.ph === "land", ten = haul ? f!.ten : 0, jolt = haul && f!.run > 0 ? Math.sin(this.t * 34) * 0.02 : 0; q[P.two] = 0; q[P.hy] = hip - 0.36 + (haul ? 0.05 : 0); q[P.frz] = 0.5; q[P.flz] = 0.44; q[P.fry] = 0.02; q[P.fly] = 0.03; q[P.frx] = -0.15; q[P.flx] = 0.17; q[P.cpit] = haul ? -0.18 - ten * 0.28 : land ? -0.16 : 0.2 + Math.sin(this.t * 1.1 + a.id) * 0.02; q[P.npit] = haul ? 0.1 : land ? -0.3 : 0.14 + (f?.ph === "nib" || f?.ph === "bite" ? 0.16 : 0); q[P.nyaw] = !f || haul || land || f.ph !== "wait" ? 0 : Math.sin(this.t * 0.37 + a.id * 2) > 0.55 ? 0.7 * (a.id % 2 ? 1 : -1) : 0; q[P.rx] = -0.13; q[P.ry] = 0.68 + (haul ? 0.1 + ten * 0.1 : 0) + jolt; q[P.rz] = 0.36 - ten * 0.1; q[P.lx] = haul ? -0.02 : 0.12; q[P.ly] = haul ? 0.76 + jolt : 0.5; q[P.lz] = haul ? 0.32 : 0.34; if (land) { q[P.rx] = -0.24; q[P.lx] = 0.24; q[P.ry] = q[P.ly] = 1.5; q[P.rz] = q[P.lz] = 0.2; } if (f?.ph === "cast") { const u = sat(f.t / 0.4); q[P.ry] = lerp(1.35, 0.72, u); q[P.rz] = lerp(-0.1, 0.42, u); } q[P.wy] = -1; return haul ? 26 : land ? 18 : 9; }
      case "soak": { const b = Math.sin(this.t * 1.1 + a.id) * 0.02; q[P.two] = 0; q[P.hy] = hip - 0.3 + b; q[P.frz] = 0.5; q[P.flz] = 0.44; q[P.fry] = q[P.fly] = 0.1; q[P.frx] = -0.14; q[P.flx] = 0.14; q[P.cpit] = -0.16; q[P.npit] = -0.12 + b; q[P.nyaw] = Math.sin(this.t * 0.31 + a.id * 2) > 0.5 ? 0.6 * (a.pl && a.pl.slot % 2 ? 1 : -1) : 0; q[P.rx] = -0.44; q[P.lx] = 0.44; q[P.ry] = q[P.ly] = 0.86; q[P.rz] = q[P.lz] = -0.06; q[P.wx] = 0; q[P.wy] = -1; q[P.wz] = -0.2; return 6; }
      case "watch": q[P.two] = 0; q[P.rx] = 0.08; q[P.lx] = -0.06; q[P.ry] = 0.98; q[P.ly] = 0.92; q[P.rz] = 0.27; q[P.lz] = 0.31; q[P.cpit] = -0.05; return 6;
      case "alert": q[P.squash] = Math.sin(sat(a.t / 0.25) * Math.PI) * 0.12; q[P.npit] = -0.15; if (!cr.two) { q[P.ly] = 1.15; q[P.lz] = 0.45; } return 26;
    }
    if (a.npc && act === "idle") { this.talk = a.say ? 1 : 0; if (this.talk) { q[P.rx] = -0.26; q[P.ry] = 0.95 + Math.sin(this.t * 6) * 0.1; q[P.rz] = 0.34; q[P.npit] = Math.sin(this.t * 8) * 0.06; } else if (a.id % 3 === 0) { q[P.two] = 0; q[P.lx] = -0.02; q[P.ly] = 0.92; q[P.lz] = 0.28; } }
    if ((pl || a.npc) && act === "idle" && !moving && !combat && this.calmT > 3 && !this.talk && !pl?.carryEgg) this.fidget(a, q);
    if (pl && pl.teeter > 0) { const w = this.t * 15; q[P.two] = 0; q[P.cpit] = -0.22 + Math.sin(w * 0.6) * 0.16; q[P.hpit] = 0.1; q[P.crol] = Math.sin(w * 0.5) * 0.14; q[P.rx] = -0.5; q[P.lx] = 0.5; q[P.ry] = 1.12 + Math.sin(w) * 0.24; q[P.ly] = 1.12 - Math.sin(w) * 0.24; q[P.rz] = Math.cos(w) * 0.2; q[P.lz] = -Math.cos(w) * 0.2; q[P.npit] = 0.35; rate = 34; }
    if (a.panic > 0 && !a.boss) { q[P.two] = 0; q[P.ry] = 1.45 + Math.sin(this.t * 25) * 0.12; q[P.ly] = 1.45 + Math.cos(this.t * 23) * 0.12; q[P.rx] = -0.35; q[P.lx] = 0.35; q[P.rz] = q[P.lz] = 0.05; }
    return rate;
  }
  /** Small things people do when they are cold and think nobody is looking. One every few seconds, each on their own clock. */
  private fidget(a: Actor, q: Pose) {
    const T = this.t + a.id * 3.7, n = Math.floor(T / 5.5), u = (T / 5.5 - n) * 5.5; if (u > 2.6) return; const e = Math.min(1, u * 4) * Math.min(1, (2.6 - u) * 4), h = Math.abs(Math.sin(n * 91.7 + a.id * 7.3) * 43758.5) % 1, two = CARRY[this.body.carry]!.two; const to = (i: number, v: number) => { q[i] = lerp(q[i]!, v, e); };
    if (h < 0.3 && !two) { to(P.lx, -0.05); to(P.ly, 1.24 + Math.sin(u * 16) * 0.012); to(P.lz, 0.27); to(P.npit, 0.3); to(P.cpit, 0.1); to(P.hy, this.body.hip - 0.05); } // breath on cold fingers
    else if (h < 0.55) { const s = Math.sin(u * 13); q[P.fry]! += Math.max(0, s) * 0.13 * e; q[P.fly]! += Math.max(0, -s) * 0.13 * e; q[P.hy]! += Math.abs(s) * 0.025 * e; to(P.ly, 0.86); to(P.lx, 0.12); to(P.lz, 0.2); } // stamping feet
    else if (h < 0.75) { to(P.nyaw, Math.sin(u * 2.4) * 0.95); to(P.cyaw, Math.sin(u * 2.4) * 0.3); } // a look round
    else if (h < 0.9) { to(P.lx, 0.17); to(P.ly, 1.5 + Math.sin(u * 14) * 0.02); to(P.lz, 0.04); to(P.nrol, -0.18); to(P.npit, 0.12); } // hat, or what is under it
    else { to(P.cpit, -0.24); to(P.hpit, -0.05); to(P.lx, 0.48); to(P.ly, 1.42); to(P.lz, -0.08); to(P.npit, -0.3); to(P.hy, this.body.hip + 0.02); } // the small of the back
  }
  private hold(q: Pose) { q[P.two] = 0; q[P.rx] = -0.2; q[P.lx] = 0.2; q[P.ry] = q[P.ly] = 0.86; q[P.rz] = q[P.lz] = 0.38; q[P.wx] = -0.1; q[P.wy] = -1; q[P.wz] = -0.3; q[P.npit] = 0.16; }
  private kneel(q: Pose) { q[P.two] = 0; q[P.hy] = this.body.hip - 0.36; q[P.frz] = -0.36; q[P.flz] = -0.3; q[P.cpit] = 0.32; q[P.npit] = 0.5; q[P.rx] = -0.08; q[P.lx] = 0.08; q[P.ry] = q[P.ly] = 0.5; q[P.rz] = q[P.lz] = 0.32; q[P.wx] = -1; q[P.wy] = -0.2; q[P.wz] = 0.3; }
  private cast(q: Pose, id: string, u: number, a: Actor) {
    q[P.two] = 0; const o = easeOut(u); switch (id) {
      case "bellows": q[P.rx] = lerp(-0.4, -0.12, o); q[P.lx] = lerp(0.4, 0.12, o); q[P.ry] = q[P.ly] = 1.05; q[P.rz] = q[P.lz] = lerp(0.05, 0.54, o); q[P.cpit] = lerp(-0.3, 0.3, o); q[P.npit] = lerp(-0.3, 0.1, o); break;
      case "flashover": q[P.hpit] = 0.8; q[P.hy]! -= 0.2; q[P.wz] = 1; q[P.wy] = 0; q[P.lz] = -0.3; q[P.frz] = -0.45; q[P.fry] = 0.12; q[P.npit] = -0.5; break;
      case "slag": q[P.rx] = lerp(-0.4, 0, o); q[P.ry] = lerp(0.6, 1.2, o); q[P.rz] = lerp(-0.3, 0.5, o); q[P.cyaw] = lerp(-0.7, 0.5, o); break;
      case "quench": { const d = a.t > 0.2 ? 1 : 0; q[P.rx] = -0.5 + d * 0.15; q[P.lx] = 0.5 - d * 0.15; q[P.ry] = q[P.ly] = d ? 0.6 : 1.5; q[P.rz] = q[P.lz] = 0.15; q[P.hy]! -= d * 0.22; q[P.cpit] = d ? 0.3 : -0.2; break; }
      case "gocold": q[P.rx] = -0.04; q[P.lx] = 0.04; q[P.ry] = q[P.ly] = 1.05; q[P.rz] = q[P.lz] = 0.2; q[P.cpit] = 0.35; q[P.npit] = 0.5; break;
      default: q[P.hy]! -= 0.26; q[P.cpit] = 0.55; q[P.rx] = -0.13; q[P.lx] = 0.13; q[P.ry] = q[P.ly] = 0.35; q[P.rz] = q[P.lz] = 0.5; q[P.flz] = 0.3; q[P.frz] = -0.25; }
  }
  /** w: wind-up 0..1, s: the blow 0..1, r: recovery 0..1. */
  private attack(q: Pose, pose: string, w: number, s: number, r: number, a: Actor, big: boolean) {
    const hip = this.body.hip, cr = CARRY[this.body.carry]!, two = cr.two ? 1 : 0, so = s > 0 ? easeOut(s) : 0; const step = (f: number) => { q[P.frx] = -0.19; q[P.flx] = 0.17; q[P.frz] = lerp(0.05, -0.34, f); q[P.flz] = lerp(0.12, 0.4, f); q[P.fry] = q[P.fly] = 0; }; const arc = (th: number, pit: number, reach: number, hy: number) => { q[P.wx] = Math.sin(th) * Math.cos(pit); q[P.wy] = Math.sin(pit); q[P.wz] = Math.cos(th) * Math.cos(pit); const t2 = th * 0.55; q[P.rx] = Math.sin(t2) * reach - 0.06; q[P.rz] = Math.cos(t2) * reach; q[P.ry] = hy; q[P.cyaw] = clamp(th * 0.42, -0.9, 0.9); q[P.hyaw] = clamp(th * 0.2, -0.4, 0.4); q[P.nyaw] = -q[P.cyaw]! * 0.7 - q[P.hyaw]! * 0.6; };
    q[P.two] = two; q[P.hy] = hip - 0.09 - (s > 0 && s < 1 ? 0.03 : 0); q[P.cpit] = 0.16;
    switch (pose) {
      case "sweepR": case "sweepL": { const d = pose === "sweepR" ? 1 : -1, th = s > 0 ? lerp(-2.3, 1.75, so) + r * 0.25 : lerp(-1, -2.3, w); arc(th * d, s > 0 ? -0.12 : 0.15, 0.42, 0.92); q[P.crol] = -0.12 * d * (s > 0 ? 1 : -1); step(s > 0 ? 1 : w * 0.3); break; }
      case "swingR": case "swingL": { const d = pose === "swingR" ? 1 : -1, th = s > 0 ? lerp(-2.6, 2.2, so) + r * 0.6 : lerp(-1.6, -2.6, w); arc(th * d, -0.12, 0.44, 1.02); q[P.chain] = lerp(1, 1.75, s > 0 ? 1 - r * 0.5 : w * 0.4); step(0.8); q[P.lx] = 0.42; q[P.ly] = 0.95; q[P.lz] = 0.05; break; }
      case "spinhold": { const th = this.t * 15; q[P.rx] = -0.1; q[P.ry] = 1.62; q[P.rz] = 0.1; q[P.wx] = Math.sin(th); q[P.wy] = -0.14; q[P.wz] = Math.cos(th); q[P.chain] = 1.75; q[P.cyaw] = Math.sin(th) * 0.12; q[P.lx] = 0.34; q[P.ly] = 0.92; q[P.lz] = 0.12; q[P.hy] = hip - 0.06; break; }
      case "spin": { const th = s > 0 ? lerp(-0.5, TAU + 0.2, easeOut(s)) : -0.5 * w; q[P.spin] = s > 0 && r < 1 ? wrap(th) : -0.5 * w; q[P.wx] = -0.6; q[P.wy] = -0.05; q[P.wz] = s > 0 ? 0.8 : -0.6; q[P.rx] = -0.3; q[P.ry] = 0.9; q[P.rz] = s > 0 ? 0.36 : -0.1; if (cr.dual) { q[P.lx] = 0.44; q[P.ly] = 0.95; q[P.lz] = 0.2; q[P.ox] = 0.9; q[P.oy] = 0; q[P.oz] = 0.4; q[P.wx] = -0.9; q[P.rx] = -0.44; } q[P.hy] = hip - 0.16; q[P.frx] = -0.3; q[P.flx] = 0.3; break; }
      case "thrust": { const o = s > 0 ? so : 0; q[P.wx] = 0.02; q[P.wy] = s > 0 ? -0.05 : 0.02; q[P.wz] = 1; q[P.rx] = -0.2; q[P.ry] = 0.94; q[P.rz] = s > 0 ? lerp(-0.2, 0.52, o) * (1 - r * 0.4) : lerp(0.05, -0.24, w); q[P.cyaw] = s > 0 ? lerp(-0.6, 0.45, o) : -0.6 * w; q[P.nyaw] = -q[P.cyaw]!; q[P.hpit] = s > 0 ? 0.3 : -0.06; q[P.cpit] = s > 0 ? 0.16 : 0; step(s > 0 ? 1.25 : 0.2); break; }
      case "slam": case "leap": { const ph = s > 0 ? lerp(2.35, -0.42, so) : lerp(1.2, 2.35, w), lift = Math.max(0, Math.sin(ph)); q[P.wx] = 0.04; q[P.wy] = Math.sin(ph); q[P.wz] = Math.cos(ph); q[P.rx] = -0.1; q[P.ry] = s > 0 ? lerp(1.5, 0.62, so) : lerp(1, 1.5, w); q[P.rz] = s > 0 ? lerp(0.02, 0.5, so) : 0.05; q[P.cpit] = s > 0 ? lerp(-0.35, 0.62, so) : -0.35 * w; q[P.hpit] = s > 0 ? 0.24 : -0.08; q[P.npit] = s > 0 ? -0.35 : 0.1; q[P.hy] = hip - (s > 0 ? 0.22 * so : -0.03 * w) ; if (cr.chain) q[P.chain] = s > 0 ? 1.8 : 1.1; step(s > 0 ? 1.1 : 0.3); if (big && s > 0) q[P.hy]! -= 0.05; void lift; if (pose === "leap" && s > 0 && s < 1) { q[P.fry] = 0.3; q[P.fly] = 0.2; } break; }
      case "cutR": case "cutL": { const R = pose === "cutR", th = s > 0 ? lerp(-1.9, 1.3, so) : lerp(-0.8, -1.9, w), x = (d: number, up: number) => [Math.sin(th * d) * 0.4, up, Math.cos(th * d) * 0.45]; const h = x(R ? 1 : -1, 0.98); if (R) { q[P.rx] = h[0]! - 0.06; q[P.ry] = h[1]!; q[P.rz] = h[2]!; q[P.wx] = Math.sin(th); q[P.wy] = 0.1; q[P.wz] = Math.cos(th); q[P.lx] = 0.36; q[P.ly] = 0.9; q[P.lz] = -0.08; } else { q[P.lx] = h[0]! + 0.06; q[P.ly] = h[1]!; q[P.lz] = h[2]!; q[P.ox] = Math.sin(-th); q[P.oy] = 0.1; q[P.oz] = Math.cos(th); q[P.rx] = -0.36; q[P.ry] = 0.9; q[P.rz] = -0.08; } q[P.cyaw] = th * (R ? 0.4 : -0.4); q[P.nyaw] = -q[P.cyaw]! * 0.8; q[P.hpit] = 0.14; step(0.9); break; }
      case "cross": { const th = s > 0 ? lerp(-2.0, 0.9, so) : lerp(-1, -2.0, w); q[P.rx] = Math.sin(th) * 0.42; q[P.rz] = Math.cos(th) * 0.46; q[P.lx] = -Math.sin(th) * 0.42; q[P.lz] = q[P.rz]!; q[P.ry] = 1.12 - so * 0.3; q[P.ly] = 1.0 - so * 0.1; q[P.wx] = Math.sin(th); q[P.wy] = 0.3 - so * 0.5; q[P.wz] = Math.cos(th); q[P.ox] = -Math.sin(th); q[P.oy] = q[P.wy]!; q[P.oz] = Math.cos(th); q[P.hpit] = s > 0 ? 0.34 : -0.1; q[P.cpit] = s > 0 ? 0.2 : -0.2; q[P.hy] = hip - 0.14; step(1.2); break; }
      case "shoot": case "aim": { const k = s > 0 && r < 0.5 ? 1 - r * 2 : 0; q[P.wx] = 0; q[P.wy] = 0.02 + k * 0.35; q[P.wz] = 1; q[P.rx] = -0.14; q[P.ry] = 1.04; q[P.rz] = 0.14 - k * 0.2; q[P.cyaw] = -0.35; q[P.nyaw] = 0.35; q[P.nrol] = pose === "aim" ? -0.15 : 0; q[P.cpit] = 0.05 - k * 0.2; q[P.hz] = -k * 0.06; q[P.frz] = -0.26; q[P.flz] = 0.22; break; }
      case "rake": { const o = s > 0 ? so : 0; q[P.two] = 0; q[P.rx] = s > 0 ? lerp(-0.45, 0.2, o) : lerp(-0.3, -0.45, w); q[P.ry] = s > 0 ? lerp(1.5, 0.7, o) : lerp(1, 1.5, w); q[P.rz] = s > 0 ? lerp(-0.1, 0.5, o) : -0.1; q[P.cyaw] = s > 0 ? 0.6 * o : -0.6 * w; q[P.cpit] = s > 0 ? 0.42 : -0.15; q[P.lz] = 0.3; q[P.ly] = 0.8; q[P.lx] = 0.36; step(s > 0 ? 1 : 0); break; }
      case "reach": { const o = s > 0 ? so : 0; q[P.two] = 0; q[P.rx] = -0.5 + 0.3 * o; q[P.lx] = 0.5 - 0.3 * o; q[P.ry] = q[P.ly] = 1.22 - 0.12 * o; q[P.rz] = q[P.lz] = s > 0 ? 0.55 : lerp(0.2, 0, w); q[P.cpit] = s > 0 ? 0.4 : -0.25; q[P.npit] = -0.3; q[P.wx] = -0.5; q[P.wy] = -1; step(s > 0 ? 1.2 : 0.2); break; }
      case "bash": { const o = s > 0 ? so : 0; q[P.two] = cr.gun ? 1 : 0; q[P.lx] = 0.06; q[P.ly] = 0.98; q[P.lz] = s > 0 ? lerp(0.1, 0.55, o) : lerp(0.3, 0.12, w); q[P.lid] = 1; q[P.hpit] = s > 0 ? 0.36 : -0.12; q[P.cyaw] = s > 0 ? 0.3 : -0.5 * w; q[P.hy] = hip - 0.16; q[P.rz] = -0.2; if (cr.gun) { q[P.rz] = q[P.lz]! - 0.2; q[P.wx] = 0.9; q[P.wz] = 0.4; } step(s > 0 ? 1.2 : 0.2); break; }
      case "cast": { const o = s > 0 ? so : 0; q[P.two] = 0; q[P.rx] = -0.22; q[P.ry] = s > 0 ? lerp(1.62, 1.0, o) : lerp(1, 1.62, w); q[P.rz] = s > 0 ? lerp(0.1, 0.5, o) : 0.1; q[P.wx] = 0; q[P.wy] = s > 0 ? 0.35 : 1; q[P.wz] = s > 0 ? 1 : 0; q[P.lx] = 0.4; q[P.ly] = 1.25; q[P.lz] = 0.15; q[P.npit] = s > 0 ? 0.1 : -0.35 * w; break; }
      case "lob": { const o = s > 0 ? so : 0; q[P.two] = 0; q[P.rx] = -0.26; q[P.ry] = s > 0 ? lerp(1.55, 0.9, o) : 1.5 * w + 0.8 * (1 - w); q[P.rz] = s > 0 ? lerp(-0.2, 0.5, o) : -0.2; q[P.cpit] = s > 0 ? 0.35 : -0.25; q[P.cyaw] = s > 0 ? 0.4 : -0.5; q[P.lx] = 0.3; q[P.ly] = 1.15; q[P.lz] = 0.4 - o * 0.5; q[P.wy] = -1; break; }
      case "call": { q[P.two] = 0; q[P.lx] = 0.05; q[P.ly] = 1.28; q[P.lz] = 0.26; q[P.cpit] = -0.2; q[P.npit] = -0.1; q[P.rx] = -0.42; q[P.ry] = 1.4; q[P.rz] = 0.15; break; }
      case "vent": { const o = s > 0 ? so : 0; q[P.two] = 0; q[P.rx] = -0.2 - 0.35 * o; q[P.lx] = 0.2 + 0.35 * o; q[P.ry] = q[P.ly] = lerp(0.7, 1.15, o); q[P.rz] = q[P.lz] = 0.1; q[P.cpit] = s > 0 ? -0.35 : 0.35; q[P.npit] = s > 0 ? -0.5 : 0.35; q[P.hy] = hip - 0.2 + o * 0.1; q[P.wx] = -1; q[P.wy] = 0.2; q[P.squash] = s > 0 ? 0.05 : -0.05; break; }
      case "back": break;
    }
    void a;
  }
}
/** The arm starts early, so that when the blow lands the weapon is on them and not still behind you. */
export const leadOf = (m: { pose: string; h0: number; h1: number }, s: number) => (/^(shoot|spin)/.test(m.pose) ? 0 : Math.min(m.h0 * s * 0.6, (m.h1 - m.h0) * s * 0.38 + 0.018));
const DEF: Record<string, string> = { swipe: "sweepR", chop: "sweepR", sweep: "sweepR", hammer: "sweepR", shears: "sweepR", bash: "bash", slam: "slam", maul: "slam", hook: "thrust", prune: "thrust", roots: "slam", grab: "reach", butt: "bash", keg: "lob", bolt: "aim" };
const tmpM2 = new M(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), pa = new V(), pb = new V(), sa = new V(), sb = new V();
const mix = (a: THREE.Matrix4, b: THREE.Matrix4, t: number) => { a.decompose(pa, qa, sa); b.decompose(pb, qb, sb); a.compose(pa.lerp(pb, t), qa.slerp(qb, t), sa.lerp(sb, t)); };
void one;
