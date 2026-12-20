// PROD build, played through the agent API only (as an agent/human would): walk the road, fight what appears, save + continue.
import { openGame } from '../harness';
const s = await openGame({ query: 'agent=1', viewport: { width: 1280, height: 720 } });
const A = <T>(code: string) => s.eval<T>(`(async()=>{ const A=window.gloamwick; ${code} })()`);
await s.sleep(800); await A(`await A.ui.actions(['confirm'])`); await A(`await A.advance(2500)`);
for (let i = 0; i < 12; i++) { const o = await A<any>(`return A.observe()`); if (o.phase === 'dialog') await A(`await A.ui.actions(['confirm'])`); else if (o.phase === 'playing') break; await A(`await A.advance(200)`); }
let o = await A<any>(`return A.observe()`); const hp0 = o.players[0].hp; let kills = 0, hurts = 0, steps = 0; const seen = new Set<string>();
const t0 = Date.now();
while (Date.now() - t0 < 75000 && steps < 400) {
  steps++; o = await A<any>(`return A.observe()`);
  if (o.phase === 'dialog' || o.phase === 'menu') { await A(`await A.ui.actions(['confirm'])`); continue; }
  if (o.phase !== 'playing') { await A(`await A.advance(300)`); continue; }
  const foes = (o.entities || []).filter((e: any) => e.hostile).sort((a: any, b: any) => a.dist - b.dist);
  for (const f of foes) seen.add(f.def);
  const pr = (o.prompts || [])[0];
  if (foes.length) {
    const f = foes[0];
    if (f.dist < 3 && steps % 9 === 0) await s.screenshot('fight-mid'); if (f.dist > 1.7) o = await A<any>(`return A.act({toward:{dx:${f.dx},dy:${f.dy}}}, 220)`);
    else if (f.anim === 'windup' || f.anim === 'attack') o = await A<any>(`return A.act({move:[${-Math.sign(f.dx) || 1},0.3], press:['Dodge']}, 380)`);
    else o = await A<any>(`return A.act({aimAt:{dx:${f.dx},dy:${f.dy}}, press:['Attack']}, 260)`);
  } else if (pr && !seen.has('p:' + pr.text)) { seen.add('p:' + pr.text); o = await A<any>(`return A.act({hold:['Interact']}, 1500)`); await A(`A.releaseAll()`); }
  else { const w = (o.entities || []).find((e: any) => e.def === 'waylamp' && !seen.has('lamp')); 
    if (w && w.dist < 1.6) { seen.add('lamp'); o = await A<any>(`return A.act({hold:['Interact']}, 1800)`); await A(`A.releaseAll()`); console.log('  lamp:', JSON.stringify((o.log || []).slice(-2).map((l: any) => l.text))); }
    else if (w) o = await A<any>(`return A.act({toward:{dx:${w.dx},dy:${w.dy}}}, 500)`);
    else if (!seen.has('lamp')) o = await A<any>(`return A.act({toward:{dx:${176.5 - o.players[0].x},dy:${162.5 - o.players[0].y}}}, 700)`);
    else o = await A<any>(`return A.act({toward:{dx:-6,dy:-3}}, 600)`); }
}
o = await A<any>(`return A.observe()`); const p = o.players[0];
console.log('RESULT', JSON.stringify({ steps, hp0, hp: p.hp, wax: p.wax, flame: p.flame, pos: [p.x, p.y], phase: o.phase, objective: o.objective, seen: [...seen], log: (o.log || []).map((l: any) => l.text).slice(-4) }));
await s.screenshot('fight-1');
// save + continue
await s.page.reload(); await s.sleep(1500); const title = await A<any>(`return A.ui.state()`); console.log('TITLE', JSON.stringify(title).slice(0, 300));
await A(`await A.ui.actions(['confirm'])`); await A(`await A.advance(1500)`); o = await A<any>(`return A.observe()`);
console.log('CONTINUE', JSON.stringify({ phase: o.phase, area: o.area, pos: o.players && [o.players[0].x, o.players[0].y], wax: o.players && o.players[0].wax, obj: o.objective }));
const ls = await s.eval<any>(`Object.keys(localStorage).map(k=>k+':'+localStorage[k].length)`); console.log('LS', JSON.stringify(ls));
console.log('ERRORS', s.errors.slice(0, 8).join('\n').slice(0, 1500));
await s.close(); process.exit(0);
