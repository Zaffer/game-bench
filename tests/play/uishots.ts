// UI layout sweep (dev build). Usage: bun tests/play/uishots.ts [dir] [tag] [caseFilter] [sceneFilter]
// Shots land in tests/out/ui-<tag>-<case>-<scene>.png. Scenes: title play night banner boss dialog pack kindle journal map shop pause settings help cards-lobby cards-match coop coop-join zones downed
import { openGame, launch } from '../harness';
const dir = process.argv[2] || '.cache/dev-ui', tag = process.argv[3] || 'a', only = process.argv[4] || '', sceneF = process.argv[5] || '';
const browser = await launch();
const cases = [
  { name: 'hd', viewport: { width: 1280, height: 720 } },
  { name: 'phone', viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, touch: true, mobile: true },
  { name: 'tv', viewport: { width: 1920, height: 1080 } },
  { name: 'uw', viewport: { width: 3440, height: 1440 } },
].filter(c => !only || only.split(',').includes(c.name));
const want = (n: string) => !sceneF || sceneF.split(',').includes(n);
for (const c of cases) {
  const s = await openGame({ ...c, browser, dir } as any);
  const E = <T>(code: string) => s.eval<T>(`(async()=>{ const A=window.gloamwick, D=window.__dbg, G=D&&D.G; ${code} })()`);
  const shot = async (n: string) => { if (want(n)) await s.screenshot(`ui-${tag}-${c.name}-${n}`); };
  const closeAll = async () => { await E(`for(let i=0;i<4&&G.ui.currentScreen();i++) G.ui.closeScreen();`); await s.sleep(250); };
  await s.sleep(900);
  if ((c as any).touch) { await s.page.touchscreen.tap(c.viewport.width / 2, c.viewport.height / 2); await s.sleep(300); }
  await shot('title');
  await E(`await A.ui.actions(['confirm'])`);
  await s.sleep(2500);
  for (let i = 0; i < 8; i++) { await E(`if (A.ui.state().dialog) await A.ui.actions(['confirm'])`); await s.sleep(250); }
  await s.sleep(1200);
  await E(`D.god(true)`);
  await shot('play');
  // night, enemies, objective, bark, toasts
  await E(`const p=G.players[0]; D.setTod(0.95); D.spawn('dimling',p.x+3,p.y+1); D.spawn('dimling',p.x+4,p.y-1);
    G.ui.objective('Follow the Tallow Road west and kindle the roadside waylamp.');
    G.ui.toast('+12 gloamwax',{icon:'icon/wax',kind:'good'}); G.ui.toast('Dusk. The Gloam is rising.',{kind:'lore'});
    if (G.ui.speech) G.ui.speech('Mind the low ground after dark, lamplighter.', p.x-1.5, p.y-1, 2.2, 'Sabine');`);
  await s.sleep(1500);
  await shot('night');
  await E(`D.setTod(0.5); G.ui.banner('Tallow Road','The fog remembers',{kind:'area'});`); await s.sleep(900);
  await shot('banner');
  await s.sleep(2800);
  if (want('boss')) { await E(`G.ui.bossBar({name:'The Choirmaster',hp:620,maxHp:1000,sub:'Second verse'})`); await s.sleep(400); await shot('boss'); await E(`G.ui.bossBar(null)`); }
  if (want('dialog')) {
    await E(`G.ui.dialog({speaker:'Sabine',portrait:'portrait/sabine',text:'You are late, lamplighter. The Beacon has been dark eleven nights, and the fog has *opinions* about that.',choices:[{text:'Tell me about the Beacon.'},{text:'Who keeps the oil?',seen:true},{text:'I need supplies.',disabled:true,hint:'Not at night'},{text:'Goodbye.'}]}); 0`);
    await s.sleep(400); await shot('dialog-typing'); await s.sleep(3600); await shot('dialog');
    await E(`await A.ui.actions(['confirm'])`); await s.sleep(500);
  }
  for (const [n, code] of [
    ['pack', `G.ui.openScreen('pack',{slot:0})`], ['kindle', `G.ui.openScreen('kindle',{slot:0})`],
    ['journal', `G.ui.openScreen('journal')`], ['map', `G.ui.openScreen('journal'); await A.ui.actions(['tabR'])`],
    ['shop', `G.ui.openScreen('shop',{shop:'chandler',slot:0})`], ['pause', `G.ui.openScreen('pause')`], ['settings', `G.ui.openScreen('settings')`], ['help', `G.ui.openScreen('help')`],
  ] as const) {
    if (!want(n)) continue;
    await E(code + '; 0'); await s.sleep(600); await shot(n); await closeAll();
  }
  // cards + online co-op screens
  for (const [n, code] of [
    ['cards-lobby', `G.ui.openScreen('cards')`],
    ['cards-match', `G.ui.openScreen('cards'); await new Promise(r=>setTimeout(r,300)); await A.ui.actions(['confirm']); await new Promise(r=>setTimeout(r,1800)); await A.ui.actions(['confirm']); await new Promise(r=>setTimeout(r,400)); await A.ui.actions(['confirm']); await new Promise(r=>setTimeout(r,4500)); await A.ui.actions(['up'])`],
    ['coop', `G.ui.openScreen('coop')`], ['coop-join', `G.ui.openScreen('coop-join')`],
  ] as const) {
    if (!want(n)) continue;
    await E(code + '; 0'); await s.sleep(700);
    if (n === 'cards-match') console.log(c.name, 'cards focus:', await E(`const f=document.querySelector('.vg .gw-focus'); const l=document.querySelector('.vg-line'); return (f?f.className:'none')+' | '+(l?l.textContent:'')`));
    await shot(n); await closeAll();
  }
  // zones: everything on screen at once, then pairwise overlap of plates / HUD / touch controls (CSS px)
  if (want('zones')) for (const np of [1, 2, 4]) {
    if ((c as any).touch) { await s.page.touchscreen.tap(c.viewport.width / 2, c.viewport.height * 0.62); await s.sleep(300); }
    await E(`for (let i=G.players.length;i<${np};i++) G.sim.addPlayer(i); await new Promise(r=>setTimeout(r,400));
      const p=G.players[0]; G.players.forEach((q,i)=>{ if(i){ q.x=p.x+i*0.9; q.y=p.y+0.6; } });
      G.ui.objective('Follow the Tallow Road west and kindle the roadside waylamp.');
      G.ui.toast('+12 gloamwax',{icon:'icon/wax',kind:'good'}); G.ui.toast('Dusk. The Gloam is rising.',{kind:'lore'}); G.ui.toast('The waylamp gutters.',{kind:'bad'});
      G.ui.speech('Mind the low ground after dark, lamplighter.', p.x-1.5, p.y-1, 2.2, 'Sabine');
      G.ui.speech('Over here!', p.x+6, p.y-5, 2.2, 'Pip');
      G.ui.bossBar({name:'The Choirmaster',hp:620,maxHp:1000,sub:'Second verse'});`);
    await s.sleep(900);
    const rep = await E<any>(`const sel={toast:'.gw-toast',objective:'.gw-objective',hint:'.gw-tut',speech:'.gw-speech-inner',prompt:'.gw-prompt-text',hud:'.gw-hc',dial:'.gw-dial',boss:'.gw-boss-on',menu:'.gw-hud-menu',tbtn:'.gw-touch.gw-show canvas.gw-tb',stick:'.gw-touch.gw-show canvas.gw-stick'};
      const rs=[]; for (const k in sel) document.querySelectorAll(sel[k]).forEach((e,i)=>{ const r=e.getBoundingClientRect(); const cs=getComputedStyle(e); if(r.width>1&&r.height>1&&cs.visibility!=='hidden'&&cs.display!=='none') rs.push({k,i,l:r.left,t:r.top,r:r.right,b:r.bottom}); });
      const out=[]; for(let a=0;a<rs.length;a++) for(let b=a+1;b<rs.length;b++){ const A1=rs[a],B=rs[b]; if((A1.k===B.k&&A1.k!=='toast'&&A1.k!=='speech'&&A1.k!=='hud')||(A1.k==='tbtn'&&B.k==='stick')) continue; if (A1.k==='tbtn'&&B.k==='tbtn') continue;
        const ox=Math.min(A1.r,B.r)-Math.max(A1.l,B.l), oy=Math.min(A1.b,B.b)-Math.max(A1.t,B.t); if(ox>1&&oy>1) out.push(A1.k+A1.i+'x'+B.k+B.i+' '+Math.round(ox)+'x'+Math.round(oy)); }
      const off=rs.filter(r=>r.l<-1||r.t<-1||r.r>innerWidth+1||r.b>innerHeight+1).map(r=>r.k+r.i);
      const sm=rs.filter(r=>r.k==='tbtn'&&Math.min(r.r-r.l,r.b-r.t)<40).map(r=>r.i+':'+Math.round(r.r-r.l)+'x'+Math.round(r.b-r.t));
      return {n:rs.length,overlaps:out,offscreen:off,smallBtns:sm,hud:rs.filter(r=>r.k==='hud').length,hint:(G.ui.overlayState&&G.ui.overlayState().hint)};`);
    console.log(c.name, 'zones p' + np, JSON.stringify(rep));
    await s.screenshot(`ui-${tag}-${c.name}-zones${np}`);
    await E(`G.ui.bossBar(null)`); await s.sleep(2600);
  }
  if (want('downed')) {
    await E(`D.god(false); const p=G.players[0]; p.hp=1; D.spawn('thornwolf',p.x+1,p.y); D.spawn('thornwolf',p.x-1,p.y);`);
    for (let i = 0; i < 30; i++) { await s.sleep(400); const o = await s.observe() as any; if (o.phase === 'downed' || o.phase === 'dead') break; }
    await s.sleep(500); await shot('downed');
  }
  console.log(c.name, 'errors:', s.errors.slice(0, 5).join(' | ').slice(0, 600));
  await s.context.close();
}
await browser.close(); process.exit(0);
