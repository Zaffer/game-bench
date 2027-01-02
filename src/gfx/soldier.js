// Soldier rig: 11 bones, procedural pose, two-bone IK arms onto whatever weapon is held, verlet ragdoll.
import * as THREE from 'three/webgpu';
import { Kit } from './kit.js';
import { clamp, lerp, damp, wrapAngle, rndS, rnd } from '../core/util.js';

export const B = { PELVIS: 0, TORSO: 1, HEAD: 2, UAL: 3, LAL: 4, UAR: 5, LAR: 6, THL: 7, SHL: 8, THR: 9, SHR: 10 };
export const BONES = 11;
const HIP = 0.93, THIGH = 0.43, SHIN = 0.45, UARM = 0.29, LARM = 0.29, SHX = 0.27, SHY = 0.5;

// style: cloth, cloth2, vest, helmet, boots, skin, accent, gear flags
export function soldierGeometry(s) {
  const k = new Kit(), bulk = s.bulk ?? 1;
  const cl = { c: s.cloth, r: 0.95, w: 0.07 }, c2 = { c: s.cloth2 ?? s.cloth, r: 0.95, w: 0.07 }, ve = { c: s.vest, r: 0.85, w: 0.5 }, bk = { c: s.boots ?? '#1e1a17', r: 0.8, w: 0.6 }, sk = { c: s.skin ?? '#c08a64', r: 0.7, w: 0 }, ac = { c: s.accent, r: 0.6, e: s.accentGlow ?? 0, w: 0 };
  // limbs are tapered tubes with a joint cap, so sleeves and trousers read as cloth rather than planks
  const limb = (r0, r1, len, y, o) => { k.push().move(0, y, 0).scale(1, 1, 1.12); k.cyl(r0, r1, len, 9, { ...o, y: 0 }); k.ball(r1, r1 * 0.9, r1, 9, 4, { ...o, y: len / 2, cut: 0.5 }); k.ball(r0, r0 * 0.7, r0, 9, 5, { ...o, y: -len / 2 }); k.pop(); };
  k.setBone(B.PELVIS);
  k.box(0.36 * bulk, 0.22, 0.25 * bulk, { ...c2, y: 0.02 }); k.box(0.4 * bulk, 0.08, 0.29 * bulk, { ...ve, y: 0.1 });
  k.box(0.1, 0.15, 0.09, { ...ve, x: 0.21 * bulk, y: -0.02, z: 0.02 }); k.box(0.1, 0.12, 0.12, { ...ve, x: -0.21 * bulk, y: 0, z: 0 }); k.box(0.16, 0.12, 0.08, { ...ve, z: -0.17 * bulk, y: 0.03 });
  k.setBone(B.TORSO);
  k.push().scale(1.5, 1, 1); k.cyl(0.135 * bulk, 0.165 * bulk, 0.48, 12, { ...cl, y: 0.27 }); k.ball(0.165 * bulk, 0.1, 0.15 * bulk, 12, 4, { ...cl, y: 0.51, cut: 0.5 }); k.pop(); k.push().scale(1.36, 1, 1); k.cyl(0.165 * bulk, 0.18 * bulk, 0.35, 12, { ...ve, y: 0.31, bevel: 0.03 }); k.pop();
  for (const x of [-0.13, 0, 0.13]) k.box(0.105, 0.15, 0.07, { ...ve, x: x * bulk, y: 0.21, z: 0.18 * bulk, edge: 1.5 });
  k.box(0.13, 0.1, 0.05, { ...ve, x: 0.12, y: 0.39, z: 0.17 * bulk, edge: 1.5 });
  for (const x of [-1, 1]) k.ball((s.pads ? 0.125 : 0.1) * bulk, 0.1, 0.125 * bulk, 9, 5, { ...(s.pads ? ve : cl), x: x * 0.265 * bulk, y: 0.485 });
  k.box(0.2, 0.09, 0.2, { ...cl, y: 0.56, bevel: 0.04 });
  if (s.helmetMark) { for (const x of [-0.13, 0.13]) { k.box(0.055, 0.05, 0.34, { ...ve, x: x * bulk, y: 0.515, z: 0, edge: 1.4 }); k.box(0.055, 0.2, 0.03, { ...ve, x: x * bulk, y: 0.42, z: 0.185 * bulk, edge: 1.4 }); } k.cyl(0.1, 0.13, 0.075, 10, { c: s.scarf ?? '#a8925c', y: 0.565, r: 1, w: 0.07 }); k.box(0.12, 0.09, 0.05, { c: s.scarf ?? '#a8925c', y: 0.5, z: 0.15 * bulk, rx: 0.3, rz: 0.2, r: 1, w: 0.07 }); for (const x of [-0.13, 0, 0.13]) k.box(0.07, 0.035, 0.04, { c: '#1b1c1b', x: x * bulk, y: 0.3, z: 0.185 * bulk }); k.box(0.07, 0.12, 0.045, { c: '#23272a', x: -0.15 * bulk, y: 0.43, z: 0.19 * bulk }); k.cyl(0.006, 0.004, 0.18, 4, { c: '#111', x: -0.17 * bulk, y: 0.56, z: 0.19 * bulk }); }
  if (s.pack === 'ruck') { k.box(0.36, 0.42, 0.2, { ...ve, y: 0.3, z: -0.25 * bulk, bevel: 0.06 }); k.box(0.3, 0.12, 0.15, { ...c2, y: 0.55, z: -0.25 * bulk, bevel: 0.055 }); k.box(0.26, 0.2, 0.02, { ...ac, y: 0.36, z: -0.36 * bulk, bevel: 0.005 }); k.cyl(0.008, 0.005, 0.55, 5, { c: '#111', x: 0.15, y: 0.72, z: -0.27 }); }
  if (s.pack === 'radio') { k.box(0.28, 0.34, 0.15, { c: '#2c332c', y: 0.32, z: -0.23 * bulk }); k.cyl(0.01, 0.005, 0.9, 5, { c: '#111', x: 0.1, y: 0.85, z: -0.25 }); k.box(0.05, 0.03, 0.02, { ...ac, x: -0.08, y: 0.46, z: -0.31 * bulk }); }
  if (s.pack === 'tanks') for (const x of [-0.11, 0.11]) { k.cyl(0.1, 0.1, 0.44, 10, { c: '#8a2f1c', r: 0.45, m: 0.4, x, y: 0.32, z: -0.27 * bulk, bevel: 0.03 }); k.cyl(0.03, 0.03, 0.1, 8, { c: '#777', m: 0.8, r: 0.4, x, y: 0.58, z: -0.27 * bulk }); }
  if (s.pack === 'ammo') { k.box(0.4, 0.4, 0.26, { c: '#3a3f2e', y: 0.3, z: -0.29 * bulk }); k.box(0.12, 0.1, 0.05, { ...ac, y: 0.42, z: -0.43 * bulk }); }
  if (s.pack === 'rockets') { k.box(0.44, 0.4, 0.22, { c: '#4a5236', y: 0.28, z: -0.28 * bulk }); for (const x of [-0.15, 0, 0.15]) { k.cyl(0.055, 0.055, 0.8, 8, { c: '#7d835f', x, y: 0.5, z: -0.29 * bulk, rx: 0.12, rz: -x * 0.9 }); k.cyl(0.095, 0.0, 0.26, 8, { c: '#d8482c', e: 0.3, x: x * 1.75, y: 1.0, z: -0.34 * bulk, rz: -x * 0.9 }); } }
  if (s.pack === 'med') { k.box(0.42, 0.44, 0.24, { c: '#e6e0d0', y: 0.3, z: -0.28 * bulk, bevel: 0.05 }); k.box(0.26, 0.08, 0.02, { c: '#3fbf62', e: 1, y: 0.32, z: -0.41 * bulk, bevel: 0 }); k.box(0.08, 0.26, 0.02, { c: '#3fbf62', e: 1, y: 0.32, z: -0.41 * bulk, bevel: 0 }); k.box(0.2, 0.02, 0.07, { c: '#3fbf62', e: 1, y: 0.525, z: -0.28 * bulk, bevel: 0 }); k.box(0.07, 0.02, 0.2, { c: '#3fbf62', e: 1, y: 0.527, z: -0.28 * bulk, bevel: 0 }); }
  if (s.pack === 'drum') { k.cyl(0.24, 0.24, 0.2, 14, { c: '#4b3d1e', axis: 'z', y: 0.3, z: -0.3 * bulk, r: 0.6, m: 0.3 }); for (let i = 0; i < 6; i++) k.cyl(0.055, 0.045, 0.1, 8, { c: '#e0a83a', axis: 'z', x: Math.sin(i * 1.047) * 0.15, y: 0.3 + Math.cos(i * 1.047) * 0.15, z: -0.42 * bulk }); for (let i = 0; i < 7; i++) k.cyl(0.035, 0.03, 0.09, 6, { c: '#e0a83a', x: -0.2 + i * 0.066, y: 0.44 - i * 0.05, z: 0.21 * bulk, rx: 0.3 }); }
  if (s.cape) { k.box(0.52, 0.62, 0.06, { ...c2, y: 0.18, z: -0.2, rx: 0.12, tx: 0.8 }); for (let i = 0; i < 9; i++) k.box(0.09, 0.16, 0.03, { c: i % 2 ? s.cloth : s.cape, x: -0.24 + i * 0.06, y: 0.0 + (i % 3) * 0.14, z: -0.25, rz: (i % 5 - 2) * 0.2 }); }
  k.setBone(B.HEAD);
  k.ball(0.1, 0.135, 0.115, 11, 8, { ...sk, y: 0.125 }); k.cyl(0.06, 0.055, 0.1, 8, { ...sk, y: 0.0 });
  if (s.mask) { k.ball(0.108, 0.1, 0.122, 11, 6, { c: s.mask, y: 0.07 }); }
  if (s.helmet) { k.ball(0.155, 0.17, 0.175, 12, 6, { c: s.helmet, r: 0.8, y: 0.15, cut: 0.42, w: s.helmetMark ? 0.07 : 0.6 }); k.cyl(0.16, 0.157, 0.05, 12, { c: s.helmet, y: 0.13, r: 0.8 }); k.cyl(0.166, 0.163, 0.034, 14, { c: '#26241f', y: 0.185, r: 0.9 }); if (!s.faceplate && !s.visorGlow) { k.box(0.2, 0.075, 0.05, { c: '#24221e', y: 0.215, z: 0.15, rx: -0.25, bevel: 0.02 }); for (const x of [-0.048, 0.048]) k.box(0.078, 0.05, 0.03, { c: '#7d96a0', r: 0.08, m: 0.75, x, y: 0.218, z: 0.172, rx: -0.25, bevel: 0.012 }); } k.box(0.06, 0.045, 0.04, { c: '#1b1d1c', y: 0.285, z: 0.13 }); for (const x of [-1, 1]) k.box(0.012, 0.13, 0.02, { c: '#26241f', x: x * 0.108, y: 0.045, z: 0.06, rx: 0.35 }); k.box(0.1, 0.03, 0.03, { c: '#26241f', y: -0.012, z: 0.1 }); for (const x of [-1, 1]) k.box(0.045, 0.11, 0.09, { c: '#1f2220', x: x * 0.15, y: 0.1 }); if (s.helmetMark) k.box(0.13, 0.02, 0.1, { ...ac, y: 0.325, z: -0.02, bevel: 0.004 }); }
  if (s.cap) { k.cyl(0.14, 0.17, 0.09, 12, { c: s.cap, y: 0.27, bevel: 0.02 }); k.box(0.18, 0.02, 0.1, { c: '#111', y: 0.22, z: 0.15 }); k.box(0.05, 0.05, 0.02, { ...ac, y: 0.27, z: 0.165 }); }
  if (s.hood) k.ball(0.17, 0.19, 0.19, 9, 6, { c: s.hood, y: 0.12, z: -0.02, cut: 0.35, flat: true });
  if (s.visor) k.box(0.17, 0.065, 0.07, { c: s.visor, y: 0.135, z: 0.115, r: 0.15, m: 0.2, e: s.visorGlow ?? 0, bevel: 0.02 });
  if (s.faceplate) k.box(0.2, 0.2, 0.05, { c: s.faceplate, y: 0.12, z: 0.17, r: 0.4, m: 0.6, bevel: 0.03 });
  for (const [u, l, x] of [[B.UAL, B.LAL, 1], [B.UAR, B.LAR, -1]]) {
    k.setBone(u); limb(0.062 * bulk, 0.078 * bulk, UARM - 0.04, -UARM / 2, cl); k.box(0.015, 0.1, 0.1, { ...ac, x: x * 0.07 * bulk, y: -0.13 });
    k.setBone(l); limb(0.048 * bulk, 0.064 * bulk, LARM - 0.06, -LARM / 2 + 0.01, cl); if (s.pads) k.box(0.13, 0.12, 0.13, { ...ve, y: 0 }); k.box(0.095, 0.12, 0.1, { c: s.gloves ?? '#2a2723', y: -LARM + 0.01, bevel: 0.035 });
  }
  for (const [u, l, x] of [[B.THL, B.SHL, 1], [B.THR, B.SHR, -1]]) {
    k.setBone(u); limb(0.078 * bulk, 0.105 * bulk, THIGH - 0.04, -THIGH / 2, c2); if (x > 0) k.box(0.05, 0.17, 0.13, { ...bk, x: 0.1 * bulk, y: -0.18 });
    k.setBone(l); limb(0.062 * bulk, 0.082 * bulk, SHIN - 0.12, -0.18, c2); k.box(0.15 * bulk, 0.13, 0.07, { ...ve, y: -0.01, z: 0.075, bevel: 0.03 });
    k.box(0.15 * bulk, 0.13, 0.18, { ...bk, y: -SHIN + 0.07 }); k.box(0.15 * bulk, 0.09, 0.3, { ...bk, y: -SHIN + 0.035, z: 0.06, bevel: 0.03 });
  }
  return k.build();
}

const M = (n) => Array.from({ length: n }, () => new THREE.Matrix4());
const tmp = M(4), v = Array.from({ length: 12 }, () => new THREE.Vector3()), eul = new THREE.Euler(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Zv = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion();
const setTR = (m, x, y, z, rx, ry, rz) => { eul.set(rx, ry, rz, 'YXZ'); m.makeRotationFromEuler(eul); m.setPosition(x, y, z); return m; };
// Matrix whose -Y axis runs a->b, with +Z leaning toward `hint`.
function limb(m, a, b, hint) {
  Y.subVectors(a, b).normalize(); X.crossVectors(Y, hint); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Zv.crossVectors(X, Y); m.makeBasis(X, Y, Zv); m.setPosition(a); return m;
}
function ik(a, t, l1, l2, pole, out) {
  const d = v[8].subVectors(t, a); let L = d.length(); const max = (l1 + l2) * 0.995; if (L > max) { d.multiplyScalar(max / L); L = max; t.copy(a).add(d); } if (L < 0.08) L = 0.08;
  d.divideScalar(L); const c = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), h = l1 * Math.sqrt(1 - c * c);
  const p = v[9].copy(pole).addScaledVector(d, -pole.dot(d)); if (p.lengthSq() < 1e-6) p.set(0, -1, 0); p.normalize();
  return out.copy(a).addScaledVector(d, l1 * c).addScaledVector(p, h);
}

export class SoldierAnim {
  constructor(scale = 1) { this.scale = scale; this.phase = rnd(6.28); this.hip = 0; this.lean = 0; this.side = 0; this.speed = 0; this.recoil = 0; this.crouch = 0; this.m = M(BONES); this.weapon = new THREE.Matrix4(); this.muzzle = new THREE.Vector3(); this.rag = null; this.idle = rnd(9); this.flinch = 0; this.init = false; }

  // s: x,y,z, face, vx,vz, crouch, reload(0..1|-1), roll(0..1|-1), rollDir, throwT, melee, hold {rz,ry,len,type}, down
  pose(s, dt) {
    const m = this.m, sc = this.scale; this.idle += dt;
    const sp = Math.hypot(s.vx, s.vz); this.speed = damp(this.speed, sp, 14, dt);
    const moving = clamp(this.speed / 1.2), run = clamp((this.speed - 2.4) / 3.6);
    let rel = sp > 0.3 ? wrapAngle(Math.atan2(s.vx, s.vz) - s.face) : 0, back = 1;
    if (Math.abs(rel) > 1.75) { rel = wrapAngle(rel + Math.PI); back = -1; }
    this.hip = damp(this.hip, clamp(rel, -1.15, 1.15) * moving, 12, dt);
    this.phase += (this.speed / sc) * dt * lerp(3.4, 2.35, run) * back;
    this.recoil = damp(this.recoil, 0, 16, dt); this.flinch = damp(this.flinch, 0, 9, dt); this.jolt = damp(this.jolt ?? 0, 0, 7, dt); this.joltP = damp(this.joltP ?? 0, 0, 7, dt); this.crouch = damp(this.crouch, s.crouch ?? 0, 10, dt);
    const ph = this.phase, cr = this.crouch, bob = Math.abs(Math.sin(ph)) * 0.055 * moving * (0.6 + run * 0.7), breathe = Math.sin(this.idle * 2.1) * 0.012;
    const root = tmp[0]; setTR(root, s.x, s.y, s.z, 0, s.face, 0); if (sc !== 1) { root.scale(v[0].set(sc, sc, sc)); }
    const hipY = HIP - 0.06 * moving - cr * 0.33 + bob;
    if (s.roll >= 0) { // dive roll about the lateral axis, in the travel direction
      const t = s.roll, a = t * 6.283, d = s.rollDir; setTR(root, s.x, s.y + 0.12 * sc, s.z, 0, d, 0); if (sc !== 1) root.scale(v[0].set(sc, sc, sc));
      setTR(tmp[1], 0, 0.42 + Math.sin(t * 3.14) * 0.22, 0, a, 0, 0); root.multiply(tmp[1]); setTR(m[0], 0, -0.1, 0, 0.5, 0, 0); m[0].premultiply(root);
      setTR(m[1], 0, 0.1, 0, 0.75, 0, 0); m[1].premultiply(m[0]); setTR(m[2], 0, 0.56, 0.04, 0.8, 0, 0); m[2].premultiply(m[1]);
      for (const i of [0, 1]) { const x = i ? -1 : 1; setTR(m[3 + i * 2], x * SHX, SHY, 0, -1.3, 0, x * 0.2); m[3 + i * 2].premultiply(m[1]); setTR(m[4 + i * 2], 0, -UARM, 0, -1.5, 0, 0); m[4 + i * 2].premultiply(m[3 + i * 2]); setTR(m[7 + i * 2], x * 0.11, -0.05, 0, -1.9, 0, 0); m[7 + i * 2].premultiply(m[0]); setTR(m[8 + i * 2], 0, -THIGH, 0, 2.0, 0, 0); m[8 + i * 2].premultiply(m[7 + i * 2]); }
      setTR(this.weapon, 0.1, 0.28, 0.24, 0.4, 1.3, 0); this.weapon.premultiply(m[1]); this.muzzle.set(0, 0.05, 0.6).applyMatrix4(this.weapon); return;
    }
    // hips swing toward travel; the torso keeps facing the aim
    setTR(m[0], 0, hipY, 0, run * 0.12 * back + cr * 0.1, this.hip, Math.sin(ph) * 0.05 * moving); m[0].premultiply(root);
    const down = s.down ?? 0;
    setTR(m[1], 0, 0.1, 0, 0.1 + run * 0.16 * back + cr * 0.3 + down * 0.5 - this.flinch * 0.35 + this.joltP * 1.2 - this.recoil * 0.06, -this.hip + (s.twist ?? -0.42) + this.jolt + Math.sin(ph) * 0.05 * moving, Math.sin(ph) * -0.04 * moving); m[1].premultiply(m[0]);
    setTR(m[2], 0, 0.55 + breathe, 0.01, -0.02 - run * 0.1 - cr * 0.2 + this.flinch * 0.4 + down * 0.5, -(s.twist ?? -0.42), 0); m[2].premultiply(m[1]);
    // legs
    for (const i of [0, 1]) {
      const x = i ? -1 : 1, p = ph + (i ? Math.PI : 0), st = lerp(0.42, 0.78, run) * moving, sw = Math.sin(p) * st, lift = Math.max(0, Math.cos(p)) * moving;
      const th = -sw - cr * 0.95 - lift * 0.25 * (0.4 + run), kn = lift * lerp(0.75, 1.5, run) + cr * 1.35 + 0.08 + (1 - moving) * 0.04;
      setTR(m[7 + i * 2], x * 0.115, -0.04, 0, th + (moving < 0.5 && cr < 0.3 ? (i ? 0.16 : -0.16) * (1 - moving) : 0), 0, x * 0.07 * (1 - moving * 0.7)); m[7 + i * 2].premultiply(m[0]);
      setTR(m[8 + i * 2], 0, -THIGH, 0, kn, 0, 0); m[8 + i * 2].premultiply(m[7 + i * 2]);
    }
    // weapon, parented to the aim frame rather than the torso so the barrel always points where you aim
    const h = s.hold ?? { type: 'rifle' }, rl = s.reload ?? -1; let wx = -0.13, wy = hipY + 0.42 - cr * 0.08, wz = 0.24, wrx = 0, wry = 0, wrz = 0;
    if (h.type === 'hip') { wy = hipY + 0.12; wz = 0.2; wx = -0.2; } else if (h.type === 'shoulder') { wy = hipY + 0.6; wz = 0.0; wx = -0.23; } else if (h.type === 'pistol') { wz = 0.5; wy = hipY + 0.5; wx = -0.02; }
    wz -= this.recoil * 0.13; wrx -= this.recoil * 0.07; wy += bob * 0.4 + breathe; wrz += Math.sin(ph) * 0.03 * moving;
    if (s.low) { wrx += 0.55 * s.low; wry += 0.5 * s.low; wy -= 0.1 * s.low; }
    let lh = null;
    if (rl >= 0) { const t = rl, up = Math.sin(clamp(t * 1.15) * 3.14); wrx -= 0.35 * up; wrz -= 0.55 * up; wy += 0.05 * up; const g = t < 0.35 ? t / 0.35 : t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4; lh = g; }
    setTR(this.weapon, wx, wy, wz, wrx, wry, wrz); this.weapon.premultiply(root);
    const R = v[1].set(0, -0.06, 0).applyMatrix4(this.weapon), L = v[2].set(0.02, h.fy ?? -0.02, h.fz ?? 0.36).applyMatrix4(this.weapon);
    if (lh !== null) { const pouch = v[3].set(0.2, hipY + 0.05, 0.18).applyMatrix4(root); const mag = v[4].set(0, -0.16, 0.14).applyMatrix4(this.weapon); L.copy(rl < 0.6 ? mag : L).lerp(rl < 0.6 ? pouch : L, rl < 0.6 ? lh : 0); }
    if (s.throwT >= 0) { const t = s.throwT; L.set(0.36, hipY + lerp(0.9, 0.7, t), lerp(-0.35, 0.7, clamp(t * 1.6))).applyMatrix4(root); }
    for (const i of [0, 1]) {
      const x = i ? -1 : 1, sh = v[5].set(x * SHX, SHY, 0).applyMatrix4(m[1]), T = i ? R : L; const pole = v[6].set(x * 0.7, -1, -0.35).transformDirection(root);
      const l1 = UARM * sc, l2 = LARM * sc, el = ik(sh, T, l1, l2, pole, v[7]); limb(m[3 + i * 2], sh, el, v[10].copy(pole).negate()); limb(m[4 + i * 2], el, T, v[10]); if (sc !== 1) { m[3 + i * 2].scale(v[0].set(sc, sc, sc)); m[4 + i * 2].scale(v[0]); }
    }
    this.muzzle.set(0, 0.04, h.len ?? 0.85).applyMatrix4(this.weapon); this._rise(dt);
  }
  // While floored the weapon stays in the right hand, wherever that hand has ended up.
  gripInHand() { setTR(tmp[3], 0, -LARM + 0.02, 0.04, 1.35, 0.4, 0); this.weapon.multiplyMatrices(this.m[B.LAR], tmp[3]); }
  // Getting up: remember where every bone lay and ease each one into the live pose.
  riseFrom(t) { this.from = this.m.map((x) => x.clone()); this.riseT = this.riseD = t; this.rag = null; this.rises = (this.rises ?? 0) + 1; }
  _rise(dt) { if (!(this.riseT > 0)) return; this.riseT -= dt; const u = 1 - Math.max(0, this.riseT / this.riseD), k = u * u * (3 - 2 * u); for (let i = 0; i < BONES; i++) { const a = this.from[i].elements, b = this.m[i].elements; for (let j = 0; j < 16; j++) b[j] = a[j] + (b[j] - a[j]) * k; } }
  write(arr, o) { for (let i = 0; i < BONES; i++) this.m[i].toArray(arr, o + i * 16); }

  // Ragdoll --------------------------------------------------------------
  startRag(ix, iy, iz, ground, spin = 0) {
    this.fell = [ix, iy, iz, ground, spin]; this.falls = (this.falls ?? 0) + 1; // what a room is told, so the body falls the same way on every screen
    const p = [], add = (mi, x, y, z) => { const w = new THREE.Vector3(x, y, z).applyMatrix4(this.m[mi]); p.push({ p: w, o: w.clone() }); };
    add(0, 0, 0, 0); add(1, 0, 0.5, 0); add(2, 0, 0.18, 0); add(3, 0, -UARM, 0); add(4, 0, -LARM, 0); add(5, 0, -UARM, 0); add(6, 0, -LARM, 0); add(7, 0, -THIGH, 0); add(8, 0, -SHIN + 0.05, 0); add(9, 0, -THIGH, 0); add(10, 0, -SHIN + 0.05, 0);
    add(1, SHX, SHY, 0); add(1, -SHX, SHY, 0); add(0, 0.115, 0, 0); add(0, -0.115, 0, 0);
    const con = [[0, 1], [1, 2], [11, 3], [3, 4], [12, 5], [5, 6], [13, 7], [7, 8], [14, 9], [9, 10], [1, 11], [1, 12], [11, 12], [0, 13], [0, 14], [13, 14], [11, 13], [12, 14], [11, 14], [12, 13], [2, 11], [2, 12], [2, 0]].map(([a, b]) => [a, b, p[a].p.distanceTo(p[b].p)]);
    const dt = 1 / 60; // the round lands high: chest and head go with it, the feet come out from under
    for (let i = 0; i < p.length; i++) { const h = clamp((p[i].p.y - ground) / 1.7), k = -0.55 + h * 2.15, u = 1.25 - h * 0.85; p[i].o.x -= (ix * k + rndS(0.8)) * dt; p[i].o.y -= (iy * u + rndS(0.6)) * dt; p[i].o.z -= (iz * k + rndS(0.8)) * dt; }
    if (spin) { const c = p[0].p; for (const a of p) { a.o.x -= (a.p.z - c.z) * spin * dt; a.o.z += (a.p.x - c.x) * spin * dt; } }
    this.rag = { p, con, t: 0, ground, still: 0, acc: 0 };
  }
  stepRag(dt, collide) {
    const r = this.rag; if (r.done) return; r.t += dt; r.acc += Math.min(dt, 0.05); const h = 1 / 60;
    while (r.acc >= h) {
      r.acc -= h; let mv = 0;
      for (const a of r.p) {
        let vx = (a.p.x - a.o.x) * 0.985, vy = (a.p.y - a.o.y) * 0.985, vz = (a.p.z - a.o.z) * 0.985; a.o.copy(a.p); a.p.x += vx; a.p.y += vy - 25 * h * h; a.p.z += vz; const g = r.ground + 0.09 * this.scale;
        if (a.p.y < g) { a.p.y = g; a.o.x = a.p.x - vx * 0.45; a.o.z = a.p.z - vz * 0.45; a.o.y = a.p.y + vy * 0.15; } mv += Math.abs(vx) + Math.abs(vz) + Math.abs(vy);
      }
      for (let it = 0; it < 5; it++) for (const [a, b, L] of r.con) { const A = r.p[a].p, C = r.p[b].p, dx = C.x - A.x, dy = C.y - A.y, dz = C.z - A.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, k = ((d - L) / d) * 0.5; A.x += dx * k; A.y += dy * k; A.z += dz * k; C.x -= dx * k; C.y -= dy * k; C.z -= dz * k; }
      if (collide) { const c = r.p[0]; const n = collide(c.p.x, c.p.z); if (n) for (const a of r.p) { a.p.x += n[0]; a.p.z += n[1]; } }
      if (mv < 0.03) r.still += h; else r.still = 0;
    }
    if (r.still > 0.25 || r.t > 3.2) r.done = true;
    const P = (i) => r.p[i].p, m = this.m, sc = this.scale;
    // torso basis from shoulders and spine
    X.subVectors(P(11), P(12)).normalize(); Y.subVectors(P(1), P(0)).normalize(); Zv.crossVectors(X, Y).normalize(); X.crossVectors(Y, Zv); tmp[2].makeBasis(X, Y, Zv);
    const fwd = v[11].copy(Zv);
    m[1].copy(tmp[2]).setPosition(v[0].copy(P(0)).addScaledVector(Y, 0.08 * sc));
    v[1].subVectors(P(13), P(14)).normalize(); X.copy(v[1]); Zv.crossVectors(X, Y).normalize(); X.crossVectors(Y, Zv); m[0].makeBasis(X, Y, Zv).setPosition(P(0));
    Y.subVectors(P(2), P(1)).normalize(); X.crossVectors(Y, fwd).normalize(); Zv.crossVectors(X, Y); m[2].makeBasis(X, Y, Zv).setPosition(P(1));
    limb(m[3], P(11), P(3), fwd); limb(m[4], P(3), P(4), fwd); limb(m[5], P(12), P(5), fwd); limb(m[6], P(5), P(6), fwd); limb(m[7], P(13), P(7), fwd); limb(m[8], P(7), P(8), fwd); limb(m[9], P(14), P(9), fwd); limb(m[10], P(9), P(10), fwd);
    if (sc !== 1) for (const x of m) x.scale(v[0].set(sc, sc, sc));
  }
}
