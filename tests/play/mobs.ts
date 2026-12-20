// Dev build: each of the 11 mobs alone / in its natural pack against a scripted player (god mode), 20 s of sim each.
// Logs distance bands, anim histogram, attack starts, max simultaneous attackers, hits landed, off-screen attack starts.
//   bun run tests/play/mobs.ts [dir] [filter]
import { openGame } from '../harness';
const dir = process.argv[2] || '.cache/dev-mobs', filter = process.argv[3] || '';
const s = await openGame({ dir, query: 'agent=1', viewport: { width: 1280, height: 720 } });
const A = <T>(code: string) => s.eval<T>(`(async()=>{ const A=window.gloamwick, D=window.__dbg, G=D.G; ${code} })()`);
await s.sleep(800); await A(`await A.ui.actions(['confirm'])`); await A(`await A.advance(2500)`);
for (let i = 0; i < 14; i++) { const o = await A<any>(`return A.observe()`); if (o.phase === 'dialog') await A(`await A.ui.actions(['confirm'])`); else if (o.phase === 'playing') break; await A(`await A.advance(200)`); }
await A(`if(!window.__hits){ window.__hits=0; G.events.on('hit',({target})=>{ if(target===G.players[0]) window.__hits++; }); }`);

interface Sc { name: string; tod: number; mobs: [string, number, number][]; script?: 'still' | 'retreat' | 'approach'; lantern?: boolean; secs?: number; at?: [number, number]; post?: string; shot?: boolean }
const X = 160.5, Y = 160.5;
const N = 0.95, DAY = 0.5;
const SC: Sc[] = [
  { name: 'dimling x1 night', tod: N, mobs: [['dimling', 6, 0]] },
  { name: 'dimling x4 night', tod: N, mobs: [['dimling', 6, 0], ['dimling', 6, 2], ['dimling', -6, 1], ['dimling', 0, 6]], shot: true },
  { name: 'dimling x4 lantern off', tod: N, lantern: false, mobs: [['dimling', 4, 0], ['dimling', 4, 2], ['dimling', -4, 1], ['dimling', 0, 4]] },
  { name: 'dimling x4 day retreat', tod: DAY, script: 'retreat', mobs: [['dimling', 6, 0], ['dimling', 6, 2], ['dimling', -6, 1], ['dimling', 0, 6]] },
  { name: 'dimling x4 one dies', tod: N, secs: 8, mobs: [['dimling', 4, 0], ['dimling', 4, 2], ['dimling', -4, 1], ['dimling', 0, 4]],
    post: `const ms=G.area.entities.filter(e=>e.mob&&!e.dead&&e.def==='dimling'); const v=ms[0]; v.dead=true; v.remove=true; G.events.emit('kill',{target:v,by:G.players[0]}); await A.advance(700); const p=G.players[0]; return ms.slice(1).map(e=>({fear:+e.mob.fear.toFixed(2), d:+Math.hypot(e.x-p.x,e.y-p.y).toFixed(1)}));` },
  { name: 'mourner x1 night', tod: N, mobs: [['mourner', 6, 0]] },
  { name: 'mourner x2 night retreat', tod: N, script: 'retreat', mobs: [['mourner', 5, 0], ['mourner', 5, 3]] },
  { name: 'snuffer x1 night (lantern on)', tod: N, mobs: [['snuffer', 7, 0]], shot: true },
  { name: 'snuffer x1 day', tod: DAY, mobs: [['snuffer', 7, 0]] },
  { name: 'wailer + 2 dimling night', tod: N, mobs: [['wailer', 7, 0], ['dimling', 5, 1], ['dimling', 5, -1]] },
  { name: 'wailer x1 approach', tod: N, script: 'approach', mobs: [['wailer', 7, 0]] },
  { name: 'pallbearer + 3 dimling', tod: N, mobs: [['pallbearer', 5, 0], ['dimling', 5, 2], ['dimling', -5, 1], ['dimling', 0, 5]] },
  { name: 'lurker x1', tod: N, mobs: [['lurker', 1.2, 0]], secs: 10 },
  { name: 'thornwolf x1 day', tod: DAY, mobs: [['thornwolf', 7, 0]] },
  { name: 'thornwolf x3 day', tod: DAY, mobs: [['thornwolf', 7, 0], ['thornwolf', 7, 2], ['thornwolf', 6, -2]], shot: true,
    post: `const st=G.area.entities.filter(e=>e.mob&&!e.dead&&e.def==='thornwolf'); const p=G.players[0]; let al=null; for(const w of st){ if(Math.abs(Math.atan2(Math.sin(Math.atan2(w.y-p.y,w.x-p.x)-p.facing),Math.cos(Math.atan2(w.y-p.y,w.x-p.x)-p.facing)))<0.9) al=al||w; }
      const res={}; for(const v of st){ const others=st.filter(o=>o!==v&&!o.dead); v.dead=true; v.remove=true; G.events.emit('kill',{target:v,by:p}); await A.advance(300); res['kill#'+v.id]=others.map(o=>+o.mob.fear.toFixed(1)); if(others.some(o=>o.mob.fear>1)) break; } return res;` },
  { name: 'tusker x1 day', tod: DAY, mobs: [['tusker', 6, 0]] },
  { name: 'poacher blade x1 day', tod: DAY, mobs: [['poacher_blade', 6, 0]] },
  { name: 'poacher 2 blade + 1 bow day', tod: DAY, mobs: [['poacher_blade', 6, 0], ['poacher_blade', 6, 2], ['poacher_bow', 9, 1]], shot: true },
  { name: 'poacher bow x1 approach', tod: DAY, script: 'approach', mobs: [['poacher_bow', 7, 0]] },
  { name: 'husk x2 night', tod: N, mobs: [['husk', 6, 0], ['husk', 6, 3]] },
  { name: 'husk dies in dark', tod: N, lantern: false, secs: 2, mobs: [['husk', 1.3, 0]],
    post: `const h=G.area.entities.find(e=>e.mob&&!e.dead&&e.def==='husk'); h.hp=1; const p=G.players[0]; for(let i=0;i<12&&!h.dead;i++){ await A.act({aimAt:{dx:h.x-p.x,dy:h.y-p.y}, press:['Attack'], noInterrupt:true}, 260); } await A.advance(300); return {dead:h.dead, dimlings:G.area.entities.filter(e=>e.mob&&!e.dead&&e.def==='dimling').length};` },
  { name: 'husk dies by lantern', tod: N, lantern: true, secs: 2, mobs: [['husk', 1.3, 0]],
    post: `const h=G.area.entities.find(e=>e.mob&&!e.dead&&e.def==='husk'); h.hp=1; const p=G.players[0]; for(let i=0;i<12&&!h.dead;i++){ await A.act({aimAt:{dx:h.x-p.x,dy:h.y-p.y}, press:['Attack'], noInterrupt:true}, 260); } await A.advance(300); return {dead:h.dead, dimlings:G.area.entities.filter(e=>e.mob&&!e.dead&&e.def==='dimling').length};` },
];

for (const sc of SC) {
  if (filter && !sc.name.includes(filter)) continue;
  const secs = sc.secs ?? 20, script = sc.script || 'still';
  const r = await A<any>(`
    for (const e of G.area.entities) if (e.mob) e.remove = true;
    D.tp(${X}, ${Y}); D.setTod(${sc.tod}); D.god(true); await A.advance(300);
    const p = G.players[0]; p.hp = p.maxHp;
    if (p.player.lanternOn !== ${sc.lantern !== false}) { p.player.lanternOn = ${sc.lantern !== false}; p.light = ${sc.lantern !== false} ? p.ctl.lantern : null; }
    for (const [d,dx,dy] of ${JSON.stringify(sc.mobs)}) { const m = D.spawn(d, p.x+dx, p.y+dy); if (m && m.mob) { m.mob.targetId = p.id; m.mob.alert = 6; } }
    window.__hits = 0;
    const out = { minD:{}, sumD:{}, n:{}, anims:{}, starts:0, offscreen:0, maxAtk:0, lanternOff:-1, track:[] }, was = new Map();
    for (let i = 0; i < ${secs * 10}; i++) {
      const sx = p.x, sy = p.y;
      ${script === 'retreat' ? `await A.act({move:[-1,0], noInterrupt:true}, 100);` : script === 'approach' ? `{ const t=G.area.entities.find(e=>e.mob&&!e.dead); if(t&&Math.hypot(t.x-p.x,t.y-p.y)>1.2) await A.act({toward:{dx:t.x-p.x,dy:t.y-p.y}, noInterrupt:true}, 100); else await A.advance(100); }` : `await A.advance(100);`}
      let atk = 0;
      for (const e of G.area.entities) {
        if (!e.mob || e.dead || e.remove) continue;
        const d = Math.hypot(e.x-p.x, e.y-p.y), k = e.def;
        out.minD[k] = Math.min(out.minD[k] ?? 99, d); out.sumD[k] = (out.sumD[k]||0) + d; out.n[k] = (out.n[k]||0) + 1;
        const an = k + ':' + (e.anim || '?'); out.anims[an] = (out.anims[an]||0) + 1;
        const a = e.mob.atk ? e.mob.atk.id : '';
        if (a) atk++;
        if (a && was.get(e.id) !== a) { out.starts++; if (Math.abs((e.x-p.x)-(e.y-p.y)) > 12.5 || Math.abs((e.x-p.x)+(e.y-p.y)) > 13.5) out.offscreen++; }
        was.set(e.id, a);
      }
      out.maxAtk = Math.max(out.maxAtk, atk);
      if (out.lanternOff < 0 && ${sc.lantern !== false} && !p.player.lanternOn) out.lanternOff = i / 10;
      if (i % 40 === 0) out.track.push(G.area.entities.filter(e=>e.mob&&!e.dead&&!e.remove).map(e=>e.def.slice(0,3)+'@'+Math.hypot(e.x-p.x,e.y-p.y).toFixed(1)).join(' '));
    }
    const mean = {}; for (const k in out.n) { mean[k] = +(out.sumD[k]/out.n[k]).toFixed(1); out.minD[k] = +out.minD[k].toFixed(1); }
    return { minD: out.minD, meanD: mean, anims: out.anims, atkStarts: out.starts, offscreen: out.offscreen, maxSimulAtk: out.maxAtk, hits: window.__hits, lanternOffAt: out.lanternOff, track: out.track };
  `);
  console.log('## ' + sc.name + ' [' + script + ']\n  ' + JSON.stringify(r));
  if (sc.shot) await s.screenshot('mobs-' + sc.name.replace(/[^a-z0-9]+/gi, '_'));
  if (sc.post) console.log('  POST ' + JSON.stringify(await A<any>(sc.post)));
}
if (!filter || filter === 'zones') {
  for (const [id, x, y, tod] of [['road_fields', 160, 160, 0.5], ['road_pair', 150, 154, 0.5], ['road_pair_night', 150, 154, 0.95], ['gate_snuffer', 156, 149, 0.95], ['rise_swarm', 98, 50, 0.95]] as [string, number, number, number][]) {
    const r = await A<any>(`D.setTod(${tod}); D.god(true); D.tp(${x + 20.5}, ${y + 0.5}); await A.advance(1500); D.tp(${x + 3.5}, ${y + 2.5}); await A.advance(600);
      const p=G.players[0]; return G.area.entities.filter(e=>e.mob&&!e.dead&&Math.hypot(e.x-p.x,e.y-p.y)<14).map(e=>e.def+'@'+Math.hypot(e.x-p.x,e.y-p.y).toFixed(1));`);
    console.log('ZONE ' + id, JSON.stringify(r));
    await s.screenshot('zone-' + id);
  }
}
console.log('ERRORS', s.errors.slice(0, 8).join('\n').slice(0, 1500));
await s.close(); process.exit(0);
