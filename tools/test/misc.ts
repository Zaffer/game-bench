// Save/continue, service worker, touch layout, fishing, pet, farm checks in a real browser.
import { chromium } from 'playwright-core';
import { serve } from '../serve';
const srv = serve(0); const base = `http://localhost:${srv.port}/`;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
const page = await ctx.newPage(); let errs = 0;
page.on('console', (m) => { if (m.type() === 'error' && !/404|relay|WebSocket/.test(m.text())) { errs++; console.log('[error]', m.text().slice(0, 300)); } });
page.on('pageerror', (e) => { errs++; console.log('[pageerror]', e.message, (e.stack ?? '').split('\n').slice(1, 3).join(' | ')); });
const ready = () => page.waitForFunction(() => (window as any).wrecklight?.ready === true, null, { timeout: 30000 });
// --- 1. save / continue
await page.goto(base + '?autostart=1'); await ready();
await page.evaluate(`(()=>{const g=wrecklight.game,w=g.world,p=g.locals[0].ent,c=p.pl.char; w.story.stage='leads'; w.flags.surge1=1; w.flags.town_intro=1; w.story.beacons.beacon2=1; w.story.respawnAt='beacon2'; w.timeFrozen=false; c.brass=321; c.level=5; c.skills=['flaskfire','net']; c.slots=['net',null,'flaskfire']; g.saveNow(); return localStorage.getItem('wrecklight:save').length})()`).then((n) => console.log('save bytes', n));
await page.goto(base + '?autostart=1&continue=1'); await ready(); await page.waitForTimeout(600);
console.log('continued:', JSON.stringify(await page.evaluate(`(()=>{const g=wrecklight.game,w=g.world,p=g.locals[0].ent,c=p.pl.char;return {stage:w.story.stage,brass:c.brass,level:c.level,slots:c.slots,pos:[+p.x.toFixed(0),+p.y.toFixed(0)],beacon2:w.story.beacons.beacon2, lit: w.zone.propByTag('beacon2').model, keys:Object.keys(localStorage)}})()`)));
// --- 2. service worker + manifest
await page.waitForTimeout(2500);
console.log('sw:', JSON.stringify(await page.evaluate(`(async()=>{const r=await navigator.serviceWorker.getRegistration('./');const ks=await caches.keys();let n=0;for(const k of ks){n+=(await (await caches.open(k)).keys()).length}return {scope:r&&r.scope.replace(location.origin,''),active:!!(r&&(r.active||r.installing||r.waiting)),caches:ks,entries:n}})()`)));
console.log('manifest:', JSON.stringify(await page.evaluate(`fetch('manifest.webmanifest').then(r=>r.json()).then(m=>({name:m.name,start:m.start_url,scope:m.scope,display:m.display,icons:m.icons.length}))`)));
// --- 3. fishing, pet, farm
await page.evaluate(`(()=>{const g=wrecklight.game,w=g.world,p=g.locals[0].ent; wrecklight.debug.time(0.65); const m=w.zone.markers.fish2; wrecklight.debug.tp(m.x-0.8,m.y-0.8);})()`); await page.waitForTimeout(2500);
await page.keyboard.press('KeyE'); await page.waitForTimeout(900); await page.screenshot({ path: '.cache/shots/m_fish.png' });
console.log('fishing:', JSON.stringify(await page.evaluate(`(()=>{const p=wrecklight.game.locals[0].ent.pl;return {ps:p.ps,fish:p.fish,menu:wrecklight.game.ui.menu&&wrecklight.game.ui.menu.name}})()`)));
await page.waitForTimeout(4500); await page.keyboard.press('KeyE'); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
await page.evaluate(`(()=>{const g=wrecklight.game,w=g.world; wrecklight.menu('pet','otter'); wrecklight.menu('plant',0,'a'); wrecklight.menu('plant',1,'c'); w.flags.plot0.d-=1; w.flags.plot1.d-=2; wrecklight.debug.tp(19.5,116.5);})()`); await page.waitForTimeout(1200); await page.screenshot({ path: '.cache/shots/m_farm.png' });
// --- 4. touch layout (phone)
const tctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
const tp = await tctx.newPage(); tp.on('pageerror', (e) => { errs++; console.log('[touch pageerror]', e.message); });
await tp.goto(base + '?autostart=1&nosw=1'); await tp.waitForFunction(() => (window as any).wrecklight?.ready === true); await tp.waitForTimeout(500);
await tp.touchscreen.tap(200, 250); await tp.waitForTimeout(700); await tp.screenshot({ path: '.cache/shots/m_touch.png' });
console.log('touch:', JSON.stringify(await tp.evaluate(`({cls:document.body.className, dev:wrecklight.game.locals[0].dev.type, scale:wrecklight.game.renderer.scale, vw:wrecklight.game.renderer.vw})`)));
console.log('errors', errs); await browser.close(); srv.stop(true);
