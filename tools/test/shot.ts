// Screenshot / scripted-run harness. Usage:
//   bun tools/test/shot.ts out.png [--size 1280x720] [--q "autostart=1"] [--wait 2000] [--js "code"] [--js2 "code after wait"] [--wait2 ms] [--touch]
import { chromium } from 'playwright-core';
import { serve } from '../serve';
const a = process.argv.slice(2); const out = a[0];
const opt = (k: string, d: string) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const [W, H] = opt('--size', '1280x720').split('x').map(Number);
const srv = serve(0);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: [...(process.env.GPU === 'vulkan' ? ['--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface'] : process.env.GPU === 'sw' ? ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'] : ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist']), '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +opt('--dpr', '1'), hasTouch: a.includes('--touch'), isMobile: a.includes('--touch') });
const page = await ctx.newPage();
const errs: string[] = [];
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning' || t.startsWith('[wrecklight]') || a.includes('--log')) console.log(`[${m.type()}] ${t}`.slice(0, 600)); if (m.type() === 'error') errs.push(t); });
page.on('pageerror', (e) => { console.log('[pageerror]', e.message, '\n', (e.stack ?? '').split('\n').slice(0, 6).join('\n')); errs.push(e.message); });
await page.goto(`http://localhost:${srv.port}/?nosw=1&${opt('--q', 'autostart=1')}`);
await page.waitForFunction(() => (window as any).wrecklight?.ready === true, null, { timeout: 30000 }).catch(() => console.log('!! not ready after 30s'));
if (a.includes('--js')) console.log('js:', JSON.stringify(await page.evaluate(opt('--js', ''))).slice(0, 2000));
await page.waitForTimeout(+opt('--wait', '1500'));
if (a.includes('--js2')) { console.log('js2:', JSON.stringify(await page.evaluate(opt('--js2', ''))).slice(0, 3000)); await page.waitForTimeout(+opt('--wait2', '500')); }
await page.screenshot({ path: out, type: out.endsWith('.jpg') ? 'jpeg' : 'png', quality: out.endsWith('.jpg') ? 90 : undefined });
console.log('shot →', out, errs.length ? `(${errs.length} errors)` : '(no errors)');
await browser.close(); srv.stop(true);
