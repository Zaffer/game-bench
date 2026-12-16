import { deflateSync } from 'node:zlib';

export type RGBA = readonly [number, number, number, number];

export function hex(h: string, a = 255): RGBA {
  const s = h.startsWith('#') ? h.slice(1) : h;
  return [
    parseInt(s.slice(0, 2), 16),
    parseInt(s.slice(2, 4), 16),
    parseInt(s.slice(4, 6), 16),
    a,
  ];
}

// Cohesive 48-color "Autumnal Hearth & Ash" pixel-art palette
export const PAL = {
  clear: [0, 0, 0, 0] as RGBA,
  // Outlines & deep shadows (hue-shifted indigo/plum, never dead flat gray)
  ink: hex('#120e17'),
  inkWarm: hex('#1f151c'),
  inkCool: hex('#141826'),
  shadow: [16, 12, 24, 115] as RGBA,
  shadowLight: [16, 12, 24, 65] as RGBA,

  // Stone & Ruins
  stone0: hex('#2c2736'),
  stone1: hex('#433d4f'),
  stone2: hex('#615a6e'),
  stone3: hex('#877f91'),
  stone4: hex('#b5aebc'),
  stone5: hex('#dfd9e2'),

  // Wood & Earth
  earth0: hex('#261814'),
  earth1: hex('#42291f'),
  earth2: hex('#66402e'),
  earth3: hex('#8f5d40'),
  earth4: hex('#ba865c'),
  earth5: hex('#dfc097'),

  // Moss & Meadow Grass
  grass0: hex('#1a2b20'),
  grass1: hex('#2a4530'),
  grass2: hex('#426942'),
  grass3: hex('#668f52'),
  grass4: hex('#93ba6a'),
  grass5: hex('#c6de90'),

  // Autumn Birch & Amber
  autumn0: hex('#4a2016'),
  autumn1: hex('#85361d'),
  autumn2: hex('#bf5724'),
  autumn3: hex('#e6872e'),
  autumn4: hex('#f7be45'),
  autumn5: hex('#fff099'),

  // Water & Marsh
  water0: hex('#112133'),
  water1: hex('#1b3d59'),
  water2: hex('#2a6385'),
  water3: hex('#4f94b5'),
  water4: hex('#96d1e3'),

  // Mire (Corrupted Marsh)
  mire0: hex('#16211e'),
  mire1: hex('#23382e'),
  mire2: hex('#375943'),
  mire3: hex('#649154'),
  mire4: hex('#a7d962'),

  // Hearth Fire & Ember
  fire0: hex('#5e1612'),
  fire1: hex('#ab2917'),
  fire2: hex('#e85f1c'),
  fire3: hex('#ffa12b'),
  fire4: hex('#ffe27a'),
  fire5: hex('#fffbe0'),

  // Cinder Blight & Arcane Violet
  blight0: hex('#210e30'),
  blight1: hex('#481c66'),
  blight2: hex('#7d2fa6'),
  blight3: hex('#bf5ced'),
  blight4: hex('#edb0ff'),

  // Frost & Silver
  frost0: hex('#1d3247'),
  frost1: hex('#385f80'),
  frost2: hex('#6ca1c9'),
  frost3: hex('#b0dbf5'),
  frost4: hex('#edf9ff'),

  // Cloth / Hero / Accents
  crimson0: hex('#4f1522'),
  crimson1: hex('#8a2235'),
  crimson2: hex('#c4394b'),
  crimson3: hex('#eb6c75'),

  cobalt0: hex('#19284d'),
  cobalt1: hex('#2a4b87'),
  cobalt2: hex('#4577bf'),
  cobalt3: hex('#7db0eb'),

  gold0: hex('#593b14'),
  gold1: hex('#94661e'),
  gold2: hex('#cf982b'),
  gold3: hex('#f5ce5b'),

  skin0: hex('#784a3d'),
  skin1: hex('#b0755b'),
  skin2: hex('#d9a07e'),
  skin3: hex('#f5caa8'),

  cream: hex('#f7ead5'),
  rose: hex('#e88b7d'),
  black: hex('#0a080d'),
  white: hex('#ffffff'),
} as const;

const BAYER2 = [
  [0, 2],
  [3, 1],
];

export class PixelCanvas {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8Array;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Uint8Array(w * h * 4);
  }

  clone(): PixelCanvas {
    const c = new PixelCanvas(this.w, this.h);
    c.data.set(this.data);
    return c;
  }

  get(x: number, y: number): RGBA {
    x = x | 0;
    y = y | 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return PAL.clear;
    const i = (y * this.w + x) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }

  px(x: number, y: number, c: RGBA): void {
    x = x | 0;
    y = y | 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const a = c[3];
    if (a <= 0) return;
    const i = (y * this.w + x) * 4;
    if (a === 255 || this.data[i + 3] === 0) {
      this.data[i] = c[0];
      this.data[i + 1] = c[1];
      this.data[i + 2] = c[2];
      this.data[i + 3] = a;
      return;
    }
    const sa = a / 255;
    const da = this.data[i + 3] / 255;
    const outA = sa + da * (1 - sa);
    if (outA <= 0) return;
    this.data[i] = Math.round((c[0] * sa + this.data[i] * da * (1 - sa)) / outA);
    this.data[i + 1] = Math.round((c[1] * sa + this.data[i + 1] * da * (1 - sa)) / outA);
    this.data[i + 2] = Math.round((c[2] * sa + this.data[i + 2] * da * (1 - sa)) / outA);
    this.data[i + 3] = Math.round(outA * 255);
  }

  rect(x: number, y: number, w: number, h: number, c: RGBA): void {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) this.px(xx, yy, c);
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGBA): void {
    const x0 = Math.floor(cx - rx - 1);
    const x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1);
    const y1 = Math.ceil(cy + ry + 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.px(x, y, c);
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: RGBA): void {
    x0 |= 0;
    y0 |= 0;
    x1 |= 0;
    y1 |= 0;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    while (true) {
      this.px(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  // Exact 2:1 isometric diamond fill (width 32, height 16 at origin ox, oy)
  isoDiamond(
    ox: number,
    oy: number,
    w: number,
    h: number,
    colorFn: (x: number, y: number, u: number, v: number) => RGBA
  ): void {
    const hw = w / 2;
    const hh = h / 2;
    for (let y = 0; y < h; y++) {
      const dy = Math.abs(y + 0.5 - hh) / hh;
      const span = Math.round((1 - dy) * hw);
      const xStart = Math.floor(hw - span);
      const xEnd = Math.ceil(hw + span);
      for (let x = xStart; x < xEnd; x++) {
        const u = x / w;
        const v = y / h;
        this.px(ox + x, oy + y, colorFn(x, y, u, v));
      }
    }
  }

  // Extruded isometric tile skirt (south-west and south-east cliff faces)
  isoSkirt(
    ox: number,
    oy: number,
    w: number,
    h: number,
    depth: number,
    leftFn: (x: number, y: number, d: number) => RGBA,
    rightFn: (x: number, y: number, d: number) => RGBA
  ): void {
    const hw = w / 2;
    const hh = h / 2;
    for (let x = 0; x < w; x++) {
      const dx = Math.abs(x + 0.5 - hw) / hw;
      const bottomY = Math.floor(hh + (1 - dx) * hh);
      for (let d = 0; d < depth; d++) {
        const py = oy + bottomY + d;
        const c = x < hw ? leftFn(x, d, d / Math.max(1, depth - 1)) : rightFn(x, d, d / Math.max(1, depth - 1));
        this.px(ox + x, py, c);
      }
    }
  }

  ditherMix(x: number, y: number, c1: RGBA, c2: RGBA, ratio: number): RGBA {
    const threshold = (BAYER2[y & 1][x & 1] + 0.5) / 4;
    return ratio > threshold ? c2 : c1;
  }

  // Add crisp dark-tinted 1px pixel-art outline around opaque pixels
  outline(color: RGBA = PAL.ink, onlyCardinals = true): void {
    const src = new Uint8Array(this.data);
    const dirs = onlyCardinals
      ? [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]
      : [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const i = (y * this.w + x) * 4;
        if (src[i + 3] > 200) continue;
        let touches = false;
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h) continue;
          if (src[(ny * this.w + nx) * 4 + 3] > 200) {
            touches = true;
            break;
          }
        }
        if (touches) this.px(x, y, color);
      }
    }
  }

  flipX(): PixelCanvas {
    const out = new PixelCanvas(this.w, this.h);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const si = (y * this.w + x) * 4;
        const di = (y * this.w + (this.w - 1 - x)) * 4;
        out.data[di] = this.data[si];
        out.data[di + 1] = this.data[si + 1];
        out.data[di + 2] = this.data[si + 2];
        out.data[di + 3] = this.data[si + 3];
      }
    }
    return out;
  }

  blit(src: PixelCanvas, dx: number, dy: number): void {
    for (let y = 0; y < src.h; y++) {
      for (let x = 0; x < src.w; x++) {
        const i = (y * src.w + x) * 4;
        const a = src.data[i + 3];
        if (a > 0) {
          this.px(dx + x, dy + y, [src.data[i], src.data[i + 1], src.data[i + 2], a]);
        }
      }
    }
  }

  scaleNearest(factor: number): PixelCanvas {
    const out = new PixelCanvas(this.w * factor, this.h * factor);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const i = (y * this.w + x) * 4;
        const c: RGBA = [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
        if (c[3] > 0) out.rect(x * factor, y * factor, factor, factor, c);
      }
    }
    return out;
  }
}

// Deterministic hash for natural pixel texture noise
export function hash2(x: number, y: number, seed = 1337): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

// Pure-TS PNG encoder (CRC32 + zlib deflate)
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + payload.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, payload.length, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(payload, 8);
  const crc = crc32(out.subarray(4, 8 + payload.length));
  dv.setUint32(8 + payload.length, crc, false);
  return out;
}

export function encodePNG(canvas: PixelCanvas): Uint8Array {
  const { w, h, data } = canvas;
  const raw = new Uint8Array(h * (1 + w * 4));
  for (let y = 0; y < h; y++) {
    const rowStart = y * (1 + w * 4);
    raw[rowStart] = 0; // filter None
    raw.set(data.subarray(y * w * 4, (y + 1) * w * 4), rowStart + 1);
  }
  const compressed = deflateSync(raw, { level: 9 });

  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w, false);
  dv.setUint32(4, h, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const c1 = pngChunk('IHDR', ihdr);
  const c2 = pngChunk('IDAT', compressed);
  const c3 = pngChunk('IEND', new Uint8Array(0));
  const out = new Uint8Array(sig.length + c1.length + c2.length + c3.length);
  let off = 0;
  for (const part of [sig, c1, c2, c3]) {
    out.set(part, off);
    off += part.length;
  }
  return out;
}
