// Gamepad test with a mocked standard gamepad (two pads → couch co-op drop-in).
import { chromium } from 'playwright-core';
import { serve } from '../serve';
const srv = serve(0);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage(); let errs = 0;
page.on('pageerror', (e) => { errs++; console.log('[pageerror]', e.message, (e.stack ?? '').split('\n').slice(1, 3).join(' | ')); });
await page.addInitScript(() => {
  const mk = (i: number) => ({ index: i, id: 'Mock Pad ' + i, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })), vibrationActuator: { playEffect: () => { (window as any).__rumbles = ((window as any).__rumbles || 0) + 1; return Promise.resolve('complete'); } } });
  (window as any).__pads = [mk(0), mk(1), null, null]; (window as any).__padOn = [false, false];
  navigator.getGamepads = () => (window as any).__pads.map((p: any, i: number) => ((window as any).__padOn[i] ? p : null)) as any;
  (window as any).pad = (i: number, o: any) => { (window as any).__padOn[i] = true; const p = (window as any).__pads[i]; if (o.axes) p.axes = o.axes; if (o.btn !== undefined) { p.buttons.forEach((b: any) => { b.pressed = false; b.value = 0; }); for (const k of [].concat(o.btn)) { p.buttons[k].pressed = true; p.buttons[k].value = 1; } } p.timestamp++; };
});
await page.goto(`http://localhost:${srv.port}/?nosw=1`); await page.waitForFunction(() => (window as any).wrecklight?.ready === true);
const tap = async (i: number, b: number | number[], ms = 90) => { await page.evaluate(`pad(${i},{btn:${JSON.stringify([].concat(b as any))}})`); await page.waitForTimeout(ms); await page.evaluate(`pad(${i},{btn:[]})`); await page.waitForTimeout(90); };
const info = () => page.evaluate(`(()=>{const g=wrecklight.game;const f=document.querySelector('.f.focus');const l=g.locals;return {state:g.state,menu:g.ui.menu&&g.ui.menu.name,focus:f&&f.textContent.slice(0,24),epi:g.ui.epiOpen,locals:l.map(x=>[x.slot,x.dev.id,+x.ent.x.toFixed(1),+x.ent.y.toFixed(1),x.ent.anim,x.ent.pl.ps]),rumbles:window.__rumbles||0}})()`);

// two panels at once: both pads open their sea-bags, each drives only its own
await tap(0, 0); await page.waitForTimeout(500); await tap(0, 0); await page.waitForTimeout(1800);
await tap(1, 0); await page.waitForTimeout(700); await tap(1, 0); await page.waitForTimeout(300);
const st = () => page.evaluate(`(()=>{const u=wrecklight.game.ui;return {n:u.menus.size,m:[...u.menus.values()].map(m=>[m.slot,m.name,m.tab,m.focus]),locals:wrecklight.game.locals.length,blocking:!!u.blockingMenu(),tick:wrecklight.game.world.tick}})()`);
console.log('joined:', JSON.stringify(await st()));
await tap(0, 9); await page.waitForTimeout(250); console.log('pad0 start:', JSON.stringify(await st()));
await tap(1, 9); await page.waitForTimeout(250); console.log('pad1 start:', JSON.stringify(await st()));
await tap(1, 5); await page.waitForTimeout(200); await tap(1, 5); await page.waitForTimeout(200); console.log('pad1 RB x2 (tabs):', JSON.stringify(await st()));
await tap(0, 13); await page.waitForTimeout(200); console.log('pad0 dpad down:', JSON.stringify(await st()));
await tap(0, 1); await page.waitForTimeout(250); console.log('pad0 B (close own):', JSON.stringify(await st()));
await page.evaluate('pad(0,{axes:[-1,0,0,0]})'); const p0 = await page.evaluate('wrecklight.game.locals[0].ent.x'); await page.waitForTimeout(600); const p1 = await page.evaluate('wrecklight.game.locals[0].ent.x'); await page.evaluate('pad(0,{axes:[0,0,0,0]})'); console.log('pad0 walks while pad1 panel open:', (p1 as number) !== (p0 as number), 'pad1 still:', JSON.stringify(await st()));
await tap(1, 1); await page.waitForTimeout(250); console.log('pad1 B:', JSON.stringify(await st()));
console.log('errors', errs);
await browser.close(); srv.stop(true);
