// BAD PENNY — instanced sprite batch (one draw call for all particles / bolts / cables / rings).
// Immediate mode: begin(), add()…, end() every frame. One interleaved instanced buffer upload per frame.
import * as THREE from 'three/webgpu';
import { instancedDynamicBufferAttribute, positionGeometry, uv, vec3, float, cos, sin, length, abs, pow, saturate, smoothstep, select, max, min, varying } from 'three/tsl';

export const SHAPE = { DOT: 0, LINE: 1, RING: 2, BOLT: 3, CHUNK: 4, FLARE: 5, SMOKE: 6 };
const STRIDE = 12;

export class SpriteBatch {
  constructor(capacity, { additive = true, renderOrder = 10 } = {}) {
    this.cap = capacity; this.n = 0;
    this.data = new Float32Array(capacity * STRIDE);
    const buf = (this.buf = new THREE.InstancedInterleavedBuffer(this.data, STRIDE));
    buf.setUsage(THREE.DynamicDrawUsage);
    const plane = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = plane.index; geo.setAttribute('position', plane.getAttribute('position')); geo.setAttribute('uv', plane.getAttribute('uv')); geo.setAttribute('normal', plane.getAttribute('normal'));
    geo.instanceCount = 0;
    this.geo = geo;
    const A = instancedDynamicBufferAttribute(buf, 'vec4', STRIDE, 0);
    const B = instancedDynamicBufferAttribute(buf, 'vec4', STRIDE, 4);
    const C = instancedDynamicBufferAttribute(buf, 'vec4', STRIDE, 8);
    const mat = new THREE.MeshBasicNodeMaterial();
    const lx = positionGeometry.x.mul(A.w).mul(C.y), ly = positionGeometry.y.mul(A.w);
    const c = cos(C.x), s = sin(C.x);
    mat.positionNode = vec3(A.x.add(lx.mul(c)).sub(ly.mul(s)), A.y.add(lx.mul(s)).add(ly.mul(c)), A.z);
    const vCol = varying(B), vShape = varying(C.z), vExtra = varying(C.w);
    const q = uv().sub(0.5).mul(2.0);
    const r = length(q);
    const soft = pow(saturate(float(1).sub(r)), 2.0);
    const aDot = soft.add(pow(saturate(float(1).sub(r)), 8.0).mul(1.2));
    const ay = saturate(float(1).sub(abs(q.y)));
    const aLine = pow(ay, 2.0).add(pow(ay, 10.0)).mul(smoothstep(1.0, 0.82, abs(q.x)));
    const aRing = smoothstep(vExtra, 0.0, abs(r.sub(float(1).sub(vExtra)))).mul(smoothstep(1.0, 0.97, r));
    const aBolt = pow(ay, 2.2).add(pow(ay, 9.0).mul(1.5)).mul(smoothstep(-1.0, 0.55, q.x)).mul(smoothstep(1.0, 0.75, q.x));
    const aChunk = smoothstep(0.85, 0.7, max(abs(q.x), abs(q.y)));
    const ax = saturate(float(1).sub(abs(q.x)));
    const aFlare = max(pow(ax, 14.0).mul(ay), pow(ay, 14.0).mul(ax)).mul(1.4).add(soft.mul(0.8));
    const aSmoke = smoothstep(1.0, 0.25, r);
    const a = select(vShape.lessThan(0.5), aDot, select(vShape.lessThan(1.5), aLine, select(vShape.lessThan(2.5), aRing, select(vShape.lessThan(3.5), aBolt, select(vShape.lessThan(4.5), aChunk, select(vShape.lessThan(5.5), aFlare, aSmoke))))));
    mat.colorNode = vCol.rgb;
    mat.opacityNode = min(a.mul(vCol.a), 1.0);
    mat.transparent = true; mat.depthWrite = false; mat.depthTest = false;
    mat.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    mat.toneMapped = true; mat.fog = false; mat.lights = false;
    const mesh = (this.mesh = new THREE.Mesh(geo, mat));
    mesh.frustumCulled = false; mesh.renderOrder = renderOrder; mesh.matrixAutoUpdate = false;
  }
  begin() { this.n = 0; }
  add(x, y, z, size, r, g, b, a, rot = 0, aspect = 1, shape = 0, extra = 0) {
    if (this.n >= this.cap) return;
    const d = this.data, i = this.n++ * STRIDE;
    d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = size;
    d[i + 4] = r; d[i + 5] = g; d[i + 6] = b; d[i + 7] = a;
    d[i + 8] = rot; d[i + 9] = aspect; d[i + 10] = shape; d[i + 11] = extra;
  }
  /** Line segment as one stretched sprite. */
  line(x1, y1, x2, y2, z, width, r, g, b, a) {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    if (len < 1e-4) return;
    this.add((x1 + x2) * 0.5, (y1 + y2) * 0.5, z, width, r, g, b, a, Math.atan2(dy, dx), (len / width) * 1.06, SHAPE.LINE, 0);
  }
  end() {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n > 0) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * STRIDE); this.buf.needsUpdate = true; }
  }
}
