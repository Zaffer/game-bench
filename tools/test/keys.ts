// Keyboard-only menu navigation check.
import { chromium } from 'playwright-core';
import { serve } from '../serve';
const srv = serve(0);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage(); let errs = 0;
page.on('pageerror', (e) => { errs++; console.log('[pageerror]', e.message, (e.stack ?? '').split('\n').slice(1, 3).join(' | ')); });
await page.goto(`http://localhost:${srv.port}/?nosw=1`); await page.waitForFunction(() => (window as any).wrecklight?.ready === true);
const info = () => page.evaluate(`(()=>{const g=wrecklight.game;const f=document.querySelector('.f.focus');return {state:g.state,menu:g.ui.menu&&g.ui.menu.name,tab:g.ui.menu&&g.ui.menu.tab,focus:f&&f.textContent.slice(0,30),title:g.ui.titleOpen,epi:g.ui.epiOpen}})()`);
const press = async (k: string, n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.press(k); await page.waitForTimeout(120); } };
console.log('title', JSON.stringify(await info())); await press('ArrowDown'); console.log('down', JSON.stringify(await info())); await press('ArrowUp'); await press('Enter'); await page.waitForTimeout(400);
console.log('after set sail', JSON.stringify(await info())); await press('Enter'); await page.waitForTimeout(1500); console.log('intro skipped', JSON.stringify(await info()));
await page.evaluate(`(()=>{const g=wrecklight.game,w=g.world,p=g.locals[0].ent,c=p.pl.char; c.haul=[2,2,2]; wrecklight.menu('crates'); c.skills=['flaskfire','net','whirl']; c.pendingKnacks=0; g.ui.close&&0;})()`);
await press('Tab'); console.log('tab', JSON.stringify(await info())); await press('ArrowRight', 2); console.log('right x2', JSON.stringify(await info())); await press('Enter'); console.log('enter(equip)', JSON.stringify(await info()), await page.evaluate('wrecklight.game.locals[0].ent.pl.char.gear.weapon.name'));
await press('KeyE'); console.log('E → next tab', JSON.stringify(await info())); await press('KeyE'); console.log('E', JSON.stringify(await info())); await press('ArrowDown', 2); await press('Enter'); await press('ArrowUp', 3); await press('Enter'); console.log('skill assign', JSON.stringify(await info()), JSON.stringify(await page.evaluate('wrecklight.game.locals[0].ent.pl.char.slots')));
await press('KeyQ'); await press('Escape'); console.log('esc', JSON.stringify(await info())); await press('Escape'); console.log('pause', JSON.stringify(await info())); await press('Escape'); console.log('unpause', JSON.stringify(await info()));
await page.screenshot({ path: '.cache/shots/keys.png' }); console.log('errors', errs); await browser.close(); srv.stop(true);
