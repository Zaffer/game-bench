// Scratch authoring helper: paints shapes into a char grid and prints it as an ASCII map.
export function hash2(x: number, y: number, salt = 0): number {
  let h = (Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(salt | 0, 0x9e3779b1)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; h ^= h >>> 15;
  return h >>> 0;
}
export class Canvas {
  g: string[][];
  constructor(public w: number, public h: number, fill = '#') { this.g = Array.from({ length: h }, () => Array(w).fill(fill)); }
  get(x: number, y: number): string { return x < 0 || y < 0 || x >= this.w || y >= this.h ? '#' : this.g[y][x]; }
  put(x: number, y: number, ch: string, only?: string): this { if (x >= 0 && y >= 0 && x < this.w && y < this.h && (!only || only.includes(this.g[y][x]))) this.g[y][x] = ch; return this; }
  puts(ch: string, pts: [number, number][]): this { for (const [x, y] of pts) this.put(x, y, ch); return this; }
  rect(x0: number, y0: number, x1: number, y1: number, ch: string, only?: string): this { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.put(x, y, ch, only); return this; }
  /** cells whose centre lies within r of world point (cx,cy) */
  disc(cx: number, cy: number, r: number, ch: string, only?: string): this { return this.ellipse(cx, cy, r, r, ch, 0, 0, only); }
  ring(cx: number, cy: number, r0: number, r1: number, ch: string, only?: string): this {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d > r0 && d <= r1) this.put(x, y, ch, only); }
    return this;
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, ch: string, rough = 0, salt = 0, only?: string): this {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      let d = Math.hypot(dx, dy);
      if (rough) { const a = Math.atan2(dy, dx); d += rough * (Math.sin(a * 3 + salt) * 0.5 + Math.sin(a * 7 + salt * 2.3) * 0.3 + (hash2(x, y, salt) / 4294967296 - 0.5) * 0.5); }
      if (d <= 1) this.put(x, y, ch, only);
    }
    return this;
  }
  /** carve a tunnel of given width along a polyline */
  tunnel(pts: [number, number][], width: number, ch: string, only?: string): this {
    for (let k = 0; k + 1 < pts.length; k++) {
      const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3) + 1;
      for (let i = 0; i <= n; i++) this.disc(x0 + ((x1 - x0) * i) / n + 0.5, y0 + ((y1 - y0) * i) / n + 0.5, width / 2, ch, only);
    }
    return this;
  }
  /** scatter ch on cells currently holding `on`, stable */
  scatter(x0: number, y0: number, x1: number, y1: number, on: string, ch: string, p: number, salt: number): this {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (this.get(x, y) === on && hash2(x, y, salt) / 4294967296 < p) this.put(x, y, ch);
    return this;
  }
  rows(): string[] { return this.g.map(r => r.join('')); }
}
/** replace the MAP block (between `// MAP-BEGIN` and `// MAP-END`) of a dungeon source file */
export async function inject(file: string, rows: string[]): Promise<void> {
  const src = await Bun.file(file).text();
  const a = src.indexOf('// MAP-BEGIN'), b = src.indexOf('// MAP-END');
  if (a < 0 || b < 0) throw new Error('no MAP markers in ' + file);
  for (const r of rows) if (r.includes('`') || r.includes('\\') || r.includes("'")) throw new Error('bad char in map row: ' + r);
  const ruler = '  // ' + Array.from({ length: rows[0].length }, (_, i) => (i % 10 === 0 ? String(((i / 10) | 0) % 10) : i % 5 === 0 ? '+' : '.')).join('');
  const body = rows.map((r, i) => `    '${r}', // ${i}`).join('\n');
  await Bun.write(file, src.slice(0, a) + '// MAP-BEGIN (x across, y down; ruler marks every 5th/10th column)\n' + ruler + '\n' + body + '\n  ' + src.slice(b));
}
