// Does every named NPC offer a Talk prompt at day and at night? (dev build)  usage: bun run tests/play/npcdiag.ts [dir]
import { openGame } from '../harness';
const s = await openGame({ dir: process.argv[2] || '.cache/dev-story', query: 'agent=1', viewport: { width: 1280, height: 720 } });
const ev = <T,>(body: string) => s.eval<T>(`(async()=>{const D=window.__dbg,G=D.G,A=window.gloamwick;${body}})()`);
await ev(`await A.ui.actions(['confirm']); await A.advance(0.5); await A.ui.actions(['confirm']); await A.advance(1.5); for(let i=0;i<10;i++){ if(A.observe().phase==='playing') break; await A.ui.actions(['confirm']); await A.advance(0.4);} D.god&&D.god(true)`);
for (const tod of [0.5, 0.95]) {
  await ev(`D.setTod(${tod}); await A.advance(1.5)`);
  for (const npc of ['sabine', 'odile', 'brannoch', 'wren', 'marta', 'finch', 'hob', 'greaves', 'tam', 'fenwick', 'maren']) {
    const r = await ev<any>(`const e=G.world.npc('${npc}'); if(!e) return {missing:1}; D.tp(e.x+0.9,e.y+0.3); await A.advance(1.2); const e2=G.world.npc('${npc}'); const p=G.players[0]; const o=A.observe(); return {x:+e2.x.toFixed(1),y:+e2.y.toFixed(1),d:+Math.hypot(p.x-e2.x,p.y-e2.y).toFixed(1),hidden:!!e2.hidden,area:e2.area||'',prompts:(o.prompts||[]).map(q=>q.text+':'+q.dx+','+q.dy), phase:o.phase}`);
    console.log(tod, npc, JSON.stringify(r));
  }
}
console.log('ERRORS', s.errors.slice(0, 5).join(' | ').slice(0, 400));
await s.close(); process.exit(0);
