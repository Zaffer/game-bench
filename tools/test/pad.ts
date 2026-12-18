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
// title with pad 0: dpad down/up, A to start
await tap(0, 13); console.log('title dpad down:', JSON.stringify(await info())); await tap(0, 12); await tap(0, 0); await page.waitForTimeout(500); console.log('A = set sail:', JSON.stringify(await info()));
await tap(0, 0); await page.waitForTimeout(1600); console.log('intro skipped:', JSON.stringify(await info()));
// move with left stick (screen-left), then X attack, A roll
await page.evaluate('pad(0,{axes:[-1,0,0,0]})'); await page.waitForTimeout(700); console.log('stick left:', JSON.stringify(await info())); await page.evaluate('pad(0,{axes:[0,0,0,0]})');
await tap(0, 2, 60); await page.waitForTimeout(60); console.log('X attack:', JSON.stringify(await info())); await page.waitForTimeout(500);
await page.evaluate('pad(0,{axes:[0,1,0,0]})'); await tap(0, 0, 60); console.log('A roll:', JSON.stringify(await info())); await page.evaluate('pad(0,{axes:[0,0,0,0]})'); await page.waitForTimeout(400);
// right stick aim + attack: facing should follow the right stick
await page.evaluate('pad(0,{axes:[0,0,1,0]})'); await tap(0, 2, 60); console.log('RS aim right + X: face', await page.evaluate('+wrecklight.game.locals[0].ent.face.toFixed(2)')); await page.evaluate('pad(0,{axes:[0,0,0,0]})');
// second pad joins with A
await tap(1, 0); await page.waitForTimeout(300); console.log('pad 2 joined:', JSON.stringify(await info()));
// start opens menu for pad 0; bumpers switch tabs; B closes
await tap(0, 9); console.log('start menu:', JSON.stringify(await info())); await tap(0, 5); console.log('RB tab:', await page.evaluate('wrecklight.game.ui.menu&&wrecklight.game.ui.menu.tab')); await tap(0, 1); console.log('B close:', JSON.stringify(await info()));
await page.screenshot({ path: '.cache/shots/pad.png' }); console.log('errors', errs); await browser.close(); srv.stop(true);
