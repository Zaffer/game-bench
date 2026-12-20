// =====================================================================================
// GLOAMWICK atlas baker CLI.
//
//   bun run tools/bake/main.ts [--out dist/assets] [--sheet <source>[,<source>]] [--dir N] [--force] [--quiet]
//
// * Imports SOURCES from art/index.ts, renders every source's frames (cached per source in .cache/bake/, keyed by a
//   hash of the source file + everything it imports + the baker code, so unchanged sources are instant).
// * Trims every frame (opt out per frame with `meta.noTrim = true`, e.g. fixed-size UI icons), de-duplicates identical
//   images, packs them with 1 px padding into ONE atlas <= 4096x4096 and FAILS LOUDLY if they do not fit.
// * Writes <out>/atlas.png + <out>/atlas.json (AtlasData; every source's anims() merged; Frame.meta -> AtlasData.meta).
// * `--sheet name` also writes review sheets (3x) to tests/out/sheets/:
//       <name>.png                 every frame of the source (skipped above 700 frames)
//       <name>.<set>.png           one per anim set: rows = anims (direction --dir, default 1 = facing the camera), cols = frames
//       <name>.<set>.dirs.png      rows = anims, cols = the 8 directions (frame = hitFrame or 0)
//   Cells are aligned on the anchor so animation reads frame to frame.
// Also importable: `import { bake } from './main'`.
// =====================================================================================
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { AnimMeta, AtlasData } from '../../src/core/types';
import type { BakeSource, Frame } from './api';
import { contactSheet, encodePNG } from './png';
import { trimFrame } from './render';

const ROOT = resolve(import.meta.dir, '../..');
const CACHE_DIR = join(ROOT, '.cache/bake');
const MAX_SIZE = 4096;
const PAD = 1;
const SIZES: [number, number][] = [[256, 256], [512, 256], [512, 512], [1024, 512], [1024, 1024], [2048, 1024], [2048, 2048], [4096, 2048], [4096, 4096]];

export interface BakeOptions { out?: string; sheets?: string[]; force?: boolean; quiet?: boolean; sheetDir?: number }
export interface BakeResult { atlas: AtlasData; frames: number; unique: number; ms: number; fill: number; perSource: Record<string, { frames: number; ms: number; cached: boolean }> }

// ---------- cache ----------
const IMPORT_RE = /(?:import|export)\s+(?:[^'"]*?\sfrom\s*)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;
function resolveModule(from: string, spec: string): string | null {
  const base = resolve(dirname(from), spec);
  for (const c of [base, base + '.ts', base + '.tsx', base + '.js', join(base, 'index.ts')]) if (existsSync(c) && statSync(c).isFile()) return c;
  return null;
}
/** Text of a module plus everything it (transitively, relatively) imports, in a stable order. */
function closureHash(entry: string): string {
  const seen = new Set<string>(), queue = [entry];
  while (queue.length) {
    const f = queue.pop()!; if (seen.has(f)) continue; seen.add(f);
    if (!/\.(ts|tsx|js)$/.test(f)) continue;
    const text = readFileSync(f, 'utf8'); let m: RegExpExecArray | null; IMPORT_RE.lastIndex = 0;
    while ((m = IMPORT_RE.exec(text))) { const spec = m[1] ?? m[2]; if (spec && spec.startsWith('.')) { const r = resolveModule(f, spec); if (r) queue.push(r); } }
  }
  // always fold in the baker itself: a change to the renderer/rig must invalidate everything
  for (const f of readdirSync(import.meta.dir)) if (f.endsWith('.ts') && f !== 'main.ts') seen.add(join(import.meta.dir, f));
  const h = createHash('sha1');
  for (const f of [...seen].sort()) { h.update(f.slice(ROOT.length)); h.update('\0'); h.update(readFileSync(f)); h.update('\0'); }
  return h.digest('hex');
}
function sourceFile(name: string): string | null {
  for (const c of [`art/${name}.ts`, `art/${name}/index.ts`]) { const p = join(ROOT, c); if (existsSync(p)) return p; }
  return null;
}
interface CacheHeader { key: string; frames: { name: string; w: number; h: number; ax: number; ay: number; meta?: Record<string, unknown>; off: number }[] }
function loadCache(name: string, key: string): Frame[] | null {
  const hp = join(CACHE_DIR, name + '.json'), bp = join(CACHE_DIR, name + '.bin');
  if (!existsSync(hp) || !existsSync(bp)) return null;
  try {
    const head = JSON.parse(readFileSync(hp, 'utf8')) as CacheHeader; if (head.key !== key) return null;
    const bin = readFileSync(bp);
    return head.frames.map(f => ({ name: f.name, w: f.w, h: f.h, ax: f.ax, ay: f.ay, meta: f.meta, data: new Uint8ClampedArray(bin.buffer, bin.byteOffset + f.off, f.w * f.h * 4) }));
  } catch { return null; }
}
function saveCache(name: string, key: string, frames: Frame[]): void {
  mkdirSync(CACHE_DIR, { recursive: true });
  let total = 0; for (const f of frames) total += f.w * f.h * 4;
  const bin = new Uint8Array(total); let off = 0;
  const head: CacheHeader = { key, frames: [] };
  for (const f of frames) { bin.set(f.data, off); head.frames.push({ name: f.name, w: f.w, h: f.h, ax: f.ax, ay: f.ay, meta: f.meta, off }); off += f.w * f.h * 4; }
  writeFileSync(join(CACHE_DIR, name + '.bin'), bin); writeFileSync(join(CACHE_DIR, name + '.json'), JSON.stringify(head));
}

// ---------- packing ----------
interface Packed { x: number; y: number; w: number; h: number; data: Uint8ClampedArray }
/** Shelf packer over height-sorted rects. Returns false if they do not fit. */
function tryPack(rects: Packed[], W: number, H: number): boolean {
  let x = PAD, y = PAD, shelf = 0;
  for (const r of rects) {
    if (r.w + PAD * 2 > W) return false;
    if (x + r.w + PAD > W) { x = PAD; y += shelf + PAD; shelf = 0; }
    if (y + r.h + PAD > H) return false;
    r.x = x; r.y = y; x += r.w + PAD; if (r.h > shelf) shelf = r.h;
  }
  return true;
}

function validate(src: string, f: Frame): string | null {
  if (!f || typeof f.name !== 'string' || !f.name) return `${src}: frame without a name`;
  if (!Number.isInteger(f.w) || !Number.isInteger(f.h) || f.w < 1 || f.h < 1) return `${src}: frame "${f.name}" has bad size ${f.w}x${f.h}`;
  if (!f.data || f.data.length !== f.w * f.h * 4) return `${src}: frame "${f.name}" data length ${f.data?.length} != ${f.w}*${f.h}*4`;
  return null;
}

// ---------- review sheets ----------
type Img = { w: number; h: number; data: Uint8ClampedArray };
function cellAligned(frames: (Frame | null)[]): Img[] {
  let l = 1, r = 1, t = 1, b = 1;
  for (const f of frames) if (f) { l = Math.max(l, Math.ceil(f.ax)); r = Math.max(r, f.w - Math.floor(f.ax)); t = Math.max(t, Math.ceil(f.ay)); b = Math.max(b, f.h - Math.floor(f.ay)); }
  const w = l + r, h = t + b;
  return frames.map(f => {
    const data = new Uint8ClampedArray(w * h * 4);
    if (f) { const ox = l - Math.round(f.ax), oy = t - Math.round(f.ay); for (let y = 0; y < f.h; y++) data.set(f.data.subarray(y * f.w * 4, (y + 1) * f.w * 4), ((oy + y) * w + ox) * 4); }
    return { w, h, data };
  });
}
function writeSheets(name: string, frames: Frame[], anims: Record<string, Record<string, AnimMeta>>, dir: number, log: (s: string) => void): void {
  const outDir = join(ROOT, 'tests/out/sheets'); mkdirSync(outDir, { recursive: true });
  const byName = new Map(frames.map(f => [f.name, f]));
  if (frames.length && frames.length <= 700) {
    writeFileSync(join(outDir, `${name}.png`), contactSheet(frames, { scale: 3 }));
    log(`  sheet tests/out/sheets/${name}.png (${frames.length} frames)`);
  }
  for (const set of Object.keys(anims)) {
    const an = anims[set], names = Object.keys(an);
    const cols = Math.max(1, ...names.map(a => an[a].frames));
    const cells: (Frame | null)[] = [];
    for (const a of names) { const d = an[a].dirs === 1 ? 0 : dir; for (let i = 0; i < cols; i++) cells.push(i < an[a].frames ? byName.get(`${set}/${a}/${d}/${i}`) ?? null : null); }
    if (!cells.some(c => c)) continue;
    writeFileSync(join(outDir, `${name}.${set}.png`), contactSheet(cellAligned(cells), { cols, scale: 3 }));
    log(`  sheet tests/out/sheets/${name}.${set}.png  rows: ${names.map(a => `${a}(${an[a].frames})`).join(', ')}`);
    if (names.some(a => an[a].dirs === 8)) {
      const dc: (Frame | null)[] = [];
      for (const a of names) for (let d = 0; d < 8; d++) dc.push(byName.get(`${set}/${a}/${an[a].dirs === 1 ? 0 : d}/${an[a].hitFrame ?? 0}`) ?? null);
      writeFileSync(join(outDir, `${name}.${set}.dirs.png`), contactSheet(cellAligned(dc), { cols: 8, scale: 3 }));
    }
  }
}

// ---------- bake ----------
export async function bake(o: BakeOptions = {}): Promise<BakeResult> {
  const t0 = performance.now();
  const log = (s: string) => { if (!o.quiet) console.log(s); };
  const outDir = resolve(ROOT, o.out ?? 'dist/assets');
  const { SOURCES } = await import('../../art/index') as { SOURCES: BakeSource[] };
  const all: Frame[] = []; const anims: AtlasData['anims'] = {}; const perSource: BakeResult['perSource'] = {};
  const seen = new Map<string, string>(); const problems: string[] = [];
  const wantSheets = new Set(o.sheets ?? []);

  for (const src of SOURCES) {
    const ts = performance.now();
    const file = sourceFile(src.name); const key = file ? closureHash(file) : '';
    let frames: Frame[] | null = !o.force && key ? loadCache(src.name, key) : null;
    const cached = !!frames;
    if (!frames) {
      frames = [];
      for (const f of src.frames() ?? []) {
        const err = validate(src.name, f); if (err) { problems.push(err); continue; }
        frames.push(f.meta?.noTrim ? f : trimFrame(f));
      }
      if (key) saveCache(src.name, key, frames);
    }
    const srcAnims = src.anims ? src.anims() ?? {} : {};
    for (const set of Object.keys(srcAnims)) anims[set] = { ...(anims[set] ?? {}), ...srcAnims[set] };
    for (const f of frames) {
      const prev = seen.get(f.name);
      if (prev !== undefined) { problems.push(`duplicate frame name "${f.name}" (${prev} and ${src.name}) - keeping the first`); continue; }
      seen.set(f.name, src.name); all.push(f);
    }
    const ms = performance.now() - ts;
    perSource[src.name] = { frames: frames.length, ms, cached };
    log(`[bake] ${src.name.padEnd(12)} ${String(frames.length).padStart(5)} frames  ${ms.toFixed(0).padStart(6)} ms${cached ? '  (cached)' : ''}`);
    if (wantSheets.has(src.name)) writeSheets(src.name, frames, srcAnims, o.sheetDir ?? 1, log);
  }
  for (const s of wantSheets) if (!SOURCES.some(x => x.name === s)) problems.push(`--sheet ${s}: no such source (have: ${SOURCES.map(x => x.name).join(', ')})`);

  // every declared animation frame must exist
  let missing = 0;
  for (const set of Object.keys(anims)) for (const a of Object.keys(anims[set])) {
    const m = anims[set][a];
    for (let d = 0; d < m.dirs; d++) for (let i = 0; i < m.frames; i++) if (!seen.has(`${set}/${a}/${d}/${i}`)) { if (missing++ < 8) problems.push(`anim ${set}/${a} declares frame ${set}/${a}/${d}/${i} but it was not baked`); }
  }
  if (missing > 8) problems.push(`... and ${missing - 8} more missing animation frames`);

  // de-duplicate identical images, then pack tallest first
  const uniq = new Map<string, Packed>(); const rectOf: Packed[] = [];
  for (const f of all) {
    const h = createHash('sha1').update(`${f.w}x${f.h}:`).update(f.data).digest('base64');
    let r = uniq.get(h); if (!r) { r = { x: 0, y: 0, w: f.w, h: f.h, data: f.data }; uniq.set(h, r); }
    rectOf.push(r);
  }
  const rects = [...uniq.values()].sort((a, b) => b.h - a.h || b.w - a.w);
  let W = 0, H = 0;
  for (const [w, h] of SIZES) if (tryPack(rects, w, h)) { W = w; H = h; break; }
  if (!W) {
    let area = 0; for (const r of rects) area += (r.w + PAD) * (r.h + PAD);
    const big = Object.entries(perSource).map(([n, s]) => `${n}:${s.frames}`).join(' ');
    throw new Error(`[bake] ATLAS OVERFLOW: ${rects.length} unique frames (${(area / 1e6).toFixed(2)} Mpx) do not fit in ${MAX_SIZE}x${MAX_SIZE}. Frames per source: ${big}`);
  }
  const img = new Uint8ClampedArray(W * H * 4); let used = 0;
  for (const r of rects) { used += r.w * r.h; for (let y = 0; y < r.h; y++) img.set(r.data.subarray(y * r.w * 4, (y + 1) * r.w * 4), ((r.y + y) * W + r.x) * 4); }

  const atlas: AtlasData = { w: W, h: H, frames: {}, anims };
  const meta: NonNullable<AtlasData['meta']> = {};
  all.forEach((f, i) => {
    const r = rectOf[i]; atlas.frames[f.name] = [r.x, r.y, r.w, r.h, f.ax, f.ay];
    if (f.meta) { const { noTrim, ...rest } = f.meta as Record<string, unknown>; if (Object.keys(rest).length) meta[f.name] = rest as { footprint?: [number, number] }; }
  });
  if (Object.keys(meta).length) atlas.meta = meta;

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'atlas.png'), encodePNG(W, H, img));
  writeFileSync(join(outDir, 'atlas.json'), JSON.stringify(atlas));
  const ms = performance.now() - t0, fill = used / (W * H);
  for (const p of problems) console.warn(`[bake] WARNING: ${p}`);
  log(`[bake] atlas ${W}x${H}  ${all.length} frames (${rects.length} unique)  ${(fill * 100).toFixed(1)}% full  ->  ${outDir.slice(ROOT.length + 1)}/atlas.{png,json}  in ${ms.toFixed(0)} ms`);
  return { atlas, frames: all.length, unique: rects.length, ms, fill, perSource };
}

if (import.meta.main) {
  const argv = process.argv.slice(2); const o: BakeOptions = { sheets: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') o.out = argv[++i];
    else if (a === '--sheet') o.sheets!.push(...(argv[++i] ?? '').split(',').filter(Boolean));
    else if (a === '--dir') o.sheetDir = Number(argv[++i]) | 0;
    else if (a === '--force') o.force = true;
    else if (a === '--quiet') o.quiet = true;
    else if (a === '--help' || a === '-h') { console.log('usage: bun run tools/bake/main.ts [--out dist/assets] [--sheet <source>[,<source>]] [--dir N] [--force] [--quiet]'); process.exit(0); }
    else { console.error(`[bake] unknown argument ${a}`); process.exit(2); }
  }
  bake(o).catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
}
