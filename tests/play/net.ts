// Online co-op over real trystero (public relays): two separate browsers on the dev build.
// bun run tools/build.ts --dev --out .cache/dev-net && bun tests/play/net.ts
import { openGame } from '../harness';
const DIR = process.env.NET_DIR || '.cache/dev-net';
const vp = { width: 1280, height: 720 };
const H = await openGame({ dir: DIR, viewport: vp });
const C = await openGame({ dir: DIR, viewport: { width: 1024, height: 640 } });
const results: [string, boolean, string][] = [];
const check = (name: string, ok: boolean, detail = '') => { results.push([name, ok, detail]); console.log((ok ? '  ok   ' : '  FAIL ') + name + (detail ? '  ' + detail : '')); };
const he = <T>(code: string) => H.eval<T>(`(async()=>{ const D=window.__dbg, G=D.G; ${code} })()`);
const ce = <T>(code: string) => C.eval<T>(`(async()=>{ const D=window.__dbg, G=D.G; ${code} })()`);

// host: into the game
await H.sleep(800);
for (let i = 0; i < 40; i++) {
  const o = await H.observe();
  if (o && o.phase === 'playing') break;
  await H.tap('Enter'); await H.sleep(350);
}
check('host in game', (await H.observe()).phase === 'playing', 'players=' + await he<number>(`return G.players.length`));
await he(`D.god && D.god(true)`);

// host: start hosting
const t0 = Date.now();
await he(`G.net.host()`);
const code = await H.waitFor<string>(`(()=>{const n=window.__dbg.G.net; return n.state==='connected' && n.code})()` as any, 20000, 'host code');
check('host has code', !!code && String(code).length === 5, String(code) + ' in ' + (Date.now() - t0) + ' ms');

// guest: join by code
await C.sleep(500);
const t1 = Date.now();
await ce(`G.net.join(${JSON.stringify(code)})`);
const joined = await C.waitFor(`(()=>window.__dbg.G.net.state==='connected')()` as any, 30000, 'guest connected');
const joinMs = Date.now() - t1;
check('guest connected within 30 s', !!joined, joinMs + ' ms, state=' + await ce<string>(`return G.net.state+' '+G.net.error`));
const two = await H.waitFor(`(()=>window.__dbg.G.players.length===2)()` as any, 8000, 'host 2 players');
check('host has 2 players', !!two, 'players=' + await he<number>(`return G.players.length`));

// video + mirror
const v1 = await C.waitFor(`(()=>{const i=window.__dbg.G.net.info(); return i.video && i.video.w>0 && i.video.t>0 && i})()` as any, 15000, 'video');
await C.sleep(1000);
const v2 = await ce<any>(`return G.net.info()`);
check('guest video has size', !!v2.video && v2.video.w > 0 && v2.video.h > 0, v2.video ? v2.video.w + 'x' + v2.video.h : 'none');
check('guest video advances', !!v1 && v2.video.t > (v1 as any).video.t, `t ${(v1 as any)?.video?.t} -> ${v2.video?.t}`);
const mh = await ce<string>(`return G.net.mirrorHtml()`);
check('mirrored UI contains the HUD', /gw-hud|hud/i.test(mh), 'len=' + mh.length + ' mirrors=' + v2.mirrors);

// guest moves -> host P2 moves; measure key -> host frame latency
await H.sleep(2500);
const cv = await H.eval<string>(`(()=>{const c=document.getElementById('game'); return c.width+'x'+c.height})()`);
const v3 = await ce<any>(`return G.net.info()`);
console.log('  host canvas', cv, 'guest video now', v3.video.w + 'x' + v3.video.h);
await H.screenshot('net_host'); await C.screenshot('net_guest');
const p0 = await he<{ x: number; y: number }>(`const p=G.players[1]; return {x:p.x,y:p.y}`);
await he(`window.__lat=0; const p=G.players[1], x=p.x, y=p.y; const iv=setInterval(()=>{ const f=G.input.frame(p.player.inputSlot); if(f.moveX||f.moveY){ window.__lat=Date.now(); clearInterval(iv);} },1)`);
const tk = Date.now();
await C.hold('KeyD', 900);
const lat = await he<number>(`return window.__lat`);
await H.sleep(300);
const p1 = await he<{ x: number; y: number }>(`const p=G.players[1]; return {x:p.x,y:p.y}`);
const moved = Math.hypot(p1.x - p0.x, p1.y - p0.y);
check('guest input moves host P2', moved > 0.3, `moved ${moved.toFixed(2)} tiles; key->host frame ${lat ? lat - tk : '?'} ms (includes playwright dispatch)`);
// an edge-triggered press arrives exactly once
await he(`window.__pr=0; const p=G.players[1], f=G.input.frame(p.player.inputSlot); let was=0; window.__iv=setInterval(()=>{ const h=f.held&1; if(h&&!was) window.__pr++; was=h; },1)`);
for (let i = 0; i < 5; i++) { await C.tap('KeyK', 40); await C.sleep(120); }
await H.sleep(400);
const presses = await he<number>(`clearInterval(window.__iv); return window.__pr`);
check('5 guest taps = 5 host presses', presses === 5, 'got ' + presses);
const stats = await ce<any>(`const pc=null; return {ping:G.net.ping}`);
const rtc = await he<any>(`return 0`);
void rtc;
const ping = stats.ping;
// receive-side delay from WebRTC stats (jitter buffer + decode), host encode stats
const cs = await C.eval<any>(`(async()=>{ const v=document.querySelector('#gloamwick-net video'); const q=v.getVideoPlaybackQuality?v.getVideoPlaybackQuality():null; return {frames:q&&q.totalVideoFrames, dropped:q&&q.droppedVideoFrames, muted:v.muted, tracks:v.srcObject.getTracks().map(t=>t.kind).join(',')}; })()`);
console.log('  host rtc :', JSON.stringify(await he<any>(`return await G.net.stats()`)));
console.log('  guest rtc:', JSON.stringify(await ce<any>(`return await G.net.stats()`)));
console.log('  guest video:', JSON.stringify(cs), 'ping', ping, 'ms');
await H.screenshot('net_host2'); await C.screenshot('net_guest2');
// guest opens the host pause menu? (no) - guest leaves -> host back to 1
await ce(`G.net.leave()`);
const one = await H.waitFor(`(()=>window.__dbg.G.players.length===1)()` as any, 8000, 'host 1 player');
check('guest leave removes the player', !!one, 'players=' + await he<number>(`return G.players.length`));
await C.waitFor(`(()=>window.__dbg.G.net.state==='idle')()` as any, 5000, 'idle');
check('guest back to idle', (await ce<string>(`return G.net.state`)) === 'idle' && !(await C.eval<boolean>(`!!document.getElementById('gloamwick-net')`)));
await he(`G.net.leave()`);
const errs = [...H.errors, ...C.errors].filter((e) => !/relay|WebSocket|wss:/i.test(e));
console.log('ERRORS', errs.slice(0, 8).join('\n').slice(0, 1500));
const bad = results.filter((r) => !r[1]);
console.log('RESULT', JSON.stringify({ pass: results.length - bad.length, fail: bad.length, joinMs, ping, moved: +moved.toFixed(2) }));
await H.close(); await C.close(); process.exit(bad.length ? 1 : 0);
