// Rain, snow, blown sand and drifting ash in a box that wraps around the camera; all motion is in the vertex stage.
import * as THREE from 'three/webgpu';
import { attribute, uniform, vec2, vec3, vec4, float, fract, sin, cos, mix, smoothstep, varying, cameraViewMatrix, cameraProjectionMatrix, normalize, cross, cameraPosition, length, abs, Fn, exp } from 'three/tsl';
import { U } from './materials.js';

const KIND = {
  rain: { n: 9000, box: [44, 16, 36], vel: [2.5, -26, 1.2], size: 0.011, len: 0.75, color: '#a8c4dc', em: 0.36, sway: 0 },
  snow: { n: 4200, box: [44, 16, 36], vel: [2.4, -2.6, 0.8], size: 0.045, len: 0, color: '#ffffff', em: 0.8, sway: 0.7 },
  blizzard: { n: 11000, box: [44, 14, 36], vel: [13, -4, 3.5], size: 0.04, len: 0.18, color: '#ffffff', em: 0.75, sway: 0.6 },
  sand: { n: 6000, box: [46, 9, 38], vel: [15, -0.6, 4], size: 0.02, len: 0.32, color: '#f0cf98', em: 0.3, sway: 0.5 },
  motes: { n: 1100, box: [44, 11, 36], vel: [0.5, 0.1, 0.25], size: 0.032, len: 0, color: '#ffe6b0', em: 0.7, sway: 1.1 },
  ash: { n: 1800, box: [44, 14, 36], vel: [1.4, -0.7, 0.6], size: 0.035, len: 0, color: '#ff9a55', em: 1.0, sway: 1.3 },
};
export class Weather {
  constructor(scene, kind, q) {
    const K = KIND[kind]; if (!K) return; const n = Math.floor(K.n * (q >= 2 ? 1 : q === 1 ? 0.6 : 0.3)); this.t = uniform(0); this.c = uniform(new THREE.Vector3()); this.k = uniform(1);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    const m = new THREE.MeshBasicNodeMaterial(); m.transparent = true; m.depthWrite = false; m.fog = false; m.side = THREE.DoubleSide; m.blending = THREE.AdditiveBlending; const sd = attribute('seed', 'vec4'), q2 = attribute('position', 'vec3').xy, box = vec3(...K.box).mul(vec3(this.k, 1, this.k)), vel = vec3(...K.vel).mul(mix(0.75, 1.25, sd.w));
    const base = fract(sd.xyz.add(vel.mul(this.t).sub(this.c).div(box))).sub(0.5).mul(box).add(this.c); const sw = vec3(sin(this.t.mul(1.3).add(sd.w.mul(40))), sin(this.t.mul(0.9).add(sd.x.mul(30))).mul(0.3), cos(this.t.mul(1.1).add(sd.y.mul(40)))).mul(K.sway * 0.5); const p = base.add(sw).add(vec3(0, K.box[1] * 0.42, 0));
    const vq = varying(q2); m.vertexNode = Fn(() => { const d = normalize(vel), side = normalize(cross(d, cameraPosition.sub(p))), up = K.len ? d.mul(K.len) : normalize(cross(side, cameraPosition.sub(p))).mul(K.size); return cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(p.add(side.mul(q2.x).mul(K.size).mul(mix(0.6, 1.4, sd.x))).add(up.mul(q2.y).mul(K.len ? 0.5 : 1)), 1)); })();
    const a = K.len ? smoothstep(1, 0, abs(vq.x)).mul(smoothstep(1, 0.2, abs(vq.y))) : smoothstep(1, 0.1, length(vq)); const fd = U.focus.sub(cameraPosition), tt = p.sub(cameraPosition).dot(fd).div(fd.dot(fd)).clamp(0, 1.05), lane = varying(smoothstep(0.9, 4.2, length(p.sub(cameraPosition.add(fd.mul(tt)))))); m.colorNode = vec4(uniform(new THREE.Color(K.color)).mul(K.em), 1); m.opacityNode = a.mul(mix(0.12, 1, lane)).mul(K.len ? 0.4 : 0.6);
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 30; scene.add(this.mesh);
  }
  update(dt, cam) { if (!this.mesh) return; this.t.value += dt; this.c.value.set(cam.x, cam.y ?? 0, cam.z); this.k.value = Math.max(1, cam.k ?? 1); } // the box is as wide as the picture: cam.k is how much further back the camera stands
  dispose() { this.mesh?.removeFromParent(); }
}
