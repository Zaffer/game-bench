// Cover art → static/cover.jpg (1280x720). Writes frames to .cache/shots/cover_N.jpg. The scene is staged in the real renderer with the debug API
// (the Candle showing its false light, the brig steering for it, the crew on the headland), then the logo is laid over it.
// Usage: bun tools/test/cover.ts [frames] [outDir]      — pick the best frame by eye and copy it to static/cover.jpg
import { chromium } from 'playwright-core';
import { serve } from '../serve';
const srv = serve(0); const N = +(process.argv[2] ?? 6); const out = process.argv[3] ?? '.cache/shots';
const E = (k: string, d: string) => process.env[k] ?? d;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://localhost:${srv.port}/?nosw=1&autostart=1`); await page.waitForFunction(() => (window as any).wrecklight?.ready === true);
await page.addStyleTag({ content: `#ui > *:not(.coverart){display:none!important}
.coverart{position:fixed;inset:0;pointer-events:none}
.coverart .rays{position:absolute;left:0;top:0;width:1280px;height:720px;image-rendering:pixelated;mix-blend-mode:screen}
.coverart .shade{position:absolute;inset:0;background:${E('SHADE', 'radial-gradient(ellipse 75% 80% at 55% 55%, rgba(5,8,15,0) 55%, rgba(5,8,15,.55) 100%), linear-gradient(180deg, rgba(5,8,15,.5) 0%, rgba(5,8,15,0) 34%, rgba(5,8,15,0) 80%, rgba(5,8,15,.45) 100%)')}}
.coverart .logo{position:absolute;${E('LOGO', 'left:340px;top:40px')};font-family:"Silk";font-size:${E('LOGOPX', '112')}px;letter-spacing:14px;color:#f2c14e;line-height:1;text-shadow:0 6px 0 #5a3a12,0 0 48px #000,0 0 18px rgba(0,0,0,.8);white-space:nowrap}
.coverart .logo small{display:block;font-size:26px;letter-spacing:9px;color:#e8dcc0;text-shadow:3px 3px 0 #000;margin-top:14px;text-align:${E('SUBALIGN', 'left')};padding-left:6px}` });
const setup = `(() => { const g=wrecklight.game,w=g.world,v=g.view,z=w.zone; const C=[84,50];
  // the picture is 640x360 game pixels shown at 2x. BASE is where the Candle's foot sits in it; every other position is an offset from that foot, in game pixels
  const VW=640, VH=360, BASE=${E('BASE', '[146,302]')}; const S=(ox,oy)=>{ const d=ox/16, s=oy/8; return [C[0]+(d+s)/2, C[1]+(s-d)/2]; };
  w.flags.surge1=1; w.flags.town_intro=1; w.story.stage='leads'; wrecklight.debug.addBot(); wrecklight.debug.addBot();
  const kit=['cutlass','gaff','maul'];
  for(const p of w.players){const c=p.pl.char; c.level=6; c.seen.rack=0; g.act('pickRack', p.pl.slot, kit[p.pl.slot]); w.recalc(p); p.hp=p.maxHp;}
  wrecklight.debug.god(1); wrecklight.menu('pet','otter');
  w.dayT=${E('PHASE', '0.8')}*840; w.timeFrozen=true; w.tideHold=${E('TIDE', '1')}; w.tide=${E('TIDE', '1')}; w.weatherTarget=()=>[${E('WX', '0,0')}];
  const crew=${E('CREW', '[[120,-33,-1.55],[85,-23,-1.4],[155,-21,-1.7]]')};
  const ship=${E('SHIP', '[275,-70]')}; const pet=${E('PET', '[137,-10,-1.6]')}; const sweep=${E('SWEEP', '0.5')}; let beam=null;
  if(sweep!==null){ beam=sweep; for(let i=0;i<40;i++) beam-=(beam+0.75*Math.sin(beam-0.3)-sweep)/(1+0.75*Math.cos(beam-0.3)); }
  const hide=${E('HIDE', '[[168,-106,3],[348,-73,3],[264,-272,2.5],[306,-288,2.5]]')}; const props=${E('PROPS', '[["rock_l1",155,-100],["rock_m3",131,-110],["rock_m1",181,-82],["stack1",430,20],["stack2",385,40],["rock_m2",330,-20]]')}; const found=[];
  for(const h of hide){ const q=S(h[0],h[1]); for(const p of z.props){ if(Math.hypot(p.x-q[0],p.y-q[1])<h[2] && !/lighthouse|shack/.test(p.model)){ p.hidden=true; found.push(p.model); } } z.lights=z.lights.filter(l=>Math.hypot(l.x-q[0],l.y-q[1])>=h[2]); }
  for(const p of props){ const q=S(p[1],p[2]); z.addProp(p[0], q[0], q[1], {solid:false}); }
  if(beam!==null) Object.defineProperty(v,'beamAng',{get:()=>beam,set:()=>{}});
  const s=w.story.sailShip(); const cam=S(VW/2-BASE[0], VH/2-BASE[1]);
  const hold=()=>{ w.players.forEach((p,i)=>{const q=crew[i]; if(!q) return; const t=S(q[0],q[1]); p.x=p.px=t[0]; p.y=p.py=t[1]; p.vx=p.vy=0; p.face=q[2]; p.pl.aimX=Math.cos(q[2]); p.pl.aimY=Math.sin(q[2]); if(p.pl.ps!==0){p.pl.ps=0; p.pl.psT=0;} });
    for(const o of w.ents) if(o.k===8&&pet){ const t=S(pet[0],pet[1]); o.x=o.px=t[0]; o.y=o.py=t[1]; o.vx=o.vy=0; o.face=pet[2]; }
    if(s){ const t=S(ship[0],ship[1]); s.x=s.px=t[0]; s.y=s.py=t[1]; } };
  hold(); const st=w.step.bind(w); w.step=(inp)=>{ const r=st(inp); hold(); return r; };
  const od=v.draw.bind(v); v.draw=(ww,a,dt,local)=>{ v.attract={x:cam[0]-Math.sin(v.time*0.07)*1.5,y:cam[1]-Math.cos(v.time*0.05)*1.2}; return od(ww,a,dt,[]); };
  // the beam and the lamp's glow, drawn at the game's own pixel size and ordered-dithered like the rest of the picture
  const el=document.createElement('div'); el.className='coverart'; el.innerHTML='<canvas class="rays" width="640" height="360"></canvas><div class="shade"></div><div class="logo">WRECKLIGHT<small>CHAPTER ONE · THE FALSE LIGHT</small></div>'; document.getElementById('ui').appendChild(el);
  const cv=el.querySelector('canvas'), cx=cv.getContext('2d'), im=cx.createImageData(VW,VH); const lo=${E('LAMP', '[-1,-177]')}, to=${E('TARGET', '[275,-104]')}, L=[BASE[0]+lo[0],BASE[1]+lo[1]], T=[BASE[0]+to[0],BASE[1]+to[1]]; const HALF=${E('HALF', '0.115')}, PEAK=${E('PEAK', '0.16')}, GLOW=${E('GLOW', '0.45')};
  const B4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]; const ang=Math.atan2(T[1]-L[1],T[0]-L[0]);
  for(let y=0;y<VH;y++) for(let x=0;x<VW;x++){ const dx=x-L[0], dy=y-L[1], r=Math.hypot(dx,dy); let da=Math.atan2(dy,dx)-ang; da=Math.atan2(Math.sin(da),Math.cos(da));
    let a=0; if(Math.abs(da)<HALF && r>5){ const e=1-Math.abs(da)/HALF; a=PEAK*Math.pow(e,0.8)*Math.min(1,r/14)*Math.max(0.25,1-r/780); }
    a+=GLOW*Math.exp(-r*r/(2*22*22)); const lv=5, q=a*lv, f=Math.floor(q), th=(B4[(y&3)*4+(x&3)]+0.5)/16; const o=Math.min(1,(f+((q-f)>th?1:0))/lv); const i=(y*VW+x)*4; im.data[i]=255; im.data[i+1]=228; im.data[i+2]=160; im.data[i+3]=Math.round(o*255); }
  cx.putImageData(im,0,0);
  return { depthCrew: crew.map(q=>w.depthAt(...S(q[0],q[1]))), depthShip: w.depthAt(...S(ship[0],ship[1])), scale: g.renderer.scale, vw: g.renderer.vw, vh: g.renderer.vh, ship: !!s, hidden: found };
})()`;
console.log(JSON.stringify(await page.evaluate(setup)));
await page.waitForTimeout(+E('WAIT', '4000'));
for (let i = 0; i < N; i++) { await page.screenshot({ path: `${out}/cover_${i}.jpg`, type: 'jpeg', quality: 93 }); await page.waitForTimeout(+E('GAP', '900')); }
await browser.close(); srv.stop(true); console.log('cover frames →', out);
