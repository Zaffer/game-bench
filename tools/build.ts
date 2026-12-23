// bun run build → dist/
import { cpSync, rmSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { createHash } from 'crypto';
import { shuffle, unshuffle } from '../src/core/shuf';
const root = new URL('..', import.meta.url).pathname; process.chdir(root); const dev = process.argv.includes('--dev'); const out = dev ? '.cache/dist' : 'dist';
rmSync(out, { recursive: true, force: true }); mkdirSync(out + '/assets', { recursive: true });
const r = await Bun.build({ entrypoints: ['src/main.ts'], outdir: out, naming: 'game.js', minify: !dev, target: 'browser', sourcemap: dev ? 'inline' : 'none', define: { DEV: String(dev), PORTRAITS: JSON.stringify(readdirSync('assets/portraits').sort().filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5))), 'process.env.NODE_ENV': '"production"' } });
if (!r.success) { for (const l of r.logs) console.error(l); process.exit(1); }
cpSync('public', out, { recursive: true }); cpSync('assets', out + '/assets', { recursive: true });
for (const n of ['ships', 'base']) { const j = JSON.parse(readFileSync(`assets/models/${n}.json`, 'utf8')); const raw = new Uint8Array(readFileSync(`assets/models/${n}.bin`)), sh = shuffle(j, raw), back = new Uint8Array(unshuffle(j, sh)); if (Buffer.compare(back, raw.subarray(0, back.length))) throw new Error(`${n} does not survive the round trip`); writeFileSync(`${out}/assets/models/${n}.bin`, Bun.gzipSync(sh, { level: 9 })); writeFileSync(`${out}/assets/models/${n}.json`, JSON.stringify({ ...j, sh: 1 })); }
const files: string[] = []; const walk = (d: string) => { for (const f of readdirSync(d).sort()) { const p = d + '/' + f; if (statSync(p).isDirectory()) walk(p); else files.push(p.slice(out.length + 1)); } }; walk(out);
const h = createHash('sha1'); let total = 0; for (const f of files.sort()) { const b = readFileSync(out + '/' + f); total += b.length; h.update(f); h.update(b); } const ver = h.digest('hex').slice(0, 10);
const core = files.filter(f => !/voice\/|music\/|AGENTS|sw\.js$/.test(f)).map(f => './' + f);
if (existsSync(out + '/sw.js')) writeFileSync(out + '/sw.js', readFileSync(out + '/sw.js', 'utf8').replace('__VER__', ver).replace('__CORE__', JSON.stringify(core)).replace('__REST__', JSON.stringify(files.filter(f => /voice\/|music\//.test(f)).map(f => './' + f))));
console.log(`${out} ${(total / 1e6).toFixed(2)} MB, ${files.length} files, ${ver}`); if (!dev && total > 19.9e6) { console.error('OVER BUDGET'); process.exit(1); }
