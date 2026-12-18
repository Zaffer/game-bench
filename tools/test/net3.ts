// Longer online test: host autoplays the opening; guest follows, fights, uses menus. Reports sync errors.
import { chromium } from 'playwright-core';
import { serve } from '../serve';
const srv = serve(0); const room = 'T' + Math.random().toString(36).slice(2, 6).toUpperCase();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
let errs = 0;
const mk = async (name: string, q: string) => { const p = await ctx.newPage(); p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) { errs++; console.log(`[${name}]`, m.text().slice(0, 300)); } }); p.on('pageerror', (e) => { errs++; console.log(`[${name} pageerror]`, e.message, (e.stack ?? '').split('\n').slice(1, 4).join(' | ')); }); await p.goto(`http://localhost:${srv.port}/?nosw=1&net=bc&${q}`); await p.waitForFunction(() => (window as any).wrecklight?.ready === true, null, { timeout: 30000 }); return p; };
const A = await mk('host', `autostart=1&room=${room}`); await A.evaluate('wrecklight.game.hostOnline()'); await A.waitForTimeout(400);
const B = await mk('guest', ''); await B.evaluate(`wrecklight.game.joinOnline('${room}')`); await B.waitForTimeout(2000);
const st = (p: any) => p.evaluate('(()=>{const g=wrecklight.game,w=g.world;const me=g.locals[0]&&g.locals[0].ent;return {role:g.net.role,ents:w.ents.length,pl:w.players.length,zone:w.zone.id,stage:w.story.stage,me:me&&[+me.x.toFixed(1),+me.y.toFixed(1),me.hp,me.maxHp],lvl:me&&me.pl.char.level,bag:me&&me.pl.char.bag.length,skills:me&&me.pl.char.skills.length,tide:+w.tide.toFixed(2),menu:g.ui.menu&&g.ui.menu.name}})()');
await A.evaluate('wrecklight.autoplay(true); wrecklight.speed(3)');
// the guest tab stays in front (so it renders); the host runs from its worker tick
for (let i = 0; i < 10; i++) {
  await B.bringToFront();
  // guest: follow the host and swing
  await B.evaluate('(()=>{const g=wrecklight.game;g.__f=g.__f||setInterval(()=>{const w=g.world;const me=g.locals[0]&&g.locals[0].ent;const h=w.players.find(p=>p!==me);if(!me||!h)return;const dx=h.x-me.x,dy=h.y-me.y;const d=Math.hypot(dx,dy);const sx=(dx-dy),sy=(dx+dy)/2;const K=g.input.keys;K.clear();if(d>2.5){if(sx>0.3)K.add("KeyD");if(sx<-0.3)K.add("KeyA");if(sy>0.2)K.add("KeyS");if(sy<-0.2)K.add("KeyW");}g.input.kbm.pressedLatch|=1;},120)})()');
  await B.waitForTimeout(4000);
  console.log(i, 'host ', JSON.stringify(await st(A))); console.log(i, 'guest', JSON.stringify(await st(B)));
}
await B.screenshot({ path: '.cache/shots/net3_guest.png' });
// guest menu action round trip: open gear menu, equip first bag item if any
console.log('guest act:', JSON.stringify(await B.evaluate('(()=>{const g=wrecklight.game;const c=g.locals[0].ent.pl.char;const it=c.bag[0];if(it){g.act("equip",g.locals[0].slot,it.id);return "equip "+it.name}return "bag empty"})()')));
await B.waitForTimeout(1500); console.log('guest weapon after:', await B.evaluate('wrecklight.game.locals[0].ent.pl.char.gear.weapon.name'));
console.log('errors:', errs);
await browser.close(); srv.stop(true);
