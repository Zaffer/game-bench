// Dev build: spawn a small pack next to the hero and fight it through the agent API (no god mode).
import { openGame } from '../harness';
const s = await openGame({ dir: '.cache/dev', query: 'agent=1', viewport: { width: 1280, height: 720 } });
const A = <T>(code: string) => s.eval<T>(`(async()=>{ const A=window.gloamwick, D=window.__dbg; ${code} })()`);
await s.sleep(800); await A(`await A.ui.actions(['confirm'])`); await A(`await A.advance(2500)`);
for (let i = 0; i < 12; i++) { const o = await A<any>(`return A.observe()`); if (o.phase === 'dialog') await A(`await A.ui.actions(['confirm'])`); else if (o.phase === 'playing') break; await A(`await A.advance(200)`); }
await A(`const p=D.G.players[0]; D.setTod(0.95); for (const [d,dx,dy] of [['dimling',4,1],['dimling',4,-2],['dimling',-4,2],['thornwolf',5,3],['mourner',-5,-3]]) D.spawn(d,p.x+dx,p.y+dy);`);
let o = await A<any>(`return A.observe()`); const hp0 = o.players[0].hp; let steps = 0, minHp = hp0, dodges = 0, swings = 0; const anims: Record<string, number> = {};
while (steps < 260) {
  steps++; o = await A<any>(`return A.observe()`);
  if (o.phase === 'dialog' || o.phase === 'menu') { await A(`await A.ui.actions(['confirm'])`); continue; }
  if (o.phase !== 'playing') { await A(`await A.advance(400)`); if (o.phase === 'downed' || o.phase === 'dead') { console.log('  DOWN at step', steps); break; } continue; }
  minHp = Math.min(minHp, o.players[0].hp);
  const foes = (o.entities || []).filter((e: any) => e.hostile).sort((a: any, b: any) => a.dist - b.dist);
  if (!foes.length) break;
  for (const f of foes) anims[f.def + ':' + f.anim] = (anims[f.def + ':' + f.anim] || 0) + 1;
  const f = foes[0], threat = foes.find((e: any) => e.dist < 2.4 && (e.anim === 'windup' || e.anim === 'attack'));
  if (steps === 40 || steps === 90) await s.screenshot('combat-' + steps);
  if (threat) { dodges++; await A(`await A.act({move:[${threat.dx > 0 ? -1 : 1},${threat.dy > 0 ? -0.5 : 0.5}], press:['Dodge'], noInterrupt:true}, 360)`); }
  else if (f.dist > 1.6) await A(`await A.act({toward:{dx:${f.dx},dy:${f.dy}}, noInterrupt:true}, 200)`);
  else { swings++; await A(`await A.act({aimAt:{dx:${f.dx},dy:${f.dy}}, press:['Attack'], noInterrupt:true}, 240)`); }
}
o = await A<any>(`return A.observe()`); const p = o.players[0];
console.log('RESULT', JSON.stringify({ steps, hp0, hp: p.hp, minHp, wax: p.wax, flame: p.flame, dodges, swings, left: (o.entities || []).filter((e: any) => e.hostile).map((e: any) => e.def), phase: o.phase, t: o.t }));
console.log('ANIMS', JSON.stringify(anims));
await s.screenshot('combat-end'); console.log('ERRORS', s.errors.slice(0, 8).join('\n').slice(0, 1500));
await s.close(); process.exit(0);
