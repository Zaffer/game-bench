// Menu sweep: opens every screen, screenshots, checks cancel/close + nav + console errors.
import { openGame } from '../../harness';
const res: string[] = [];
async function run(tag: string, opts: any, full: boolean) {
  const s = await openGame({ dir: '.cache/dev', query: 'agent=1', ...opts });
  const A = <T>(code: string) => s.eval<T>(`(async()=>{ const A=window.gloamwick, D=window.__dbg, G=D&&D.G; ${code} })()`);
  const act = (...a: string[]) => A(`await A.ui.actions(${JSON.stringify(a)})`);
  const cur = () => A<string | null>(`return G.ui.currentScreen()`);
  const focus = () => A<string>(`const f=document.querySelector('.gw-focus,.is-focus,[data-focus="1"],.gw-item.sel,.gw-sel'); return f? (f.textContent||'').slice(0,30):'-'`);
  let errN = 0;
  const note = (n: string, ok: boolean, d = '') => { const e = s.errors.slice(errN); errN = s.errors.length; res.push(`${ok && !e.length ? 'ok  ' : 'FAIL'} ${tag}/${n} ${d} ${e.length ? 'ERR:' + e.join('|').slice(0, 300) : ''}`); };
  const overflow = () => A<string>(`const W=innerWidth,H=innerHeight,o=[]; for(const e of document.querySelectorAll('.gw-screen *, .gw-dialog *')){const r=e.getBoundingClientRect(); if(r.width&&(r.right>W+2||r.left<-2||r.bottom>H+2||r.top<-2)){ let p=e.parentElement,clip=false; while(p){const cs=getComputedStyle(p); if(/auto|scroll|hidden/.test(cs.overflowY+cs.overflowX)){clip=true;break;} p=p.parentElement;} if(!clip) o.push(e.className+':'+(e.textContent||'').slice(0,20)); }} return o.slice(0,4).join(';')`);
  // generic check of an opened screen: screenshot, nav, cancel → closes
  const check = async (name: string, id: string | null, back: 'playing' | string) => {
    await s.sleep(350); const c0 = await cur(); const f0 = await focus();
    await act('down'); const f1 = await focus(); await act('up');
    await s.screenshot(`menus-${tag}-${name}`); const ov = await overflow();
    await act('cancel'); await s.sleep(350); const c1 = await cur(); const ph = (await s.observe())?.phase;
    const ok = (id ? c0 === id : !!c0) && (back === 'playing' ? (c1 === null && ph === 'playing') : c1 === back);
    note(name, ok && !ov, `open=${c0} after=${c1} phase=${ph} focus:${f0}->${f1}${ov ? ' OVERFLOW ' + ov : ''}`);
    if (c1 && c1 !== back) await A(`while(G.ui.currentScreen()&&G.ui.currentScreen()!=='title') G.ui.closeScreen()`);
  };
  await s.sleep(800);
  if (full) {
    await s.screenshot(`menus-${tag}-title`); note('title', (await cur()) === 'title');
    for (const [n, id] of [['coop', 'coop-info'], ['settings', 'settings'], ['help', 'help']] as const) { await A(`G.ui.openScreen('${id}')`); await check('title-' + n, id, 'title'); }
  }
  await act('confirm'); await A(`await A.advance(2500)`);
  for (let i = 0; i < 14; i++) { const o = await s.observe(); if (o.phase === 'dialog') await act('confirm'); else if (o.phase === 'playing') break; await A(`await A.advance(200)`); }
  note('newgame', (await s.observe()).phase === 'playing');
  await act('menu'); await check('pause', 'pause', 'playing');
  if (full) { await act('menu'); await A(`G.ui.openScreen('settings')`); await check('pause-settings', 'settings', 'pause'); await act('cancel'); await s.sleep(300); }
  await act('journal'); await s.sleep(300);
  const tabs = await A<number>(`return document.querySelectorAll('.gw-tab, .gw-tabs > *').length`);
  for (let i = 0; i < Math.max(tabs, 5); i++) { await s.sleep(250); const ov = await overflow(); await s.screenshot(`menus-${tag}-journal-${i}`); note('journal-tab' + i, (await cur()) === 'journal' && !ov, ov); await act('down', 'up', 'tabR'); }
  await act('cancel'); await s.sleep(300); note('journal-close', (await s.observe()).phase === 'playing', 'cur=' + await cur());
  await A(`while(G.ui.currentScreen()) G.ui.closeScreen()`);
  await A(`G.progress.openPack()`); await check('pack', 'pack', 'playing');
  if (full) {
    await A(`G.progress.openLantern()`); await check('lantern', 'lantern', 'playing');
    await A(`G.progress.openKindle()`); await check('kindle', 'kindle', 'playing');
    await A(`G.progress.openShop('chandlery')`); await check('shop', 'shop', 'playing');
    await A(`G.ui.openScreen('waylamp')`); await check('waylamp', 'waylamp', 'playing');
    await A(`G.ui.openScreen('waylamp_travel')`); await check('waylamp-travel', 'waylamp_travel', 'playing');
    // icons referenced in DOM that the atlas lacks
    const st = await A<string>(`const d=(G.defs&&G.defs.statuses)||{}; const out=[]; for(const k in d){const ic=d[k].icon; if(ic&&!G.renderer.hasFrame(ic)) out.push(k+':'+ic+(G.renderer.hasFrame('icon/'+k)?'(has icon/'+k+')':G.renderer.hasFrame(ic.replace('st_',''))?'(has '+ic.replace('st_','')+')':''));} return 'n='+Object.keys(d).length+' missing='+out.join(',')`);
    res.push('info status icons ' + st);
    // dialogue with an NPC
    const npc = await A<any>(`const p=G.players[0]; let best=null; for(const e of (G.sim.area?G.sim.area.entities:(G.area?G.area.entities:G.entities||[]))){ if(e&&(e.kind==='npc'||e.npc||e.npcId)){const d=Math.hypot(e.x-p.x,e.y-p.y); if(!best||d<best.d) best={d,x:e.x,y:e.y,id:e.npcId||e.def||e.id};}} if(best) D.tp(best.x+0.9,best.y+0.4); return best`);
    await A(`await A.advance(300)`); await A(`await A.act({press:['Interact'], noInterrupt:true}, 300)`); await s.sleep(400);
    let o = await s.observe(); let sawChoice = false;
    for (let i = 0; i < 25 && o.phase === 'dialog'; i++) { if (i === 0) await s.screenshot(`menus-${tag}-dialog`); if (o.dialog?.choices?.length && !o.dialog.typing && !sawChoice) { sawChoice = true; await s.screenshot(`menus-${tag}-dialog-choice`); await act('down', 'up'); } await act('confirm'); await A(`await A.advance(150)`); o = await s.observe(); }
    note('dialog', !!npc && o.phase === 'playing', `npc=${JSON.stringify(npc)} choice=${sawChoice} end=${o.phase}`);
  }
  await s.close();
}
await run('desk', { viewport: { width: 1280, height: 720 } }, true);
await run('touch', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, touch: true, mobile: true }, false);
console.log(res.join('\n')); process.exit(0);
