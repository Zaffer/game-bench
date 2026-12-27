import { test, expect } from 'bun:test'
import { summit } from '../src/game/level'
import { Battle, STEP } from '../src/game/battle'
import { neutral } from '../src/game/controls'
import type { Armor } from '../src/game/armor'

function arena() {
  const level=summit()
  level.guards=[]
  const b=new Battle(level)
  const orders=b.orders as Armor
  const run=(s:number)=>{
    for(let t=0;t<s;t+=STEP) b.step(neutral())
  }
  return {b,orders,run}
}

test('tank wakes on proximity, rotates toward the operator and fires past its own hull',()=>{
  const {b,orders,run}=arena()
  run(3)
  expect(orders.phase).toBe(0)
  b.player.x=7
  b.player.z=1
  run(1.5)
  expect(orders.phase).toBe(1)
  expect(orders.yaw).toBeGreaterThan(1)
  expect(b.rounds.length).toBeGreaterThan(0)
  run(.78)
  expect(orders.tank.hp).toBe(orders.tank.maxHp)
  expect(b.player.hp).toBeLessThan(100)
})

test('mortar targets lock in place and respect dodge invulnerability',()=>{
  const {b,orders}=arena()
  const p=b.player
  const mortar=()=>orders.salvos.push({x:p.x,z:p.z,radius:2.5,time:1.09,duration:1.144})
  orders.tank.hp--
  mortar()
  p.x+=3
  for(let t=0;t<.1;t+=STEP) b.step(neutral())
  expect(orders.salvos).toHaveLength(0)
  expect(p.hp).toBe(100)
  mortar()
  b.step({...neutral(),roll:true})
  for(let t=0;t<1;t+=STEP) b.step(neutral())
  expect(p.hp).toBe(100)
  mortar()
  for(let t=0;t<.1;t+=STEP) b.step(neutral())
  expect(p.hp).toBe(66)
})

test('damage triggers successive support waves, destruction cancels mortars and opens extraction',()=>{
  const {b,orders,run}=arena()
  const tank=orders.tank
  tank.hp=tank.maxHp*.6
  run(.06)
  expect(orders.phase).toBe(2)
  expect(b.enemies.length).toBeGreaterThan(0)
  tank.hp=15
  run(.07)
  expect(orders.phase).toBe(3)
  orders.salvos.push({x:b.player.x,z:b.player.z,time:0,duration:1,radius:3})
  b.shoot(tank,0,1,36,true)
  run(.1)
  expect(orders.salvos).toHaveLength(0)
  expect(orders.cleared).toBe(true)
  expect(b.exfil).toBe(true)
  expect(b.events.filter(e=>e.type==='tank')).toHaveLength(1)
  expect(b.score).toBeGreaterThanOrEqual(5000)
})
