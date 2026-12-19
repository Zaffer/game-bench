// Trailer capture: plays each staged scene in the real game with a virtual clock and saves one screenshot per video frame (30 fps),
// plus the scene's audio-call log. Usage: bun tools/trailer/capture.ts [scene ...]   → .cache/trailer/<scene>/%05d.jpg, audio.json, sheet.jpg
import { chromium } from 'playwright-core';
import { mkdirSync, rmSync, writeFileSync, cpSync, existsSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { SCENES, type Scene } from './scenes';
const ROOT = join(import.meta.dir, '..', '..'); const OUT = join(ROOT, '.cache/trailer'); const SITE = join(OUT, 'site');
export const FPS = 30;
// a copy of dist/ with the capture build of game.js
rmSync(SITE, { recursive: true, force: true }); mkdirSync(SITE, { recursive: true }); cpSync(join(ROOT, 'dist'), SITE, { recursive: true, filter: (s) => !/trailer\.mp4$/.test(s) });
const res = await Bun.build({ entrypoints: [join(ROOT, 'tools/trailer/entry.ts')], outdir: SITE, naming: 'game.js', target: 'browser', format: 'esm', minify: true, define: { 'process.env.NODE_ENV': '"production"' } });
if (!res.success) { for (const l of res.logs) console.error(l); process.exit(1); }
const srv = Bun.serve({ port: 0, async fetch(req) {
  let p = decodeURIComponent(new URL(req.url).pathname); if (p.endsWith('/')) p += 'index.html';
  const f = Bun.file(join(SITE, normalize(p))); if (!(await f.exists())) return new Response('not found', { status: 404 });
  if (p.endsWith('index.html')) return new Response((await f.text()).replace('<head>', "<head><script>Object.defineProperty(Navigator.prototype,'getGamepads',{value:function(){return []},configurable:true});</script>"), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  return new Response(f);
} });
const want = process.argv.slice(2); const todo = SCENES.filter((s) => !want.length || want.includes(s.name));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio'] });
const HIDE = '.hintbox,.obj,.arrow,.toasts,.fps,.prompt{display:none!important}';
async function run(sc: Scene) {
  const dir = join(OUT, sc.name); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', (e) => console.log(`[${sc.name}] pageerror`, e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log(`[${sc.name}] console`, m.text().slice(0, 300)); });
  await page.clock.install({ time: 0 });
  await page.goto(`http://localhost:${srv.port}/?nosw=1&${sc.q ?? 'autostart=1'}`); await page.waitForFunction(() => (window as any).wrecklight?.ready === true);
  await page.addStyleTag({ content: (sc.css ?? HIDE) + ' *{cursor:none!important}' });
  // from here on the harness owns time: one call of __frame() is exactly one video frame (two 60 Hz ticks)
  await page.evaluate(`(() => { const g = wrecklight.game; const orig = Object.getPrototypeOf(g).loop.bind(g); let T = g.last; g.loop = () => {}; window.__f = -1; window.__each = null;
    window.__frame = (f) => { window.__f = f; window.__vt = f < 0 ? -1 : f * 1000 / ${FPS}; if (window.__each) window.__each(f); T += 1000 / ${FPS} + 1e-4; orig(T); }; })()`);
  await page.clock.pauseAt(3600000);
  const r = await page.evaluate(sc.setup); if (r !== undefined && r !== null && r !== 1) console.log(`[${sc.name}] setup →`, JSON.stringify(r).slice(0, 400));
  const step = async (f: number) => { await page.clock.runFor(f % 3 === 2 ? 34 : 33); await page.evaluate(`__frame(${f})`); };
  for (let i = 0; i < (sc.warm ?? 30); i++) await step(-1);
  if (sc.at) { const r2 = await page.evaluate(sc.at); if (r2 !== undefined && r2 !== null && r2 !== 1) console.log(`[${sc.name}] at →`, JSON.stringify(r2).slice(0, 400)); }
  for (let f = 0; f < sc.frames; f++) { await step(f); await page.screenshot({ path: join(dir, String(f).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 95 }); }
  writeFileSync(join(dir, 'audio.json'), JSON.stringify(await page.evaluate('window.__alog')));
  await page.close();
  // contact sheet: eight frames spread over the scene
  const n = 8, picks = Array.from({ length: n }, (_, i) => Math.min(sc.frames - 1, Math.round((i + 0.5) * sc.frames / n)));
  const args = ['-loglevel', 'error', '-y']; for (const p of picks) args.push('-i', join(dir, String(p).padStart(5, '0') + '.jpg'));
  args.push('-filter_complex', picks.map((_, i) => `[${i}]scale=480:270[s${i}]`).join(';') + ';' + picks.map((_, i) => `[s${i}]`).join('') + `xstack=inputs=${n}:layout=0_0|480_0|960_0|1440_0|0_270|480_270|960_270|1440_270`, '-q:v', '3', join(dir, 'sheet.jpg'));
  Bun.spawnSync(['ffmpeg', ...args]);
  console.log(`scene ${sc.name}: ${sc.frames} frames`);
}
// a few scenes at a time: each is its own page
const PAR = +(process.env.PAR ?? 4); let k = 0;
await Promise.all(Array.from({ length: PAR }, async () => { while (k < todo.length) await run(todo[k++]); }));
await browser.close(); srv.stop(true);
if (!existsSync(join(OUT, 'site'))) console.log('?');
