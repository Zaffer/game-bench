// The trailer's scenes: each is staged in the real game with the debug API and captured frame by frame.
export interface Scene { name: string; q?: string; setup: string; warm?: number; at?: string; frames: number; css?: string }
const KIT = `const g=wrecklight.game,w=g.world,v=g.view; const up=(lv)=>{for(const p of w.players){const c=p.pl.char; c.level=lv; c.skills=['flaskfire','whirl','coil','shanty']; c.slots=['flaskfire','whirl','coil']; c.seen.rack=0; g.act('pickRack', p.pl.slot, ['cutlass','gaff','maul','cutlass'][p.pl.slot]); w.recalc(p); p.hp=p.maxHp;}}; const bot=()=>{g.bot.autoplay=true; g.bot.active=true;}; const goal=(x,y,r)=>{const b=g.bot.ensure(g.locals[0].ent); b.goal=()=>({x,y,zone:'overworld',r:r||2});}; w.flags.surge1=1; w.flags.town_intro=1; `;
const NOHUD = '#ui > *:not(.trl){display:none!important}';
/** The Candle at night, as on the cover: a 640x360 picture where every position is an offset in game pixels from the lighthouse foot.
 *  crew: [[ox,oy,face]...] or null; ship/base/sweep: JS function bodies of the frame number f (ship → [ox,oy] or null, base → [x,y] of the foot in the picture, sweep → beam angle). */
const NIGHT = (o: { crew: string; ship: string; base: string; sweep: string; peak?: number }) => `(() => { const g=wrecklight.game,w=g.world,v=g.view,z=w.zone; const C=[84,50], VW=640, VH=360;
  const S=(ox,oy)=>{ const d=ox/16, s=oy/8; return [C[0]+(d+s)/2, C[1]+(s-d)/2]; };
  const shipAt=(f)=>{ ${o.ship} }, baseAt=(f)=>{ ${o.base} }, sweepAt=(f)=>{ ${o.sweep} };
  w.flags.surge1=1; w.flags.town_intro=1; w.story.stage='leads'; wrecklight.debug.addBot(); wrecklight.debug.addBot();
  const kit=['cutlass','gaff','maul']; for(const p of w.players){const c=p.pl.char; c.level=6; c.seen.rack=0; g.act('pickRack', p.pl.slot, kit[p.pl.slot]); w.recalc(p); p.hp=p.maxHp;}
  wrecklight.debug.god(1); wrecklight.menu('pet','otter');
  w.dayT=0.8*840; w.timeFrozen=true; w.tideHold=1; w.tide=1; w.weatherTarget=()=>[0,0];
  const crew=${o.crew}; const pet=[137,-10,-1.6];
  for(const h of [[168,-106,3],[348,-73,3],[264,-272,2.5],[306,-288,2.5]]){ const q=S(h[0],h[1]); for(const p of z.props){ if(Math.hypot(p.x-q[0],p.y-q[1])<h[2] && !/lighthouse|shack/.test(p.model)) p.hidden=true; } z.lights=z.lights.filter(l=>Math.hypot(l.x-q[0],l.y-q[1])>=h[2]); }
  for(const p of [["rock_l1",155,-100],["rock_m3",131,-110],["rock_m1",181,-82],["stack1",430,20],["stack2",385,40],["rock_m2",330,-20]]){ const q=S(p[1],p[2]); z.addProp(p[0], q[0], q[1], {solid:false}); }
  let beam=0; Object.defineProperty(v,'beamAng',{get:()=>beam,set:()=>{}});
  const s=w.story.sailShip(); const F=()=>Math.max(0,window.__f);
  const hold=()=>{ const f=F(); w.players.forEach((p,i)=>{const q=crew?crew[i]:[-900-i*30,900,0]; const t=S(q[0],q[1]); p.x=p.px=t[0]; p.y=p.py=t[1]; p.vx=p.vy=0; p.face=q[2]; p.pl.aimX=Math.cos(q[2]); p.pl.aimY=Math.sin(q[2]); if(p.pl.ps!==0){p.pl.ps=0; p.pl.psT=0;} });
    for(const o of w.ents) if(o.k===8){ const q=crew?pet:[-900,930,0]; const t=S(q[0],q[1]); o.x=o.px=t[0]; o.y=o.py=t[1]; o.vx=o.vy=0; o.face=q[2]; }
    const so=shipAt(f)||[-2000,-2000]; const t=S(so[0],so[1]); s.x=s.px=t[0]; s.y=s.py=t[1]; s.z=s.pz=0.06*Math.sin(f*0.057); };
  hold(); const st=w.step.bind(w); w.step=(inp)=>{ const r=st(inp); hold(); return r; };
  const el=document.createElement('div'); el.className='trl'; el.style.cssText='position:fixed;inset:0;pointer-events:none'; el.innerHTML='<canvas width="640" height="360" style="position:absolute;left:0;top:0;width:1280px;height:720px;image-rendering:pixelated;mix-blend-mode:screen"></canvas><div style="position:absolute;inset:0;background:radial-gradient(ellipse 75% 80% at 55% 55%, rgba(5,8,15,0) 55%, rgba(5,8,15,.55) 100%)"></div>'; document.getElementById('ui').appendChild(el);
  const cv=el.querySelector('canvas'), cx=cv.getContext('2d'), im=cx.createImageData(VW,VH); const B4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]; const HALF=0.115, PEAK=${o.peak ?? 0.16}, GLOW=0.45;
  const rays=(base,sw)=>{ const L=[base[0]-1,base[1]-177]; const ang=Math.atan2(Math.sin(sw)/2,Math.cos(sw)); const fade=Math.max(0.35,Math.min(1,0.65+0.6*Math.sin(sw)));
    for(let y=0;y<VH;y++) for(let x=0;x<VW;x++){ const dx=x-L[0], dy=y-L[1], r=Math.hypot(dx,dy); let da=Math.atan2(dy,dx)-ang; da=Math.atan2(Math.sin(da),Math.cos(da));
      let a=0; if(Math.abs(da)<HALF && r>5){ const e=1-Math.abs(da)/HALF; a=PEAK*fade*Math.pow(e,0.8)*Math.min(1,r/14)*Math.max(0.25,1-r/780); }
      a+=GLOW*Math.exp(-r*r/(2*22*22)); const q=a*5, fl=Math.floor(q), th=(B4[(y&3)*4+(x&3)]+0.5)/16; const o2=Math.min(1,(fl+((q-fl)>th?1:0))/5); const i=(y*VW+x)*4; im.data[i]=255; im.data[i+1]=228; im.data[i+2]=160; im.data[i+3]=Math.round(o2*255); }
    cx.putImageData(im,0,0); };
  const od=v.draw.bind(v); v.draw=(ww,a,dt,local)=>{ const f=F(), base=baseAt(f), sw=sweepAt(f); const cam=S(VW/2-base[0], VH/2-base[1]);
    beam=sw; for(let i=0;i<30;i++) beam-=(beam+0.75*Math.sin(beam-0.3)-sw)/(1+0.75*Math.cos(beam-0.3));
    v.attract={x:cam[0]-Math.sin(v.time*0.07)*1.5,y:cam[1]-Math.cos(v.time*0.05)*1.2}; rays(base,sw); return od(ww,a,dt,[]); };
  return 1; })()`;
const ease = `const e=(t)=>t<0?0:t>1?1:t*t*(3-2*t);`;
export const SCENES: Scene[] = [
  // the opening: the false light, and the ship that believes it
  { name: 'light', setup: NIGHT({ crew: 'null', ship: 'return null;', base: `${ease} return [146+10*e(f/200), 302];`, sweep: `${ease} return -2.6+3.05*e(f/170);` }), warm: 40, frames: 200, css: NOHUD },
  { name: 'brig', setup: NIGHT({ crew: 'null', ship: `const k=Math.min(1,f/165); return [575-(575-205)*k, 6-(6+88)*k];`, base: `${ease} return [30+96*e(f/165), 302];`, sweep: `const k=Math.min(1,f/165); const sx=575-(575-205)*k, sy=6-(6+88)*k; return Math.atan2(2*(sy-34+177), sx+1);` }), warm: 40, frames: 170, css: NOHUD },
  { name: 'wake', q: 'autostart=1&autoplay=1', setup: `1`, warm: 6, at: `wrecklight.game.ui.banner('WRECKED','Low tide. The sea has gone out past the horizon.'); 1`, frames: 190 },
  // the tide
  { name: 'flats', setup: KIT + `w.story.stage='leads'; wrecklight.debug.tp(113,146); w.dayT=0.5*840; w.timeFrozen=true; w.weatherTarget=()=>[0,0]; wrecklight.menu('pet','otter'); up(5); wrecklight.debug.god(1); bot(); goal(98.5,141.2,1.2); window.__each=(f)=>{ const t=Math.min(0.97,0.1+Math.max(0,f)/170*0.9); w.tideHold=t; w.tide=t; }; 1`, warm: 20, frames: 210 },
  // fights
  { name: 'fight', setup: KIT + `w.story.stage='leads'; wrecklight.debug.tp(74,47); w.dayT=0.3*840; w.timeFrozen=true; w.tideHold=0.2; w.tide=0.2; w.weatherTarget=()=>[0,0]; wrecklight.menu('pet','otter'); up(5); for(let i=0;i<6;i++){const e=w.spawnEnemy(['scuttler','scuttler','gull','spitter','scuttler','w_deck'][i], 77+i*1.3, 50+(i%3)*1.1, {lvl:3}); e.ai.alert=1;} bot(); goal(77,50,2); 1`, warm: 30, frames: 300 },
  { name: 'surge', setup: KIT + `w.story.stage='end'; w.story.complete=true; for(let i=1;i<11;i++) w.flags['sock'+i]=1; wrecklight.debug.zone('overworld', 62, 128.5); wrecklight.debug.addBot(); wrecklight.debug.addBot(); up(8); wrecklight.debug.god(1); bot(); wrecklight.menu('stormbell', 6); 1`, warm: 330, frames: 300 },
  { name: 'matron', setup: KIT + `w.story.stage='leads'; w.flags.heart0=w.flags.heart1=w.flags.heart2=1; w.timeFrozen=true; w.dayT=0.3*840; wrecklight.debug.tp(165, 222); wrecklight.menu('pet','otter'); up(7); wrecklight.debug.god(1); bot(); goal(170,226,1.5); 1`, warm: 200, frames: 330, css: '.hintbox,.obj,.arrow,.toasts,.fps,.prompt{display:none!important}' },
  { name: 'undertow', setup: KIT + `w.story.stage='ebb'; w.flags.long_ebb=1; w.flags.has_lamp=1; wrecklight.debug.zone('trench', 30, 24); wrecklight.debug.addBot(); up(9); wrecklight.debug.god(1); bot(); 1`, warm: 150, frames: 360 },
  // calm things
  { name: 'fish', setup: KIT + `w.story.stage='leads'; up(5); wrecklight.menu('pet','otter'); wrecklight.debug.god(1); wrecklight.debug.tp(73.5,131.5); w.dayT=0.56*840; w.timeFrozen=true; w.tideHold=0.8; w.tide=0.8; w.weatherTarget=()=>[0,0]; wrecklight.command('fish', 60); 1`, warm: 60, frames: 360 },
  { name: 'pet', setup: KIT + `w.story.stage='leads'; up(5); wrecklight.debug.tp(45,117.5); w.dayT=0.3*840; w.timeFrozen=true; w.weatherTarget=()=>[0,0]; wrecklight.menu('pet','otter'); bot(); JSON.stringify(wrecklight.menu('scrap'))`, warm: 20, frames: 300 },
  { name: 'town', setup: KIT + `w.story.stage='leads'; wrecklight.debug.tp(50,128); w.dayT=0.3*840; w.timeFrozen=true; w.weatherTarget=()=>[0,0]; wrecklight.menu('pet','otter'); up(5); bot(); goal(37.5,120.8,1); 1`, warm: 20, frames: 240 },
  { name: 'cards', setup: KIT + `w.story.stage='leads'; wrecklight.debug.tp(37.5,120.8); w.dayT=0.7*840; w.timeFrozen=true; up(5); 1`, warm: 20, at: `wrecklight.menu('cards'); const K={8:['ok'],60:['ok'],85:['ok'],130:['ok'],155:['right','ok'],200:['ok'],225:['ok'],270:['ok'],295:['left','ok']}; window.__each=(f)=>{ if(K[f]) wrecklight.menu('cardkey', ...K[f]); }; 1`, frames: 330, css: '.fps{display:none!important}' },
  // the choice
  { name: 'sail', setup: KIT + `w.story.stage='leads'; w.flags.lead_stern=1; wrecklight.debug.tp(104,120); up(5); wrecklight.menu('pet','otter'); wrecklight.debug.god(1); w.weatherTarget=()=>[0,0]; wrecklight.debug.sail()`, warm: 8, frames: 300, css: '.hintbox,.obj,.arrow,.toasts,.fps,.prompt{display:none!important}' },
  // the end card: the crew on the headland, another ship in the light
  { name: 'end', setup: NIGHT({ crew: '[[120,-33,-1.55],[85,-23,-1.4],[155,-21,-1.7]]', ship: `const k=Math.min(1,f/260); return [318-43*k, -56-14*k];`, base: 'return [146,302];', sweep: `const k=Math.min(1,f/260); return Math.atan2(2*(-56-14*k-34+177), 318-43*k+1)+0.03*Math.sin(f*0.05);` }), warm: 150, frames: 270, css: NOHUD },
];
