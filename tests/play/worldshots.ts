// Dev build: world-art spot checks — rock strata, a player behind a tree canopy, dimlings by day.
//   bun run tests/play/worldshots.ts [dir]
import { openGame } from '../harness';
const s = await openGame({ dir: process.argv[2] || '.cache/dev-world', query: 'agent=1', viewport: { width: 1280, height: 720 } });
const A = <T>(code: string) => s.eval<T>(`(async()=>{ const A=window.gloamwick, D=window.__dbg, G=D.G; ${code} })()`);
await s.sleep(800); await A(`await A.ui.actions(['confirm'])`); await A(`await A.advance(2500)`);
for (let i = 0; i < 14; i++) { const o = await A<any>(`return A.observe()`); if (o.phase === 'dialog') await A(`await A.ui.actions(['confirm'])`); else if (o.phase === 'playing') break; await A(`await A.advance(200)`); }
const info = await A<any>(`
  const a=G.area, w=a.w, fl=a.flags; D.setTod(0.5); D.god(true);
  for (const e of a.entities) if (e.mob) e.remove = true;
  const ok=(x,y)=>!(fl[(y|0)*w+(x|0)]&1);
  const frames={}; for(const d of a.decos) frames[d.frame]=(frames[d.frame]||0)+1;
  const trees=a.decos.filter(d=>/tree|oak|pine|birch|willow/.test(d.frame));
  let tree=null; for(const d of trees){ if(ok(d.x-1,d.y-1)&&ok(d.x-2,d.y-2)&&Math.hypot(d.x-182,d.y-168)<60){ tree=d; break; } }
  return { tree: tree&&[tree.frame,tree.x,tree.y], frames:Object.keys(frames).filter(f=>frames[f]>20).slice(0,60), tiles: G.tiles ? Object.keys(G.tiles).slice(0,5) : null };
`);
console.log(JSON.stringify(info));
if (info.tree) {
  await A(`D.tp(${info.tree[1]} - 0.9, ${info.tree[2]} - 0.9); await A.advance(900)`);
  await s.screenshot('world-canopy');
}
await A(`D.tp(160.5,160.5); await A.advance(300); const p=G.players[0]; for(const [dx,dy] of [[3,0],[2,2],[-3,1],[0,-3]]) D.spawn('dimling',p.x+dx,p.y+dy); await A.advance(400)`);
await s.screenshot('world-dimling-day');
for (const [x, y] of [[182, 168], [172, 164]]) { await A(`D.tp(${x}.5, ${y}.5); await A.advance(500)`); await s.screenshot('world-road-' + x); }
console.log('ERRORS', s.errors.slice(0, 5).join('\n').slice(0, 800));
await s.close(); process.exit(0);
