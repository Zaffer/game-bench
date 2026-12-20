// bun tests/scratch/ui/page.ts — bundles stub-main.ts, serves it with static/ui.css + fonts, screenshots key scenes.
import { chromium } from 'playwright-core';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
const ROOT = join(import.meta.dir, '../../..'), OUT = join(ROOT, 'tests/out/ui');
mkdirSync(OUT, { recursive: true });
const b = await Bun.build({ entrypoints: [join(import.meta.dir, 'stub-main.ts')], target: 'browser', format: 'esm', define: { __DEV__: 'true' } });
if (!b.success) { console.error(b.logs); process.exit(1); }
const js = await b.outputs[0].text();
const html = (await Bun.file(join(ROOT, 'static/index.html')).text());
const server = Bun.serve({ port: 0, async fetch(req) {
  const p = new URL(req.url).pathname;
  if (p === '/' || p === '/index.html') return new Response(html, { headers: { 'content-type': 'text/html' } });
  if (p === '/game.js') return new Response(js, { headers: { 'content-type': 'text/javascript' } });
  if (p === '/ui.css') return new Response(Bun.file(join(ROOT, 'static/ui.css')));
  const m = /^\/assets\/fonts\/([a-z0-9-]+?)-latin-(\d+)-normal\.woff2$/.exec(p);
  if (m) return new Response(Bun.file(join(ROOT, 'node_modules/@fontsource', m[1], 'files', `${m[1]}-latin-${m[2]}-normal.woff2`)));
  return new Response('', { status: 404 });
} });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const shots: [string, number, number, string][] = [
  ['title-1280', 1280, 720, 'm=title'], ['game-1280', 1280, 720, 'm=game'], ['pause-1280', 1280, 720, 'm=pause'], ['settings-1280', 1280, 720, 'm=settings'],
  ['title-390', 390, 844, 'm=title&d=touch'], ['game-390', 390, 844, 'm=game&d=touch'], ['pause-390', 390, 844, 'm=pause&d=touch'],
  ['title-3440', 3440, 1440, 'm=title'], ['game-3440', 3440, 1440, 'm=game&b=kindle'], ['pause-3440', 3440, 1440, 'm=pause'],
  ['game-844', 844, 390, 'm=game&d=touch'], ['help-844', 844, 390, 'm=help&d=touch'], ['game-5120', 5120, 1440, 'm=game'],
];
const only = process.argv[2];
for (const [name, w, h, qs] of shots) {
  if (only && !name.includes(only)) continue;
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => console.error(name, 'PAGE ERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.error(name, m.text()); });
  await page.goto(`http://localhost:${server.port}/?${qs}`);
  await page.waitForTimeout(2600);
  await page.screenshot({ path: join(OUT, name + '.png') });
  await page.close();
  console.log('shot', name);
}
await browser.close(); server.stop(true);
