// Brinewake • Six fathoms. A 6/8 score, played on the audio clock.
// Call unlock from a gesture. mix accepts linear faders, scene may be called every
// frame, and play accepts a stereo position from -1 (left) to 1 (right).
const random = (a,b) => a + Math.random()*(b-a);
const hz = n => 440 * 2 ** ((n-69)/12);
const limit = x => Math.max(0,Math.min(1,x));
let ctx, noise, waves, music, effects, score, lowpass, room;
let musicLevel=.7, effectLevel=.85, requested='harbor', requestedAt=0, active, next, tick;
const cooldown = Object.create(null);

function gain(destination, value=1) {
  const g = ctx.createGain();
  g.gain.value = value;
  g.connect(destination);
  return g;
}
function panTo(destination, pan) {
  if (!pan) return destination;
  const p = ctx.createStereoPanner();
  p.pan.value=Math.max(-1,Math.min(1,pan));
  p.connect(destination);
  return p;
}
function fade(parameter, value, seconds) {
  parameter.setTargetAtTime(value, ctx.currentTime, seconds);
}
// Decorrelated, damped reflections in a shared stereo chamber.
function chamber(destination) {
  const buffer=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*1.7),ctx.sampleRate);
  const white=noise.getChannelData(0);
  for (let c=0;c<2;c++) {
    const data=buffer.getChannelData(c);
    let previous=0;
    for (let i=Math.floor(ctx.sampleRate*.031);i<data.length;i++) {
      const decay=1-i/data.length;
      const sample=white[c?white.length-1-i:i];
      previous += (sample-previous)*.49;
      data[i]=previous*decay*decay*decay*decay;
    }
  }
  const verb=ctx.createConvolver();
  verb.buffer=buffer;
  verb.connect(destination);
  return verb;
}
function initialize() {
  const output=ctx.createWaveShaper();
  // Soft knee for four simultaneous impacts. No compressor lookahead latency.
  output.curve=Float32Array.from({length:4097}, (_,i)=>{
    const x=i/2048-1, a=Math.abs(x);
    return a<.48 ? x : Math.sign(x)*(.48+.49*Math.tanh((a-.48)/.49));
  });
  output.connect(ctx.destination);
  noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
  const wave=(...partials)=>ctx.createPeriodicWave(new Float32Array(partials.length+1),new Float32Array([0,...partials]));
  waves={
    hull:wave(1,.57,.34,.09,.13,.05,.04),
    wire:wave(1,.45,.37,.11,.18,.1,.04,.06,.02,.04,.01,.03),
    reed:wave(1,.18,.28,.09,.04,.02),
    fife:wave(1,.06,.16,.055,.061,.013),
    bow:wave(1,.32,.55,.16,.15,.15,.09,.05,.08,.03,.02),
    horn:wave(1,.95,.66,.34,.16,.1,.05)
  };
  // The dry signal starts with the gesture. Prepare the larger convolution
  // tables in a later idle slice so the first input can be rendered promptly.
  room=ctx.createGain();
  const addReverb=()=>room.connect(chamber(output));
  if(window.requestIdleCallback) window.requestIdleCallback(addReverb,{timeout:450});
  else setTimeout(addReverb,80);
  lowpass=ctx.createBiquadFilter();
  lowpass.type='lowpass';
  lowpass.Q.value=-3;
  lowpass.connect(output);
  lowpass.connect(gain(room,.31));
  music=gain(lowpass,musicLevel);
  effects=gain(output,effectLevel);
  effects.connect(gain(room,.14));
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) ctx.suspend().catch(()=>{});
    else ctx.resume().catch(()=>{});
  });
  schedule();
  setInterval(schedule,55);
}
function unlock() {
  if (document.hidden) return;
  if (!ctx) {
    if (!window.AudioContext) return;
    try { ctx=new AudioContext({latencyHint:'interactive'}); }
    catch { return; }
    initialize();
  }
  if (ctx.state!=='running') ctx.resume().catch(()=>{});
}
function mix(m,s) {
  if (musicLevel===m&&effectLevel===s) return;
  musicLevel=limit(m);
  effectLevel=limit(s);
  if (!ctx) return;
  fade(music.gain,musicLevel*(requested==='pause'?.32:1),.035);
  fade(effects.gain,effectLevel,.018);
}
function scene(name) {
  if(requested===name) {
    // A busy foreground tab can service a frame before the audio timer.
    if(ctx && next<ctx.currentTime+.055) schedule();
    return;
  }
  requested=name;
  if(ctx) {
    requestedAt=ctx.currentTime;
    schedule();
  }
}

// All notes, modulation and noise bursts are finite, including interrupted ones.
function envelope(source,out,t,seconds,volume,attack,hold=0) {
  const g=gain(out,0);
  source.connect(g);
  g.gain.setValueAtTime(0,t);
  g.gain.linearRampToValueAtTime(volume,t+attack);
  if (hold) g.gain.linearRampToValueAtTime(volume*.86,t+attack+hold);
  g.gain.exponentialRampToValueAtTime(.00003,t+seconds);
  g.gain.linearRampToValueAtTime(0,t+seconds+.006);
}
function tone(out,t,kind,f,end,dur,v,a=.003,hold=0,vibrato=0) {
  const osc=ctx.createOscillator();
  if(waves[kind]) osc.setPeriodicWave(waves[kind]);
  else osc.type=kind;
  osc.frequency.setValueAtTime(f,t);
  if(end!==f) osc.frequency.exponentialRampToValueAtTime(end,t+Math.min(dur*.78,.35));
  if (vibrato) {
    const lfo=ctx.createOscillator();
    lfo.frequency.value=random(4.4,5.3);
    lfo.connect(gain(osc.detune,vibrato));
    lfo.start(t);
    lfo.stop(t+dur);
  }
  envelope(osc,out,t,dur,v,a,hold);
  osc.start(t);
  osc.stop(t+dur+.007);
}
function air(out,t,f,end,dur,v,a=.004,q=.8,type='bandpass') {
  const src=ctx.createBufferSource(), filter=ctx.createBiquadFilter();
  src.buffer=noise;
  src.loop=true;
  src.playbackRate.value=random(.78,1.14);
  filter.type=type;
  filter.Q.value=q;
  filter.frequency.setValueAtTime(f,t);
  filter.frequency.exponentialRampToValueAtTime(end,t+dur*.68);
  src.connect(filter);
  envelope(filter,out,t,dur,v,a);
  src.start(t,random(0,1.95));
  src.stop(t+dur+.007);
}
function bell(out,t,f,v,length) {
  [1,2.02,2.73,4.15,5.36].forEach((ratio,i)=>{
    const pitch=f*ratio;
    tone(out,t,'sine',pitch,pitch,length/(1+i*.52),v*[1,.38,.2,.17,.08][i],.004);
  });
}
function harp(out,t,n,v,length=1.9) {
  const f=hz(n)*random(.997,1.003);
  tone(out,t,'wire',f*1.011,f,length*.33,v*.55,.003);
  tone(out,t+.004,'hull',f,f,length,v,.011);
  air(out,t,2300,560,.062,v*.47);
}
function drum(out,t,f,v) {
  tone(out,t,'sine',f*1.43,f*.62,.5,v,.008);
  tone(out,t,'hull',f*2.8,f*1.2,.168,v*.45);
  air(out,t,630,225,.21,v*.9,.003,.6);
}
function gull(out,t) {
  const f=random(770,945);
  tone(out,t,'reed',f*.9,f*1.18,.22,.019,.103,.052);
  tone(out,t+.156,'reed',f*1.18,f*.73,.63,.021,.054,.12,20);
  air(out,t,1050,680,.86,.018,.18,1.8);
}

// Each voicing starts with a bass and four open strings. Uppercase is
// the fourth octave, lower case the fifth. B = Bb, K = C#, W = F#, P = B.
const chords={
  d:[38,50,57,62,65], D:[38,50,57,62,66], e:[40,52,59,64,67],
  F:[41,53,60,65,69], G:[43,50,59,62,67], g:[43,50,58,62,67],
  a:[45,52,57,60,64], A:[45,52,57,61,64], s:[45,52,57,62,64],
  B:[34,53,58,62,65], C:[36,52,55,60,64], b:[35,50,54,59,62],
  X:[39,51,58,63,67]
};
const notes={C:60,D:62,E:64,F:65,W:66,G:67,A:69,B:70,P:71,K:73,c:72,d:74,e:76,f:77,w:78,g:79,a:81};
// Six pulses per measure. Dashes extend a note, dots breathe.
// The lantern call rises a fourth, comes down in steps, then waits for an answer.
const verse={
  lantern:['dCGBFCgd','A--d-f e--dc- P----- ...AG- A--c-A G-E--- F--GED D-----'],
  haven:  ['dFaCBgsA','D--FA- c--dc- A---.. ..EG-- F--DB- G-FD-- E---D- K-----'],
  horizon:['BCdFgCsd','..F-A- G--c-e d----. .c--A- B--AG- E-G-c- A--ED- D-----'],
  fog:    ['daBgdFCs','d----- ...... ...A-- G----- ...F-- C----- ..EG-- D-----'],
  reef:   ['gBdCaBgs','G----. ..F-D- .E-FA- G----- E----- ...F-- D--G-- E-----'],
  chase:  ['dCFGBgAA','A..d-f e-d.c. A--c-A G----- F..A-B d.c.B. A--EK- E-----'],
  shoal:  ['dBFCgdBA','D-FA-. d---.. c-Ad-- e--d-c B--G-D A--F-D F-G-A- K-----'],
  depths: ['dXdgBdXA','D--A-- G-BG-. F-D..A d---B- A--F-- E-D... G--B-G K-----'],
  weight: ['gXBFgAsA','G--D-- B---G- A-Bd-- c--A-- G-.G-. E-.K-. d--.A. K--E--'],
  sun:    ['DCGDbeAD','A--d-w e--dc- P---AG A--W-- D--PW- G--E-- K--A-- d-----'],
  awake:  ['GeDbGDsD','G--P-d e--d-P A---W- D----- ..G-A- W--ED- E-A--- D-----'],
  // Free Sail. Lio's D-d-A-d reply opens out into the rising lantern call.
  pennant:['DGCGeAsD','D--d-- A--d-- e-g-ed P----- G--AP- K--e-K A--EW- D-----'],
  glass:  ['bGeADCGD','W-A-P- d--PG- E---G- A----- d--w-e c--GE- G-AP-- A-----'],
  meridian:['DGeAbGsA','A--d-w g---ed P--GA- e--K-- W---D- G--P-d A---d- K-----'],
  pearly: ['CeGDbGAD','...G-A P--d-e g---d- A----- .W--A- G-W-ED E--K-A d-----'],
  // On the race course the same intervals pass between whistle and fiddle.
  wind:   ['DGCADeAD','D-d.A. d--APd e-gedc K-A-E- W-Ad-w g-ed.P A-.Ke- d-----'],
  gybe:   ['bGDAGeAs','P-dw-- g--d-P A-W.A. K--e-- d-PGA- P-AGE- A-KE-- .E-WG-'],
  home:   ['DGCDeGAD','A-dw-. g-edP- c-egec d--A-W G-EP-e d-PGA- K-e.A. d-----']
};
const sections={
  harbor:['lantern','haven','horizon','fog','lantern','horizon'],
  wild:['fog','reef','horizon','haven','reef','lantern'],
  battle:['chase','shoal','lantern','chase','haven','shoal'],
  calling:['fog'],
  boss:['depths','weight','chase','depths','shoal','weight'],
  dawn:['sun','awake','sun','awake'],
  sail:['pennant','glass','meridian','sun','pearly','glass','awake','meridian'],
  race:['wind','gybe','meridian','home','pennant','wind','sun','home']
};
const beat={harbor:.32,wild:.35,battle:.203,boss:.222,calling:.43,dawn:.332,sail:.26,race:.166};
const visits=Object.create(null);
let sequence=0, paused;
function schedule() {
  if(document.hidden) return;
  const now=ctx.currentTime;
  if (paused!==(requested==='pause')) {
    paused=requested==='pause';
    fade(lowpass.frequency,paused?1050:17000,.12);
    fade(music.gain,musicLevel*(paused?.32:1),.09);
  }
  const target=sections[requested]?requested:(active||'harbor');
  // Keep the previous beat through brief border crossings. Repeatedly
  // restarting bar one would otherwise drown the melody in attack transients.
  if (target!==active && (!active || now-requestedAt>=.12)) {
    const pending=active ? next-beat[active] : 0;
    if(score) fade(score.gain,0,.106);
    active=target;
    score=gain(music,0);
    fade(score.gain,1,['battle','boss','race'].includes(target)?.04:.23);
    sequence=visits[target]||0;
    visits[target]=sequence+1;
    // If a previous tick was scheduled ahead, land on it for the crossfade.
    next=Math.max(now+.024,pending);
    tick=0;
  }
  if(next<now) next=now+.013; // A long frame must never produce a burst of missed notes.
  while(next<now+.14) {
    if(musicLevel>0) pulse(next);
    if(++tick%48===0) visits[active]=++sequence+1;
    next+=beat[active];
  }
}
// A thumb-picked bass and offbeat, brushed strings. In a race the offbeat
// becomes a snare stroke and a brisk jig runs under the slower whistle line.
function topsail(t,chord,step,bar,race) {
  const pattern=bar%2 ? [1,0,3,4,2,3] : [1,2,4,3,0,2];
  const pin=pattern[step];
  if(pin) {
    harp(panTo(score,-.36),t+random(.001,.012),chord[pin],
      (step%3 ? .046 : .067)*(race?1.14:1),race?.88:1.46);
  }
  if(step===3) {
    const f=hz(chord[0]+7);
    tone(score,t,'hull',f*1.01,f,race?.49:.77,race?.086:.064,.017);
  }
  if (step===2||step===5) {
    const strum=panTo(score,.4);
    for(let i=2;i<=4;i++) {
      const f=hz(chord[i]);
      tone(strum,t+.009*(4-i),'wire',f*1.009,f,.31,race?.042:.026,.007);
    }
    air(strum,t,2650,610,.16,race?.069:.04,.016);
  }
  if(race) {
    if(!step || step===3 || bar%4===3&&step===5) {
      drum(score,t,step?169:97,step?.084:.121);
      if(step) air(score,t,3600,720,.226,.104,.006,.47);
    }
    if(step%3===1||bar%4===3&&step===5) {
      air(panTo(score,-.39),t,6400,3500,.123,.031);
    }
  } else if(step===3&&bar%2===1) {
    // A short dyad of glassy harmonics at the end of alternate measures.
    const f=hz(chord[4]+12);
    tone(panTo(score,.63),t,'sine',f,f,1.5,.023,.023);
    tone(panTo(score,.39),t+.066,'sine',f*1.499,f*1.499,1.34,.014,.022);
  }
}
function pulse(t) {
  if(active==='calling'){
    // Leave a hole for the sound of the incoming swell and the player's bells.
    if(tick%6===0){
      const low=hz([38,43,33,38][Math.floor(tick/6)%4])
      tone(score,t,'bow',low*.996,low,3.45,.076,.38,.97)
      tone(score,t,'hull',low*1.501,low*1.497,3.85,.067,.58,1.25)
      air(score,t,100,480,3.35,.29,.6,.4,'lowpass')
    }
    return
  }
  const order=sections[active];
  const [harmony,song]=verse[order[sequence%order.length]];
  const bar=Math.floor(tick/6)%8, step=tick%6, chord=chords[harmony[bar]];
  const boss=active==='boss', fight=boss||active==='battle', wild=active==='wild';
  const race=active==='race', sailing=race||active==='sail';
  const dt=beat[active], length=dt*6;
  const intensity=random(.91,1.06);
  const bass=hz(chord[0]);
  // These interludes leave the coast and party sounds exposed between phrases.
  const ebb=!fight && !race && tick>=48 && sequence%(wild?4:5)===(wild?2:3);
  if(!fight&&!race&&!step) {
    if(bar%2===0) {
      const side=random(-.65,.65);
      air(panTo(score,side),t,120,360,7.2,.42,1.68,.2,'lowpass');
      air(panTo(score,-side),t+.46,470,1860,6.3,random(.038,.071),1.42);
    }
    if(bar===2&&Math.random()<(wild?.26:.61)) {
      const flock=panTo(score,random(-.8,.8));
      gull(flock,t+.41);
      if (Math.random()<.5) gull(flock,t+1.31);
    }
  }
  if(ebb && bar<7){
    if (!step && bar%2===0) {
      tone(panTo(score,.27),t,'bow',146.7,146.7,length*2.7,.024,.72,length*.95,4);
      tone(panTo(score,-.38),t,'hull',110,110,length*2.7,.022,.83,length*.95);
    }
    if(bar===1&&step===4||bar===4&&step===2) {
      bell(panTo(score,-.51),t,hz(bar===1?69:74),.026,4);
    }
    return;
  }
  if (!step) {
    // Slow bow changes overlap, the bass always indicates the new harmony.
    tone(score,t,'hull',bass,bass,length+1.1,fight?.11:.092,.059,length*.48);
    for(let i=1;i<=3;i++) {
      const f=hz(chord[i])*(i===2?.997:1.004);
      tone(panTo(score,(i-2)*.58),t,'bow',f,f,length+1.58,boss?.046:race?.022:.032,.38,length*.48,4);
    }
  }
  if (sailing) {
    topsail(t,chord,step,bar,race);
  } else if (fight) {
    if(!step||step===3||step===5&&bar%2===1) {
      drum(score,t,!step?90:116,!step?.134:.085);
      if (step) tone(score,t,'bow',bass,bass,length*.69,.088,.022);
    }
    if (step===3 || bar%4===3&&step>=4) {
      air(score,t,1700,530,.36,.083);
      drum(panTo(score,.36),t+.011,185,.061);
    }
    if(step!==1||boss) {
      const f=hz(chord[(boss?[1,1,2,1,3,2]:[1,2,3,2,4,3])[step]]-(boss?12:0));
      tone(panTo(score,step%2?-.38:.38),t,'bow',f*1.007,f,.6,.069,.024);
    }
    if (step%3!==0) air(panTo(score,-.41),t,6800,4000,.14,.026,.008);
    // The Warden pulls against the dance rhythm with a three-beat anchor chain.
    if(boss&&step%2===0&&bar%2===1) {
      const chain=panTo(score,.54);
      air(chain,t,3600,840,.33,.086);
      bell(chain,t,step===4?440:293,.031,.7);
    }
  } else {
    // Harp patterns vary both their voicing and the places left silent.
    const patterns=[[1,2,4,3,2,0],[1,0,3,4,0,2],[1,3,2,0,4,0],[2,0,0,3,0,0]];
    const string=patterns[(bar+sequence)%patterns.length][step];
    if(string && (!wild||step===0||Math.random()<.59)) {
      harp(panTo(score,-.29),t+random(.003,.017),chord[string],intensity*(step?.049:.072));
    }
    if (bar===7&&step===3) bell(panTo(score,.58),t,hz(chord[3]+12),.042,3.6);
  }
  const line=song.split(' ')[bar];
  const pitch=notes[line[step]];
  if(!pitch || !race && sequence%3===2 && bar<4) return;
  let count=1;
  while(line[step+count]==='-') count++;
  const speaker=panTo(score,.23);
  const n=pitch-(fight?12:0);
  if (sailing) {
    const fiddle=race && (Math.floor(bar/2)+sequence)%2;
    const f=hz(n-(fiddle?12:0));
    const v=intensity*(fiddle?.113:race?.074:.059);
    tone(speaker,t,fiddle?'bow':'fife',f*.987,f,dt*count+.35,v,race?.027:.058,dt*(count-.53),fiddle?14:7);
    if (!fiddle) air(speaker,t,f*3,f*2,.25,.025,.037,2);
    // Long calls are echoed an octave lower from the other rail.
    if(count>=4) tone(panTo(score,-.57),t+dt,'reed',f/2,f/2,dt*count+.68,.046,.121,dt*(count-2),8);
    return;
  }
  if (!fight&&sequence%3===1) {
    harp(speaker,t,n,.088,2.6);
    if(count>3) bell(speaker,t,hz(n),.034,2.85);
    return;
  }
  const f=hz(n);
  const v=intensity*(fight?.105:wild?.057:.071);
  tone(speaker,t,fight?'horn':'reed',f*.989,f,dt*count+.4,v,fight?.043:.081,dt*(count-.67),10);
  if (!fight) air(speaker,t,f*3,f*2,.5,.026,.08,3);
}

// Short, distinct transients for repeated actions. Per-sound cooldowns coalesce
// crowd hits and footsteps without blocking a different cue on the same frame.
const gaps={step:.109,swing:.055,hit:.042,shot:.05,pick:.057,thunder:1.5,danger:.26,win:2,bell:.24,
  canvas:.36,gull:2.4,buoy:.28,castoff:.55,signalHorn:1};
function play(name,pan=0) {
  if (!ctx||!effectLevel||document.hidden) return;
  const t=ctx.currentTime;
  if(t<cooldown[name]) return;
  cooldown[name]=t+(gaps[name]||.089);
  const out=panTo(effects,pan), k=random(.93,1.07);
  const note=(kind,f,end,dur,v,delay=0,a=.003)=>tone(out,t+delay,kind,f*k,end*k,dur,v,a);
  const rush=(f,end,dur,v,delay=0,a=.003,q=.8)=>air(out,t+delay,f*k,end*k,dur,v,a,q);
  switch(name) {
    case 'shuffle':
      for(let n=0;n<8;n++)rush(500+n*330,5200,.11,.11,n*.038,.02,1.1)
      note('hull',450,170,.147,.064,.32)
      break
    case 'card':
      rush(430,3250,.133,.15,0,.035)
      note('hull',350,125,.18,.123,.075)
      rush(2900,730,.093,.15,.087)
      break
    case 'paper':
      rush(4700,920,.184,.135,0,.022)
      note('hull',510,650,.084,.059,.017)
      break
    case 'glint':
      tone(out,t,'sine',hz(93),hz(93),.18,.047,.014);
      tone(out,t+.029,'sine',hz(98),hz(98),.2,.034,.016);
      break;
    case 'crescent':
      rush(360,3500,.35,.29,0,.047,.57);
      rush(3400,530,.46,.27,.116,.04,.73);
      note('hull',253,79,.43,.114,0,.078);
      tone(out,t+.048,'bow',hz(81),hz(74),.44,.07,.03);
      break;
    case 'swing':
      rush(710,3900,.152,.29,0,.029);
      rush(1250,155,.25,.44,.018,.027,.47);
      note('sine',314,82,.19,.127,.005,.033);
      break;
    case 'hit':
      note('sine',177,51,.29,.29);
      note('hull',285,87,.11,.17);
      rush(4400,290,.103,.41);
      rush(850,110,.233,.32,.018,.003,.48);
      note('sine',1396,1228,.17,.055,.011);
      break;
    case 'kill':
      note('bow',198,38,.64,.18,.03,.024);
      rush(850,90,.72,.54,0,.048,.43);
      for(let i=0;i<5;i++) rush(random(1200,5000),650,.145,.16/(i+1),.04+i*.06);
      bell(out,t+.13,hz(81),.046,.78);
      break;
    case 'hurt':
      note('horn',211,49,.36,.24);
      note('sine',82,41,.54,.16,.078,.012);
      rush(1860,230,.28,.52);
      note('bow',363,139,.24,.087,.041,.018);
      break;
    case 'pressure':
      rush(390,2400,.96,.13,.002,.37)
      note('hull',81,147,.88,.15,.012,.14)
      break
    case 'pressurePeak':
      note('sine',985,1140,.13,.079)
      rush(1300,6700,.34,.181,.01,.21)
      break
    case 'anvil':
      drum(out,t,89,.23)
      note('hull',282,124,.45,.21)
      rush(1480,600,.21,.37)
      rush(4700,970,.85,.41,.02,.04)
      bell(out,t+.014,634*k,.09,1.05)
      break
    case 'riposte':
      harp(out,t+.035,81,.13,.65)
      harp(out,t+.097,86,.1,.73)
      // A block followed by the same dry knock of pearwood.
    case 'wood':
      rush(3200,1020,.09,.31)
      note('hull',615,481,.099,.19)
      note('hull',261,166,.141,.11,.004)
      note('sine',1483,1462,.077,.078)
      break
    case 'peal':
      bell(out,t+.065,495*k,.092,.95)
      harp(out,t+.104,81,.065,.65)
      break
    case 'chord':
      harp(out,t+.023,86,.06,.56)
      break
    case 'parry':
      rush(6100,1350,.19,.43);
      drum(out,t,133,.14);
      bell(out,t,746*k,.135,1.36);
      bell(out,t+.023,1004*k,.086,.93);
      break;
    case 'block':
      rush(2040,270,.13,.39);
      drum(out,t,143,.15);
      bell(out,t,372*k,.091,.46);
      break;
    case 'dash':
      rush(135,920,.32,.61,0,.039,.41);
      rush(4100,530,.33,.146,.014,.067);
      note('sine',118,52,.33,.19,0,.019);
      note('sine',346,1386,.29,.04,.023,.05);
      break;
    case 'cast':
      note('reed',277,1100,.37,.09,0,.074);
      rush(330,4900,.54,.23,0,.125);
      [62,69,74].forEach((n,i)=>bell(out,t+i*.061,hz(n),.09,1.13));
      drum(out,t+.078,100,.12);
      break;
    case 'shot':
      note('wire',686,175,.23,.143);
      rush(2700,540,.212,.24);
      rush(5000,1290,.07,.142,.022);
      break;
    case 'heal':
    case 'revive':
      (name==='heal'?[69,74,78]:[57,64,69,74,78,81]).forEach((n,i)=>{
        bell(out,t+i*.088,hz(n),.088,1.53);
        tone(out,t+i*.088,'reed',hz(n-12),hz(n-12),1.2,.075,.094);
      });
      rush(300,3300,.96,.115,0,.22);
      break;
    case 'bell':
      rush(1830,425,.23,.225);
      bell(out,t,hz(50),.2,5);
      bell(out,t+.014,hz(62)*1.007,.097,3.7);
      tone(out,t,'sine',hz(50)*.995,hz(50)*.995,4,.087,.046);
      break;
    case 'chant':
    case 'sing1':
    case 'sing2':
    case 'sing3': {
      const f=hz(({chant:62,sing1:69,sing2:68,sing3:74})[name]);
      const breath=name==='chant';
      rush(310,1430,.49,.091,0,.14,2.8);
      // Two sung vowels with different vibrato and staggered breaths.
      for(let i=0;i<2;i++){
        const start=t+i*.058,formant=i?1.499:1;
        const pitch=f*formant,from=pitch*(breath?.86:.974);
        tone(out,start,'sine',from,pitch,.91,.096,.057,.44,i?14:22);
        tone(out,start,'reed',from*1.003,pitch,.92,.036,.078,.5,13);
        tone(out,start,'sine',2*from,2*pitch,.83,.027,.09,.334,15);
        tone(out,start,'sine',4*from,4*pitch,.78,.013,.09,.23,17);
      }
      if(!breath)drum(out,t,109,.113);
      break;
    }
    case 'steam':
      rush(1900,6100,.54,.17);
      break;
    case 'silence':
      rush(4900,138,.32,.18);
      for(const [n,d] of [[74,0],[81,.046],[86,.09]]){
        harp(out,t+d,n,.117,.98);
        bell(out,t+d,hz(n),.083,1.32);
      }
      break;
    case 'crystal1':
    case 'crystal2':
    case 'crystal3': {
      const n=({crystal1:62,crystal2:69,crystal3:74})[name];
      harp(out,t,n,.122,1.23);
      bell(out,t+.025,hz(n),.128,2.23);
      tone(out,t+.041,'sine',hz(n+12)*.996,hz(n+12),1.31,.054,.14);
      break;
    }
    case 'reply':
      // From the court, a lower echo of the children's two whistles.
      for(const d of [.08,.51]){
        tone(out,t+d,'sine',797,880,.39,.105,.048,.114,3)
        tone(out,t+d+.01,'sine',1596,1760,.31,.027,.063,.13)
        rush(3450,1520,.35,.069,d,.05,1.3)
      }
      break;
    case 'whistle':
      for(const d of [.28,.71]){
        tone(out,t+d,'sine',1058,1176,.32,.15,.052,.082,3)
        tone(out,t+d+.01,'sine',2154,2345,.25,.042,.044,.093)
        rush(3900,1900,.34,.089,d,.07,1.4)
      }
      break;
    case 'bellLight':
      air(out,t,270,1940,.86,.144,.13,.38,'bandpass')
      break;
    case 'ferry':
      for(const [delay,f] of [[0,110],[.71,146.83]]) {
        tone(out,t+delay,'horn',f*.97,f,delay?2.41:1.33,.112,.145,delay?.76:.31,3);
        tone(out,t+delay+.04,'hull',f*1.48,f*1.505,delay?2.42:1.32,.071,.162,delay?.77:.32);
        rush(530,260,1.63,.113,delay,.23);
      }
      break;
    case 'canvas':
      // Two loose flaps, the boom takes the load, then spray over the bow.
      rush(830,230,.089,.23,0,.007,.42);
      rush(1320,320,.133,.265,.045,.009,.47);
      note('hull',191,73,.287,.099,.066,.013);
      rush(290,1470,.93,.178,.048,.132,.41);
      rush(3180,970,.81,.074,.113,.115);
      break;
    case 'gull':
      gull(out,t);
      if(Math.random()<.58) gull(out,t+random(.63,.96));
      break;
    case 'buoy':
      rush(2580,490,.081,.096);
      bell(out,t,hz(74),.089,1.26);
      bell(out,t+.092,hz(81),.057,1.04);
      rush(650,1330,.46,.079,.041,.045);
      break;
    case 'castoff':
      note('wire',238,159,.192,.108);
      rush(950,340,.16,.189);
      note('hull',119,79,.26,.09,.095);
      rush(313,995,.72,.23,.086,.079,.54);
      for(let i=0;i<4;i++){
        const f=random(370,680);
        note('sine',f,1.56*f,.124,.043,.17+i*.078,.009);
      }
      break;
    case 'signalHorn':
      // A short, rising response pitched a fifth above the ferry's low call.
      for(const [delay,f] of [[0,164.81],[.36,220]]) {
        tone(out,t+delay,'horn',f*.97,f,delay?1.31:.68,.095,.067,delay?.37:.13,4);
        tone(out,t+delay+.011,'reed',f*1.49,f*1.504,delay?1.28:.65,.052,.086,delay?.33:.11);
        rush(580,320,.57,.081,delay,.113);
      }
      break;
    case 'gear':
      for(const d of [0,.064,.11,.14]){
        note('hull',310,120,.082,.081,d)
        rush(1860,460,.057,.089,d)
      }
      note('wire',460,146,.16,.092,.16)
      break
    case 'starfall':
      for(let j=0;j<2;j++)for(const [i,n] of [50,57,64,69,76,81].entries()){
        harp(out,t+j*.75+i*.084,n+2*j,.098,1.55)
      }
      bell(out,t+.87,hz(81),.084,3.4)
      rush(460,3200,2.35,.166,0,.61)
      break
    case 'plant':
      rush(620,232,.14,.127,0,.01,.57)
      for(let i=0;i<6;i++){
        const f=random(1100,2150)
        note('hull',f,f*.52,.065,.056,.04+.024*i)
      }
      harp(out,t+.157,76,.065,.61)
      break
    case 'pump':
      for(let i=0;i<5;i++){
        note('hull',177,109,.165,.115,i*.344)
        rush(260,1770,.49,.157,i*.344,.14,.48)
        const f=random(335,645)
        note('sine',f,f*2,.144,.064,i*.344+.19,.009)
      }
      break
    case 'pick':
      harp(out,t,81,.1,.6);
      bell(out,t+.044,hz(86),.061,.61);
      break;
    case 'heart':
      harp(out,t,81,.1,.45);harp(out,t+.105,86,.075,.52);
      break;
    case 'yip':
      rush(1450,2220,.093,.075);
      note('bow',660,1190,.101,.096);
      note('sine',900,660,.136,.062,.057);
      break;
    case 'fish':
      rush(480,2600,.46,.183,0,.034);
      for(let i=0;i<7;i++){
        const f=random(380,1200);
        note('sine',f,f*2,.107,.083,i*.05,.006);
      }
      break;
    case 'craft':
      [0,.158,.32].forEach((delay,i)=>{
        rush(2550,540,.173,.32,delay);
        bell(out,t+delay,hz([62,69,74][i]),.105,.68+i*.25);
      });
      break;
    case 'step':
      rush(670,225,.11,.115,0,.004,.43);
      rush(3450,1640,.16,.043,.016,.008);
      note('sine',136,86,.097,.041);
      break;
    case 'select':
      note('hull',491,431,.079,.089);
      rush(2450,984,.054,.105);
      break;
    case 'open':
      harp(out,t,62,.095,.56);
      harp(out,t+.044,69,.084,.68);
      break;
    case 'down':
      drum(out,t,68,.185);
      tone(out,t,'horn',146,73,1.85,.127,.081);
      tone(out,t+.18,'bow',110,55,1.9,.137,.085);
      break;
    case 'danger':
      note('horn',186,218,.31,.129,0,.029);
      note('horn',185,226,.35,.143,.153,.027);
      break;
    case 'release':
      // One last weight on the links, then Lio's four-note song.
      for(const delay of [.58,1,1.42]){
        drum(out,t+delay,54,.165);
        note('hull',192,75,.26,.14,delay);
        rush(1200,240,.26,.15,delay,.004,.65);
      }
      air(out,t+1.36,428,1850,3.2,.13,.21,.6,'bandpass');
      [62,74,69,74].forEach((n,i)=>{
        const start=t+1.44+i*.68;
        harp(out,start,n,.139,3.34);
        bell(out,start+.05,hz(n),.113,3.44);
        tone(out,start,'bow',hz(n-12),hz(n-12),2.4,.056,.19);
      });
      break;
    case 'win':
      [50,57,62,66,69,74,78,81].forEach((n,i)=>{
        const delay=.123*i+(i>=5?.14:0);
        harp(out,t+delay,n,.102,3.8);
        if(i>=5) bell(out,t+delay,hz(n),.082,3.67);
      });
      rush(290,1860,2.2,.146,0,.58);
      break;
    case 'thunder':
      rush(970,135,.59,.45);
      air(out,t,305,74,3.6,1.19,.085,.1,'lowpass');
      air(out,t+.37,123,51,4.4,1.21,.37,.1,'lowpass');
      note('sine',67,34,2.2,.165,0,.043);
      break;
  }
}

export const audio={unlock,mix,scene,play};
