// Dev-build story walk: teleports between beats (dev hook), but uses REAL triggers, NPC interaction, dialogs and boss deaths.
//   bun tests/play/story.ts [stand|hunt]   -> log of every beat; screenshots tests/out/story-*.png
import { openGame, build } from '../harness';
const dir = await build('dev', ['--out', '.cache/dev-story']);
const s = await openGame({ dir, viewport: { width: 1280, height: 720 } });
const ev = <T>(code: string) => s.eval<T>(`(async()=>{ const D=window.__dbg, G=D.G, A=window.gloamwick; ${code} })()`);
const picked = new Set<string>();
const mash = async (ms = 2500, pick = 0) => {
  const t0 = Date.now(); let idle = 0;
  while (Date.now() - t0 < ms && idle < 6) {
    const o = await ev<any>(`const o=A.observe(); return {phase:o.phase, d:o.dialog||null}`);
    if (o.phase === 'menu') { idle = 0; await ev(`await A.ui.actions(['cancel'])`); await s.sleep(150); continue; }
    if (o.phase === 'dialog') {
      idle = 0; const ch = o.d && o.d.choices; if (o.d && o.d.typing) { await ev(`await A.ui.actions(["confirm"])`); await s.sleep(120); continue; }
      if (ch && ch.length) {
        let i = ch.findIndex((c: any) => !c.disabled && !picked.has(c.text)); if (i < 0) { i = ch.length - 1; while (i > 0 && ch[i].disabled) i--; }
        picked.add(ch[i].text); const f = o.d.focus ?? 0; const moves: string[] = [];
        for (let k = f; k < i; k++) moves.push('down'); for (let k = f; k > i; k--) moves.push('up'); moves.push('confirm');
        console.log('   choice:', ch.map((c: any) => (c.disabled ? '~' : '') + c.text.slice(0, 28)).join(' / ').slice(0, 200), '->', i);
        await ev(`await A.ui.actions(${JSON.stringify(moves)})`);
      } else await ev(`await A.ui.actions(['confirm'])`);
      await s.sleep(90);
    } else { idle++; await s.sleep(120); }
  }
};
const state = async (label: string) => {
  const r = await ev<any>(`const f=G.flags, o=A.observe(); const L=(G.story&&G.story.leads?G.story.leads():[]).map(l=>l.id+':'+l.stageId+(l.done?'*':'')).join(' ');
    return { area:G.area.id, pos:[+G.players[0].x.toFixed(1),+G.players[0].y.toFixed(1)], phase:o.phase, obj:o.objective, leads:L, opening:f.opening, lf:f.lead_flame, lo:f.lead_oil, lg:f.lead_glass, lb:f.lead_beacon, ending:f.ending, siege:f.siege_active,
      mobs:G.area.entities.filter(e=>e.kind==='mob'&&!e.dead).map(e=>e.def).join(',').slice(0,120), log:(o.log||[]).slice(-2).map(l=>l.text).join(' | ').slice(0,160) }`);
  console.log(`[${label}]`, JSON.stringify(r));
  return r;
};
const tp = (x: number, y: number, area?: string) => ev(`D.tp(${x},${y}${area ? `,'${area}'` : ''}); await A.advance?.(0);`);
const tpObj = async (id: string, dx = 0, dy = 0) => {
  const r = await ev<any>(`const r=G.world.object('${id}')||G.world.object('trigger:${id}'); if(!r){ const p=G.world.poi('${id}'); if(!p) return null; if(p.area&&p.area!==G.area.id) await G.world.travel(p.area,{x:p.x,y:p.y}); else D.tp(p.x+${dx},p.y+${dy}); return {poi:1,x:p.x,y:p.y}; }
    if(r.area!==G.area.id) await G.world.travel(r.area,{x:r.obj.x+${dx},y:r.obj.y+${dy}}); else D.tp(r.obj.x+${dx},r.obj.y+${dy}); return {x:r.obj.x,y:r.obj.y,area:r.area,type:r.obj.type}`);
  if (!r) console.log('  !! no object/poi', id); await s.sleep(700); await mash(4000); return r;
};
const use = async (npc: string) => {
  const r = await ev<any>(`const e=G.world.npc('${npc}'); if(!e) return null; const a=e.area||G.area.id; D.tp(e.x+0.9,e.y+0.3); return {x:e.x,y:e.y,hidden:!!e.hidden}`);
  if (!r) { console.log('  !! npc missing', npc); return; }
  await s.sleep(300); await ev(`await A.press('Interact',150)`); await s.sleep(300); await mash(6000);
};
const kill = async (filter = `!e.def.startsWith('boss_')`) => ev<number>(`let n=0; for(const e of G.area.entities.slice()) if(e.kind==='mob'&&!e.dead&&e.def!=='dummy'&&(${filter})){ for(let i=0;i<6&&!e.dead;i++) G.sim.damage(e,{amount:1e6,type:'true',src:G.players[0],x:e.x,y:e.y,dirX:1,dirY:0}); n++; } return n`);
const boss = async (id: string) => { await s.sleep(1500); await mash(3000); const n = await kill(`e.def==='boss_${id}'`); console.log('  boss', id, 'killed:', n); await s.sleep(2500); await mash(8000); };
const stand = !process.argv.includes('hunt'); const doGlass = process.argv.includes('glass');

await s.sleep(900); await ev(`await A.ui.actions(['confirm'])`); await s.sleep(2500); await mash(4000);
await ev(`D.god(true)`);
await state('start');
await tpObj('intro_fog'); await state('intro_fog');
// kindle the first waylamp physically
const lamp = await ev<any>(`const l=G.area.entities.filter(e=>e.def==='waylamp').sort((a,b)=>Math.hypot(a.x-176,a.y-162)-Math.hypot(b.x-176,b.y-162))[0]; if(!l) return null; D.tp(l.x+1,l.y+0.2); return {x:l.x,y:l.y,tag:l.tag}`);
console.log('  first waylamp', JSON.stringify(lamp)); await s.sleep(400);
console.log('  prompts', JSON.stringify(await ev(`return A.observe().prompts`)));
await ev(`await A.act({hold:['Interact']},1600)`); await s.sleep(500); await mash(5000); await state('kindled');
for (let i = 0; i < 4; i++) { await s.sleep(1200); await kill(); await mash(2500); }
await state('after dimlings'); await s.screenshot('story-1-road');
await tpObj('village_gate'); await state('village_gate');
await use('sabine'); await state('sabine'); await s.screenshot('story-2-village');
// ---- Flame
await use('odile'); await state('odile-1'); await use('fenwick'); await use('odile'); await state('odile-2');
await tpObj('chapel'); await state('chapel-door');
await ev(`if(G.area.id!=='chapel') await G.world.travel('chapel','from_vale')`); await s.sleep(1200); await mash(5000); await state('in chapel'); await s.screenshot('story-3-chapel');
await tpObj('choirmaster_arena'); await state('arena'); await boss('choirmaster'); await state('choirmaster dead');
await tpObj('flame_altar'); await state('flame done');
await ev(`await G.world.travel('vale','from_chapel')`); await s.sleep(1000); await mash(3000);
// ---- Oil
await use('brannoch'); await use('wren'); await state('wren');
await tpObj('thorn_gate'); await tpObj('hart_glade'); await state('glade'); await s.screenshot('story-4-glade');
if (stand) { await ev(`const h=G.area.entities.find(e=>e.def==='boss_glimmerhart'); if(h){ D.tp(h.x+1.2,h.y); }`); await s.sleep(300);
  for (let i = 0; i < 3; i++) {
    const d = await ev<any>(`const h=G.area.entities.find(e=>e.def==='boss_glimmerhart'); const p=G.players[0]; return {lantern:p.player.lanternOn, passive:h&&h.passive, team:h&&h.team, d:h&&Math.hypot(p.x-h.x,p.y-h.y), thistle:G.progress.count('honeythistle'), phase:A.observe().phase, oil:G.story.leads().find(l=>l.id==='oil').stageId}`);
    console.log('  stand?', JSON.stringify(d)); if (d.oil !== 'glade') break;
    if (!d.thistle) { console.log('  !! no honeythistle (Wren was not reached by the test): granting one'); await ev(`G.progress.give(G.players[0],'honeythistle',1)`); }
    if (d.lantern) await ev(`await A.press('Lantern',120)`); await s.sleep(2500); await mash(5000);
  }
  await state('stood'); for (let i = 0; i < 5; i++) { await s.sleep(1200); await kill(); await mash(2500); } await state('poachers'); await boss('brannoch'); }
else { await ev(`const h=G.area.entities.find(e=>e.def==='boss_glimmerhart'); if(h) G.sim.damage(h,{amount:5,type:'phys',src:G.players[0],x:h.x,y:h.y,dirX:1,dirY:0})`); await boss('glimmerhart'); }
await state('oil done');
if (doGlass) {
  await use('marta'); await state('marta'); await s.screenshot('story-g1-kiln');
  await ev(`const r=G.world.object('barricade:east_a'); if(r&&r.entity){ D.tp(r.obj.x+0.8,r.obj.y); }`); await s.sleep(300); await ev(`await A.act({hold:['Interact']},1200)`); await s.sleep(300);
  for (let i = 0; i < 30; i++) { await s.sleep(2500); await mash(1500); const n = await kill(); const sg = await ev<any>(`return G.flags.siege_active`); if (i % 4 === 0) console.log('  siege', sg, 'killed', n); if (!sg) break; }
  await state('siege over'); await tpObj('hollow'); await state('hollow'); await s.screenshot('story-g2-hollow'); await boss('hollow_maw'); await state('maw dead'); await use('marta'); await state('glass done');
}
// ---- Beacon (two leads)
await use('sabine'); await state('sabine beacon');
await tpObj('rise_foot'); await ev(`D.setTod(0.92)`); await tpObj('beacon_door'); await state('beacon door');
await ev(`if(G.area.id!=='beacon') await G.world.travel('beacon','from_vale')`); await s.sleep(1200); await mash(4000);
await tpObj('lamp_room'); await state('lamp room'); await s.screenshot('story-5-beacon'); await boss('maren'); await state('maren down'); await boss('undertow'); await state('undertow down');
await tpObj('beacon_hearth'); await mash(15000); await state('hearth');
for (let i = 0; i < 12; i++) { await s.sleep(1500); await mash(4000); const r = await ev<any>(`return {c:A.observe().story, e:G.flags.ending, eg:G.flags.endgame, scr:G.ui.currentScreen()}`); if (i % 3 === 0 || r.eg) console.log('  end?', JSON.stringify(r)); if (r.eg) break; }
await state('END'); await s.screenshot('story-6-end');
console.log('ERRORS', s.errors.slice(0, 12).join('\n').slice(0, 2500));
await s.close(); process.exit(0);
