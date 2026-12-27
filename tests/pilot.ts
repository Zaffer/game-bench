// Test harness only. Sample the world at discrete "reaction" intervals, then
// play through the same movement and trigger inputs as a human player.
import { Battle, STEP } from '../src/game/battle'
import { neutral } from '../src/game/controls'
import { weapons, SUPPORT_KILLS } from '../src/game/equipment'
import type { Loadout } from '../src/game/equipment'
import { outpost } from '../src/game/level'
import { along, angle, distance, Random } from '../src/game/math'
import type { Point } from '../src/game/math'
import { Navigation } from '../src/game/navigation'

export const habits = {
  rookie: {reaction: .28, error:.09, pace:.73, dodge:0, grenade:false, focus:false},
  regular: {reaction:.155, error:.06, pace:.927, dodge:.5, grenade:true, focus:true},
  expert: {reaction:.085, error:.028, pace:1, dodge:.86, grenade:true, focus:true},
}

export type Habit = keyof typeof habits
export class Pilot {
  private nav: Navigation
  private reaction = 0
  private cmd = neutral()
  private rng: Random
  private target?: Point
  private order: number
  constructor(private game: Battle, private habit:Habit, seed: number) {
    this.nav = new Navigation(game.level)
    this.rng = new Random(seed*389+21)
    this.order = seed%2
  }

  update(dt: number) {
    const b = this.game, p = b.player
    const skill = habits[this.habit]
    this.reaction -= dt
    if (this.reaction>0) return this.cmd
    this.reaction = skill.reaction * this.rng.range(.7,1.3)
    const target = b.remaining[this.order] ?? b.remaining[0] ?? b.level.extract
    if (this.target !== target) {
      this.nav.invalidate()
      this.nav.update(target)
      this.target = target
    }
    const cmd = neutral()
    const dist = distance(p,target)
    const dir = angle(p,target)
    const relay = b.remaining.length && dist<9 &&
      b.clear(p,along(p,dir,Math.max(.5,dist-1.93)))
    const nearby = b.enemies.filter(e=>e.hp>0 && distance(p,e)<10.3 && b.clear(p,e))
      .sort((a,c)=>distance(p,a)-distance(p,c))
    const close = nearby[0]
    const hasTarget = close || relay
    const path = this.nav.steer(p,p.radius,target)
    const repair = b.supplies.filter(s=>s.kind==='medkit' && distance(s,p)<5.5 && b.clear(p,s,p.radius))[0]
    const destination = repair && p.hp < 74 && skill.focus ? repair : path
    const direction = angle(p,destination)
    if (dist > 1.32 && (!relay || (repair && p.hp<74))) {
      const strafe = close && skill.focus && dist>5 ? Math.sin(b.elapsed*3.45)*.55 : 0
      cmd.move = {
        x:Math.sin(direction+strafe)*skill.pace,
        z:Math.cos(direction+strafe)*skill.pace,
      }
    }
    if (hasTarget) {
      const enemy = close && (!relay || distance(p,close) < 6) ? close : target
      const range = distance(p,enemy)
      const yaw = angle(p,enemy)+this.rng.range(-skill.error,skill.error)
      cmd.target = along(p,yaw,range)
      cmd.fire = true
      cmd.strike = skill.focus && b.support>=SUPPORT_KILLS && (!!relay || nearby.length>2)
      if (skill.grenade && p.grenades && !p.grenadeTimer) {
        cmd.grenade = !!relay || nearby.filter(e=>distance(e,enemy)<2.9).length>=3
      }
      const danger = b.rounds.some(r=>!r.friendly && distance(r,p)<2.1)
      cmd.roll = !p.rollCooldown && danger && this.rng.next()<skill.dodge && !relay && dist>4
    } else if (!p.reload && p.ammo < b.weapon.clip*.422) cmd.reload=true
    this.cmd = cmd
    return this.cmd
  }
}

export function trial(loadout:Loadout,habit:Habit,seed:number) {
  const b = new Battle(outpost(),loadout,seed*23)
  const pilot = new Pilot(b,habit,seed)
  let resolved = 0
  while (b.elapsed<100 && b.state==='active') {
    const cmd = pilot.update(STEP)
    b.step(cmd)
    cmd.grenade = false
    cmd.roll = false
    cmd.reload = false
    if (b.events.some(e=>e.type==='relay')) resolved++
    b.events.length = 0
  }
  return {result:b.state,time:b.elapsed,hp:b.player.hp,kills:b.kills,relays:resolved,accuracy:b.hits/Math.max(1,b.shots)}
}

if (import.meta.main) {
  const n = Math.max(1,Number(process.argv[2])||10)
  for (const habit of Object.keys(habits) as Habit[]) {
    for (const gun of Object.keys(weapons) as Loadout[]) {
      const results = Array.from({length:n},(_,seed)=>trial(gun,habit,seed+1))
      const wins=results.filter(r=>r.result==='won').length
      const stuck=results.filter(r=>r.result==='active').length
      const average = (key:'time'|'hp'|'kills'|'relays'|'accuracy')=>
        Math.round(100*results.reduce((total,r)=>total+r[key],0)/n)/100
      console.log(habit,gun,'wins',wins+'/'+n,'timeouts',stuck,'seconds',average('time'),
        'hp',average('hp'),'kills',average('kills'),'relays',average('relays'),'accuracy',average('accuracy'))
    }
  }
}
