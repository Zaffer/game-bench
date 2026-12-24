// Build: bundle src/main.js -> dist/game.js, copy static/ -> dist/
import { rm, mkdir, cp, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
const root = join(import.meta.dir, '..');
const dist = join(root, 'dist');
const dev = process.argv.includes('--dev');
// bundle first into a staging dir: a failed build must never leave dist/ empty
const stage = join(root, '.ptsnap', 'stage-' + process.pid);
await rm(stage, { recursive: true, force: true });
await mkdir(stage, { recursive: true });
const res = await Bun.build({
  entrypoints: [join(root, 'src/main.js')],
  outdir: stage,
  naming: 'game.js',
  target: 'browser',
  format: 'esm',
  minify: !dev,
  sourcemap: dev ? 'inline' : 'none',
  define: { __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16)) },
});
if (!res.success) { for (const l of res.logs) console.error(l); process.exit(1); }
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(join(root, 'static'), dist, { recursive: true });
await cp(join(stage, 'game.js'), join(dist, 'game.js'));
await rm(stage, { recursive: true, force: true });
// stamp service worker cache version
const swPath = join(dist, 'sw.js');
try {
  let sw = await Bun.file(swPath).text();
  sw = sw.replace('__BUILD__', Date.now().toString(36));
  await Bun.write(swPath, sw);
} catch {}
let total = 0;
async function walk(d) { for (const f of await readdir(d)) { const p = join(d, f); const s = await stat(p); if (s.isDirectory()) await walk(p); else total += s.size; } }
await walk(dist);
console.log(`built dist/ ${(total / 1048576).toFixed(2)} MB`);
