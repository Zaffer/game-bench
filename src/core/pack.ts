import * as THREE from 'three';
import { unshuffle } from './shuf';
import type { MeshInfo } from '../gfx/batch';
/** packs ship gzipped; a server may or may not have undone that already */
async function inflate(b: ArrayBuffer): Promise<ArrayBuffer> { const h = new Uint8Array(b, 0, 2); if (h[0] !== 0x1f || h[1] !== 0x8b) return b; return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
export async function loadPack(base: string, name: string, out: Map<string, MeshInfo>, prog?: (n: number) => void): Promise<any> {
  const [j, z] = await Promise.all([fetch(`${base}${name}.json`).then(r => r.json()), fetch(`${base}${name}.bin`).then(r => r.arrayBuffer()).then(inflate)]); const b = j.sh ? unshuffle(j, new Uint8Array(z)) : z; prog?.(b.byteLength);
  for (const [k, m] of Object.entries<any>(j.meshes)) {
    const V = m.v; let o = m.off; const q = new Int16Array(b, o, V * 4); o += V * 8; const pos = new Float32Array(V * 3); for (let i = 0; i < V; i++) for (let a = 0; a < 3; a++) pos[i * 3 + a] = m.center[a] + q[i * 4 + a]! / 32767 * m.half[a];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const nn = new Int8Array(b, o, V * 4); o += V * 4; g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nn, 4), 3, 0, true));
    g.setAttribute('c0', new THREE.BufferAttribute(new Uint8Array(b, o, V * 4), 4, true)); o += V * 4; g.setAttribute('c1', new THREE.BufferAttribute(new Uint8Array(b, o, V * 4), 4, true)); o += V * 4;
    const ix = new Uint32Array(b, o, m.i); g.setIndex(new THREE.BufferAttribute(V < 65536 ? new Uint16Array(ix) : ix, 1));
    out.set(k, { name: k, geo: g, anchors: m.anchors ?? {}, radius: m.radius, half: m.half, center: m.center });
  }
  return j;
}
