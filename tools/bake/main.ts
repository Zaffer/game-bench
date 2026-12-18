// Bake all models → dist/atlas*.png + src/gen/atlas.json (+ preview sheets in .cache/preview)
import { MODELS } from './models';
import { encodePNG } from './png';
import { basePalette } from '../../src/shared/palette';
import type { BakedFrame } from './sdf';
import { mkdirSync, writeFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '../..');
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const PAGE = 2048;
const argv = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const pvAnims = args.includes('--anims') ? argv('--anims', '').split(',') : null;
const pvDirs = argv('--dirs', '');
const pvScale = parseInt(argv('--scale', '3'));

export async function bakeAll(log = true) {
  const t0 = performance.now();
  // content hash cache
  const hasher = new Bun.CryptoHasher('sha1');
  for (const f of readdirSync(join(ROOT, 'tools/bake')).sort()) hasher.update(readFileSync(join(ROOT, 'tools/bake', f)));
  hasher.update(readFileSync(join(ROOT, 'src/shared/palette.ts')));
  const hash = hasher.digest('hex').slice(0, 16);
  const cacheDir = join(ROOT, '.cache/bake'); mkdirSync(cacheDir, { recursive: true });
  const cacheFile = join(cacheDir, hash + '.json');
  if (!only && existsSync(cacheFile) && existsSync(join(ROOT, 'dist/atlas0.png')) && existsSync(join(ROOT, 'src/gen/atlas.json'))) {
    const meta = JSON.parse(readFileSync(cacheFile, 'utf8'));
    if (meta.ok) { if (log) console.log('bake: cached', hash); return; }
  }
  const models = only ? MODELS.filter((m) => only.some((o) => m.name.startsWith(o))) : MODELS;
  const jobs: { id: number; model: string; anim: string }[] = [];
  for (const m of models) for (const a of Object.keys(m.anims)) jobs.push({ id: jobs.length, model: m.name, anim: a });
  const results: BakedFrame[][] = new Array(jobs.length);
  const nW = Math.max(1, Math.min(cpus().length - 2, 24, jobs.length));
  let next = 0, done = 0;
  await new Promise<void>((resolve) => {
    for (let i = 0; i < nW; i++) {
      const w = new Worker(new URL('./worker.ts', import.meta.url).href);
      const feed = () => { if (next < jobs.length) w.postMessage(jobs[next++]); else w.terminate(); };
      w.onmessage = (ev: MessageEvent) => { if (ev.data.error) { console.error('bake error in', jobs[ev.data.id].model, jobs[ev.data.id].anim, '\n', ev.data.error); process.exit(1); } results[ev.data.id] = ev.data.frames; done++; if (done === jobs.length) resolve(); feed(); };
      w.onerror = (e) => { console.error('worker error', e.message); process.exit(1); };
      feed();
    }
  });
  if (log) console.log(`bake: rendered ${jobs.length} anims in ${((performance.now() - t0) / 1000).toFixed(1)}s with ${nW} workers`);

  // previews
  const pal = basePalette();
  const pdir = join(ROOT, '.cache/preview'); mkdirSync(pdir, { recursive: true });
  for (const m of models) {
    const cw = m.opts.cw ?? 64, ch = m.opts.ch ?? 64, ax = m.opts.ax ?? Math.floor(cw / 2), ay = m.opts.ay ?? Math.floor(ch * 0.8);
    const anims = Object.keys(m.anims).filter((a) => !pvAnims || pvAnims.includes(a));
    if (!anims.length) continue;
    const maxN = Math.max(...anims.map((a) => m.anims[a].n));
    // preview: rows = anim × dir (dirs 0,1,3,5,6 only for brevity if 8), cols = frames
    const dsel = pvDirs === 'all' ? Array.from({ length: m.dirs }, (_, i) => i) : pvDirs ? pvDirs.split(',').map(Number).filter((d) => d < m.dirs) : m.dirs === 8 ? [1, 3, 6] : [0];
    const W = maxN * cw, H = anims.length * dsel.length * ch;
    const img = new Uint8Array(W * H * 4);
    for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; const c = ((x / cw) | 0) + ((y / ch) | 0); img[i * 4] = c & 1 ? 196 : 206; img[i * 4 + 1] = c & 1 ? 178 : 188; img[i * 4 + 2] = c & 1 ? 138 : 150; img[i * 4 + 3] = 255; }
    anims.forEach((a, ai) => {
      const fr = results[jobs.findIndex((j) => j.model === m.name && j.anim === a)];
      dsel.forEach((d, di) => {
        for (let f = 0; f < m.anims[a].n; f++) {
          const b = fr[d * m.anims[a].n + f];
          const bx = f * cw + ax - b.ox, by = (ai * dsel.length + di) * ch + ay - b.oy;
          for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
            const ix = b.data[(y * b.w + x) * 4]; if (!ix) continue;
            const X = bx + x, Y = by + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
            const o = (Y * W + X) * 4; img[o] = pal[ix * 3]; img[o + 1] = pal[ix * 3 + 1]; img[o + 2] = pal[ix * 3 + 2];
          }
        }
      });
    });
    // 3x upscale
    const S = pvScale; const big = new Uint8Array(W * S * H * S * 4);
    for (let y = 0; y < H * S; y++) for (let x = 0; x < W * S; x++) { const o = (y * W * S + x) * 4, i = (((y / S) | 0) * W + ((x / S) | 0)) * 4; big[o] = img[i]; big[o + 1] = img[i + 1]; big[o + 2] = img[i + 2]; big[o + 3] = 255; }
    writeFileSync(join(pdir, m.name + '.png'), encodePNG(W * S, H * S, big));
    if (only && log) console.log(`preview ${m.name}: ${W * S}x${H * S}px, cell ${cw * S}x${ch * S}, rows: ${anims.map((a) => a + '×' + dsel.length).join(', ')}`);
  }
  if (only) { console.log('bake: preview only →', pdir); return; }

  // pack (shelf, sorted by height)
  interface Item { b: BakedFrame; model: string; anim: string; i: number; x: number; y: number; page: number }
  const items: Item[] = [];
  jobs.forEach((j, ji) => results[ji].forEach((b, i) => items.push({ b, model: j.model, anim: j.anim, i, x: 0, y: 0, page: 0 })));
  const sorted = items.slice().sort((a, b) => b.b.h - a.b.h || b.b.w - a.b.w);
  const pages: Uint8Array[] = [];
  let px = 1, py = 1, rowH = 0, page = -1;
  const newPage = () => { pages.push(new Uint8Array(PAGE * PAGE * 4)); page++; px = 1; py = 1; rowH = 0; };
  newPage();
  for (const it of sorted) {
    const { w, h } = it.b;
    if (px + w + 1 > PAGE) { px = 1; py += rowH + 1; rowH = 0; }
    if (py + h + 1 > PAGE) newPage();
    it.x = px; it.y = py; it.page = page; px += w + 1; rowH = Math.max(rowH, h);
    const dst = pages[page];
    for (let y = 0; y < h; y++) dst.set(it.b.data.subarray(y * w * 4, (y + 1) * w * 4), ((py + y) * PAGE + px - w - 1) * 4);
  }
  mkdirSync(join(ROOT, 'dist'), { recursive: true });
  pages.forEach((p, i) => {
    // crop height of last page to used area (power of two not required in WebGL2)
    writeFileSync(join(ROOT, `dist/atlas${i}.png`), encodePNG(PAGE, PAGE, p));
  });
  const meta: any = { page: PAGE, pages: pages.length, models: {} };
  for (const m of MODELS) {
    const mm: any = { dirs: m.dirs, dq: m.opts.dq ?? 16, anims: {} };
    for (const a of Object.keys(m.anims)) {
      const its = items.filter((it) => it.model === m.name && it.anim === a).sort((x, y) => x.i - y.i);
      const f: number[] = [];
      for (const it of its) f.push(it.x, it.y, it.b.w, it.b.h, it.b.ox, it.b.oy, it.page);
      const anchors: Record<string, number[]> = {};
      for (const it of its) for (const k of Object.keys(it.b.anchors)) (anchors[k] ??= []).push(it.b.anchors[k][0], it.b.anchors[k][1]);
      if (m.shadow !== undefined) mm.shadow = m.shadow;
      mm.anims[a] = { n: m.anims[a].n, fps: m.anims[a].fps, loop: m.anims[a].loop, f, anchors };
    }
    meta.models[m.name] = mm;
  }
  mkdirSync(join(ROOT, 'src/gen'), { recursive: true });
  writeFileSync(join(ROOT, 'src/gen/atlas.json'), JSON.stringify(meta));
  writeFileSync(cacheFile, JSON.stringify({ ok: true }));
  if (log) console.log(`bake: ${items.length} frames → ${pages.length} page(s), ${((performance.now() - t0) / 1000).toFixed(1)}s total`);
}

if (import.meta.main) await bakeAll();
