import { expect, test } from 'bun:test'
import { Battle, STEP } from '../src/game/battle'
import { neutral } from '../src/game/controls'
import { harbor, operations } from '../src/game/level'
import { CAPTURE_TIME } from '../src/game/orders'
import { hitBox } from '../src/game/math'

test('all initial spawns are clear of collision boxes',()=>{
  for(const create of operations) {
    const level = create()
    const blocked = []
    for (const p of [level.start,level.extract,...level.guards]) {
      for(const box of level.cover) {
        const padding = 'role' in p && p.role==='heavy' ? .58:.411
        if(hitBox(p,0,0,box,padding)===0) blocked.push(level.id+' '+JSON.stringify(p)+' '+box.kind+' '+box.x+','+box.z)
      }
    }
    expect(blocked).toEqual([])
  }
})

test('leaving a zone pauses progress and both uploads must complete before extraction',()=>{
  const level = harbor()
  const b = new Battle(level)
  const cmd = neutral()
  const [one,two] = b.orders.markers
  const run = (seconds:number) => {
    for(let t=0;t<seconds;t+=STEP){
      b.enemies.length=0
      b.step(cmd)
    }
  }
  Object.assign(b.player,{x:one.x,z:one.z})
  run(CAPTURE_TIME/2)
  expect(one.progress).toBeCloseTo(.5,2)
  Object.assign(b.player,level.extract)
  run(5)
  expect(one.progress).toBeCloseTo(.5,2)
  expect(b.exfil).toBe(false)
  Object.assign(b.player,{x:one.x,z:one.z})
  run(CAPTURE_TIME/2+.1)
  expect(b.orders.markers).toHaveLength(1)
  expect(b.exfil).toBe(false)
  Object.assign(b.player,{x:two.x,z:two.z})
  run(CAPTURE_TIME+.1)
  expect(b.exfil).toBe(true)
  expect(b.events.filter(e=>e.type==='captured')).toHaveLength(2)
  expect(b.events.filter(e=>e.type==='extract')).toHaveLength(1)
})
