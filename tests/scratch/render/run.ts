import { chromium } from 'playwright-core';
import { join } from 'node:path';
const dir = import.meta.dir;
const srv = Bun.serve({ port: 0, fetch(req) { const p = new URL(req.url).pathname; return new Response(Bun.file(join(dir, p === '/' ? 'index.html' : p))); } });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [name, w, h, dpr, qs] of [['hd', 1920, 1080, 1, ''], ['phone', 844, 390, 3, '?w=rain'], ['perf', 1920, 1080, 1, '?n=1500&day=1']] as const) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log(`[${name}] ${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on('pageerror', e => console.log(`[${name}] pageerror: ${e.message}`));
  await page.goto(`http://localhost:${srv.port}/index.html${qs}`);
  await page.waitForTimeout(2600);
  console.log(name, JSON.stringify(await page.evaluate(() => (window as any).stats)));
  await page.screenshot({ path: join(dir, `${name}.png`) });
  await ctx.close();
}
await b.close(); srv.stop(true);
