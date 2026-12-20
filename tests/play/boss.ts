// Dev build: couch co-op join check, then a real (no god mode) bot fight against the Choirmaster through the agent API.
import { openGame } from '../harness';
const s = await openGame({ dir: '.cache/dev', query: 'agent=1', viewport: { width: 1280, height: 720 } });
const A = <T>(code: string) => s.eval<T>(`(async()=>{ const A=window.gloamwick, D=window.__dbg, G=D.G; ${code} })()`);
const settle = async (n = 14) => { for (let i = 0; i < n; i++) { const o = await A<any>(`return A.observe()`); if (o.phase === 'dialog') await A(`await A.ui.actions(['confirm'])`); else if (o.phase === 'menu') await A(`await A.ui.actions(['cancel'])`); else await A(`await A.advance(250)`); } };
await s.sleep(800); await A(`await A.ui.actions(['confirm'])`); await A(`await A.advance(2500)`); await settle();
// --- couch co-op
const co = await A<any>(`try { const e=G.sim.addPlayer(1); await A.advance(600); return { n:G.players.length, p2:[e.x,e.y], names:G.players.map(p=>p.name||p.player&&p.player.name) }; } catch(e){ return {err:String(e)} }`);
console.log('COOP', JSON.stringify(co)); await s.screenshot('coop'); await A(`try{G.sim.removePlayer(1)}catch(e){}; await A.advance(200)`);
// --- boss
await A(`await G.world.travel('chapel','from_vale')`); await A(`await A.advance(800)`); await settle();
await A(`G.setFlag('opening',3); G.setFlag('lead_flame',1); const r=G.world.object('choirmaster_arena'); D.tp(r.obj.x, r.obj.y); await A.advance(2500)`); await settle(20);
const boss = () => A<any>(`const b=G.area.entities.find(e=>e.kind==='mob'&&e.def==='boss_choirmaster'&&!e.dead); const p=G.players[0]; return b?{hp:Math.round(b.hp),max:b.maxHp,dx:+(b.x-p.x).toFixed(1),dy:+(b.y-p.y).toFixed(1),anim:b.anim}:null`);
let b = await boss(); console.log('BOSS0', JSON.stringify(b)); let steps = 0, flasks = 0, out = 'timeout'; const anims: Record<string, number> = {}; const hpLog: string[] = [];
while (steps < 520) {
  steps++; const o = await A<any>(`return A.observe()`);
  if (o.phase === 'dialog') { await A(`await A.ui.actions(['confirm'])`); continue; }
  if (o.phase === 'menu') { await A(`await A.ui.actions(['cancel'])`); continue; }
  if (o.phase !== 'playing') { out = 'player ' + o.phase; break; }
  b = await boss(); if (!b) { out = 'boss dead'; break; }
  anims[b.anim] = (anims[b.anim] || 0) + 1; const p = o.players[0]; const d = Math.hypot(b.dx, b.dy);
  if (steps % 40 === 0) hpLog.push(`${Math.round(o.t)}s boss ${b.hp} me ${p.hp}`);
  if (steps === 60 || steps === 200) await s.screenshot('boss-' + steps);
  const danger = (o.entities || []).find((e: any) => e.hostile && e.dist < 3 && (e.anim === 'windup' || /attack|slam|cast|toll/.test(e.anim)));
  if (p.hp < p.maxHp * 0.4 && p.flask > 0 && d > 3) { flasks++; await A(`await A.act({press:['Flask'], noInterrupt:true}, 900)`); }
  else if (danger && p.stamina > 20) await A(`await A.act({move:[${danger.dx > 0 ? -1 : 1},${danger.dy > 0 ? -0.6 : 0.6}], press:['Dodge'], noInterrupt:true}, 380)`);
  else if (d > 1.9) await A(`await A.act({toward:{dx:${b.dx},dy:${b.dy}}, noInterrupt:true}, 220)`);
  else await A(`await A.act({aimAt:{dx:${b.dx},dy:${b.dy}}, press:['Attack'], noInterrupt:true}, 250)`);
}
const o = await A<any>(`return A.observe()`);
console.log('FIGHT', JSON.stringify({ out, steps, t: o.t, me: o.players[0].hp, flasks, boss: b, hpLog, anims, log: (o.log || []).slice(-3).map((l: any) => l.text) }));
await s.screenshot('boss-end'); console.log('ERRORS', s.errors.slice(0, 6).join('\n').slice(0, 1200));
await s.close(); process.exit(0);
