// Capture a burst of frames during real keyboard combat to inspect animation + hit feedback.
import { chromium } from 'playwright-core';
import { serve } from '../serve';
const srv = serve(0);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://localhost:${srv.port}/?nosw=1&autostart=1`); await page.waitForFunction(() => (window as any).wrecklight?.ready === true);
await page.waitForTimeout(800);
// walk toward the crabs (west = screen left-up)
await page.keyboard.down('KeyA'); await page.waitForTimeout(1500); await page.keyboard.up('KeyA');
const clip = { x: 280, y: 110, width: 400, height: 300 };
const files: string[] = [];
const snap = async (n: string) => { const f = `.cache/shots/burst_${n}.png`; await page.screenshot({ path: f, clip }); files.push(f); };
for (let k = 0; k < 3; k++) { await page.keyboard.press('KeyJ'); for (let i = 0; i < 3; i++) { await snap(`${k}${i}`); await page.waitForTimeout(45); } await page.waitForTimeout(120); }
await page.keyboard.down('KeyK'); await page.waitForTimeout(500); await snap('h0'); await page.keyboard.up('KeyK'); await page.waitForTimeout(60); await snap('h1'); await page.waitForTimeout(70); await snap('h2');
await page.keyboard.down('KeyD'); await page.keyboard.press('Space'); await page.waitForTimeout(60); await snap('r0'); await page.waitForTimeout(80); await snap('r1'); await page.waitForTimeout(80); await snap('r2'); await page.keyboard.up('KeyD');
console.log(JSON.stringify(await page.evaluate('(()=>{const s=wrecklight.state();return {p:s.player, n:s.nearby.slice(0,4)}})()')).slice(0, 600));
await browser.close(); srv.stop(true);
const n = files.length; const cols = 6;
Bun.spawnSync(['ffmpeg', '-loglevel', 'error', '-y', ...files.flatMap((f) => ['-i', f]), '-filter_complex', `xstack=inputs=${n}:layout=${files.map((_, i) => `${(i % cols) * 400}_${Math.floor(i / cols) * 300}`).join('|')}`, '.cache/shots/burst.png']);
console.log('sheet .cache/shots/burst.png');
