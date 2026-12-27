import type { Battle } from './battle'
import type { Cover, Level } from './level'
import { clamp, distance } from './math'
import type { Point } from './math'

export type Assignment =
  | { kind:'raid' }
  | { kind:'capture'; stations:Point[] }

export interface Waypoint extends Point {
  id:string
  height:number
  progress:number
  radius?:number
}

export interface Orders {
  readonly cleared: boolean
  readonly task: string
  readonly status: string
  readonly markers: Waypoint[]
  advance(b:Battle,dt:number):void
}

class Sabotage implements Orders {
  readonly task = 'Destroy relays'
  private targets: Cover[]
  constructor(level:Level) {
    this.targets = level.cover.filter(b=>b.kind==='relay')
  }
  get cleared() { return this.targets.every(r=>r.hp<=0) }
  get status() { return this.targets.filter(b=>b.hp<=0).length+' / '+this.targets.length }
  get markers() {
    return this.targets.flatMap((target,i) => target.hp>0 ? [{
      x:target.x, z:target.z, id:String.fromCharCode(65+i), height:4.42,
      progress:target.hp/target.maxHp,
    }] : [])
  }
  advance() { /* Destruction is resolved by the combat simulation. */ }
}

export const CAPTURE_TIME = 8
export const CAPTURE_RADIUS = 3.63

class Capture implements Orders {
  private points: Waypoint[]
  private transmitting?: Waypoint
  private counterattack = 0
  constructor(stations:Point[]) {
    this.points = stations.map(({x,z},i)=>({
      x,z, id:String.fromCharCode(65+i), height:.5, radius:CAPTURE_RADIUS, progress:0,
    }))
  }
  get cleared() { return this.points.every(p=>p.progress >= 1) }
  get task() { return this.transmitting ? 'Hold the uplink' : 'Secure uplinks' }
  get status() {
    return this.transmitting ? Math.floor(this.transmitting.progress*100)+'%' :
      this.points.filter(p=>p.progress===1).length+' / '+this.points.length
  }
  get markers() { return this.points.filter(p=>p.progress < 1) }

  advance(b:Battle,dt:number) {
    const current = this.points.find(p=>p.progress<1 && distance(p,b.player)<CAPTURE_RADIUS)
    if (current && current!==this.transmitting) b.event('online',current)
    this.transmitting = current
    if (!current) return
    current.progress = clamp(current.progress+dt/CAPTURE_TIME,0,1)
    this.counterattack -= dt
    if (this.counterattack<=0) {
      this.counterattack=3.08
      b.reinforce(['rifle','rifle','rusher','rusher'])
    }
    if (current.progress===1) {
      b.score+=1250
      b.event('captured',current)
      this.transmitting=undefined
      this.counterattack=0
      b.drop(current,'medkit')
      b.drop({x:current.x+1.4,z:current.z},'frag')
    }
  }
}

export function assign(level:Level):Orders {
  switch(level.assignment.kind) {
    case 'raid': return new Sabotage(level)
    case 'capture': return new Capture(level.assignment.stations)
  }
}
