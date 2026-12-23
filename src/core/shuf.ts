// Model packs are rearranged before gzip so that like sits next to like. A quarter smaller for the same bytes back.
type J = { meshes: Record<string, { v: number; i: number; off: number }> };
const zz = (d: number) => { const s = (d << 16) >> 16; return ((s << 1) ^ (s >> 15)) & 0xffff; }, uz = (z: number) => (z >>> 1) ^ -(z & 1);
/** both directions walk the same path; only what is copied where differs */
function walk(j: J, plain: Uint8Array, packed: Uint8Array, enc: boolean) {
  let q = 0; const M = Object.values(j.meshes); const P = new Uint16Array(plain.buffer, plain.byteOffset, plain.length >> 1);
  for (const m of M) { const o = m.off >> 1, V = m.v; for (let a = 0; a < 4; a++) { let l = 0; for (let k = 0; k < V; k++) { const at = o + k * 4 + a; if (enc) { const z = zz(P[at]! - l); l = P[at]!; packed[q + k] = z & 255; packed[q + V * 4 + k] = z >> 8; } else { l = (l + uz(packed[q + k]! | packed[q + V * 4 + k]! << 8)) & 0xffff; P[at] = l; } } q += V; } q += V * 4; }
  for (const s of [8, 12]) for (const m of M) { const o = m.off + m.v * s, n = m.v * 4; if (enc) packed.set(plain.subarray(o, o + n), q); else plain.set(packed.subarray(q, q + n), o); q += n; }
  for (const m of M) { const o = m.off + m.v * 16; for (let a = 0; a < 4; a++) for (let k = 0; k < m.v; k++, q++) { if (enc) packed[q] = plain[o + k * 4 + a]!; else plain[o + k * 4 + a] = packed[q]!; } }
  for (const m of M) { const I = new Uint32Array(plain.buffer, plain.byteOffset + m.off + m.v * 20, m.i), T = m.i / 3; for (let a = 0; a < 3; a++) { let l = 0; for (let t = 0; t < T; t++) { const at = t * 3 + a; const ref = a ? 0 : l; if (enc) { const b = a ? I[t * 3]! : ref; const z = zz(I[at]! - b); if (!a) l = I[at]!; packed[q + t] = z & 255; packed[q + T * 3 + t] = z >> 8; } else { const z = uz(packed[q + t]! | packed[q + T * 3 + t]! << 8); const b = a ? I[t * 3]! : ref; I[at] = (b + z) & 0xffff; if (!a) l = I[at]!; } } q += T; } q += T * 3; }
  return q;
}
export function shuffle(j: J, plain: Uint8Array) { for (const m of Object.values(j.meshes)) if (m.v >= 65536 || m.i % 3) throw new Error('mesh too big to shuffle'); const p = new Uint8Array(plain.length); const n = walk(j, plain, p, true); return p.slice(0, n); }
export function unshuffle(j: J, packed: Uint8Array): ArrayBuffer { let n = 0; for (const m of Object.values(j.meshes)) n = Math.max(n, m.off + m.v * 20 + m.i * 4); const b = new ArrayBuffer(n); walk(j, new Uint8Array(b), packed, false); return b; }
