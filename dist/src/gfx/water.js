import * as THREE from 'three/webgpu';
import { positionWorld, texture, vec2, vec3, vec4, float, mix, smoothstep, normalize, transformNormalToView, uniform, time, sin } from 'three/tsl';
import { noiseTex, U } from './materials.js';
// Flat sea/river sheet with scrolling ripples and a foam line that breathes against the shore (fixed z edge).
export function waterMesh(scene, w, d, x, z, y, deep = '#2f5b66', foam = '#e8e4d8', shoreZ) {
  const g = new THREE.PlaneGeometry(w, d, 1, 1); g.rotateX(-Math.PI / 2); const m = new THREE.MeshStandardNodeMaterial(); const p = positionWorld.xz, t = U.time;
  const a = texture(noiseTex, p.mul(0.07).add(vec2(t.mul(0.012), t.mul(0.018)))), b = texture(noiseTex, p.mul(0.19).sub(vec2(t.mul(0.02), t.mul(0.011)))), h = a.r.add(b.r).mul(0.5);
  const shore = shoreZ === undefined || shoreZ > z - d / 2 - 1; const sz = shoreZ ?? z - d / 2, dist = positionWorld.z.sub(sz), wave = sin(t.mul(0.8).add(a.g.mul(2))).mul(1.1), f = smoothstep(4.2, 1.2, dist.sub(wave).add(b.r.mul(3))).mul(smoothstep(0.4, 0.62, b.g.mul(0.6).add(a.r.mul(0.5)))); const fl = texture(noiseTex, vec2(p.x.mul(0.035).sub(t.mul(0.05)), p.y.mul(0.16))), crest = texture(noiseTex, vec2(p.x.mul(0.03).add(b.r.mul(0.05)), p.y.mul(0.11).sub(t.mul(0.03)))).a, f2 = shore ? smoothstep(0.16, 0.02, crest).mul(smoothstep(0.5, 0.7, a.r)).mul(0.5) : smoothstep(0.62, 0.8, fl.b.mul(0.6).add(b.g.mul(0.4))).mul(0.22);
  m.colorNode = vec4(mix(uniform(new THREE.Color(deep)).mul(mix(0.45, 1.5, shore ? h.mul(0.6).add(crest.mul(0.4)) : h.mul(0.5).add(fl.r.mul(0.5)))), uniform(new THREE.Color(foam)), f.add(f2).min(1)), 1); m.roughnessNode = mix(float(0.16), float(0.8), f.max(f2)); m.metalnessNode = float(0.05); m.normalNode = normalize(transformNormalToView(normalize(vec3(a.r.sub(0.5).add(b.g.sub(0.5).mul(0.9)), 1.1, b.r.sub(0.5).add(a.g.sub(0.5).mul(0.4))))));
  m.opacityNode = shore ? smoothstep(0.2, 6, dist).mul(0.6).add(0.36).add(f.mul(0.4)).min(1).mul(smoothstep(0.0, 2.6, dist.sub(wave.mul(0.7)).add(b.g.sub(0.5).mul(2.4)))) : float(0.9); m.transparent = true;
  const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.receiveShadow = true; mesh.renderOrder = 2; scene.add(mesh); return mesh;
}
