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
 let root=base*2**([0,-5,3,-2][m>>3]/12)
 if(beat%8==0){tone(root/2,4,.19,'triangle',root/2,next,song);tone(root*1.5,3,.075,'sine',root*1.5,next,song)}
 if(m%4==0||m==7||m==11||m==18||m==27){
 let f=root*2**(scale[[3,2,3,1,4,2,4,5,0,1,2,0,3,5,4,3][(m>>1)]]/12)*2
 tone(f,1.46,.092,'triangle',f,next,song);tone(f*2.003,.87,.025,'sine',f*2.003,next+.028,song)
 }
 if(combat&&beat%2==0)tone(111,.19,.22,'sine',43,next,song)
 next+=combat?.224:.334;beat++
 }
}
