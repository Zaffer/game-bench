import { chromium } from 'playwright-core';
import { serve } from '../serve';
const srv = serve(0);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const q of ['agent=1', 'autostart=1']) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs: string[] = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://localhost:${srv.port}/?${q}&nosw=1`); await page.waitForFunction(() => (window as any).wrecklight?.ready === true);
  const t0 = Date.now();
  const res = await Promise.race([page.evaluate(async () => {
    const wl = (window as any).wrecklight; if (!wl.game.locals.length) await wl.start(); await new Promise((r) => setTimeout(r, 1500));
    const w = wl.game.world; w.flags.surge1 = 1; w.flags.town_intro = 1; w.flags.has_lamp = 1; w.flags.long_ebb = 1; wl.debug.stage('choice'); wl.debug.zone('trench', 30, 24);
    const p = w.players[0]; p.pl.char.xp = 1e6; w.giveXp(1);   // forces a level-up (knack offer) just before the choice
    const log: any[] = []; let n = 0;
    while (!wl.state().storyComplete && n < 8) { const t = performance.now(); await wl.command('objective', 12); n++; log.push([Math.round(performance.now() - t), wl.state().stage, wl.game.ui.menu ? wl.game.ui.menu.name : '-', wl.game.ui.epiOpen]); }
    const t = performance.now(); await wl.command('objective', 5); log.push(['after', Math.round(performance.now() - t), wl.game.ui.epiOpen]);
    return { done: wl.state().storyComplete, n, log, title: document.title };
  }), new Promise((r) => setTimeout(() => r('HUNG'), 150000))]);
  console.log(q, JSON.stringify(res), 'secs', ((Date.now() - t0) / 1000).toFixed(0), 'errors', errs.length, errs[0] ?? '');
  await page.close();
}
await browser.close(); srv.stop(true);
