// Dev-build story walk: teleports between beats (dev hook), but uses REAL triggers, NPC interaction, dialogs and boss deaths.
//   bun tests/play/story.ts [stand|hunt]   -> log of every beat; screenshots tests/out/story-*.png
//   args: order=flame,oil,glass (first two open the finale, the third is done AFTER it)  ending=long_burn|quiet_tide|vigil
//         save=chapel|glass|beacon (save + reload + Continue at that point)  die=boss|siege  nobuild  tag=<screenshot prefix>
import { openGame, build } from '../harness';
import { resolve } from 'path';
const arg = (k: string, d = '') => (process.argv.find(a => a.startsWith(k + '=')) || '').slice(k.length + 1) || d;
const dir = process.argv.includes('nobuild') ? resolve('.cache/dev-story') : await build('dev', ['--out', '.cache/dev-story']);
const ENDING = arg('ending', 'long_burn'), SAVE = arg('save'), DIE = arg('die'), TAG = arg('tag', 'story');
const PREFER = ENDING === 'vigil' ? [/only an ember/, /Marta's grind/, /Tend it as a hearth/] : ENDING === 'quiet_tide' ? [/Leave it dark/] : [/Relight the Beacon/];
PREFER.push(/Light the kiln/);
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
        let i = ch.findIndex((c: any) => !c.disabled && PREFER.some(r => r.test(c.text)));
        if (i < 0) i = ch.findIndex((c: any) => !c.disabled && !picked.has(c.text)); if (i < 0) { i = ch.length - 1; while (i > 0 && ch[i].disabled) i--; }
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
  for (let i = 0; i < 4 && await ev<boolean>(`return A.observe().phase!=='playing'`); i++) await mash(8000);   // finish the previous conversation first (menus only close through their own goodbye)
  const r = await ev<any>(`const e=G.world.npc('${npc}'); if(!e) return null; const a=e.area||G.area.id; D.tp(e.x+0.9,e.y+0.3); return {x:e.x,y:e.y,hidden:!!e.hidden}`);
  if (!r) { console.log('  !! npc missing', npc); return; }
  for (let i = 0; i < 4; i++) {   // a long teleport needs a beat before the Talk prompt exists; nobody talks with wolves on them
    await s.sleep(700);
    if (i === 3) console.log('  !! talk failed', npc, JSON.stringify(await ev(`const o=A.observe(); return {prompts:o.prompts, busy:G.story.busy, blocking:G.ui.blocking, phase:o.phase}`))); await ev(`await A.press('Interact',150)`); await s.sleep(400);
    const ph = await ev<string>(`return A.observe().phase`);
    if (process.env.DBG) console.log('   use', npc, i, ph, JSON.stringify(await ev(`const o=A.observe(); const e=G.world.npc('${npc}'); const p=G.players[0]; return {pr:o.prompts, dlg:o.dialog&&{sp:o.dialog.speaker,tx:(o.dialog.text||'').slice(0,60)}, scr:o.screen&&o.screen.id, d:e&&+Math.hypot(p.x-e.x,p.y-e.y).toFixed(1), near:G.area.entities.filter(m=>m.kind==='mob'&&!m.dead&&Math.hypot(m.x-p.x,m.y-p.y)<8).map(m=>m.def)}`)));
    if (ph === 'dialog') break;
    if (ph === 'menu') { await ev(`await A.ui.actions(['cancel'])`); await s.sleep(200); }   // a hint plate or banner, not the conversation
    await ev(`const e=G.world.npc('${npc}'); if(e) D.tp(e.x+0.9,e.y+0.3)`);
  }
  await mash(6000);
};
const kill = async (filter = `!e.def.startsWith('boss_')`) => ev<number>(`let n=0; for(const e of G.area.entities.slice()) if(e.kind==='mob'&&!e.dead&&e.def!=='dummy'&&(${filter})){ for(let i=0;i<6&&!e.dead;i++) G.sim.damage(e,{amount:1e6,type:'true',src:G.players[0],x:e.x,y:e.y,dirX:1,dirY:0}); n++; } return n`);
const boss = async (id: string) => { await s.sleep(1500); await mash(3000);
  await mash(6000);   // never strike while the scene that starts the fight is still talking
  for (let i = 0; i < 12; i++) { if (await ev<boolean>(`const b=G.area.entities.find(e=>e.def==='boss_${id}'&&!e.dead); return !!b&&!b.passive`)) break; if (process.env.DBG) console.log('   wait', id, JSON.stringify(await ev(`const o=A.observe(); return {ph:o.phase, dlg:o.dialog&&{t:o.dialog.typing,sp:o.dialog.speaker,ch:(o.dialog.choices||[]).length,tx:(o.dialog.text||'').slice(0,50)}, scr:o.screen&&o.screen.id}`))); await s.sleep(700); await mash(2500); } let n = await kill(`e.def==='boss_${id}'`);
  // bosses are untouchable during their intro pose and phase beats: keep striking until it is really down
  for (let i = 0; i < 8 && await ev<boolean>(`return G.area.entities.some(e=>e.def==='boss_${id}'&&!e.dead&&!e.remove)`); i++) { await s.sleep(900); n += await kill(`e.def==='boss_${id}'`); }
  console.log('  boss', id, 'killed:', n); if (process.env.DBG) for (const w of [100, 2000, 4000]) { await s.sleep(w); console.log('   after', JSON.stringify(await ev(`const o=A.observe(); return {ph:o.phase, hs:G.area.entities.filter(e=>e.kind==='mob'&&e.def.includes('${id}')).map(h=>({def:h.def,passive:h.passive,hp:h.hp,dead:h.dead,rm:h.remove,ifr:h.iframes,hid:h.hidden,st:h.boss&&{s:h.boss.started,d:h.boss.done,ph:h.boss.phase}})), flag:G.flags&&G.flags['boss_dead:${id}'], bf:G.flags&&G.flags['boss:${id}'], log:(o.log||[]).slice(-3).map(l=>l.text)}`))); } await s.sleep(2500); await mash(8000); };
const order = arg('order', process.argv.includes('glass') ? 'flame,oil,glass' : 'flame,oil').split(',');
const stand = !process.argv.includes('hunt') || ENDING === 'vigil';
const snap = () => ev<any>(`const o=A.observe(); return { area:G.area.id, obj:o.objective, pos:[Math.round(G.players[0].x),Math.round(G.players[0].y)], leads:G.story.leads().filter(l=>l.stage>=0).map(l=>l.id+':'+l.stageId).join(' '), pinned:G.story.pinned,
  flags:['opening','lead_flame','lead_oil','lead_glass','lead_beacon','flame','oil','lens','leads_done','ending','endgame','undertow_down','siege_active'].map(k=>k+'='+G.flags[k]).join(','),
  gates:Object.keys(G.flags).filter(k=>/^gate|^open/.test(k)&&G.flags[k]).join(','), npcs:['sabine','odile','brannoch','marta','wren','maren'].map(n=>{const e=G.world.npc(n); return n+'@'+(e?(e.hidden?'hidden':Math.round(e.x)+','+Math.round(e.y)):'-')}).join(' '),
  bosses:G.area.entities.filter(e=>e.kind==='mob'&&!e.dead&&e.def.startsWith('boss_')).map(e=>e.def).join(','), music:(G.audio&&G.audio.musicState&&G.audio.musicState())||'' }`);
const reload = async (label: string) => {
  await ev(`G.save.save(true)`); await s.sleep(400); const a = await snap(); console.log(`[SAVE ${label}] before`, JSON.stringify(a));
  await s.page.reload(); await s.waitFor('!!window.gloamwick', 20000, 'boot'); await s.sleep(1500);
  console.log('  title', JSON.stringify(await ev(`const o=A.observe(); return {phase:o.phase, menu:o.menu||o.ui||null}`)).slice(0, 300));
  await ev(`await A.ui.actions(['confirm'])`); await s.sleep(3000); await mash(3000);
  const b = await snap(); console.log(`[SAVE ${label}] after `, JSON.stringify(b));
  const diff = Object.keys(a).filter(k => k !== 'pos' && k !== 'music' && JSON.stringify(a[k]) !== JSON.stringify(b[k])); const far = Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1]);
  console.log(`[SAVE ${label}] ${diff.length ? 'DIFF ' + diff.join(',') : 'SAME'} moved=${far.toFixed(0)}`); await s.screenshot(`${TAG}-save-${label}`); await ev(`D.god(true)`);
};
const die = async (label: string) => {
  const a = await snap(); console.log(`[DIE ${label}] before`, JSON.stringify(a));
  await ev(`D.god(false); for(const p of G.players){ for(let i=0;i<4&&!p.dead;i++) G.sim.damage(p,{amount:1e6,type:'true',src:null,x:p.x,y:p.y,dirX:1,dirY:0}); }`);
  for (let i = 0; i < 14; i++) { await s.sleep(1500); await mash(2500); const r = await ev<any>(`return {dead:G.players[0].dead, phase:A.observe().phase}`); if (!r.dead && r.phase === 'play') break; }
  await ev(`D.god(true)`); await s.sleep(1500); await mash(3000); console.log(`[DIE ${label}] after `, JSON.stringify(await snap()));
};
const titles = () => ({ line: s.console.filter(l => l.includes('MAIN STORY COMPLETE')).length });

await s.sleep(900); await ev(`await A.ui.actions(['confirm'])`); await s.sleep(2500); await mash(4000);
await ev(`D.god(true)`);
await state('start');
await tpObj('intro_fog');
const lamp = await ev<any>(`const l=G.area.entities.filter(e=>e.def==='waylamp').sort((a,b)=>Math.hypot(a.x-176,a.y-162)-Math.hypot(b.x-176,b.y-162))[0]; if(!l) return null; D.tp(l.x+1,l.y+0.2); return {x:l.x,y:l.y,tag:l.tag}`);
await s.sleep(400); await ev(`await A.act({hold:['Interact']},1600)`); await s.sleep(500); await mash(5000);
for (let i = 0; i < 4; i++) { await s.sleep(1200); await kill(); await mash(2500); }
await tpObj('village_gate'); await use('sabine'); await state('sabine');
const toVale = async () => { await ev(`if(G.area.id!=='vale') await G.world.travel('vale',G.area.id==='chapel'?'from_chapel':'from_'+G.area.id)`); await s.sleep(1000); await mash(3000); };

const LEAD: Record<string, () => Promise<void>> = {
  async flame() {
    await use('odile'); await use('fenwick'); await use('odile'); await tpObj('chapel');
    await ev(`if(G.area.id!=='chapel') await G.world.travel('chapel','from_vale')`); await s.sleep(1200); await mash(5000); await state('in chapel');
    if (SAVE === 'chapel') await reload('chapel');
    await tpObj('choirmaster_arena'); await state('arena');
    if (DIE === 'boss') { await s.sleep(1500); await mash(3000); await die('choirmaster'); await tpObj('choirmaster_arena'); await s.sleep(2000); await mash(3000); console.log('[DIE choirmaster] retry', JSON.stringify(await snap())); }
    await boss('choirmaster'); await tpObj('flame_altar'); await state('flame done'); await toVale();
  },
  async oil() {
    await use('brannoch'); await use('wren'); await state('wren'); console.log('  honeythistle after Wren:', await ev(`return G.progress.count('honeythistle')`));
    await tpObj('thorn_gate'); await tpObj('hart_glade'); await state('glade');
    if (stand) { await ev(`const h=G.area.entities.find(e=>e.def==='boss_glimmerhart'); if(h){ D.tp(h.x+1.2,h.y); }`); await s.sleep(300);
      for (let i = 0; i < 3; i++) {
        const d = await ev<any>(`const h=G.area.entities.find(e=>e.def==='boss_glimmerhart'); const p=G.players[0]; return {lantern:p.player.lanternOn, passive:h&&h.passive, d:h&&Math.hypot(p.x-h.x,p.y-h.y), thistle:G.progress.count('honeythistle'), oil:G.story.leads().find(l=>l.id==='oil').stageId}`);
        console.log('  stand?', JSON.stringify(d)); if (d.oil !== 'glade') break;
        if (d.lantern) await ev(`await A.press('Lantern',120)`); await s.sleep(2500); await mash(5000);
      }
      await state('stood'); for (let i = 0; i < 5; i++) { await s.sleep(1200); await kill(); await mash(2500); } await boss('brannoch'); }
    else { await ev(`const h=G.area.entities.find(e=>e.def==='boss_glimmerhart'); if(h) G.sim.damage(h,{amount:5,type:'phys',src:G.players[0],x:h.x,y:h.y,dirX:1,dirY:0})`); await s.sleep(1500); console.log('  hunt dbg', JSON.stringify(await ev(`const hs=G.area.entities.filter(e=>e.kind==='mob'&&(e.def==='boss_glimmerhart'||e.def==='glimmerhart')).map(h=>({def:h.def,passive:h.passive,team:h.team,hp:h.hp,dead:h.dead,x:h.x|0,y:h.y|0,brain:h.mob&&h.mob.brainId,mem:h.mob&&h.mob.mem&&h.mob.mem.passive})); return {hs, phase:A.observe().phase, oil:G.story.leads().find(l=>l.id==='oil').stageId, bossFlag:G.flag&&G.flag('boss:glimmerhart')}`))); await boss('glimmerhart'); }
    await state('oil done');
  },
  async glass() {
    await use('marta'); await state('marta');
    if (SAVE === 'glass') { await reload('glass'); await use('marta'); await state('marta again'); }
    await ev(`const r=G.world.object('barricade:east_a'); if(r&&r.entity){ D.tp(r.obj.x+0.8,r.obj.y); }`); await s.sleep(300); await ev(`await A.act({hold:['Interact']},1200)`); await s.sleep(300);
    if (DIE === 'siege') { await s.sleep(6000); console.log('  wave before death', JSON.stringify(await ev(`return {wave:G.flags.siege_wave, active:G.flags.siege_active, mobs:G.area.entities.filter(e=>e.kind==='mob'&&!e.dead).length}`)));
      await die('siege'); console.log('  after death', JSON.stringify(await ev(`return {wave:G.flags.siege_wave, active:G.flags.siege_active, mobs:G.area.entities.filter(e=>e.kind==='mob'&&!e.dead).length}`))); await use('marta'); await state('marta retry'); }
    for (let i = 0; i < 30; i++) { await s.sleep(2500); await mash(1500); const n = await kill(); const sg = await ev<any>(`return G.flags.siege_active`); if (i % 4 === 0) console.log('  siege', sg, 'killed', n); if (!sg) break; }
    await state('siege over'); await tpObj('hollow'); await boss('hollow_maw'); await use('marta'); await state('glass done');
  },
};
for (const l of order.slice(0, 2)) { await LEAD[l](); await state(l + ' DONE'); }
console.log('[OBJ after two leads]', JSON.stringify((await snap()).obj), 'pinned', (await snap()).pinned);
// ---- Beacon (two leads)
await use('sabine'); await state('sabine beacon');
await tpObj('rise_foot'); await ev(`D.setTod(0.92)`); await tpObj('beacon_door'); await state('beacon door');
await ev(`if(G.area.id!=='beacon') await G.world.travel('beacon','from_vale')`); await s.sleep(1200); await mash(4000);
console.log('[OBJ in beacon]', JSON.stringify((await snap()).obj));
if (SAVE === 'beacon') await reload('beacon');
await tpObj('lamp_room'); await state('lamp room');
if (DIE === 'maren') { await s.sleep(1500); await mash(3000); await die('maren'); await ev(`if(G.area.id!=='beacon') await G.world.travel('beacon','from_vale')`); await s.sleep(1200); await mash(3000); await tpObj('lamp_room'); await s.sleep(2000); await mash(3000); console.log('[DIE maren] retry', JSON.stringify(await snap())); }
await boss('maren'); await state('maren down'); await boss('undertow'); await state('undertow down');
await tpObj('beacon_hearth'); await mash(15000); await state('hearth');
for (let i = 0; i < 14; i++) { await s.sleep(1500); await mash(4000); const r = await ev<any>(`return {c:A.observe().story, e:G.flags.ending, eg:G.flags.endgame, scr:G.ui.currentScreen(), title:document.title, area:G.area.id}`); if (i % 3 === 0 || r.eg) console.log('  end?', JSON.stringify(r)); if (i === 2) await s.screenshot(`${TAG}-credits`); if (r.eg && !r.scr && r.area === 'vale') break; }
await s.sleep(2500); await mash(5000);
const fin = await ev<any>(`return {story:A.observe().story, ending:G.flags.ending, eg:G.flags.endgame, title:document.title, area:G.area.id, obj:A.observe().objective}`);
console.log('[END]', JSON.stringify(fin), 'console lines:', titles().line, 'want', ENDING, fin.ending === ENDING && fin.story?.completed && titles().line === 1 && fin.area === 'vale' && fin.eg ? 'PASS' : 'FAIL');
await s.screenshot(`${TAG}-end`);
if (order[2]) { await ev(`D.setTod(0.5)`); await LEAD[order[2]](); const r = await snap(); console.log('[THIRD after finale]', order[2], JSON.stringify(r), /lead_\w+=2,.*lead_\w+=2,.*/.test(r.flags) && r.flags.includes('lead_' + order[2] + '=2') ? 'PASS' : 'FAIL'); for (const n of ['sabine', 'odile', 'brannoch']) await use(n); }
console.log('ERRORS', s.errors.slice(0, 12).join('\n').slice(0, 2500));
await s.close(); process.exit(0);
