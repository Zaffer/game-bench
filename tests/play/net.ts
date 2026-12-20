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
// ---- identity + chrome
const who = await ce<any>(`return {name:G.net.name, slot:G.net.slot, chip:document.getElementById('gloamwick-net-chip').textContent, you:document.querySelector('#gloamwick-net iframe').contentDocument.head.lastChild.textContent.length}`);
check('guest knows who it is', who.name === 'Tamsin' && /You are Tamsin/.test(who.chip) && / ms/.test(who.chip) && who.you > 20, JSON.stringify(who.chip));
const hchip = await H.eval<string>(`document.getElementById('gloamwick-net-chip').textContent`);
check('host chip shows code + friends', hchip.includes(String(code)) && /1 friend/.test(hchip), hchip);

// ---- guest pause = local menu, host keeps playing
await C.tap('Escape'); await C.sleep(400);
const gm = await ce<any>(`return {scr:G.ui.currentScreen(), txt:document.getElementById('ui').textContent}`);
const hp = await he<any>(`return {scr:G.ui.currentScreen(), blocking:G.ui.blocking}`);
check('guest Esc opens a local menu, host not paused', gm.scr === 'net-guest' && /Leave session/.test(gm.txt) && /Volume/.test(gm.txt) && hp.scr === null && !hp.blocking, JSON.stringify(hp));
await C.screenshot('net_guest_menu');
await C.tap('Escape'); await C.sleep(300);
check('guest menu closes', (await ce<any>(`return G.ui.currentScreen()`)) === null);

// ---- code + link again from the host's Play Together screen; guest clicks a mirrored button
await he(`G.ui.openScreen('coop')`); await H.sleep(700);
const ht = await H.eval<string>(`document.getElementById('ui').textContent`);
check('host screen shows code + link', ht.includes('join=' + code) && /Tamsin/.test(ht), '');
const pt = await C.waitFor<any>(`(()=>{ const f=document.querySelector('#gloamwick-net iframe'), d=f.contentDocument; const b=[...d.querySelectorAll('.gw-btn')].find(e=>e.textContent.trim()==='Done'); if(!b) return null; const r=b.getBoundingClientRect(), fr=f.getBoundingClientRect(), s=fr.width/f.offsetWidth; return {x:fr.left+(r.left+r.width/2)*s, y:fr.top+(r.top+r.height/2)*s}; })()` as any, 5000, 'mirrored Done');
await C.screenshot('net_guest_mirror');
if (pt) await C.click(pt.x, pt.y);
const closed = await H.waitFor(`(()=>window.__dbg.G.ui.currentScreen()===null)()` as any, 3000, 'host screen closed');
check('guest click on mirrored button reaches host', !!pt && !!closed, JSON.stringify(pt));

// ---- second guest: touch device, by ?join= link
const t2 = Date.now();
const T = await openGame({ dir: DIR, viewport: { width: 844, height: 390 }, touch: true, mobile: true, query: 'join=' + code });
const tj = await T.waitFor(`(()=>window.__dbg.G.net.state==='connected')()` as any, 40000, 'touch guest connected');
check('?join= link connects a touch guest', !!tj, (Date.now() - t2) + ' ms incl. boot; state=' + await T.eval<string>(`window.__dbg.G.net.state+' '+window.__dbg.G.net.error`));
const three = await H.waitFor(`(()=>window.__dbg.G.players.length===3)()` as any, 8000, 'host 3 players');
check('host has 3 players', !!three, 'players=' + await he<number>(`return G.players.length`));
await T.waitFor(`(()=>{const i=window.__dbg.G.net.info(); return i.video && i.video.w>0 && i.video.t>0})()` as any, 15000, 'video');
await T.sleep(800);
const cdp = await T.page.context().newCDPSession(T.page);
const touchAt = (type: string, x: number, y: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] } as any);
const q0 = await he<{ x: number; y: number }>(`const p=G.players[2]; return {x:p.x,y:p.y}`);
await touchAt('touchStart', 120, 290); await T.sleep(60);
for (let i = 1; i <= 6; i++) { await touchAt('touchMove', 120 + i * 12, 290); await T.sleep(30); }
await T.sleep(900);
const tshow = await T.eval<boolean>(`!!document.querySelector('.gw-touch.gw-show')`);
await T.screenshot('net_touch');
await touchAt('touchEnd', 0, 0); await H.sleep(300);
const q1 = await he<{ x: number; y: number }>(`const p=G.players[2]; return {x:p.x,y:p.y}`);
const tmoved = Math.hypot(q1.x - q0.x, q1.y - q0.y);
check('touch guest: controls show and the stick moves host P3', tshow && tmoved > 0.3, `shown=${tshow} moved ${tmoved.toFixed(2)} tiles, name=${await T.eval<string>(`window.__dbg.G.net.name`)}`);
await H.screenshot('net_host3');

// ---- stream numbers 20 s after the first guest joined
const wait20 = 20000 - (Date.now() - t1 - joinMs); if (wait20 > 0) await H.sleep(wait20);
await he(`return await G.net.stats()`); await ce(`return await G.net.stats()`); await H.sleep(3000);
const hs = await he<any>(`return await G.net.stats()`), gs = await ce<any>(`return await G.net.stats()`);
console.log('  host rtc @20s :', JSON.stringify(hs)); console.log('  guest rtc @20s:', JSON.stringify(gs));
check('stream is sharp: >= 2x internal and >= 30 fps', gs.recvH >= 440 && gs.recvFps >= 30, `${gs.recvW}x${gs.recvH} @ ${gs.recvFps} fps, ${gs.kbps} kbps, buffer ${gs.jitterBufferMs} ms, limit=${hs.limit}`);

// ---- a guest that vanishes without a word is removed
const t3 = Date.now();
await T.page.close({ runBeforeUnload: false });
const backTo2 = await H.waitFor(`(()=>window.__dbg.G.players.length===2)()` as any, 9000, 'host 2 players');
check('vanished guest removed within 9 s', !!backTo2, (Date.now() - t3) + ' ms');
await T.close().catch(() => {});

// ---- host leaves: guest gets a clear message and returns to the title
await he(`G.net.leave()`);
const hl = await C.waitFor(`(()=>window.__dbg.G.net.state==='hostleft')()` as any, 15000, 'hostleft');
await C.sleep(500);
const gl = await ce<any>(`return {scr:G.ui.currentScreen(), txt:document.getElementById('ui').textContent, layer:!!document.getElementById('gloamwick-net')}`);
check('host leaves -> guest told', !!hl && gl.scr === 'coop' && /host has left/i.test(gl.txt) && !gl.layer, gl.scr);
await C.screenshot('net_hostleft');
await C.tap('Enter'); await C.sleep(900);
check('guest back on its title', (await ce<any>(`return G.ui.currentScreen()`)) === 'title' && (await ce<string>(`return G.net.state`)) === 'idle');
const hd = await he<any>(`return {chip:!!document.getElementById('gloamwick-net-chip'), role:G.net.role, players:G.players.length, stats:Object.keys(await G.net.stats()).length}`);
check('host torn down', !hd.chip && hd.role === 'none' && hd.players === 1 && hd.stats === 0, JSON.stringify(hd));
const noisy = [...H.console, ...C.console].filter((l) => /\[gloamwick\] net/.test(l));
check('console not spammed by relay errors', noisy.length <= 4, noisy.length + ' net lines');
const errs = [...H.errors, ...C.errors].filter((e) => !/relay|WebSocket|wss:/i.test(e));
console.log('ERRORS', errs.slice(0, 8).join('\n').slice(0, 1500));
const bad = results.filter((r) => !r[1]);
console.log('RESULT', JSON.stringify({ pass: results.length - bad.length, fail: bad.length, joinMs, ping, moved: +moved.toFixed(2) }));
await H.close(); await C.close(); process.exit(bad.length ? 1 : 0);
