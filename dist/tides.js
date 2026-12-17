// Three Tides. Two open hands. The eight two-bit fields in the board
// are buoys (0 = still in hand) in deal order, so the entire position
// can be transmitted and searched without a separate play history.
export const prints=[
 ['Rowan',4,'+2 at the middle buoy.'],
 ['Lio',4,'+2 facing exactly one rival.'],
 ['Edda',3,'+4 facing a pair of rivals.'],
 ['Mara',3,'+4 beside a partner worth 3 or less.'],
 ['Pip',2,'+5 beside a partner worth 4 or more.'],
 ['Angler',3,'+3 facing a rival worth 4 or more.'],
 ['Crab',5,'Always worth 5.'],
 ['Hound',4,'+2 beside any partner.'],
 ['Wisp',3,'Add 2 to each neighbouring buoy you occupy.'],
 ['Heron',4,'+2 without a partner.'],
 ['Siren',4,'Each rival here loses 1.'],
 ['Nacre',7,'Lose 4 beside a partner.'],
 ['Pups',2,'+4 if you occupy all three buoys.'],
 ['Light',3,'Add 1 to every buoy you occupy, including this one.'],
 ['Ferry',4,'+2 at either outer buoy.'],
 ['Moth',2,'+5 facing a rival worth 3 or less.']
].map(([name,power,rule])=>({name,power,rule}))
export const starters=[0,4,6,7,9,13]
export const order='01100110'
export const turn=(m,ply=m.ply)=>+(m.order||order)[ply]
export const at=(board,k)=>((board>>2*k)&3)-1
export const place=(board,k,lane)=>board|((lane+1)<<2*k)
export const onBoard=(board,k)=>board>>(k*2)&3
export function deal(blue,red,opening=0){
 const sequence=opening?order.split('').map(i=>1-i).join(''):order
 return {cards:[...blue,...red],board:0,ply:0,order:sequence}
}
export function legal(m,k,lane){
 if(!Number.isInteger(k)||k<0||k>=8||!Number.isInteger(lane)||lane<0||lane>2)return false
 if(m.ply>=8||k>>2!==turn(m)||onBoard(m.board,k))return false
 let n=0
 for(let i=4*turn(m);i<4*turn(m)+4;i++)if(at(m.board,i)===lane)n++
 return n<2
}
export function play(m,k,lane){
 if(!legal(m,k,lane))return false
 m.board=place(m.board,k,lane);m.ply++
 return true
}
const counts=new Uint8Array(6)
const low=new Uint8Array(6)
const high=new Uint8Array(6)
const scores=new Int8Array(6)
const power=prints.map(c=>c.power)
// Bonuses depend on the printed number, never on a bonus from another card.
function tally(cards,board,except=-1){
 counts.fill(0);scores.fill(0);low.fill(8);high.fill(0)
 for(let i=0;i<8;i++){
   const z=at(board,i)
   if(z<0)continue
   const u=z+(i>3?3:0),base=power[cards[i]]
   counts[u]++
   low[u]=Math.min(low[u],base);high[u]=Math.max(high[u],base)
   scores[u]+=base
 }
 for(let i=0;i<8;i++){
   const z=at(board,i)
   if(z<0||except===i)continue
   const side=i>3?3:0,u=z+side,v=z+3-side
   switch(cards[i]){
     case 0:if(z===1)scores[u]+=2;break
     case 1:if(counts[v]===1)scores[u]+=2;break
     case 2:if(counts[v]===2)scores[u]+=4;break
     case 3:if(counts[u]===2&&high[u]<=3)scores[u]+=4;break
     case 4:if(high[u]>=4)scores[u]+=5;break
     case 5:if(high[v]>=4)scores[u]+=3;break
     case 7:if(counts[u]===2)scores[u]+=2;break
     case 8:
       if(z>0&&counts[u-1])scores[u-1]+=2
       if(z<2&&counts[u+1])scores[u+1]+=2
       break
     case 9:if(counts[u]===1)scores[u]+=2;break
     case 10:scores[v]-=counts[v];break
     case 11:if(counts[u]===2)scores[u]-=4;break
     case 12:if(counts[side]&&counts[side+1]&&counts[side+2])scores[u]+=4;break
     case 13:for(let j=side;j<side+3;j++)if(counts[j])scores[j]++;break
     case 14:if(z!==1)scores[u]+=2;break
     case 15:if(low[v]<=3)scores[u]+=5;break
   }
 }
}
export function points(m,board=m.board){
 tally(m.cards,board)
 return [Array.from(scores.slice(0,3)),Array.from(scores.slice(3))]
}
// For the score preview, isolate a single ability without removing
// its card (which might invalidate a neighbour's own ability).
export function bonus(m,board,k){
 let n=0
 tally(m.cards,board)
 for(let j=0;j<3;j++)n+=scores[j]-scores[j+3]
 tally(m.cards,board,k)
 for(let j=0;j<3;j++)n-=scores[j]-scores[j+3]
 return k>3?-n:n
}
function utility(m,board){
 const cards=m.cards
 tally(cards,board)
 let zones=0,total=0
 for(let j=0;j<3;j++){
   const diff=scores[j]-scores[j+3]
   zones+=Math.sign(diff)
   total+=diff
 }
 return zones*64+total+(turn(m,0)?1:-1)
}
export function outcome(m){return Math.sign(utility(m,m.board))}
// Exact minimax for the open hands. The first three rounds can reach
// each board in many orders. Cache equivalent arrangements only once.
export function analyse(m,depth=8){
 depth=Math.max(1,Math.min(8,Math.floor(depth)))
 const memo=new Int16Array(65536).fill(1024)
 let nodes=0
 const max=Math.min(m.ply+depth,8)
 function search(board,ply){
   const cached=memo[board]
   if(cached!==1024)return cached
   nodes++
   if(ply===max)return memo[board]=utility(m,board)
   const side=turn(m,ply),start=side*4
   let best=side?1024:-1024
   for(let lane=0;lane<3;lane++){
     let full=0
     for(let j=start;j<start+4;j++)if(at(board,j)===lane)full++
     if(full>=2)continue
     for(let k=start;k<start+4;k++)if(!onBoard(board,k)){
       const value=search(place(board,k,lane),ply+1)
       best=side?Math.min(best,value):Math.max(best,value)
     }
   }
   return memo[board]=best
 }
 const side=turn(m),rows=[]
 for(let k=0;k<8;k++)for(let lane=0;lane<3;lane++){
   if(!legal(m,k,lane))continue
   const value=search(place(m.board,k,lane),m.ply+1)
   rows.push({k,lane,value})
 }
 rows.sort((a,b)=>side?a.value-b.value:b.value-a.value)
 return {rows,nodes}
}

export const rivals=[
 {name:'Pip',level:'Gentle',deck:[4,6,7,12,9,5,14],style:'Has a soft spot for big numbers.'},
 {name:'Mara',level:'Tactical',deck:[3,0,8,4,10,6,13,15],style:'Pairs cards and plans a few moves ahead.'},
 {name:'Lio',level:'Expert',deck:[1,2,5,8,10,11,13,14],style:'Counts every possible play by the last four turns.'}
]
export function choose(m,skill,rng=Math.random){
 const depth=skill===0?1:skill===1?3:m.ply<3?4:8
 const {rows}=analyse(m,depth)
 if(!rows.length)return
 // Pip can catch a fish on a card, but can't count to three. For the
 // two people, measure small tactical differences with a little noise.
 const side=turn(m)
 let best=-Infinity,move
 for(const p of rows){
   const v=p.value*(side?-1:1)
   const roll=rng()
   const n=skill===0?roll*7+prints[m.cards[p.k]].power+.009*v:
     skill===1?roll*15+v:v+(depth<8?4:.3)*roll
   if(n>best){best=n;move=p}
 }
 return move
}
export function four(deck,rng=Math.random){
 const copy=deck.slice()
 for(let i=0;i<4;i++){
   const j=i+Math.floor(rng()*(copy.length-i)),t=copy[i]
   copy[i]=copy[j];copy[j]=t
 }
 return copy.slice(0,4)
}
