// bun run build → dist/
import { cpSync, rmSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { createHash } from 'crypto';
const root = new URL('..', import.meta.url).pathname; process.chdir(root); const dev = process.argv.includes('--dev');
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist/assets', { recursive: true });
const r = await Bun.build({ entrypoints: ['src/main.ts'], outdir: 'dist', naming: 'game.js', minify: !dev, target: 'browser', sourcemap: dev ? 'inline' : 'none', define: { PORTRAITS: JSON.stringify(readdirSync('assets/portraits').filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5))), 'process.env.NODE_ENV': '"production"' } });
if (!r.success) { for (const l of r.logs) console.error(l); process.exit(1); }
cpSync('public', 'dist', { recursive: true }); cpSync('assets', 'dist/assets', { recursive: true });
for (const n of ['ships', 'base']) writeFileSync(`dist/assets/models/${n}.bin`, Bun.gzipSync(readFileSync(`assets/models/${n}.bin`), { level: 9 }));
const files: string[] = []; const walk = (d: string) => { for (const f of readdirSync(d)) { const p = d + '/' + f; if (statSync(p).isDirectory()) walk(p); else files.push(p.slice(5)); } }; walk('dist');
const h = createHash('sha1'); let total = 0; for (const f of files.sort()) { const b = readFileSync('dist/' + f); total += b.length; h.update(f); h.update(b); } const ver = h.digest('hex').slice(0, 10);
const core = files.filter(f => !/voice\/|music\/|AGENTS|sw\.js$/.test(f)).map(f => './' + f);
if (existsSync('dist/sw.js')) writeFileSync('dist/sw.js', readFileSync('dist/sw.js', 'utf8').replace('__VER__', ver).replace('__CORE__', JSON.stringify(core)));
console.log(`dist ${(total / 1e6).toFixed(2)} MB, ${files.length} files, ${ver}`); if (total > 19.9e6) { console.error('OVER BUDGET'); process.exit(1); }
