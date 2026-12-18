// Autoplay tour in a real browser: screenshots every N seconds → contact sheet. Usage: bun tools/test/tour.ts name [--speed 4] [--every 6] [--n 12] [--size 960x540] [--q extra] [--js code]
import { chromium } from 'playwright-core';
import { serve } from '../serve';
import { mkdirSync } from 'node:fs';
const a = process.argv.slice(2); const name = a[0] ?? 'tour';
const opt = (k: string, d: string) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const [W, H] = opt('--size', '960x540').split('x').map(Number); const n = +opt('--n', '12'), every = +opt('--every', '6');
const srv = serve(0); mkdirSync('.cache/shots', { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
let errs = 0; page.on('console', (m) => { if (m.type() === 'error') { errs++; if (errs < 12) console.log('[error]', m.text().slice(0, 400)); } else if (m.text().startsWith('[wrecklight]')) console.log(m.text()); });
page.on('pageerror', (e) => { errs++; if (errs < 12) console.log('[pageerror]', e.message, (e.stack ?? '').split('\n').slice(1, 4).join(' | ')); });
await page.goto(`http://localhost:${srv.port}/?nosw=1&autostart=1&autoplay=1&${opt('--q', '')}`);
await page.waitForFunction(() => (window as any).wrecklight?.ready === true, null, { timeout: 30000 });
await page.evaluate(`wrecklight.speed(${opt('--speed', '4')}); ${opt('--js', '')}`);
const files: string[] = [];
for (let i = 0; i < n; i++) {
  await page.waitForTimeout(every * 1000);
  const f = `.cache/shots/${name}_${String(i).padStart(2, '0')}.png`; await page.screenshot({ path: f }); files.push(f);
  const s: any = await page.evaluate('(()=>{const s=wrecklight.state();return {stage:s.stage,zone:s.zone,p:s.player&&[s.player.x,s.player.y,s.player.hp,s.player.level],fps:wrecklight.game.fpsText,done:s.storyComplete}})()');
  console.log(i, JSON.stringify(s));
}
await browser.close(); srv.stop(true);
const cols = +opt('--cols', '3'); const rows = Math.ceil(n / cols);
const proc = Bun.spawnSync(['ffmpeg', '-loglevel', 'error', '-y', ...files.flatMap((f) => ['-i', f]), '-filter_complex', `${files.map((_, i) => `[${i}]scale=${opt('--tile', '640:360')}[s${i}]`).join(';')};${files.map((_, i) => `[s${i}]`).join('')}xstack=inputs=${n}:layout=${files.map((_, i) => `${(i % cols) ? Array.from({ length: i % cols }, (_, k) => 'w' + k).join('+') : '0'}_${Math.floor(i / cols) ? Array.from({ length: Math.floor(i / cols) }, (_, k) => 'h' + k * cols).join('+') : '0'}`).join('|')}`, `.cache/shots/${name}.png`]);
if (proc.exitCode) console.log(proc.stderr.toString().slice(0, 500));
console.log(`sheet → .cache/shots/${name}.png  (${rows}x${cols}), errors: ${errs}`);
