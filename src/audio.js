let audio,noise,bus,song,next=0,beat=0,options,last={}
export function unlock(o){
 options=o
 if(!audio){
 audio=new AudioContext({latencyHint:'interactive'})
 bus=audio.createGain();bus.gain.value=.34;bus.connect(audio.destination)
 song=audio.createGain();song.connect(bus)
 noise=audio.createBuffer(1,audio.sampleRate*.6,audio.sampleRate)
 let n=noise.getChannelData(0);for(let i=0;i<n.length;i++)n[i]=Math.random()*2-1
 }
 if(audio.state=='suspended')audio.resume().catch(()=>{})
}
function tone(f,d,v=.12,type='sine',end=f,t=audio.currentTime,out=bus){
 let a=audio.createOscillator(),g=audio.createGain()
 a.type=type;a.frequency.value=f;a.frequency.exponentialRampToValueAtTime(end,t+d)
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+d)
 a.connect(g);g.connect(out);a.start(t);a.stop(t+d+.02)
}
function rush(freq,d,v=.25){
 let a=audio.createBufferSource(),g=audio.createGain(),f=audio.createBiquadFilter()
 a.buffer=noise;f.type='bandpass';f.frequency.value=freq
 let t=audio.currentTime
 f.frequency.exponentialRampToValueAtTime(freq*.29,t+d)
 g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d)
 a.connect(f);f.connect(g);g.connect(bus);a.start()
}
export function sound(k){
 if(!audio||!options.sound)return
 let t=audio.currentTime
 if(t-(last[k]||-1)<.045)return
 last[k]=t
 if(k=='hit'){rush(900,.14,.48);tone(147,.11,.4,'triangle',44)}
 if(k=='hurt'){rush(590,.24,.61);tone(193,.28,.41,'sawtooth',43)}
 if(k=='roll'||k=='cut'||k=='heavy'){rush(k=='roll'?890:3270,.26,.4);tone(k=='heavy'?180:342,.18,.14,'triangle',49)}
 if(k=='enemy')tone(159,.32,.23,'triangle',52)
 if(k=='pulse'){tone(121,.75,.32,'triangle',42);rush(3400,.6);tone(328,.56,.28,'sine',1312)}
 if(k=='bow'){tone(853,.15,.24,'triangle',312);rush(5300,.12)}
 if(k=='click')tone(632,.12,.18,'triangle',807)
 if(k=='find'||k=='heal'){tone(740,.4);tone(1108,.58,.13,'sine',1108,t+.06)}
 if(k=='win')for(let [i,f] of [294,440,587,740,880].entries())tone(f,1.3,.22,'triangle',f,t+i*.12)
 if(k=='bell'||k.startsWith('note')){
 const f=k=='bell'?146.83:[392,494,659][+k.at(-1)]
 for(let m of [1,2.01,2.98,4.16,5.43])tone(f*m,3/m,.38/m,'sine',f*m,t)
 }
}
export function score(o,combat,region){
 if(!audio)return
 song.gain.value=o.music?.84:0
 if(audio.state!='running'||!o.music)return
 let t=audio.currentTime
 if(next<t)next=t+.03
 let scale=[0,2,3,7,10,14,15],base=[146.83,130.81,164.81,123.47,110][region]
 while(next<t+.17){
 let m=beat%32
 let phrase=Math.floor(beat/32)%6
 let root=base*2**([[0,-5,3,-2],[0,-2,-5,3],[3,-2,-5,0],[0,5,-2,-5],[3,0,-5,-2],[0,-2,-5,-5]][phrase][m>>3]/12)
 if(beat%8==0){tone(root/2,4,.19,'triangle',root/2,next,song);tone(root*1.5,3,.075,'sine',root*1.5,next,song)}
 if((m%4==0||m==7||m==11||m==18||m==27)&&(phrase!=5||m>20)){
 let f=root*2**(scale[[3,2,3,1,4,2,4,5,0,1,2,0,3,5,4,3][((m>>1)+phrase*3)%16]]/12)*2
 tone(f,1.46,.092,'triangle',f,next,song);tone(f*2.003,.87,.025,'sine',f*2.003,next+.028,song)
 }
 if(phrase%2&&m%8==3){
 let f=root*2**(scale[(m+phrase)%5]/12)
 tone(f,2.7,.065,'sine',f*.999,next,song)
 tone(f*1.5,2.7,.04,'triangle',f*1.498,next+.05,song)
 }
 if(combat&&beat%2==0)tone(111,.19,.22,'sine',43,next,song)
 next+=combat?.224:.334;beat++
 }
}
// Filtered environmental beds and incidental sounds track the listener on the ground.
let ambience,water,embers,lastStep,crack=0,bird=0,lastAmbience=-1
function bed(hz,type,rate){
 let source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
 source.buffer=noise;source.loop=true;source.playbackRate.value=rate
 filter.type=type;filter.frequency.value=hz;filter.Q.value=.72
 gain.gain.value=0
 source.connect(filter);filter.connect(gain);gain.connect(bus);source.start()
 return gain.gain
}
export function listen(o,depth,region,step,fire,river,active){
 if(!audio||audio.state!='running')return
 if(!ambience){ambience=bed(350,'lowpass',.33);water=bed(1700,'bandpass',.74);embers=bed(630,'lowpass',.52)}
 let t=audio.currentTime,scale=o.sound&&active?1:0
 if(t-lastAmbience>.12){
 lastAmbience=t
 ambience.setTargetAtTime((depth?.07:.105+.03*Math.sin(t*.32))*scale,t,.21)
 water.setTargetAtTime((depth?.017:river*.074+(region==2?.019:0))*scale,t,.25)
 embers.setTargetAtTime(fire*.12*scale,t,.15)
 }
 if(!scale)return
 if(fire>.15&&crack<t){
 crack=t+.09+Math.random()*.47
 rush(1750+Math.random()*4000,.05,.06*fire)
 }
 if(!depth&&bird<t){
 bird=t+7+Math.random()*13
 let f=1180+Math.random()*700
 for(let j=0;j<3;j++)tone(f+j*210,.23,.023,'sine',f*(j%2?1.35:.93),t+j*.14)
 }
 let n=Math.floor(step/4)
 if(n!==lastStep&&n>0){
 rush(depth?1100:720,.117,.09)
 tone(depth?156:96,.09,.065,'sine',47)
 }
 lastStep=n
}
