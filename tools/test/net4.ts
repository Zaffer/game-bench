// Online: zone change, guest actions (knack, equip, rack), char sync, disconnect handling.
import { chromium } from 'playwright-core';
import { serve } from '../serve';
const srv = serve(0); const room = 'T' + Math.random().toString(36).slice(2, 6).toUpperCase();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } }); let errs = 0;
const mk = async (name: string, q: string) => { const p = await ctx.newPage(); p.on('console', (m) => { if (m.type() === 'error' && !/404|relay|WebSocket/.test(m.text())) { errs++; console.log(`[${name}]`, m.text().slice(0, 300)); } }); p.on('pageerror', (e) => { errs++; console.log(`[${name} pageerror]`, e.message, (e.stack ?? '').split('\n').slice(1, 4).join(' | ')); }); await p.goto(`http://localhost:${srv.port}/?nosw=1&net=bc&${q}`); await p.waitForFunction(() => (window as any).wrecklight?.ready === true, null, { timeout: 30000 }); return p; };
const A = await mk('host', `autostart=1&room=${room}`); await A.evaluate('wrecklight.game.hostOnline()'); await A.waitForTimeout(400);
const B = await mk('guest', ''); await B.evaluate(`wrecklight.game.joinOnline('${room}')`); await B.bringToFront(); await B.waitForTimeout(2000);
const g = (p: any, code: string) => p.evaluate(code);
// host grants progress; guest should see its own char update
await g(A, `(()=>{const w=wrecklight.game.world; w.story.stage='leads'; w.flags.surge1=1; w.flags.town_intro=1; w.giveXp(400); for(const p of w.players){p.pl.char.haul=[1,2]; p.pl.char.brass=500;} wrecklight.debug.zone('overworld',49.8,127.4); wrecklight.debug.god(1);})()`);
await B.waitForTimeout(1500);
console.log('guest char:', JSON.stringify(await g(B, `(()=>{const c=wrecklight.game.locals[0].ent.pl.char;return {lvl:c.level,offer:c.offer,haul:c.haul,brass:c.brass,stage:wrecklight.game.world.story.stage}})()`)));
await g(B, `wrecklight.game.act('chooseKnack', wrecklight.game.locals[0].slot, 0); wrecklight.game.act('pickRack', wrecklight.game.locals[0].slot, 'maul'); wrecklight.game.act('openCrates', wrecklight.game.locals[0].slot)`);
await B.waitForTimeout(1500);
console.log('guest after acts:', JSON.stringify(await g(B, `(()=>{const e=wrecklight.game.locals[0].ent,c=e.pl.char;return {knacks:c.knacks,weapon:c.gear.weapon.name,model:e.model,haul:c.haul,bag:c.bag.length}})()`)));
// zone change to the stern and back
await g(A, `wrecklight.debug.zone('stern', 6, 27)`); await B.waitForTimeout(1500);
console.log('guest zone:', JSON.stringify(await g(B, `(()=>{const w=wrecklight.game.world;const me=wrecklight.game.locals[0].ent;return {zone:w.zone.id,ents:w.ents.length,players:w.players.length,me:[+me.x.toFixed(1),+me.y.toFixed(1)],interior:w.zone.interior}})()`)));
await B.screenshot({ path: '.cache/shots/net4_guest.png' });
await g(A, `wrecklight.debug.zone('overworld', 44, 128)`); await B.waitForTimeout(1200);
console.log('guest back:', JSON.stringify(await g(B, `(()=>{const w=wrecklight.game.world;return {zone:w.zone.id,ents:w.ents.length}})()`)));
// host leaves → guest returns to title
await g(A, `wrecklight.game.leaveOnline()`); await B.waitForTimeout(1500);
console.log('guest after host left:', JSON.stringify(await g(B, `({state:wrecklight.game.state, role:wrecklight.game.net.role, guestSaved: !!localStorage.getItem('wrecklight:guest')})`)));
console.log('errors', errs); await browser.close(); srv.stop(true);
