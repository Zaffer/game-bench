import {tricks,level} from './pip.js'
import {sprite} from './render.js'
import {depths,chart,origin} from './depths.js'
import {lockHelp,lockNames,relics,full} from './locks.js'
import {id,omens,songs,residents,near,herbs,points,skills,narratives,cap,price,maxHp,completed,tasks,target,trialHelp,need} from './game.js'
import {random,nearRoad,bank,terrain,sites,bells,names,camps,roads,river,bridges,R,clamp} from './world.js'
const root=document.querySelector('#screen')
const fish=['Copperfin','Moon trout','Glass eel','Crown carp','Star pike']
const btn=(k,t,small='',d=false,active=false)=>'<button data-action="'+k+'" '+(d?'disabled':'')+(active?' class="active"':'')+'>'+t+(small?'<small>'+small+'</small>':'')+'</button>'
function picture(name,width,height){
 return '<canvas aria-hidden="true" class="art" width="'+width+'" height="'+height+'" data-sprite="'+name+'"></canvas>'
}
const row=(...b)=>'<div class="row">'+b.join('')+'</div>'
const note=t=>'<p>'+t+'</p>',heading=t=>'<h2>'+t+'</h2>',cell=t=>'<div class="cell">'+t+'</div>'
function map(g,p){
 let canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d')
 let m=canvas.width/(R*2)
 function dot(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
 function line(x,y,u,v,c,r=3){ctx.strokeStyle=c;ctx.lineWidth=r;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()}
 ctx.translate(210,210)
 ctx.imageSmoothingEnabled=false
 if(g.s.depth){
 let i=g.s.depth;m=.105;ctx.translate(-origin(i)*m,0);chart(ctx,i,g.s,m)
 for(let a of g.players){dot(a.x*m,a.y*m,6,'#101524');dot(a.x*m,a.y*m,4,a==p?'#fff':'#8effff')}
 return
 }
 const roll=random(914)
 for(let x=-210;x<210;x+=3)for(let y=-210;y<210;y+=3){
 ctx.fillStyle=['#284335','#583327','#1c4146','#372d4d','#232e41'][terrain((x+9*Math.sin(y*.14))/m,(y+8*Math.sin(x*.15))/m)];ctx.fillRect(x,y,3,3)
 if(roll()<.38){ctx.fillStyle=roll()<.5?'#ffcb6d0d':'#00001413';ctx.fillRect(x,y,3,3)}
 }
 ctx.save()
 ctx.globalAlpha=.52
 for(let i=0;i<680;i++){
 const x=roll()*412-206,y=roll()*412-206
 if(nearRoad(x/m,y/m)<300||bank(x/m,y/m)<210)continue
 const zone=terrain(x/m,y/m)
 sprite(ctx,roll()<.25?'rock3':'fir'+([0,0,5,10,5][zone]+Math.floor(roll()*4)),x,y,.11+roll()*.073)
 }
 ctx.restore()
 for(let y=-211;y<211;y++)line(river(y/m)*m,y,river((y+1)/m)*m,y+1,'#122939',9)
 for(let a of roads)line(a.x*m,a.y*m,(a.x+a.u)*m,(a.y+a.v)*m,'#a6805366',5)
 for(let y=-211;y<211;y++)line(river(y/m)*m,y,river((y+1)/m)*m,y+1,'#3199b6',5)
 for(let a of bridges)line(a.x*m-5,a.y*m-4,a.x*m+5,a.y*m+4,'#f6af63',3)
 let goal=target(g.s)
 for(let a of sites){
 let x=a.x*m,y=a.y*m
 if(a.type=='vault'&&!(a.id in g.s.taken)){ctx.strokeStyle='#e3c797';ctx.lineWidth=1.4;ctx.strokeRect(x-3,y-3,6,6)}
 if(a.type=='camp'){dot(x,y,5,'#25171c');dot(x,y,4,'#ff7548');dot(x,y,2,'#ffe5a6')}
 if(a.type=='fish')dot(x,y,3,'#79e7fa')
 if(a.type=='trial'||a.type=='bell'){
 let done=g.s.stage[a.region-1]>(a.stage??3)
 dot(x,y,6,'#10131b');dot(x,y,4,done?'#78ba8a':'#eed4a7')
 if(a.type=='bell'){
 ctx.font='23px Pixel';ctx.textAlign='center';ctx.fillStyle='#ffe8a5'
 ctx.lineWidth=3;ctx.strokeStyle='#141520';ctx.strokeText(bells[a.region-1],x,y-10)
 ctx.fillText(bells[a.region-1],x,y-10)
 }
 }
 }
 if(goal){let x=goal.x*m,y=goal.y*m;dot(x,y,9,'#ffbf23');dot(x,y,5,'#703911')}
 for(let a of g.players){dot(a.x*m,a.y*m,6,'#13202b');dot(a.x*m,a.y*m,4,a==p?'#fff':'#7bfff8')}
}
export function menus(api){
 let page='',back=[],focus=-1,cast=null,connection='',status=''
 function open(name,remember=true){
 if(remember&&page&&name!=page){
 if(['map','bag','journal'].includes(name)&&['map','bag','journal'].includes(page)){
 if(back.at(-1)==name)back.pop()
 }else back.push(page)
 }
 if(!remember)back=[]
 if(page!=name){focus=-1;cast=null}
 page=name
 api.clear();draw()
 }
 function close(all=false){
 if(!all&&page=='choice')return
 if(!all&&back.length){page='';open(back.pop());return}
 page='';root.hidden=true;root.innerHTML='';back=[];api.clear();api.save()
 }
 function draw(){
 const {g,p,o,net}=api.get(),s=g.s
 if(!page)return
 let mode=['Story','Adventure','Tempest'][s.mode]
 let title='',content='',sub='Emberwake Vale',lock=page=='choice'
 const help=btn('help','Controls & field guide')
 const exit=btn('back',back.length?'Back':'Return to the vale')
 const info=()=>'<h3>Level '+s.level+'   ·   '+s.xp+' / '+need(s)+' XP   ·   '+s.coins+' crowns</h3>'
 const tabs=row(...['journal','map','bag'].map((k,i)=>btn(k,['Journal','Map','Pack'][i],'',false,k==page)))
 if(page=='pause'){
 title='The Hollow Bell'
 sub=net.live?'Online  ·  World active':'Emberwake Vale'
 content='<div class="heroArt">'+picture('hero000',48,44)+picture('fox0',40,32)+'</div>'+btn('resume','Resume')+row(btn('journal','Journal'),btn('map','Map'),btn('party','Party'))+help+row(btn('settings','Settings'),btn('fullscreen',document.fullscreenElement?'Windowed':'Fullscreen'))
 if(api.installable())content+=btn('install','Install Emberwake Vale')
 content+=row(btn('recall','Return to fire','Regroup at the last camp',!!g.event||net.guest),btn('exit','Save & exit'))
 }
 if(page=='settings'){
 title='Settings'
 content=btn('difficulty','Difficulty  ·  '+mode,['Gentler foes, full rewards','Balanced for a first journey','Harder blows and tougher enemies'][s.mode],net.guest)
 +row(btn('sound','Sound  ·  '+(o.sound?'On':'Off')),btn('music','Music  ·  '+(o.music?'On':'Off')))
 +row(btn('shake','Camera shake  ·  '+(o.shake?'On':'Off')),btn('touch','Touch  ·  '+(o.touch?'On':'Off')))
 +btn('zoom','View  ·  '+['Standard','Close','Wide'][o.zoom])
 +btn('reset','Start a new journey','Replaces this save after confirmation',net.live)+exit
 }
 if(page=='reset'){title='Erase this journey?';content=note('The party’s story, levels and discoveries on this device will be lost.')+exit+btn('erase','Erase & start over')}
 if(page=='help'){
 title='Field guide'
 content=note('Follow the golden diamond to a trial. Use the marked structure to begin. Choose a different trail in the journal.')
 +'<table>'+[['Move','WASD','Left stick'],['Aim','Mouse','Right stick'],['Cut · hold for a combo','J / Click','X'],['Shoot · uses focus','K / Right click','RT'],['Roll through danger','Space','B'],['Pulse · reflect bolts','Q','Y'],['Drink a tonic','F','LB'],['Use · revive','E','A'],['Journal · map','Tab / M','View'],['Party · menu','P / Esc','Start']].map(([a,b,d])=>'<tr><td>'+a+'</td><td>'+b+'</td><td>'+d+'</td></tr>').join('')+'</table>'
 +note('Hold attack for automatic strikes. Without manual aim you target the nearest foe. A third cut staggers enemies. A last-second roll resets its cooldown. Pulse refills focus and reflects shots.')
 +note('Below a bell, follow the diamond from island to island. Cross hot bridges between flashes. In the cipher room each brazier flips both neighbors. Each passage hides a relic.')
 +note('Touch the left half to move. Hold the sword or bow and drag to aim. Tap a nearby use prompt or the Use button.')
 +note('Rest at fires to heal, replenish tonics, cook, improve equipment and travel. Find herbs and caches off the road. Blue ripples mark fishing spots.')
 +note('Fallen friends can be revived with Use. If the party falls, you return to your fire with progress intact. Your world saves on this device.')
 +exit
 }
 if(page=='journal'){
 title='The Hollow Bell'
 let goal=target(s)
 content=tabs+info()
 if(s.depth){
 const a=g.event?.site||goal
 content+=cell('<b>'+depths[s.depth]+'  ·  '+(lockNames[a.order]||'The ascent')+'</b>'+note(lockHelp[a.order]||'The passage opens. Use the bell on the orange island.'))
 }
 else if([4,5].includes(g.event?.stage)){
 const [name,rule]=omens[g.event.region-1]
 content+=cell('<b>'+name+'  ·  '+(g.event.stage==4?'Echo vault':'Guardian echo')+'</b>'+note(rule))
 }
 else if(s.ending)content+=cell('<b>Main story complete</b>'+note('Echo rank '+s.rank+'  ·  Ring a bell again or test your party at an unclaimed ruin.'))
 else{
 let i=goal.region-1,n=Math.min(3,s.stage[i])
 content+=cell('<b>'+names[i+1]+'  ·  '+tasks[i][n]+'</b>'+note(g.event?trialHelp[g.event.region-1][Math.min(g.event.stage,3)]:goal.type=='bell'&&!full(s,goal.region)?'Descend through the bell to open three seals. Follow the gold marker through the passages.':s.stage[3]==4?'Return to the Hollow Bell to answer the keeper.':trialHelp[i][n]))
 }
 content+=row(btn('gifts','Gifts  ·  '+points(s)+' available'),btn('story','Memories  ·  '+s.history.length))
 +btn('songs','Bell songs','Tune your pulse with a freed voice')+heading('Choose a trail')+bells.map((b,i)=>btn('goal'+i,b+' Bell   ·   '+s.stage[i]+' / 4',s.stage[i]>=4?'Released':i==3&&!completed(s)?'Free the other three voices':tasks[i][s.stage[i]],s.stage[i]>=4||i==3&&!completed(s)||!!g.event||!!s.depth,s.goal==i)).join('')+exit
 }
 if(page=='songs'||page=='songs2'){
 let slot=page=='songs2'?1:p.slot
 const localPair=g.players.some(a=>a.slot==1&&!a.remote)&&!net.guest
 sub='Pulse  ·  Player '+(slot+1)
 title='Bell songs'
 content=(localPair?row(btn('songs','Player 1','',false,slot==0),btn('songs2','Player 2','',false,slot==1)):'')
 +songs.map(([n,d],i)=>btn('song'+(8*slot+i),n,s.stage[i-1]==4||!i?d:'Free the '+bells[i-1]+' Bell',!!i&&s.stage[i-1]!=4,s.songs[slot]==i)).join('')
 +exit
 }
 if(page=='story'){
 title='Memories'
 content=note('The river swallowed the village in a single night. Three bells keep it silent. Tonight a fourth is calling from below. Find out who is still ringing.')
 +s.history.slice().reverse().map(([i,j])=>cell('<b>'+bells[i-1]+'  ·  '+(j+1)+'</b>'+note(narratives[i-1][j]))).join('')+exit
 }
 if(page=='map'){
 title='The vale'
 let entries=s.depth?
 [['#faf2c5','Party & entrance'],['#fed866','Seal'],['#6ac39b','Open'],['#ff9469','Ascent'],['#84adff','Relic']]:
 [['#ffffff','You'],['#ffbf23','Objective'],['#ff7548','Campfire'],['#79e7fa','Fishing'],['#e3c797','Ruin']]
 content=tabs+'<div class="mapLayout"><canvas width="420" height="420"></canvas><div class="legend">'+entries.map(([color,label])=>'<span><i style="--marker:'+color+'"></i>'+label+'</span>').join('')+'</div></div>'+exit
 }
 if(page=='bag'){
 title='Field pack'
 content=tabs+info()+heading('Carried supplies')+cell(s.bag.map((n,i)=>'<span style="display:inline-block;width:50%">'+herbs[i]+' × '+n+'</span>').join(''))+heading('River catch')+row(...s.fish.map((n,i)=>'<div class="fish">'+picture('fish'+i,64,47)+(s.caught[i]?fish[i]:'?')+'<br>× '+n+'</div>'))+btn('pip','Pip  ·  Bond '+level(s))
 +heading('Relics')+note(s.relics.some(Boolean)?s.relics.map((yes,i)=>yes?relics[i].join(' · '):'').filter(Boolean).join('<br>'):'Seek blue islands beneath the bells.')+heading('Equipment')+note('Bellsteel  +'+s.forge+'   ·   '+s.potions+' tonics   ·   '+s.kills+' foes slain')
 +note(s.food>0?'Feast active for '+Math.ceil(s.food)+' seconds.':'Cook a feast at any campfire to raise damage and focus recovery.')+exit
 }
 if(page=='gifts'){
 title='Gifts of the vale'
 content=info()+note(points(s)+' gift points  ·  Earn points at levels 2, 5, 8 and beyond, and when a bell falls quiet. Redistribute at a fire.')
 +skills.map(([n,d],i)=>btn('skill'+i,(s.skills.includes(i)?'◆  ':'')+n,d,!points(s)||s.skills.includes(i),s.skills.includes(i))).join('')+exit
 }
 if(page=='memory'){
 let [r,j]=s.history.at(-1)
 sub=names[r];title=bells[r-1]+'  ·  '+(j+1)+' / 4'
 let a=target(s)
 content=picture(j==3?'boss'+r+'0':j==2?'bell'+(r-1):j==1?'brazier':'gate'+(r-1),j==3?176:j==2?98:j==1?52:112,j==3?158:j==2?136:j==1?52:164)+cell(note(narratives[r-1][j]))+note('Next  ·  '+(a.type=='bell'&&!full(s,a.region)?'Descend beneath the bell':tasks[a.region-1][a.stage??3]))+btn('resume','Continue')+(j==3?note(residents[r-1][0]+' has returned to the Hearthwood fire.')+btn('songs','New song  ·  '+bells[r-1]):'')+(points(s)>0?btn('gifts','Choose a gift'):'')
 }
 if(page.startsWith('folk')){
 let i=+page.at(-1)
 let [n,line,gift]=residents[i]
 sub='Hearthwood';title=n
 content=picture('folk'+i+'0',50,62)+note('“'+line+'”')+cell(gift)+exit
 }
 if(page.startsWith('echo')){
 let i=+page.at(-1)
 sub='Released';title=bells[i-1]+' Bell'
 content=picture('bell4',92,125)+btn('revisit','Return below',depths[i]+(s.relics[i-1]?'  ·  Relic claimed':'  ·  A relic remains'))
 +btn('rematch','Awaken echo  ·  Rank '+(s.rank+1),s.ending?omens[i-1].join('  ·  '):'Available after the final bell',!s.ending)+exit
 }
 if(page=='choice'){
 sub='The Hollow Bell';title='One last sound'
 content=picture('boss40',168,154)+note('“Is my little girl still out there?”')+note('You show the keeper the ferryman’s mark. Mara lived. Her mother can finally let go.')
 +btn('ending0','Ring in the dawn','Release the keeper. Gain five levels.')
 +btn('ending1','Take her watch','Carry the bell yourself. Gain two forge ranks.')
 }
 if(page=='complete'){
 sub='Main story complete';title=s.ending=='keeper'?'The new keeper':'A morning at last'
 content='<div class="heroArt">'+picture('hero000',48,44)+picture('fox0',40,32)+'</div>'+note(s.ending=='keeper'?'She sets the bronze crown in your hands. A thousand windows go dark beneath the water. Above it, Mara lights one for you.':'The last note breaks over the water. At a little house downstream, an old woman wakes to her mother’s voice and opens the shutters.')
 +cell('The Hollow Bell  ·  16 / 16'+note(s.kills+' foes defeated  ·  Level '+s.level))
 +note('The roads remain open. Find Mara at the Hearthwood fire. Ring a bell to challenge a stronger echo or seek the ruins around the vale.')+btn('resume','Continue exploring')
 }
 if(page=='camp'){
 title=names[s.lastCamp]+' fire';sub='Rested  ·  Health and tonics restored'
 content=info()+btn('forge','Temper bellsteel  +'+s.forge,s.forge>=8?'Fully tempered':price(s)+' crowns  ·  +10.5% base damage'+(s.forge==1?' and a tonic slot':''),s.coins<price(s)||s.forge>=8)
 +btn('cook','Cook a feast',s.fish.some(Boolean)&&s.bag.some(Boolean)?'One fish and herb  ·  6 min damage and focus boost':'Fireberry + amber cap  ·  3 min damage and focus boost',!(s.fish.some(Boolean)&&s.bag.some(Boolean)||s.bag[0]&&s.bag[1]))
 +btn('brew','Brew two tonics','Dewbell + sunwort  ·  '+s.potions+' carried',!s.bag[2]||!s.bag[3])
 +row(btn('gifts','Gifts  ·  '+points(s)),btn('respec','Refund gifts','',!s.skills.length))
 +btn('pip','Train Pip','Teach your fox a trick for one fish')+btn('travel','Travel by firelight',s.known.length+' / 5 fires lit',s.known.length<2||net.guest)
 +exit
 }
 if(page=='pip'){
 title='Pip'
 let here=camps.some(a=>Math.hypot(a.x-p.x,a.y-p.y)<60)
 let available=s.fish.some(Boolean)&&here
 sub='Ember fox  ·  Bond '+level(s)+' / 3'
 content=picture('fox0',51,39)+note(level(s)==3?'Pip would follow you to the bottom of the sea.':'Bond grows each time Pip helps. '+s.bond+' / '+(level(s)==1?8:20))
 +tricks.map(([n,d],i)=>btn('train'+i,(s.trick==i?'◆  ':'')+n+(s.trained[i]?'':'  ·  1 fish'),d,!available&&!s.trained[i],s.trick==i)).join('')
 +note(here?'Fish in your pack  ·  '+s.fish.reduce((a,b)=>a+b,0):'Feed Pip at a campfire to teach a trick. Switch learned tricks anywhere.')
 +exit
 }
 if(page=='travel'){
 title='By firelight'
 content=s.known.map(i=>btn('travel'+i,names[i],i==s.lastCamp?'Here':'',i==s.lastCamp)).join('')+exit
 }
 if(page=='fish'){
 title='Drift fishing'
 if(!cast)cast={start:performance.now(),zone:Math.random()*.56+.12,width:.24,n:0,msg:''}
 content=note('Reel when the gold line crosses the green water. Land two good pulls to bring a fish ashore.')
 +'<div id="rod"><div id="zone" style="left:'+cast.zone*100+'%;width:'+cast.width*100+'%"></div><div id="float"></div></div>'
 +(cast.result!=null?picture('fish'+cast.result,64,48):'')+cell(cast.msg||'Waiting for a bite')+btn('reel','Reel  ·  E / A')+exit
 }
 if(page=='party'){
 title='Travel together'
 content=note(g.players.map(a=>'P'+(a.slot+1)+(a==p?' · You':a.remote?' · Online':' · Couch')).join('　　 '))
 if(!net.guest){
 content+=btn('couch',g.players.some(a=>a.slot==1&&!a.remote)?'Leave couch co-op':'Join on this screen','Arrows move · N cut · M shoot · , roll · . pulse · / use · L tonic',g.players.some(a=>a.remote&&a.slot==1))
 +note('Press Start on a second controller to join. Stay together to share the screen and gifts.')
 +row(btn('host','Invite online','Host this save',g.players.length>=4),btn('join','Join online','Use a friend’s save',net.live||g.players.length>1))
 }else content+=note('Your host keeps this journey. Your own save stays here.')
 if(net.live)content+=btn('disconnect','Disconnect online')
 content+=exit
 }
 if(page=='host'||page=='join'){
 let host=page=='host'
 title=host?'Invite a friend':'Join a friend'
 content=note(host?'Send the invitation to one friend. Paste their reply below. Create a new invitation for each friend.':'Paste an invitation, then send your reply to the host.')
 +note('Share codes privately. Direct WebRTC connections may fail on restricted networks.')
 if(connection)content+='<textarea readonly aria-label="Outgoing code" id="out"></textarea>'+btn('copy','Copy '+(host?'invitation':'reply'))
 if(host||!connection)content+='<textarea id="incoming" placeholder="Paste '+(host?'reply':'invitation')+' here" aria-label="Incoming code"></textarea>'+btn('connect',host?'Accept reply':'Create reply','',host&&!connection)
 content+='<p id="netstatus"></p>'+exit
 }
 root.hidden=false
 root.innerHTML='<section>'+(lock?'':'<button class="close" data-action="back" aria-label="Close">×</button>')+'<h3>'+sub+'</h3><h1>'+title+'</h1>'+content+'</section>'
 if(page=='map')map(g,p)
 for(let can of root.querySelectorAll('.art')){
 const c=can.getContext('2d');c.imageSmoothingEnabled=false
 let name=can.dataset.sprite
 let y=name.startsWith('fish')?.5:name.startsWith('hero')?.94:name=='brazier'?.8:.9
 sprite(c,name,can.width/2,can.height*y)
 
 }
 if(root.querySelector('#out'))root.querySelector('#out').value=connection
 setStatus(status)
 if(o.pad||focus>=0)select(Math.max(0,focus))
 if(list().length==1)root.querySelector('section').scrollTop=0
 if(!o.pad&&focus<0)root.querySelector('section').scrollTop=0
 }
 function setStatus(text){status=text;let el=root.querySelector('#netstatus');if(el)el.textContent=text}
 function list(){return [...root.querySelectorAll('button:enabled:not(.close)')]}
 function select(n){
 let all=list()
 if(!all.length)return
 focus=(n+all.length)%all.length
 all.forEach((e,i)=>e.classList.toggle('selected',focus==i));all[focus].scrollIntoView({block:'nearest'})
 }
 function key(k){
 if(k=='back')close()
 if(k=='up'||k=='down'){
 let section=root.querySelector('section')
 if(list().length==1&&section.scrollHeight>section.clientHeight+20){
 section.scrollBy({top:k=='down'?140:-140,behavior:'smooth'})
 }else select(focus<0?0:focus+(k=='down'?1:-1))
 }
 if(k=='ok')list()[Math.max(0,focus)]?.click()
 if(k=='use'&&page=='fish')act('reel')
 }
 function update(t){
 if(page=='fish'&&cast){
 cast.f=.5+.49*Math.sin((t-cast.start)*.0036)
 root.querySelector('#float').style.left=cast.f*99+'%'
 }
 }
 async function act(k){
 const {g,p,o,net}=api.get(),s=g.s
 g.sound('click')
 if(k=='resume'||k=='back')return close(k=='resume')
 if(k=='exit'){api.save();location.href='/';return}
 if(k=='erase'){api.reset();return}
 if(k=='fullscreen'){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{g.send('Fullscreen unavailable')}draw();return}
 if(k=='install')return api.install()
 if(k=='couch'){api.couch();return close(true)}
 if(k=='disconnect'){net.disconnect();return close(true)}
 if(k=='copy'){
 try{await navigator.clipboard.writeText(connection);setStatus('Copied')}
 catch{root.querySelector('#out').select();setStatus('Select and copy the code above')}
 return
 }
 if(k=='host'||k=='join'){
 connection='';status=k=='host'?'Gathering addresses…':'';open(k)
 if(k=='host')try{connection=await net.invite();status='';draw()}catch(e){setStatus(e.message)}
 return
 }
 if(k=='connect'){
 let value=root.querySelector('#incoming').value.trim()
 setStatus('Connecting…')
 try{
 if(page=='host')await net.accept(value)
 else{connection=await net.join(value);status='Send this reply to your host';draw()}
 }catch(e){setStatus(e.message)}
 return
 }
 if(['shake','sound','music','zoom','difficulty','touch'].includes(k)){
 if(k=='difficulty')s.mode=(s.mode+1)%3
 else if(k=='zoom')o.zoom=(o.zoom+1)%3
 else o[k]=!o[k]
 api.apply();api.save();draw();return
 }
 if(k=='reel'){
 if(!cast||cast.f==null)return
 if(cast.f>=cast.zone&&cast.f<=cast.zone+cast.width){
 cast.n++;cast.result=null;cast.msg='Good pull  ·  1 / 2'
 if(cast.n>=2){
 let i=Math.floor(Math.random()*5);cast.result=i;api.command('catch',i);cast.msg='Landed a '+fish[i]+'!';cast.n=0
 }
 cast.zone=cast.f>.5?.09:.68
 }else{cast.result=null;cast.msg='Slipped away  ·  Try again';cast.n=0}
 draw();return
 }
 let match=k.match(/^(skill|goal|travel|ending|train|song)(\d+)$/)
 if(match||['cook','forge','brew','recall','respec','revisit','rematch'].includes(k)){
 let op=match?match[1]:k
 api.command(op,match?+match[2]:0)
 if(['travel','recall','goal','revisit','rematch'].includes(op))return close(true)
 if(op!='ending')draw()
 return
 }
 open(k)
 }
 let inside=false
 root.addEventListener('pointerdown',()=>inside=true)
 root.addEventListener('click',e=>{if(e.detail&&!inside)return;inside=false;let b=e.target.closest('button[data-action]');if(b&&!b.disabled)act(b.dataset.action)})
 return {open,close,key,update,draw,get page(){return page}}
}
