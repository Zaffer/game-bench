import assert from 'node:assert/strict'
import {rng,props,obstacle} from '../dist/world.js'
const rand=rng(6537)
const ref=(x,y,r)=>props.find(p=>p.r&&Math.abs(x-p.x)<r+p.r&&((x-p.x)**2+(y-p.y+p.r*.38)**2)<(p.r+r)**2)
const cases=[]
for(let i=0;i<120000;i++){
 const p=props[Math.floor(rand()*props.length)]
 cases.push([p.x+rand()*176-88,p.y+rand()*178-89,i%2?5:rand()*36])
}
function profile(fn){
 let hits=[],time=performance.now()
 for(const [x,y,r] of cases)hits.push(fn(x,y,r))
 return [hits,performance.now()-time]
}
const [truth,baseline]=profile(ref)
const [b,indexed]=profile(obstacle)
assert.deepEqual(truth,b)
console.log(cases.length,'obstacle queries, identical results ·',baseline.toFixed(1),'ms brute ·',indexed.toFixed(1),'ms indexed')
