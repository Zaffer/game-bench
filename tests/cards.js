import assert from 'node:assert/strict'
import {rng} from '../dist/world.js'
import {bonus,play,place,at,deal,turn,points,analyse,outcome,starters} from '../dist/tides.js'
import {table,nearby,cardAction,spare,owned,readCards,playingAt,deck} from '../dist/cardtable.js'
import {create,player,target,action,tick} from '../dist/sim.js'
import {restoreProgress} from '../dist/storage.js'
import {available} from '../dist/loom.js'
const random=rng(4833)
const s=create(),p=s.p,a=s.players[0],b=s.players[1]=player(1,p),c=s.players[2]=player(2,p)
function ask(cmd,who=a,ok=true){assert.equal(cardAction(s,who,'cards/'+cmd,random),ok,cmd)}
function refuse(cmd,who=a){ask(cmd,who,false)}
refuse('deal/0')
for(const k of s.players){k.x=table.x;k.y=table.y}
assert.equal(target(s,a).type,'table')
action(s,a,'use')
assert(s.events.some(e=>e.type==='table'))
assert(nearby(b))
assert.equal(owned(p),starters.reduce((v,k)=>v|(1<<k),0))
assert.equal(spare(p),65)
for(const bad of ['','deal/','deal/2','deal/5','deal/-1','deal/0/1','deal/0.0','trade/6/0/0','trade/6/1/1','trade/6/1/2','trade/1/1/0','trade/0/16/0','swap/4/1','swap/1/0','join/0','join/1/2','bot/0/0','swap/6/4','swap/6/-1','swap/6/001','__proto__/0','play/1/0/0/0'])refuse(bad)
ask('trade/0/10/0')
refuse('trade/0/10/1')
ask('trade/6/10/1')
assert.equal(spare(p),0)
ask('swap/0/10',b)
assert(!deck(p,0).includes(10))
assert(deck(p,1).includes(10))
assert.deepEqual(restoreProgress(p).cards,p.cards)
assert.deepEqual(readCards(p,{wins:['s',-1,1e24],keys:1<<16,extra:-1,gilt:1<<1,decks:{1:[0,0,0,0,0,0],2:[0,1,2,3,4,5],3:'012345'}}),
 {wins:[0,0,0],keys:0,extra:65,gilt:0,decks:{}})
function check(id=0){return playingAt(s,id)}
ask('deal/4')
refuse('join/1')
ask('join/1',b)
refuse('join/1',c)
ask('deal/0',c)
const first=check()
assert.equal(first,check(1))
assert.equal(s.tables.length,2)
function playHuman(t,seats){
 const m=t.m,who=seats[turn(m)],v=analyse(m).rows[0]
 const cmd='play/'+[t.serial,m.ply,v.k,v.lane].join('/')
 if(t.kind===4)refuse(cmd,seats[1-turn(m)])
 refuse('bot/'+t.serial+'/'+m.ply,who)
 ask(cmd,who)
 refuse(cmd,who)
}
while(first.m.ply<8)playHuman(first,[a,b])
assert(!first.gift)
ask('leave/1',b)
assert.equal(check(1),undefined)
assert.equal(check(0),first)
ask('leave/1')
ask('leave/2',c)
assert.equal(s.tables.length,0)
ask('deal/4')
ask('join/3',b)
b.y-=90
tick(s,[],1/120)
assert(!check()&&!check(1))
ask('deal/3')
while(check().m.ply<8)playHuman(check(),[a,a])
ask('leave/4')
p.won=true
assert.equal(available(p,7),false)
let won=0
for(let r=0;r<90;r++){
 ask('deal/'+r%3)
 const t=check(),m=t.m
 refuse('swap/6/10')
 for(let i=0;i<8;i++){
   assert.equal(m.ply,i)
   if(turn(m)){
     refuse('play/'+[t.serial,i,4,0].join('/'))
     ask('bot/'+t.serial+'/'+i)
   }else playHuman(t,[a])
 }
 const result=outcome(m)
 assert.equal(!!t.gift,result>0)
 if(result>0)won++
 ask('leave/'+t.serial)
}
assert(won>50)
assert.equal(won,p.cards.wins.reduce((a,b)=>a+b))
assert(available(p,7))
action(s,a,'tailor7')
assert.equal(restoreProgress(p).dress[0],7)
assert.equal(owned(p),65535)
assert(p.scrap>0)
assert(sequences())
function sequences(){
 // Check every effect against a hand with known printed strengths.
 for(const [card,value,partner=6,rival=4,other=7,opp=7,wing=0] of [
   [0,11],[1,9],[2,12],[3,10,8,4,7,7,2],[4,12],[5,11],[6,10],[7,11],[8,8,6,4,7,7,2],
   [9,9],[10,9],[11,8],[12,11],[13,9,6,4,7,7,1],[14,9],[15,12]
 ]){
   let m=deal([card,partner,other,6],[rival,opp,0,0])
   for(let [k,lane] of [[0,1],[1,1],[2,0],[3,2],[4,1],[5,1]])m.board=place(m.board,k,lane)
   let [blue,red]=points(m)
   if(card===10)assert.equal(bonus(m,m.board,0),2)
   assert.equal(blue[1],value,'card '+card)
   assert.equal(blue[0],4+wing)
   assert.equal(red[1],card===10?11:13)
   assert.equal(at(m.board,0),1)
   assert.equal(at(m.board,6),-1)
   assert(!play(m,6,1))
 }
 const m=deal([1,9,0,0],[6,0,0,0])
 assert.deepEqual(points(m,place(place(place(0,0,1),4,1),1,2)),[[0,6,6],[0,5,0]])
 assert.equal(outcome(m),-1)
 assert.equal(outcome({...m,order:'10011001'}),1)
 return true
}
console.log('Card effects, trades, awards, pass and play, simultaneous tables, invalid commands, saves and',won,'CPU wins verified')
