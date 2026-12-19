import { chromium } from 'playwright-core';
import { serve } from '../serve';
const srv = serve(0);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs: string[] = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); if (m.text().startsWith('[ar]')) console.log(m.text()); });
await page.goto(`http://localhost:${srv.port}/?agent=1&nosw=1`); await page.waitForFunction(() => (window as any).wrecklight?.ready === true);
const t0 = Date.now();
const res = await page.evaluate(async () => {
  const wl = (window as any).wrecklight; await wl.start(); wl.speed(8); const scenes: string[] = []; const zones: string[] = []; let n = 0;
  while (!wl.state().storyComplete && n < 90) { await wl.command('objective', 30); n++; if (n % 6 === 0) await wl.command('manage'); { const s0 = wl.state(); console.log('[ar] ' + n + ' ' + s0.zone + ':' + s0.stage + ' pos ' + Math.round(s0.player.x) + ',' + Math.round(s0.player.y) + ' hp ' + Math.round(s0.player.hp) + ' scene ' + (s0.scenePlaying ? s0.lastScene?.id : '-') + ' menu ' + (wl.game.ui.menu ? wl.game.ui.menu.name : '-') + ' cine ' + wl.game.world.cine.toFixed(1) + ' obj ' + (s0.objectives[0]?.text ?? '').slice(0, 40)); } const s = wl.state(); if (s.lastScene && scenes[scenes.length - 1] !== s.lastScene.id) scenes.push(s.lastScene.id); const zk = s.zone + ':' + s.stage; if (zones[zones.length - 1] !== zk) zones.push(zk); }
  const s = wl.state(); return { done: s.storyComplete, flag: wl.storyComplete, n, scenes, zones: zones.join(' > '), title: document.title, level: s.player.level, playtime: s.playtime ?? null };
});
console.log(JSON.stringify(res)); console.log('real seconds', ((Date.now() - t0) / 1000).toFixed(0), 'errors', errs.length, errs.slice(0, 3).join(' | '));
await browser.close(); srv.stop(true);
