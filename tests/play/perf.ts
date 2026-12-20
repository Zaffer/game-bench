// Frame-time profile + offline (service worker) check on a built dir. usage: bun run tests/play/perf.ts [dir]
import { openGame } from '../harness';
const dir = process.argv[2] || 'dist';
async function startGame(s: any) {
  await s.sleep(1200); await s.tap('Enter'); await s.sleep(600); await s.tap('Enter'); await s.sleep(1500);
  for (let i = 0; i < 8; i++) { await s.tap('Enter'); await s.sleep(300); }
}
async function measure(s: any, label: string, secs = 6) {
  await s.eval(`(window.__ft = [], window.__last = performance.now(), window.__run = true, (function f(t){ if(!window.__run) return; window.__ft.push(t - window.__last); window.__last = t; requestAnimationFrame(f); })(performance.now()), 1)`);
  const keys = ['KeyD', 'KeyS', 'KeyA', 'KeyW'];
  for (let i = 0; i < secs; i++) { await s.hold(keys[i % 4], 850); await s.tap('KeyJ'); }
  const r = await s.eval(`(window.__run = false, (function(){ const a = window.__ft.slice(5).sort((x,y)=>x-y); const n = a.length; const sum = a.reduce((x,y)=>x+y,0); return { n, avg: +(sum/n).toFixed(2), p50: +a[n>>1].toFixed(2), p95: +a[Math.floor(n*0.95)].toFixed(2), p99: +a[Math.floor(n*0.99)].toFixed(2), max: +a[n-1].toFixed(2), over20: a.filter(x=>x>20).length }; })())`);
  console.log('PERF', label, JSON.stringify(r));
}
for (const cfg of [
  { label: '1080p', viewport: { width: 1920, height: 1080 }, throttle: 1 },
  { label: '1080p cpu4x', viewport: { width: 1920, height: 1080 }, throttle: 4 },
  { label: 'ultrawide', viewport: { width: 3440, height: 1440 }, throttle: 1 },
  { label: 'phone dpr3 cpu4x', viewport: { width: 844, height: 390 }, throttle: 4, dpr: 3, touch: true },
] as any[]) {
  const s = await openGame({ dir, viewport: cfg.viewport, deviceScaleFactor: cfg.dpr || 1 });
  const cdp = await s.context.newCDPSession(s.page);
  await startGame(s);
  if (cfg.throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cfg.throttle });
  await measure(s, cfg.label);
  // dev builds only: the same walk with 20 hostiles on screen at night (god mode so the run is not cut short)
  if (await s.eval(`window.__dbg ? 1 : 0`)) {
    await s.eval(`(function(){ const D=window.__dbg, p=D.G.players[0]; D.god(true); D.setTod(0.95); const k=['dimling','dimling','thornwolf','mourner','pallbearer']; for (let i=0;i<20;i++){ const a=i*0.9, r=3+(i%4)*1.3; D.spawn(k[i%5], p.x+Math.cos(a)*r, p.y+Math.sin(a)*r); } return 1; })()`);
    await measure(s, cfg.label + ' +20 mobs night');
  }
  const mem = await s.eval(`performance.memory ? Math.round(performance.memory.usedJSHeapSize/1048576) : -1`);
  console.log('  heapMB', mem, 'errors', s.errors.length, s.errors.slice(0, 3).join(' | ').slice(0, 300));
  await s.close();
}
// offline
{
  const s = await openGame({ dir, viewport: { width: 1280, height: 720 } });
  const ok = await s.waitFor(`navigator.serviceWorker && navigator.serviceWorker.controller ? 1 : 0`, 8000, 'sw');
  const ready = ok ? await s.eval(`navigator.serviceWorker.ready.then(r => r.scope)`) : 'no service worker (dev build): offline check skipped';
  if (!ok) { console.log('OFFLINE', ready); await s.close(); process.exit(0); }
  await s.sleep(2500);
  const keys = await s.eval(`caches.keys()`);
  await s.context.setOffline(true);
  await s.page.reload({ waitUntil: 'load' }).catch((e: any) => console.log('reload err', String(e).slice(0, 200)));
  const boot = await s.waitFor(`window.gloamwick ? 1 : 0`, 8000, 'offline boot');
  await s.sleep(1000); await s.screenshot('perf-offline');
  console.log('OFFLINE controller', ok, 'scope', ready, 'caches', JSON.stringify(keys), 'bootedOffline', boot, 'errors', s.errors.slice(0, 4).join(' | ').slice(0, 400));
  await s.close();
}
process.exit(0);
