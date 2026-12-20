// Navigation check (dev build). Usage: bun tests/play/nav.ts [dir]
// New game -> observe().objectiveMarker points at the roadside waylamp; walking along marker.dir (steering round
// observe().blocked) for 20 s of game time reduces marker.dist. Shots: tests/out/nav-hd.png, nav-phone.png, nav-map-hd.png
import { openGame, launch } from '../harness';
const dir = process.argv[2] || '.cache/dev-nav';
const browser = await launch();
const cases = [
  { name: 'hd', viewport: { width: 1280, height: 720 } },
  { name: 'phone', viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, touch: true, mobile: true },
];
const DIRS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
let fail = 0;
const check = (ok: boolean, what: string) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fail++; };
for (const c of cases) {
  const s = await openGame({ ...c, browser, dir } as any);
  const E = <T>(code: string) => s.eval<T>(`(async()=>{ const A=window.gloamwick, D=window.__dbg, G=D&&D.G; ${code} })()`);
  await s.sleep(900);
  if ((c as any).touch) { await s.page.touchscreen.tap(c.viewport.width / 2, c.viewport.height / 2); await s.sleep(300); }
  await E(`await A.ui.actions(['confirm'])`);
  await s.sleep(2500);
  for (let i = 0; i < 10; i++) { await E(`const p=A.observe().phase; if (p==='dialog'||p==='menu') await A.ui.actions([p==='dialog'?'confirm':'cancel'])`); await s.sleep(250); }
  await s.sleep(800);
  const o0: any = await s.observe();
  console.log(c.name, 'objective:', o0.objective, '| marker:', JSON.stringify(o0.objectiveMarker), '| blocked:', JSON.stringify(o0.blocked));
  check(!!o0.objectiveMarker && /waylamp|gate/i.test(o0.objectiveMarker.name), c.name + ' marker names the road waylamp / village');
  check(!!o0.blocked && DIRS.every(d => typeof o0.blocked[d] === 'boolean'), c.name + ' blocked has 8 booleans');
  check((o0.entities || []).every((e: any) => typeof e.los === 'boolean'), c.name + ' entities carry los');
  await s.screenshot('nav-' + c.name);
  if (c.name === 'hd') {
    // the documented recipe: step along marker.dir, turning to the nearest free direction when blocked
    const end: any = await E(`let o=A.observe(); const D8=['E','SE','S','SW','W','NW','N','NE']; const t0=o.t; let side=1;
      const gate=()=>{ const p=G.world.poi('village_gate'), me=G.players[0]; return Math.hypot(p.x-me.x,p.y-me.y); }; const g0=gate();
      while (o.t - t0 < 20 && o.objectiveMarker) {
        if (o.phase==='dialog') { await A.ui.actions(['confirm']); o=A.observe(); continue; }
        if (o.phase==='menu') { await A.ui.actions(['cancel']); o=A.observe(); continue; }
        if (o.objectiveMarker.dist < 2.5 && o.interact) { o = await A.act({ hold:['Interact'], noInterrupt:true }, 1500); continue; }
        let i=D8.indexOf(o.objectiveMarker.dir), k=0;
        while (k<4 && o.blocked[D8[(i+side*k+8)%8]]) k++;
        if (k>0 && k<4) i=(i+side*k+8)%8; else if (k>=4) side=-side;
        const a=i*Math.PI/4;
        o = await A.act({ move:[Math.cos(a), Math.sin(a)], noInterrupt:true }, 400);
      }
      return { g0, g1: gate(), dist: o.objectiveMarker && o.objectiveMarker.dist, t: o.t - t0, objective: o.objective, blocked: o.blocked };`);
    console.log('after walk:', JSON.stringify(end), 'start dist', o0.objectiveMarker && o0.objectiveMarker.dist);
    check(end.g1 < end.g0 - 8, 'walking along marker.dir for 20 s reduces the distance to the village gate');
    await s.screenshot('nav-hd-walked');
    await E(`G.ui.openScreen('journal'); await A.ui.actions(['tabR']); 0`); await s.sleep(700);
    console.log('map line:', await E(`const l=document.querySelector('.gwj-map-pin'); return l?l.textContent:''`));
    await s.screenshot('nav-map-hd');
  }
  if (s.pageErrors.length) { console.log('page errors:', s.pageErrors.slice(0, 5)); fail++; }
  await s.close();
}
await browser.close();
console.log(fail ? `NAV: ${fail} FAILED` : 'NAV: all ok');
process.exit(fail ? 1 : 0);
