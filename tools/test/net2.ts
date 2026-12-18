// Two-tab online test over BroadcastChannel: host + guest in one browser context.
import { chromium } from 'playwright-core';
import { serve } from '../serve';
const srv = serve(0); const room = 'T' + Math.random().toString(36).slice(2, 6).toUpperCase();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
const mk = async (name: string, q: string) => { const p = await ctx.newPage(); p.on('console', (m) => { if (m.type() === 'error' || m.text().startsWith('[wrecklight]')) console.log(`[${name}]`, m.text().slice(0, 300)); }); p.on('pageerror', (e) => console.log(`[${name} pageerror]`, e.message, (e.stack ?? '').split('\n').slice(1, 4).join(' | '))); await p.goto(`http://localhost:${srv.port}/?nosw=1&net=bc&${q}`); await p.waitForFunction(() => (window as any).wrecklight?.ready === true, null, { timeout: 30000 }); return p; };
const A = await mk('host', `autostart=1&room=${room}`);
await A.evaluate('wrecklight.game.hostOnline()'); await A.waitForTimeout(500);
const B = await mk('guest', '');
await B.evaluate(`wrecklight.game.joinOnline('${room}')`);
await B.waitForTimeout(2500);
const st = async (p: any) => p.evaluate('(()=>{const g=wrecklight.game,w=g.world;const me=g.locals[0]&&g.locals[0].ent;return {state:g.state,role:g.net.role,status:g.online.status,ents:w.ents.length,players:w.players.length,zone:w.zone.id,me:me&&[+me.x.toFixed(1),+me.y.toFixed(1),me.hp,me.maxHp,me.model,me.anim],fps:g.fpsText}})()');
console.log('host ', JSON.stringify(await st(A))); console.log('guest', JSON.stringify(await st(B)));
// guest walks left and attacks; host autoplays
await B.bringToFront(); await B.keyboard.down('KeyA'); await B.waitForTimeout(1200); await B.keyboard.up('KeyA'); await B.keyboard.press('KeyJ'); await B.waitForTimeout(300);
console.log('guest after move', JSON.stringify(await st(B)));
console.log('host sees players', JSON.stringify(await A.evaluate('wrecklight.game.world.players.map(p=>[p.pl.slot,+p.x.toFixed(1),+p.y.toFixed(1),p.anim,p.pl.online])')));
await A.evaluate('wrecklight.autoplay(true); wrecklight.speed(1)'); await B.waitForTimeout(6000);
console.log('host ', JSON.stringify(await st(A))); console.log('guest', JSON.stringify(await st(B)));
await A.screenshot({ path: '.cache/shots/net_host.png' }); await B.screenshot({ path: '.cache/shots/net_guest.png' });
await browser.close(); srv.stop(true);
