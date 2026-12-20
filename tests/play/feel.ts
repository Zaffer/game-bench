// Feel test (dev build .cache/dev-feel): input->state latency in sim steps, then a mixed-pack bot fight by day and by night
// with screenshots mid-hit / mid-telegraph. Run: bun tests/play/feel.ts
import { openGame } from '../harness';
const s = await openGame({ dir: process.env.FEEL_DIR || '.cache/dev-feel', query: 'agent=1', viewport: { width: 1280, height: 720 } });
const A = <T>(code: string) => s.eval<T>(`(async()=>{ const A=window.gloamwick, D=window.__dbg, G=D.G; ${code} })()`);
await s.sleep(800); await A(`await A.ui.actions(['confirm'])`); await A(`await A.advance(2500)`);
for (let i = 0; i < 12; i++) { const o = await A<any>(`return A.observe()`); if (o.phase === 'dialog') await A(`await A.ui.actions(['confirm'])`); else if (o.phase === 'playing') break; await A(`await A.advance(200)`); }

// ---- 1. latency: hold an input, step game time 1 sim step at a time, count steps until the player's state changes
const STEP = 1000 / 120;
const lat = async (label: string, input: string, changed: string, pre = '') => {
  await A(`await A.advance(700)`);
  const n = await A<number>(`const p=G.players[0], c=p.ctl; ${pre} const x0=p.x, y0=p.y, st0=c.state;
    for (let i=1;i<=30;i++){ await A.act(${input}, ${STEP}); if (${changed}) return i; } return -1;`);
  console.log('LATENCY', label, n, 'step(s) =', (n * STEP).toFixed(1), 'ms');
  return n;
};
const L: Record<string, number> = {};
L.move = await lat('move', `{move:[1,0], noInterrupt:true}`, `Math.hypot(p.vx,p.vy)>0.01`);
L.moveTop = await lat('move->top speed', `{move:[1,0], noInterrupt:true}`, `Math.hypot(p.vx,p.vy)>=4.5`);
L.attack = await lat('attack', `{press:['Attack'], noInterrupt:true}`, `c.state==='attack'`);
L.dodge = await lat('dodge', `{move:[1,0], press:['Dodge'], noInterrupt:true}`, `c.state==='dodge' && p.iframes>0`);
L.block = await lat('block', `{hold:['Block'], noInterrupt:true}`, `c.state==='block'`);
// dodge out of an attack's recovery, and buffered attack during a roll
L.atkToDodge = await A<number>(`const p=G.players[0], c=p.ctl; await A.advance(700); await A.act({press:['Attack'],noInterrupt:true}, ${STEP});
  let i=0; while(!(c.state==='attack'&&c.phase===2) && i++<200) await A.act({noInterrupt:true}, ${STEP});
  for (let k=1;k<=30;k++){ await A.act({move:[1,0],press:['Dodge'],noInterrupt:true}, ${STEP}); if (c.state==='dodge') return k; } return -1;`);
L.bufferedAttack = await A<number>(`const p=G.players[0], c=p.ctl; await A.advance(700); await A.act({move:[1,0],press:['Dodge'],noInterrupt:true}, ${STEP});
  let i=0; while(c.t < 0.14 && i++<100) await A.act({noInterrupt:true}, ${STEP});
  await A.act({press:['Attack'],noInterrupt:true}, ${STEP}); const t0=c.t;
  for (let k=1;k<=60;k++){ await A.act({noInterrupt:true}, ${STEP}); if (c.state==='attack') return Math.round((0.26 - t0)*1000); } return -1;`);
console.log('LAT', JSON.stringify(L));

// ---- 2. one hit, frame by frame, on a single dimling
const trace = await A<any>(`const p=G.players[0]; await A.advance(600); const m=D.spawn('thornwolf', p.x+1.3, p.y); m.mob.gcd=9; await A.advance(50);
  const out=[]; await A.act({aimAt:{dx:1,dy:0}, press:['Attack'], noInterrupt:true}, ${STEP});
  for (let i=0;i<60;i++){ await A.act({noInterrupt:true}, ${STEP}); if (m.flash>0||out.length) out.push({i, flash:+m.flash.toFixed(2), frz:+m.freeze.toFixed(3), pfrz:+p.freeze.toFixed(3), k:+Math.hypot(m.kx,m.ky).toFixed(2), hp:Math.round(m.hp)}); if (out.length>=22) break; }
  m.remove=true; return out;`);
console.log('HIT TRACE', JSON.stringify(trace));

// ---- 2b. waylamp footprint: walk straight into the nearest waylamp from behind and in front; the hero must stop clear of it
const lamp = await A<any>(`const p=G.players[0]; let L=null,bd=1e9; for (const e of G.area.entities){ if(e&&e.interact&&e.interact.kind==='waylamp'){ const d=Math.hypot(e.x-p.x,e.y-p.y); if(d<bd){bd=d;L=e;} } }
  if(!L) return null; const hx=p.x, hy=p.y; D.tp(L.x-1.2, L.y-1.2); await A.advance(100); await A.act({toward:{dx:1,dy:1}, noInterrupt:true}, 700);
  const d1=Math.hypot(L.x-p.x,L.y-p.y); return {d1:+d1.toFixed(2), r:L.radius, hx, hy};`);
if (lamp) { await s.screenshot('feel-waylamp'); console.log('WAYLAMP', JSON.stringify(lamp)); await A(`D.tp(${lamp.hx}, ${lamp.hy}); await A.advance(200)`); }

// ---- 2c. combo range: 3 buffered lights then a heavy on a passive target; every swing must connect
const combo = async (def: string) => A<any>(`const p=G.players[0]; p.hp=p.maxHp; await A.advance(700); const m=D.spawn('${def}', p.x+1.5, p.y); m.mob.gcd=99; m.hp=m.maxHp=9999; await A.advance(60);
  const hits=[]; const off=G.events.on('hit',h=>{ if(h.target===m) hits.push(+Math.hypot(m.x-p.x,m.y-p.y).toFixed(2)); });
  for (let k=0;k<3;k++){ await A.act({aimAt:{dx:m.x-p.x,dy:m.y-p.y}, press:['Attack'], noInterrupt:true}, ${STEP}); for(let i=0;i<34;i++){ await A.act({aimAt:{dx:m.x-p.x,dy:m.y-p.y}, noInterrupt:true}, ${STEP}); if(hits.length>k && p.ctl.state==='attack' && p.ctl.phase===2) break; } }
  const n3=hits.length; await A.advance(500); const gap=+Math.hypot(m.x-p.x,m.y-p.y).toFixed(2);
  D.tp(m.x-1.5, m.y); await A.advance(80); m.mob.gcd=99; const x0=m.x, y0=m.y; await A.act({aimAt:{dx:1,dy:0}, press:['Heavy'], noInterrupt:true}, ${STEP}); await A.advance(900);
  const launch=+Math.hypot(m.x-x0,m.y-y0).toFixed(2); const nh=hits.length-n3; if (typeof off==='function') off(); m.remove=true; return {def:'${def}', lightHits:n3, distAtHit:hits.slice(0,3), gapAfter:gap, heavyHits:nh, heavyLaunch:launch, mass:m.mass};`);
for (const d of ['dimling', 'mourner', 'pallbearer']) console.log('COMBO', JSON.stringify(await combo(d)));

// ---- 3. fights (identical pack + bot by day and by night; zone spawns that wander in are counted)
const fight = async (tag: string, tod: number) => {
  await A(`const p=G.players[0]; p.hp=p.maxHp; D.setTod(${tod}); await A.advance(400); window.__f={dealt:0,taken:0,hitsOut:0,hitsIn:0,swings:0,kills:0,by:{}};
    if(!window.__fOn){ window.__fOn=1; G.events.on('hit',h=>{ const f=window.__f, a=h.amount||h.dmg||0; if(h.target===p){ f.taken+=a; f.hitsIn++; const s=h.src&&h.src.def||'?'; f.by[s]=(f.by[s]||0)+1; } else if(h.target&&h.target.mob){ f.dealt+=a; f.hitsOut++; if(h.killed) f.kills++; } }); }
    for (const [d,dx,dy] of [['dimling',4,1],['dimling',4,-2],['pallbearer',-4,2],['thornwolf',5,3],['mourner',-5,-3]]) D.spawn(d,p.x+dx,p.y+dy);`);
  let steps = 0, shotTele = false, shotHit = false, maxFoes = 0;
  const o0 = await A<any>(`return A.observe()`), t0 = o0.t, hp0 = o0.players[0].hp;
  let tEnd = t0;
  while (steps++ < 500) {
    const o = await A<any>(`return A.observe()`); tEnd = o.t;
    if ((o.t - t0) > 40) break;
    if (o.phase === 'dialog' || o.phase === 'menu') { await A(`await A.ui.actions(['confirm'])`); continue; }
    if (o.phase !== 'playing') { console.log('  DOWN at', (o.t - t0).toFixed(1), 's'); break; }
    const foes = (o.entities || []).filter((e: any) => e.hostile).sort((a: any, b: any) => a.dist - b.dist);
    if (!foes.length) break;
    maxFoes = Math.max(maxFoes, foes.length);
    const f = foes[0], threat = foes.find((e: any) => e.dist < 3 && e.anim === 'windup');
    if (threat && !shotTele) { shotTele = true; await A(`await A.advance(160)`); await s.screenshot('feel-' + tag + '-telegraph'); }
    if (threat && threat.dist < 2.4) await A(`await A.act({move:[${threat.dx > 0 ? -1 : 1},${threat.dy > 0 ? -0.5 : 0.5}], press:['Dodge'], noInterrupt:true}, 360)`);
    else if (f.dist > 1.6) await A(`await A.act({toward:{dx:${f.dx},dy:${f.dy}}, noInterrupt:true}, 200)`);
    else {
      const hit = await A<boolean>(`const p=G.players[0]; let hit=false; const off=G.events.on('hit',h=>{ if(h.target!==p) hit=true; }); window.__f.swings++;
        await A.act({aimAt:{dx:${f.dx},dy:${f.dy}}, press:['Attack'], noInterrupt:true}, 8.34);
        for (let i=0;i<26 && !hit;i++) await A.act({noInterrupt:true}, 8.34); if (hit) await A.act({noInterrupt:true}, 25); if (typeof off==='function') off(); return hit;`);
      if (hit && !shotHit) { shotHit = true; await s.screenshot('feel-' + tag + '-hit'); }
      await A(`await A.advance(120)`);
    }
  }
  await s.screenshot('feel-' + tag + '-end');
  const o = await A<any>(`return A.observe()`), st = await A<any>(`return window.__f`);
  console.log('FIGHT', tag, JSON.stringify({ secs: +(tEnd - t0).toFixed(1), hp0, hp: o.players[0].hp, maxFoes, left: (o.entities || []).filter((e: any) => e.hostile).map((e: any) => e.def), phase: o.phase, ...st }));
};
const clear = () => A(`for (const e of G.area.entities) if (e.kind==='mob' && e.team>1 && e.team!==4) e.remove=true; const p=G.players[0]; if(p.player.downed||p.dead){ D.tp(p.x,p.y); } await A.advance(300)`);
const order = (process.env.FEEL_ORDER || 'day,night').split(',');
for (const tag of order) {
  if ((await A<any>(`return A.observe()`)).phase !== 'playing') { console.log('FIGHT', tag, 'skipped: hero is down'); continue; }
  await fight(tag, tag === 'night' ? 0.95 : 0.5); await clear();
}
console.log('ERRORS', s.errors.length, s.errors.slice(0, 8).join('\n').slice(0, 1500));
await s.close(); process.exit(s.errors.length ? 1 : 0);
