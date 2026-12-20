// Gloamwick build.
//   bun run tools/build.ts            production  -> dist/
//   bun run tools/build.ts --dev      development -> .cache/dev/   (sourcemaps, G.dev = true)
//   options: --out <dir>   --entry <file>   --rebake (ignore the bake cache)   --no-bake (placeholder atlas)
// Steps: bake art -> bundle src/main.ts -> copy static/** -> copy fonts -> stamp service worker -> swap into place -> size report.
// Works from a clean clone: `bun install && bun run build`.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { encodePNG } from './bake/png';
import { generateIcons, iconsMissing } from './icons';

const ROOT = resolve(import.meta.dir, '..');
const argv = process.argv.slice(2);
const flag = (name: string) => argv.includes(name);
const opt = (name: string) => { const i = argv.indexOf(name); return i >= 0 && argv[i + 1] ? argv[i + 1] : null; };

const dev = flag('--dev');
const OUT = resolve(ROOT, opt('--out') ?? (dev ? '.cache/dev' : 'dist'));
const ENTRY = resolve(ROOT, opt('--entry') ?? 'src/main.ts');
const CACHE = join(ROOT, '.cache');
const STAGE = join(CACHE, `stage-${dev ? 'dev' : 'prod'}-${process.pid}`);
const MAX_BYTES = 19 * 1024 * 1024;
const FONT_FAMILIES = ['silkscreen', 'pixelify-sans', 'vt323'];
const FONT_WEIGHTS = ['400', '600', '700'];
/** Never precached (not part of the running game): the worker itself, host metadata, docs, sourcemaps. */
const NO_PRECACHE = (f: string) => f === 'sw.js' || f === 'game.json' || f === 'AGENTS.md' || f.endsWith('.map');

const warnings: string[] = [];
const t0 = performance.now();
const log = (msg: string) => console.log(`[build] ${msg}`);
function warn(msg: string): void {
  warnings.push(msg);
  const bar = '!'.repeat(Math.min(100, msg.length + 12));
  console.warn(`\n${bar}\n!!! WARNING: ${msg}\n${bar}\n`);
}
function fail(msg: string): never {
  console.error(`\n[build] FAILED: ${msg}\n`);
  try { rmSync(STAGE, { recursive: true, force: true }); } catch { /* ignore */ }
  process.exit(1);
}
function walk(dir: string, base = dir, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out); else if (e.isFile()) out.push(relative(base, p).split(sep).join('/'));
  }
  return out.sort();
}
function sha(parts: (string | Uint8Array)[]): string {
  const h = new Bun.CryptoHasher('sha256');
  for (const p of parts) h.update(p);
  return h.digest('hex');
}
const kb = (n: number) => (n / 1024).toFixed(1).padStart(9) + ' kB';

// ------------------------------------------------------------------------------------------------ 1. bake
function validAtlas(dir: string): string | null {
  const png = join(dir, 'atlas.png'), json = join(dir, 'atlas.json');
  if (!existsSync(png) || !existsSync(json)) return 'atlas.png / atlas.json not produced';
  try {
    const a = JSON.parse(readFileSync(json, 'utf8'));
    if (!a || typeof a.w !== 'number' || typeof a.h !== 'number' || typeof a.frames !== 'object' || typeof a.anims !== 'object') return 'atlas.json does not match AtlasData';
    const b = readFileSync(png);
    if (b.length < 60 || b[0] !== 137 || b[1] !== 80) return 'atlas.png is not a PNG';
  } catch (e) { return 'atlas.json unreadable: ' + (e as Error).message; }
  return null;
}
function placeholderAtlas(dir: string): void {
  mkdirSync(dir, { recursive: true });
  const N = 64, px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, on = ((x >> 3) + (y >> 3)) & 1;
    px[i] = on ? 0x7a : 0x2c; px[i + 1] = on ? 0x5b : 0x21; px[i + 2] = on ? 0xb0 : 0x52; px[i + 3] = 255;
  }
  writeFileSync(join(dir, 'atlas.png'), encodePNG(N, N, px));
  writeFileSync(join(dir, 'atlas.json'), JSON.stringify({ w: N, h: N, frames: {}, anims: {} }));
}
async function bake(assets: string): Promise<void> {
  const main = join(ROOT, 'tools/bake/main.ts');
  if (flag('--no-bake')) { placeholderAtlas(assets); warn('--no-bake: PLACEHOLDER atlas written. Do not ship this build.'); return; }
  if (!existsSync(main)) { placeholderAtlas(assets); warn('tools/bake/main.ts is missing: PLACEHOLDER atlas written. The game will have no art.'); return; }

  // Cache key = hash of the bake program with all of its imports inlined (art/**, tools/bake/**, palette ...).
  let key: string | null = null;
  try {
    const b = await Bun.build({ entrypoints: [main], target: 'bun', format: 'esm', minify: false, throw: false });
    if (b.success && b.outputs.length) key = sha(await Promise.all(b.outputs.map(o => o.text()))).slice(0, 20);
  } catch { key = null; }
  const cached = key ? join(CACHE, 'bake', key) : null;
  if (cached && !flag('--rebake') && validAtlas(cached) === null) {
    cpSync(cached, assets, { recursive: true });
    log(`bake: cached (${key})`);
    return;
  }
  const target = cached ? `${cached}.tmp-${process.pid}` : assets;
  rmSync(target, { recursive: true, force: true }); mkdirSync(target, { recursive: true });
  const tb = performance.now();
  const proc = Bun.spawn(['bun', 'run', main, '--out', target], { cwd: ROOT, stdout: 'inherit', stderr: 'inherit' });
  const code = await proc.exited;
  const problem = code !== 0 ? `exit code ${code}` : validAtlas(target);
  if (problem) {
    if (cached) rmSync(target, { recursive: true, force: true });
    rmSync(assets, { recursive: true, force: true });
    placeholderAtlas(assets);
    warn(`the art bake FAILED (${problem}): PLACEHOLDER atlas written. The game will have no art.`);
    return;
  }
  if (cached) {
    rmSync(cached, { recursive: true, force: true });
    mkdirSync(dirname(cached), { recursive: true });
    renameSync(target, cached);
    cpSync(cached, assets, { recursive: true });
    // keep the cache small: only the three most recent bakes
    try {
      const dir = dirname(cached);
      const old = readdirSync(dir).map(n => ({ n, t: statSync(join(dir, n)).mtimeMs })).sort((a, b) => b.t - a.t).slice(3);
      for (const o of old) rmSync(join(dir, o.n), { recursive: true, force: true });
    } catch { /* ignore */ }
  }
  log(`bake: done in ${((performance.now() - tb) / 1000).toFixed(1)} s`);
}

// ------------------------------------------------------------------------------------------------ 2. bundle
async function bundle(): Promise<void> {
  if (!existsSync(ENTRY)) fail(`entry point ${relative(ROOT, ENTRY)} does not exist`);
  let result: Awaited<ReturnType<typeof Bun.build>>;
  try {
    result = await Bun.build({
      entrypoints: [ENTRY], outdir: STAGE, naming: 'game.js', target: 'browser', format: 'esm',
      minify: !dev, sourcemap: dev ? 'inline' : 'none',
      define: { __DEV__: String(dev) },
      throw: false,
    });
  } catch (e) {
    const err = e as AggregateError & { errors?: unknown[] };
    console.error('[build] bundling threw:');
    for (const m of err.errors ?? [err]) console.error('  ' + String((m as any)?.message ?? m) + posOf(m));
    fail('bundle errors (see above)');
  }
  for (const m of result.logs) {
    const line = `${m.level}: ${m.message}${posOf(m)}`;
    if (m.level === 'error') console.error('  ' + line); else if (m.level === 'warning') console.warn('  ' + line);
  }
  if (!result.success) fail(`bundle errors (${result.logs.filter(l => l.level === 'error').length}) - see above`);
  if (!existsSync(join(STAGE, 'game.js'))) fail('bundler reported success but game.js was not written');
  // Bun may emit extra chunks/assets next to game.js; they are picked up by the file walk below.
}
function posOf(m: unknown): string {
  const p = (m as { position?: { file?: string; line?: number; column?: number; lineText?: string } | null })?.position;
  if (!p || !p.file) return '';
  return `\n      at ${relative(ROOT, p.file)}:${p.line}:${p.column}${p.lineText ? `\n      | ${p.lineText.trim()}` : ''}`;
}

// ------------------------------------------------------------------------------------------------ 3. static
const FALLBACK_INDEX = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Gloamwick</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<meta name="theme-color" content="#0d0b14"><link rel="manifest" href="./manifest.webmanifest"><link rel="icon" href="./icons/favicon.png">
<style>html,body{margin:0;height:100%;background:#0d0b14;overflow:hidden}#game{position:fixed;inset:0;width:100%;height:100%;image-rendering:pixelated}#ui{position:fixed;inset:0}</style>
</head><body><canvas id="game"></canvas><div id="ui"></div><script type="module" src="./game.js"></script></body></html>
`;
async function copyStatic(): Promise<void> {
  const src = join(ROOT, 'static');
  if (iconsMissing(join(src, 'icons'))) { await generateIcons(join(src, 'icons')); log('icons: regenerated static/icons'); }
  cpSync(src, STAGE, { recursive: true });
  if (!existsSync(join(STAGE, 'index.html'))) {
    writeFileSync(join(STAGE, 'index.html'), FALLBACK_INDEX);
    warn('static/index.html is missing: a bare FALLBACK page was written (no styles, no touch layer).');
  }
  for (const need of ['manifest.webmanifest', 'sw.js', 'game.json', 'AGENTS.md', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png']) {
    if (!existsSync(join(STAGE, need))) warn(`static/${need} is missing from the build.`);
  }
}

// ------------------------------------------------------------------------------------------------ 4. fonts
function copyFonts(): void {
  const dest = join(STAGE, 'assets', 'fonts');
  mkdirSync(dest, { recursive: true });
  let n = 0;
  for (const fam of FONT_FAMILIES) {
    const dir = join(ROOT, 'node_modules', '@fontsource', fam, 'files');
    for (const w of FONT_WEIGHTS) {
      const name = `${fam}-latin-${w}-normal.woff2`;
      if (existsSync(join(dir, name))) { cpSync(join(dir, name), join(dest, name)); n++; }
    }
  }
  if (n === 0) warn('no fonts found in node_modules/@fontsource - did you run `bun install`?');
  else log(`fonts: ${n} files`);
}

// ------------------------------------------------------------------------------------------------ 5. service worker
function stampServiceWorker(): string {
  const files = walk(STAGE);
  const hashed = files.filter(f => f !== 'sw.js');
  const h = new Bun.CryptoHasher('sha256');
  for (const f of hashed) { h.update(f); h.update('\0'); h.update(readFileSync(join(STAGE, f))); }
  const id = h.digest('hex').slice(0, 16);
  const swPath = join(STAGE, 'sw.js');
  if (!existsSync(swPath)) return id;
  let sw = readFileSync(swPath, 'utf8');
  const precache = files.filter(f => !NO_PRECACHE(f)).map(f => './' + f);
  if (!sw.includes('__BUILD_ID__') || !sw.includes('"__PRECACHE__"')) fail('static/sw.js has lost its __BUILD_ID__ / "__PRECACHE__" placeholders');
  sw = sw.split('__BUILD_ID__').join(id).replace('["__PRECACHE__"]', JSON.stringify(precache));
  writeFileSync(swPath, sw);
  log(`service worker: build ${id}, ${precache.length} files precached`);
  return id;
}

// ------------------------------------------------------------------------------------------------ 6. checks + swap
function verify(): void {
  const js = readFileSync(join(STAGE, 'game.js'), 'utf8');
  if (!dev) {
    if (js.includes('__dbg')) fail("production game.js contains '__dbg' - a dev hook is not behind `if (G.dev)`");
    if (js.includes('__DEV__')) warn('production game.js still mentions __DEV__ (check the define).');
  }
  // Relative paths only: an absolute "/..." URL would escape the game's folder on the shared origin.
  const html = existsSync(join(STAGE, 'index.html')) ? readFileSync(join(STAGE, 'index.html'), 'utf8') : '';
  const abs = html.match(/(?:src|href)\s*=\s*["']\/(?!\/)[^"']*["']/g);
  if (abs) warn(`index.html uses absolute paths (must be relative): ${abs.join(' ')}`);
  if (/https?:\/\/[^"'\s>]+\.(?:js|css|woff2?)/i.test(html)) warn('index.html appears to load a script/style/font from another host (no CDNs allowed).');
  try {
    const man = JSON.parse(readFileSync(join(STAGE, 'manifest.webmanifest'), 'utf8'));
    for (const k of ['start_url', 'scope', 'id']) if (typeof man[k] !== 'string' || !man[k].startsWith('./')) warn(`manifest.${k} must be relative ("./...")`);
    for (const ic of man.icons ?? []) if (!existsSync(join(STAGE, ic.src))) warn(`manifest icon ${ic.src} is missing from the build`);
  } catch (e) { warn('manifest.webmanifest is missing or not valid JSON: ' + (e as Error).message); }
  try {
    const gj = JSON.parse(readFileSync(join(STAGE, 'game.json'), 'utf8'));
    if (gj.id !== 'gloamwick' || !gj.title || !gj.tagline) warn('game.json must have id "gloamwick", title and tagline');
  } catch { warn('game.json is missing or not valid JSON'); }
}

function swapIntoPlace(): void {
  mkdirSync(dirname(OUT), { recursive: true });
  const old = join(CACHE, `old-${process.pid}`);
  rmSync(old, { recursive: true, force: true });
  if (existsSync(OUT)) {
    try { renameSync(OUT, old); }
    catch { rmSync(OUT, { recursive: true, force: true }); }
  }
  try { renameSync(STAGE, OUT); }
  catch { cpSync(STAGE, OUT, { recursive: true }); rmSync(STAGE, { recursive: true, force: true }); }   // different filesystem
  rmSync(old, { recursive: true, force: true });
}

function report(id: string): number {
  const files = walk(OUT).map(f => ({ f, n: statSync(join(OUT, f)).size })).sort((a, b) => b.n - a.n);
  const total = files.reduce((s, x) => s + x.n, 0);
  console.log(`\n[build] ${dev ? 'DEV' : 'PRODUCTION'} build ${id} -> ${relative(ROOT, OUT) || OUT}`);
  const top = files.slice(0, 14);
  for (const x of top) console.log(`  ${kb(x.n)}  ${x.f}`);
  if (files.length > top.length) console.log(`  ${kb(files.slice(14).reduce((s, x) => s + x.n, 0))}  (${files.length - top.length} more files)`);
  console.log(`  ${'-'.repeat(12)}\n  ${kb(total)}  total in ${files.length} files  (${(total / MAX_BYTES * 100).toFixed(1)}% of the ${(MAX_BYTES / 1048576).toFixed(0)} MB budget)`);
  return total;
}

// ------------------------------------------------------------------------------------------------ main
mkdirSync(CACHE, { recursive: true });
rmSync(STAGE, { recursive: true, force: true });
mkdirSync(join(STAGE, 'assets'), { recursive: true });
// sweep stage directories left behind by crashed builds (older than 10 minutes)
try {
  for (const n of readdirSync(CACHE)) {
    if (!/^(stage|old)-/.test(n)) continue;
    const p = join(CACHE, n);
    if (p !== STAGE && Date.now() - statSync(p).mtimeMs > 600_000) rmSync(p, { recursive: true, force: true });
  }
} catch { /* ignore */ }

await bake(join(STAGE, 'assets'));
await bundle();
await copyStatic();
copyFonts();
verify();
const id = stampServiceWorker();
swapIntoPlace();                                   // also removes every stale file from the previous build
const total = report(id);
if (total > MAX_BYTES) {
  console.error(`\n[build] FAILED: ${relative(ROOT, OUT)} is ${(total / 1048576).toFixed(2)} MB - over the ${(MAX_BYTES / 1048576).toFixed(0)} MB limit.\n`);
  process.exit(1);
}
if (warnings.length) {
  console.warn(`\n[build] finished with ${warnings.length} WARNING(S):`);
  for (const w of warnings) console.warn('  - ' + w);
}
console.log(`[build] ok in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
