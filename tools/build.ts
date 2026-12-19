// Build dist/: bake sprites → bundle → copy static assets → service worker with content hash.
import { bakeAll } from './bake/main';
import { makeIcons } from './icons';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const ROOT = join(import.meta.dir, '..'); const DIST = join(ROOT, 'dist');
mkdirSync(DIST, { recursive: true });
const t0 = performance.now();
await bakeAll();
const dev = process.argv.includes('--dev');
const res = await Bun.build({ entrypoints: [join(ROOT, 'src/main.ts')], outdir: DIST, naming: 'game.js', target: 'browser', format: 'esm', minify: !dev, sourcemap: dev ? 'inline' : 'none', define: { 'process.env.NODE_ENV': '"production"' } });
if (!res.success) { for (const l of res.logs) console.error(l); process.exit(1); }
for (const f of readdirSync(join(ROOT, 'static'))) copyFileSync(join(ROOT, 'static', f), join(DIST, f));
makeIcons();
mkdirSync(join(DIST, 'fonts'), { recursive: true });
const fonts: [string, string][] = [['@fontsource/pixelify-sans/files/pixelify-sans-latin-400-normal.woff2', 'pixelify-400.woff2'], ['@fontsource/pixelify-sans/files/pixelify-sans-latin-700-normal.woff2', 'pixelify-700.woff2'], ['@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff2', 'silkscreen-400.woff2']];
for (const [src, dst] of fonts) copyFileSync(join(ROOT, 'node_modules', src), join(DIST, 'fonts', dst));
// service worker: precache list + version hash
const files: string[] = [];
const walk = (d: string, rel: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p, rel + f + '/'); else if (!/^(sw\.js|AGENTS\.md|screen\d\.jpg|cover\.jpg|trailer\.mp4)$/.test(f)) files.push(rel + f); } };
walk(DIST, '');
const h = new Bun.CryptoHasher('sha1'); for (const f of files.sort()) h.update(readFileSync(join(DIST, f)));
const ver = h.digest('hex').slice(0, 10);
if (existsSync(join(ROOT, 'tools/sw.template.js'))) writeFileSync(join(DIST, 'sw.js'), readFileSync(join(ROOT, 'tools/sw.template.js'), 'utf8').replace('__VERSION__', ver).replace('__FILES__', JSON.stringify(['./', ...files.map((f) => './' + f)])));
let total = 0; const sizes: [string, number][] = []; const walk2 = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); const s = statSync(p); if (s.isDirectory()) walk2(p); else { total += s.size; sizes.push([f, s.size]); } } }; walk2(DIST);
console.log(`build ok in ${((performance.now() - t0) / 1000).toFixed(1)}s — dist ${(total / 1e6).toFixed(2)} MB, game.js ${(sizes.find((s) => s[0] === 'game.js')![1] / 1e3).toFixed(0)} kB, version ${ver}`);
if (total > 19.5e6) { console.error('dist too large!'); process.exit(1); }
