// Screenshot/eval helper (self-serving).
// bun tools/shot.js <dir> <page[?query]> <out.png> [--w 1280] [--h 720] [--wait 1500] [--eval "js expr"] [--wgpu] [--touch] [--dpr 1] [--wait2 300]
import { chromium } from 'playwright-core';
import { makeServer } from './serve.js';
import { join } from 'node:path';
const a = process.argv.slice(2);
const [dir, page_, out] = a;
const opt = (n, d) => { const i = a.indexOf('--' + n); return i >= 0 ? a[i + 1] : d; };
const flag = (n) => a.includes('--' + n);
const srv = makeServer(join(process.cwd(), dir), 0);
const args = ['--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'];
if (flag('wgpu')) args.push('--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan'); // software WebGPU (slow, for shader validation). Default = hardware WebGL2 fallback.
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args });
const ctx = await browser.newContext({ viewport: { width: +opt('w', 1280), height: +opt('h', 720) }, hasTouch: flag('touch'), isMobile: flag('touch'), deviceScaleFactor: +opt('dpr', 1) });
const page = await ctx.newPage();
page.on('console', (m) => { const t = m.text(); if (!/Download the React|DevTools/.test(t)) console.log(`[${m.type()}] ${t}`); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message, e.stack?.split('\n').slice(0, 4).join(' | ')));
await page.goto(`http://localhost:${srv.port}/${page_}`);
await page.waitForTimeout(+opt('wait', 1500));
const ev = opt('eval', null);
if (ev) { try { console.log('[eval]', JSON.stringify(await page.evaluate(ev))); } catch (e) { console.log('[eval error]', e.message); } await page.waitForTimeout(+opt('wait2', 300)); }
if (out && out !== '-') await page.screenshot({ path: out });
await browser.close();
srv.stop(true);
