// Minimal RGBA8 PNG encoder/decoder for build tools (bun). Integrator-owned; shared by all art agents.
import { deflateSync, inflateSync } from 'node:zlib';
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf: Uint8Array): number { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length); const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8); dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length))); return out;
}
/** Encode non-premultiplied RGBA8 (w*h*4) to a PNG file buffer. */
export function encodePNG(w: number, h: number, rgba: Uint8Array | Uint8ClampedArray): Uint8Array {
  const raw = new Uint8Array((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1); }
  const ihdr = new Uint8Array(13); const dv = new DataView(ihdr.buffer); dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = 8; ihdr[9] = 6;
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', new Uint8Array(0))];
  const total = parts.reduce((n, p) => n + p.length, 0); const out = new Uint8Array(total); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
/** Nearest-neighbour upscale helper for preview sheets. */
export function upscale(w: number, h: number, rgba: Uint8Array | Uint8ClampedArray, s: number): { w: number; h: number; data: Uint8ClampedArray } {
  const out = new Uint8ClampedArray(w * s * h * s * 4);
  for (let y = 0; y < h * s; y++) for (let x = 0; x < w * s; x++) { const si = ((y / s | 0) * w + (x / s | 0)) * 4, di = (y * w * s + x) * 4; out[di] = rgba[si]; out[di + 1] = rgba[si + 1]; out[di + 2] = rgba[si + 2]; out[di + 3] = rgba[si + 3]; }
  return { w: w * s, h: h * s, data: out };
}
/** Lay frames out on a flat background for visual review; returns PNG bytes. */
export function contactSheet(frames: { w: number; h: number; data: Uint8Array | Uint8ClampedArray }[], opts: { cols?: number; scale?: number; bg?: number; pad?: number } = {}): Uint8Array {
  const cols = opts.cols ?? Math.ceil(Math.sqrt(frames.length)), s = opts.scale ?? 3, pad = opts.pad ?? 2, bg = opts.bg ?? 0x3a4a3a;
  const cw = Math.max(1, ...frames.map(f => f.w)) + pad, ch = Math.max(1, ...frames.map(f => f.h)) + pad;
  const rows = Math.ceil(frames.length / cols), W = cols * cw, H = rows * ch;
  const img = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { img[i * 4] = (bg >> 16) & 255; img[i * 4 + 1] = (bg >> 8) & 255; img[i * 4 + 2] = bg & 255; img[i * 4 + 3] = 255; }
  frames.forEach((f, i) => {
    const ox = (i % cols) * cw + (pad >> 1), oy = Math.floor(i / cols) * ch + (pad >> 1);
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const si = (y * f.w + x) * 4; if (f.data[si + 3] < 8) continue; const di = ((oy + y) * W + ox + x) * 4; img[di] = f.data[si]; img[di + 1] = f.data[si + 1]; img[di + 2] = f.data[si + 2]; img[di + 3] = 255; }
  });
  const up = upscale(W, H, img, s); return encodePNG(up.w, up.h, up.data);
}
