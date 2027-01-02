// Small binary coder for the game channel. It follows MessagePack, with one addition: a number that is whole in hundredths
// takes three bytes, because most of what crosses the wire is a position in metres.
const TE = new TextEncoder(), TD = new TextDecoder();
let buf = new Uint8Array(65536), dv = new DataView(buf.buffer), n = 0;
const room = (k) => { if (n + k <= buf.length) return; const b = new Uint8Array(Math.max(buf.length * 2, n + k)); b.set(buf); buf = b; dv = new DataView(b.buffer); };

function put(v) {
  room(10);
  if (v === null || v === undefined) buf[n++] = 0xc0;
  else if (v === true) buf[n++] = 0xc3;
  else if (v === false) buf[n++] = 0xc2;
  else if (typeof v === 'number') {
    if (Number.isInteger(v)) {
      if (v >= 0 && v < 128) buf[n++] = v; else if (v < 0 && v >= -32) buf[n++] = v & 255;
      else if (v >= -128 && v < 128) { buf[n++] = 0xd0; dv.setInt8(n++, v); } else if (v >= -32768 && v < 32768) { buf[n++] = 0xd1; dv.setInt16(n, v); n += 2; } else if (v >= -2147483648 && v < 2147483648) { buf[n++] = 0xd2; dv.setInt32(n, v); n += 4; } else { buf[n++] = 0xcb; dv.setFloat64(n, v); n += 8; }
    } else { const c = v * 100, r = Math.round(c); if (Math.abs(c - r) < 1e-6 && r >= -32768 && r < 32768) { buf[n++] = 0xc1; dv.setInt16(n, r); n += 2; } else { buf[n++] = 0xca; dv.setFloat32(n, Number.isNaN(v) ? 0 : v); n += 4; } }
  } else if (typeof v === 'string') {
    const b = TE.encode(v), L = b.length; if (L < 32) buf[n++] = 0xa0 | L; else { buf[n++] = 0xda; dv.setUint16(n, L); n += 2; } room(L); buf.set(b, n); n += L;
  } else if (Array.isArray(v)) { if (v.length < 16) buf[n++] = 0x90 | v.length; else { buf[n++] = 0xdc; dv.setUint16(n, v.length); n += 2; } for (const x of v) put(x); } else {
    const K = Object.keys(v).filter((k) => v[k] !== undefined && typeof v[k] !== 'function'); if (K.length < 16) buf[n++] = 0x80 | K.length; else { buf[n++] = 0xde; dv.setUint16(n, K.length); n += 2; } for (const k of K) { put(k); put(v[k]); }
  }
}
export function pack(v) { n = 0; put(v); return buf.slice(0, n); }

export function unpack(u) {
  const d = new DataView(u.buffer, u.byteOffset, u.byteLength); let i = 0;
  const str = (L) => { const s = TD.decode(u.subarray(i, i + L)); i += L; return s; }, arr = (L) => { const a = new Array(L); for (let k = 0; k < L; k++) a[k] = get(); return a; }, map = (L) => { const o = {}; for (let k = 0; k < L; k++) { const q = get(); if (q === '__proto__') get(); else o[q] = get(); } return o; };
  const get = () => {
    const t = u[i++]; if (t === undefined) throw new RangeError('short packet'); if (t < 0x80) return t; if (t >= 0xe0) return t - 256; if (t >= 0xa0 && t < 0xc0) return str(t & 31); if (t >= 0x90 && t < 0xa0) return arr(t & 15); if (t < 0x90) return map(t & 15);
    switch (t) { case 0xc0: return null; case 0xc1: i += 2; return d.getInt16(i - 2) / 100; case 0xc2: return false; case 0xc3: return true; case 0xca: i += 4; return d.getFloat32(i - 4); case 0xcb: i += 8; return d.getFloat64(i - 8); case 0xd0: return d.getInt8(i++); case 0xd1: i += 2; return d.getInt16(i - 2); case 0xd2: i += 4; return d.getInt32(i - 4); case 0xda: i += 2; return str(d.getUint16(i - 2)); case 0xdc: i += 2; return arr(d.getUint16(i - 2)); case 0xde: i += 2; return map(d.getUint16(i - 2)); default: throw new RangeError('bad packet'); }
  };
  return get();
}

// Rows of whole numbers that change a little at a time. Only the columns that moved are sent: [id, mask, ...values].
export class Deltas {
  constructor() { this.last = new Map(); this.seen = new Set(); this.out = []; }
  begin() { this.seen.clear(); this.out = []; }
  add(id, row) { this.seen.add(id); const o = this.last.get(id), e = [id, 0]; let m = 0; for (let i = 0; i < row.length; i++) if (!o || o[i] !== row[i]) { m |= 1 << i; e.push(row[i]); } if (!m) return; e[1] = m; this.last.set(id, row); this.out.push(e); }
  end() { const gone = []; for (const id of this.last.keys()) if (!this.seen.has(id)) { gone.push(id); this.last.delete(id); } return [this.out, gone]; }
}
// The other end of Deltas, and the smoothing: keeps the last few rows of everything and reads them back at any moment in between.
export class Tracks {
  constructor(step) { this.m = new Map(); this.step = step; }
  put(t, [rows, gone]) {
    for (const e of rows) { const [id, mask] = e; let q = this.m.get(id); const row = q ? q.s[q.s.length - 1].r.slice() : []; let k = 2; for (let i = 0; i < 31; i++) if (mask & (1 << i)) row[i] = e[k++]; if (!q || q.gone) this.m.set(id, (q = { s: [] })); const L = q.s, p = L[L.length - 1]; if (p && t - p.t > this.step * 1.8) L.push({ t: t - this.step, r: p.r }); /* it stood still until now */ L.push({ t, r: row }); while (L.length > 2 && L[1].t < t - 1) L.shift(); }
    for (const id of gone) { const q = this.m.get(id); if (q) q.gone = t; }
  }
  drop(t) { for (const [id, q] of this.m) if (q.gone && q.gone <= t) this.m.delete(id); }
  // kinds: one letter per column. l slides, a turns the short way round, s jumps.
  at(id, t, kinds, out) {
    const q = this.m.get(id); if (!q) return null; const L = q.s; if (L[0].t > t) return null; let i = L.length - 1; while (i > 0 && L[i].t > t) i--; const A = L[i].r, B = L[i + 1]?.r; if (!B) { for (let k = 0; k < A.length; k++) out[k] = A[k]; return out; }
    const u = (t - L[i].t) / (L[i + 1].t - L[i].t); for (let k = 0; k < A.length; k++) { const c = kinds[k]; if (c === 'l') out[k] = A[k] + (B[k] - A[k]) * u; else if (c === 'a') { let d = B[k] - A[k]; d -= Math.round(d / 6283) * 6283; out[k] = A[k] + d * u; } else out[k] = A[k]; } return out;
  }
}
