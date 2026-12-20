// Endgame walk (dev build): unlock -> stair in the Hollow -> dialog -> 3 floors -> climb out -> descend again -> die -> surface.
//   bun tests/play/story-endgame.ts [dir]
import { openGame } from '../harness';
import { resolve } from 'path';
const dir = resolve(process.argv[2] || '.cache/dev-story');
const s = await openGame({ dir, viewport: { width: 1280, height: 720 } });
const ev = <T>(code: string) => s.eval<T>(`(async()=>{ const D=window.__dbg, G=D.G, A=window.gloamwick, E=D.endgame; ${code} })()`);
const mash = async (ms = 2500, pick = 0) => {
  const t0 = Date.now(); let idle = 0;
  while (Date.now() - t0 < ms && idle < 6) {
    const o = await ev<any>(`const o=A.observe(); return {phase:o.phase, d:o.dialog||null}`);
    if (o.phase === 'menu') { idle = 0; await ev(`await A.ui.actions(['cancel'])`); await s.sleep(150); continue; }
    if (o.phase === 'dialog') {
      idle = 0; const ch = o.d && o.d.choices; if (o.d && o.d.typing) { await ev(`await A.ui.actions(["confirm"])`); await s.sleep(120); continue; }
      if (ch && ch.length) { console.log('   choice:', ch.map((c: any) => (c.disabled ? '~' : '') + c.text).join(' / '), '->', pick); const m: string[] = []; const f = o.d.focus ?? 0; for (let k = f; k < pick; k++) m.push('down'); for (let k = f; k > pick; k--) m.push('up'); m.push('confirm'); await ev(`await A.ui.actions(${JSON.stringify(m)})`); }
      else { console.log('   say:', String(o.d.text || '').slice(0, 110)); await ev(`await A.ui.actions(['confirm'])`); }
      await s.sleep(90);
    } else { idle++; await s.sleep(120); }
  }
};
const st = async (label: string) => { const r = await ev<any>(`const o=A.observe(); return {area:G.area.id, ut:G.world.undertow, obj:o.objective, wax:G.players[0].player.wax, hp:G.players[0].hp, eg:E.st, left:G.world.hostilesLeft(), mobs:G.area.entities.filter(e=>e.mob&&!e.dead).map(e=>e.mob.def.name+':'+e.maxHp).slice(0,8).join(','), prompts:o.prompts, leads:G.story.leads().filter(l=>l.id==='undertow').map(l=>l.stageId+'|'+l.objective)}`); console.log(`[${label}]`, JSON.stringify(r)); return r; };
const killAll = () => ev<number>(`let n=0; for(const e of G.area.entities.slice()) if(e.mob&&!e.dead&&e.team!==0&&e.team!==1&&e.team!==4){ for(let i=0;i<8&&!e.dead;i++) G.sim.damage(e,{amount:1e6,type:'true',src:G.players[0],x:e.x,y:e.y,dirX:1,dirY:0}); n++; } return n`);
const useObj = async (id: string) => { const r = await ev<any>(`const r=G.world.object('${id}'); if(!r||!r.entity) return null; D.tp(r.obj.x+0.9,r.obj.y+0.4); return {x:r.obj.x,y:r.obj.y,hidden:!!r.entity.hidden}`); await s.sleep(400); await ev(`await A.press('Interact',150)`); await s.sleep(500); return r; };
// clear a floor: visit every spawn zone so it populates, kill, repeat
const clearFloor = async () => {
  const zones = await ev<[number, number][]>(`return (G.world.build('undertow').spawns||[]).map(z=>[z.x,z.y]).concat(G.world.objects('boss','undertow').map(r=>[r.obj.x,r.obj.y+3]))`);
  let n = 0; for (const z of zones) { await ev(`D.tp(${z[0]},${z[1]})`); for (let i = 0; i < 4; i++) { await s.sleep(700); n += await killAll(); } }
  await s.sleep(2500); n += await killAll(); await s.sleep(1500); return n;
};
await s.sleep(900); await ev(`await A.ui.actions(['confirm'])`); await s.sleep(2500); await mash(4000);
await ev(`D.god(true); G.setFlag('opening',3); G.setFlag('met_sabine',true); G.story.mark&&G.story.mark('hearth_done');`);
console.log('mouth before unlock', JSON.stringify(await ev(`const r=G.world.object('undertow_mouth'); return r&&{hidden:r.entity.hidden, en:r.entity.interact.enabled}`)));
await ev(`G.setFlag('ending','long_burn'); G.setFlag('endgame',1); G.setFlag('unlock:undertow',true); D.setTod(0.5)`); await s.sleep(500);
await st('unlocked');
await ev(`const r=G.world.object('undertow_mouth'); D.tp(r.obj.x+1.4,r.obj.y+1.4)`); await s.sleep(6000); await s.screenshot('endgame-0-mouth');
await useObj('undertow_mouth'); await mash(6000, 0); await s.sleep(2500); await st('depth1'); await s.screenshot('endgame-1-depth1');
for (let d = 1; d <= 3; d++) {
  await useObj('undertow_exit'); await s.sleep(600); console.log('  exit while hostile -> still depth', (await st('try-exit')).ut?.depth);
  console.log('  killed', await clearFloor()); await st('cleared ' + d); if (d === 2) await s.screenshot('endgame-2-cleared');
  await useObj('undertow_exit'); await s.sleep(2500); await st('after exit ' + d);
}
await s.screenshot('endgame-3-warden-floor');
// depth 4 = warden
await ev(`const b=G.world.objects('boss','undertow')[0]; if(b) D.tp(b.obj.x,b.obj.y+5)`); await s.sleep(2500); await mash(2000); await st('warden up'); await s.screenshot('endgame-4-warden');
await useObj('undertow_climb'); await s.sleep(2500); await mash(1500); const up = await st('climbed out'); await s.screenshot('endgame-5-surface');
// run 2: die below
await useObj('undertow_mouth'); await mash(6000, 0); await s.sleep(2500); await st('run2 depth1');
console.log('  killed', await clearFloor()); await useObj('undertow_exit'); await s.sleep(2500); await st('run2 depth2');
await ev(`D.god(false)`);
for (let i = 0; i < 14; i++) { await ev(`for(const p of G.players) if(!p.dead) G.sim.damage(p,{amount:1e6,type:'true',src:null,x:p.x,y:p.y,dirX:1,dirY:0})`); await s.sleep(1500); await mash(1500); const a = await ev<string>(`return G.area.id+'|'+G.players[0].dead`); if (a.startsWith('vale|false') || a.startsWith('vale|undefined')) break; }
await ev(`D.god(true)`); await st('after death'); await s.screenshot('endgame-6-died');
// save + reload keeps the record
await ev(`G.save.save(true)`); 
console.log('ERRORS', s.errors.slice(0, 12).join('\n').slice(0, 2500));
await s.close(); process.exit(0);
