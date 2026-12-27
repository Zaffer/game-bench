// Test harness only. Sample the world at discrete "reaction" intervals, then
// play through the same movement and trigger inputs as a human player.
import { Battle, STEP } from '../src/game/battle'
import { neutral } from '../src/game/controls'
import { weapons } from '../src/game/equipment'
import type { Difficulty } from '../src/game/difficulty'
import type { Loadout } from '../src/game/equipment'
import { operations, outpost } from '../src/game/level'
import { along, angle, distance, Random } from '../src/game/math'
import type { Point } from '../src/game/math'
import { Escort } from '../src/game/orders'
import { Navigation } from '../src/game/navigation'

export const habits = {
  rookie: { reaction: 0.28, error: 0.09, pace: 0.73, dodge: 0, grenade: false, focus: false },
  regular: { reaction: 0.155, error: 0.06, pace: 0.927, dodge: 0.5, grenade: true, focus: true },
  expert: { reaction: 0.085, error: 0.028, pace: 1, dodge: 0.86, grenade: true, focus: true },
}

export type Habit = keyof typeof habits
export class Pilot {
  private nav: Navigation
  private reaction = 0
  private cmd = neutral()
  private rng: Random
  private target?: Point
  private order: number
  constructor(
    private game: Battle,
    private habit: Habit,
    seed: number,
  ) {
    this.nav = new Navigation(game.level)
    this.rng = new Random(seed * 389 + 21)
    this.order = seed % 2
  }

  update(dt: number) {
    const b = this.game,
      p = b.player
    const skill = habits[this.habit]
    this.reaction -= dt
    if (this.reaction > 0) return this.cmd
    this.reaction = skill.reaction * this.rng.range(0.7, 1.3)
    const objectives = b.level.assignment.kind === 'raid' ? b.remaining : b.orders.markers
    const escort = b.orders instanceof Escort && !b.exfil ? b.orders : null
    const gate = escort?.gates.find((g) => g.hp > 0 && distance(p, g) < 10.4)
    const rail = b.train?.guns.filter((g) => g.car.kind === 'railgun')
    const gun = rail && (rail[this.order] ?? rail[0])?.car
    const hostiles =
      b.waves && !b.exfil ? b.enemies.filter((e) => e.hp > 0).sort((a, c) => distance(p, a) - distance(p, c)) : []
    const target =
      gun ??
      (escort
        ? { x: 3.1, z: escort.truck.z - 2.93 }
        : (objectives[this.order] ??
          objectives[0] ??
          hostiles[0] ??
          (b.waves && !b.exfil ? { x: 0, z: 2 } : b.level.extract)))
    if (!this.target || distance(this.target, target) > 0.67) {
      this.nav.invalidate()
      this.nav.update(gun ? { x: gun.x, z: gun.z + (skill.focus ? 7.26 : 3.19) } : target)
      this.target = { x: target.x, z: target.z }
    }
    const cmd = neutral()
    const dist = distance(p, target)
    const dir = angle(p, target)
    const relay = b.remaining.length && dist < 9 && b.clear(p, along(p, dir, Math.max(0.5, dist - 1.93)))
    const armor = b.armor && !b.armor.cleared && !b.exfil ? b.armor : null
    const hitRail = gun && dist < 15 && b.clear(p, gun, 0.05, gun)
    const canBomb = hitRail || (armor && dist < 12 && b.clear(p, along(p, dir, Math.max(0.5, dist - 3.57))))
    const nearby = b.enemies
      .filter((e) => e.hp > 0 && distance(p, e) < 10.3 && b.clear(p, e))
      .sort((a, c) => distance(p, a) - distance(p, c))
    const close = nearby[0]
    const hasTarget = close || relay || gate || canBomb
    const path = this.nav.steer(p, p.radius, target)
    const repair = b.supplies.filter((s) => s.kind === 'medkit' && distance(s, p) < 5.5 && b.clear(p, s, p.radius))[0]
    const holding = !b.exfil && (b.patrol ? dist < 2.42 : b.level.assignment.kind === 'capture' && dist < 3.28)
    const destination = repair && p.hp < 74 && skill.focus && !holding ? repair : path
    const direction = angle(p, destination)
    if (dist > 1.32 && (!relay || (repair && p.hp < 74))) {
      const strafe = close && skill.focus && dist > 5 ? Math.sin(b.elapsed * 3.45) * 0.55 : 0
      cmd.move = {
        x: Math.sin(direction + strafe) * skill.pace,
        z: Math.cos(direction + strafe) * skill.pace,
      }
    }
    if ((holding || (b.patrol && b.exfil && dist < 3.21)) && close && skill.focus) {
      const t = b.elapsed * 1.86
      const offset = along(target, t, 2.281)
      const heading = angle(p, offset)
      cmd.move = { x: Math.sin(heading) * skill.pace, z: Math.cos(heading) * skill.pace }
    }
    if (escort && skill.focus && close && !gate && dist < 3.6) {
      const offset = { x: 3.3 + Math.sin(b.elapsed * 2.92), z: target.z + Math.cos(b.elapsed * 2.92) * 1.24 }
      const theta = angle(p, offset)
      cmd.move = { x: Math.sin(theta) * skill.pace, z: Math.cos(theta) * skill.pace }
    }
    if (b.waves && !armor && !b.exfil && close && !repair && skill.focus) {
      const d = distance(p, close)
      const yaw = angle(p, close)
      const theta = yaw + (this.order ? 1 : -1) * (d < 4.5 ? 2.03 : d < 7.8 ? 1.51 : 0.98)
      const next = along(p, theta, 1.6)
      if (!b.clear(p, next, 0.58) || Math.abs(next.x) > 17 || Math.abs(next.z) > 16) this.order = 1 - this.order
      cmd.move = { x: Math.sin(theta) * skill.pace, z: Math.cos(theta) * skill.pace }
    }
    if (gun && skill.focus && p.z < 9.4) {
      const offset = { x: gun.x + Math.sin(b.elapsed * 3) * 2.16, z: gun.z + 7.1 + Math.sin(b.elapsed * 2.19) * 1.6 }
      const theta = angle(p, offset)
      cmd.move = { x: Math.sin(theta) * skill.pace, z: Math.cos(theta) * skill.pace }
    }
    if (!gun && canBomb && skill.focus && dist < 9.5) {
      const offset = along(target, dir + Math.PI + (this.order ? 0.96 : -0.96), 6.9)
      const theta = angle(p, offset)
      cmd.move = { x: Math.sin(theta) * skill.pace, z: Math.cos(theta) * skill.pace }
    }
    if (hasTarget) {
      const enemy =
        close && ((!relay && !gate && !canBomb) || distance(p, close) < (canBomb ? 5 : 6))
          ? close
          : gate
            ? { x: 2, z: gate.z }
            : target
      const range = distance(p, enemy)
      const yaw = angle(p, enemy) + this.rng.range(-skill.error, skill.error)
      cmd.target = along(p, yaw, range)
      cmd.fire = true
      cmd.strike =
        skill.focus &&
        b.support >= b.kit.requiredKills &&
        (!!relay || !!gate || !!canBomb || nearby.length > 2 || (!!b.waves && nearby.length > 1))
      if (skill.grenade && p.grenades && !p.grenadeTimer) {
        cmd.grenade = !!relay || !!gate || !!canBomb || nearby.filter((e) => distance(e, enemy) < 2.9).length >= 3
      }
      const danger = b.rounds.some((r) => !r.friendly && distance(r, p) < 2.1)
      cmd.roll = !p.rollCooldown && danger && this.rng.next() < skill.dodge && !relay && dist > 4
    } else if (!p.reload && p.ammo < b.weapon.clip * 0.422) cmd.reload = true
    this.cmd = cmd
    return this.cmd
  }
}

export function trial(
  loadout: Loadout,
  habit: Habit,
  seed: number,
  create = outpost,
  mode: Difficulty = 'regular',
  lastWave = 5,
) {
  const b = new Battle(create(), loadout, seed * 23, mode)
  const pilot = new Pilot(b, habit, seed)
  let resolved = 0
  while (b.elapsed < (b.waves ? lastWave * 60 : 100) && b.state === 'active') {
    if (b.waves?.choices.length) b.waves.choose(b, resupply(b, lastWave))
    const cmd = pilot.update(STEP)
    b.step(cmd)
    cmd.grenade = false
    cmd.roll = false
    cmd.reload = false
    if (
      b.events.some(
        (e) =>
          e.type === 'disabled' ||
          e.type === 'rescued' ||
          e.type === 'relay' ||
          e.type === 'captured' ||
          e.type === 'barricade' ||
          e.type === 'tank',
      )
    )
      resolved++
    b.events.length = 0
  }
  return {
    result: b.state,
    time: b.elapsed,
    hp: b.player.hp,
    kills: b.kills,
    relays: b.waves?.completed ?? resolved,
    accuracy: b.hits / Math.max(1, b.shots),
  }
}

export function resupply(b: Battle, lastWave = 5) {
  const w = b.waves!
  const pick = ['medic', 'rounds', 'drone', 'vest', 'action', 'radio', 'boots', 'magazine', 'frags']
  return w.canLeave && w.completed >= lastWave
    ? 'extract'
    : w.choices.slice().sort((a, c) => pick.indexOf(a) - pick.indexOf(c))[0]
}

if (import.meta.main) {
  const n = Math.max(1, Number(process.argv[2]) || 10)
  const create = operations[Number(process.argv[3] || 0)]
  for (const habit of Object.keys(habits) as Habit[]) {
    for (const gun of Object.keys(weapons) as Loadout[]) {
      const results = Array.from({ length: n }, (_, seed) =>
        trial(gun, habit, seed + 1, create, process.argv[4] as Difficulty, Number(process.argv[5]) || 5),
      )
      const wins = results.filter((r) => r.result === 'won').length
      const stuck = results.filter((r) => r.result === 'active').length
      const average = (key: 'time' | 'hp' | 'kills' | 'relays' | 'accuracy') =>
        Math.round((100 * results.reduce((total, r) => total + r[key], 0)) / n) / 100
      console.log(
        habit,
        gun,
        'wins',
        wins + '/' + n,
        'timeouts',
        stuck,
        'seconds',
        average('time'),
        'hp',
        average('hp'),
        'kills',
        average('kills'),
        create().assignment.kind === 'waves' ? 'waves' : 'objectives',
        average('relays'),
        'accuracy',
        average('accuracy'),
      )
    }
  }
}
