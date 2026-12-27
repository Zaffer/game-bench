import { Train } from './train'
import { line, Practice } from './range'
import { wading } from './river'
import { Patrol } from './patrol'
import { Waves } from './waves'
import { Armor } from './armor'
import { Kit } from './upgrades'
import {
  along,
  angle,
  clamp,
  copy,
  damp,
  deltaAngle,
  distance,
  hitBox,
  hitCircle,
  lerp,
  pushOutside,
  Random,
  TAU,
} from './math'
import type { Point } from './math'
import type { Cover, Level, Role } from './level'
import {
  ROLL_TIME,
  flightTime,
  FRAG_DEFAULT,
  FRAG_RANGE,
  STRIKE_COUNT,
  STRIKE_DELAY,
  STRIKE_GAP,
  STRIKE_START,
  STRIKE_STEP,
} from './equipment'
import type { Loadout, Weapon } from './equipment'
import { difficulty } from './difficulty'
import type { Difficulty } from './difficulty'
import { assign } from './orders'
import type { Orders } from './orders'
import type { Command } from './controls'
import { Navigation } from './navigation'

interface Actor extends Point {
  hp: number
  maxHp: number
  velocity: Point
  yaw: number
  radius: number
  recoil: number
  flash: number
  fireTimer: number
  stride: number
}
export interface Soldier extends Actor {
  ammo: number
  reload: number
  invulnerable: number
  grenades: number
  grenadeTimer: number
  rolling: number
  rollYaw: number
  rollCooldown: number
}
export interface Enemy extends Actor {
  flank?: Point
  role: Role
  impact?: { time: number; yaw: number; force: number }
  awake: boolean
  strafe: number
  turn: number
  burst: number
  warning: number
}
export interface Round extends Point {
  origin: Point
  shooter?: Role
  owner?: Cover | 'ally'
  pierced?: Enemy[]
  velocity: Point
  friendly: boolean
  damage: number
  life: number
  heavy: boolean
}
type Source = Role | 'tank' | 'railgun' | 'mortar' | 'artillery' | 'barrel'
interface Hit {
  time: number
  damage: number
  from: Point
  at: Point
  source: Source
}
export interface Strike extends Point {
  yaw: number
  time: number
  hits: number
}
export interface Drone extends Point {
  yaw: number
  height: number
  cooldown: number
}
export interface Grenade extends Point {
  from: Point
  to: Point
  time: number
  duration: number
}
export type Supply = 'medkit' | 'frag'
export interface Pickup extends Point {
  kind: Supply
  time: number
  yaw: number
}
type EventType =
  | 'shot'
  | 'enemyShot'
  | 'blast'
  | 'frag'
  | 'roll'
  | 'reload'
  | 'loaded'
  | 'spark'
  | 'confirm'
  | 'plate'
  | 'blood'
  | 'kill'
  | 'hurt'
  | 'shatter'
  | 'medkit'
  | 'resupply'
  | 'disabled'
  | 'derail'
  | 'artillery'
  | 'ambush'
  | 'treat'
  | 'rescued'
  | 'covering'
  | 'online'
  | 'barricade'
  | 'captured'
  | 'extract'
  | 'rear'
  | 'relay'
  | 'roadblock'
  | 'won'
  | 'lost'
  | 'throw'
  | 'warning'
  | 'strike'
  | 'ready'
  | 'phase'
  | 'drone'
  | 'wave'
  | 'waveClear'
  | 'cannon'
  | 'mortar'
  | 'tank'
export interface BattleEvent extends Point {
  type: EventType
  yaw: number
  value: number
}

export const STEP = 1 / 120
export const SUPPLY_TIME = 24
const CASE_RADIUS = 0.536
export const EXTRACTION_TIME = 3
export const EXTRACT_RADIUS = 3.3
const infantry = {
  rifle: {
    hp: 58,
    radius: 0.48,
    range: 7.0,
    speed: 2.45,
    damage: 9,
    interval: 1.6,
    speedShot: 10,
    burst: 3,
    spread: 0.078,
  },
  rusher: {
    hp: 40,
    radius: 0.45,
    range: 2.1,
    speed: 4.6,
    damage: 8,
    interval: 1.15,
    speedShot: 11,
    burst: 2,
    spread: 0.14,
  },
  heavy: {
    hp: 204,
    radius: 0.64,
    range: 6.5,
    speed: 1.7,
    damage: 10,
    interval: 2.1,
    speedShot: 10,
    burst: 8,
    spread: 0.12,
  },
  sniper: {
    hp: 64,
    radius: 0.45,
    range: 11,
    speed: 2.2,
    damage: 28,
    interval: 2.3,
    speedShot: 27,
    burst: 1,
    spread: 0,
  },
}

function actor(p: Point, hp: number, radius: number): Actor {
  return {
    ...copy(p),
    hp,
    maxHp: hp,
    velocity: { x: 0, z: 0 },
    yaw: 0,
    radius,
    recoil: 0,
    fireTimer: 0,
    stride: 0,
    flash: 0,
  }
}
function tickActor(a: Actor) {
  a.flash = Math.max(0, a.flash - STEP)
  a.recoil = Math.max(0, a.recoil - STEP)
  a.fireTimer = Math.max(-STEP, a.fireTimer - STEP)
}

export class Battle {
  readonly player: Soldier
  readonly weapon: Weapon
  readonly kit: Kit
  readonly enemies: Enemy[] = []
  readonly rounds: Round[] = []
  readonly grenades: Grenade[] = []
  readonly supplies: Pickup[] = []
  readonly events: BattleEvent[] = []
  readonly relays: Cover[]
  readonly orders: Orders
  readonly nav: Navigation
  trail: Point[] = []
  private waypoint?: Point
  private vehicles: Cover[]
  private repath = 0
  private rng: Random
  state: 'active' | 'won' | 'lost' = 'active'
  elapsed = 0
  private points = 0
  lastHit?: Hit
  private lastRearHit = -1
  private queuedThrow?: { yaw: number; range: number }
  private queuedReload = false
  private engaged = false
  kills = 0
  support = 0
  strike?: Strike
  drone?: Drone
  shots = 0
  hits = 0
  chain = 0
  chainTime = 0
  extraction = 0
  private reinforcements = 0
  exfil = false

  constructor(
    readonly level: Level,
    readonly loadout: Loadout = 'carbine',
    seed = 194,
    readonly mode: Difficulty = 'regular',
  ) {
    this.nav = new Navigation(level)
    this.vehicles = level.cover.filter(
      (c) => c.kind === 'carrier' || c.kind === 'tank' || c.kind === 'engine' || c.kind === 'railgun',
    )
    this.rng = new Random(seed)
    this.kit = new Kit(loadout)
    this.weapon = this.kit.weapon
    this.player = {
      ...actor(level.start, 100, 0.45),
      ammo: this.weapon.clip,
      reload: 0,
      yaw: Math.PI,
      invulnerable: 0,
      grenades: this.kit.capacity,
      grenadeTimer: 0,
      rolling: 0,
      rollYaw: 0,
      rollCooldown: 0,
    }
    this.orders = assign(level, seed, mode)
    if (this.practice) this.player.grenades = 0
    if (this.orders instanceof Armor && this.mode === 'recruit') {
      const t = this.orders.tank
      t.hp = t.maxHp = Math.round(t.maxHp * 0.78)
    }
    this.relays = level.cover.filter((b) => b.kind === 'relay')
    for (const guard of level.guards) {
      this.spawn(guard, mode === 'recruit' ? (guard.recruitRole ?? guard.role) : guard.role)
    }
  }

  get train() {
    return this.orders instanceof Train ? this.orders : undefined
  }
  get practice() {
    return this.orders instanceof Practice ? this.orders : undefined
  }
  get salvos() {
    return this.armor?.salvos ?? this.train?.salvos
  }
  get patrol() {
    return this.orders instanceof Patrol ? this.orders : undefined
  }
  get extractionTime() {
    return this.patrol?.holdTime ?? EXTRACTION_TIME
  }
  get waves() {
    return this.orders instanceof Waves ? this.orders : undefined
  }
  get armor() {
    return this.orders instanceof Armor ? this.orders : this.waves?.armor
  }
  get score() {
    return Math.round(this.points * difficulty[this.mode].score)
  }
  award(points: number) {
    const old = this.score
    this.points += points
    return this.score - old
  }

  get targets() {
    return this.level.cover.filter(
      (b) =>
        b.hp > 0 &&
        (b.kind === 'relay' || b.kind === 'gate' || b.kind === 'tank' || b.kind === 'railgun' || b.kind === 'plate'),
    )
  }

  refreshRoutes() {
    this.nav.invalidate()
    this.repath = 0
  }

  plot(mark?: Point) {
    this.trail = []
    this.waypoint = undefined
    if (!mark) return
    // Planning a route during a tactical pause must not update the
    // enemies' pursuit field or advance the simulation.
    const map = new Navigation(this.level)
    map.update(this.player)
    this.trail = map.trail(this.player, mark)
    this.waypoint = this.trail.at(-1)
  }

  get remaining() {
    return this.relays.filter((b) => b.hp > 0)
  }

  spawn(p: Point, role: Role, awake = false) {
    const { hp, radius } = infantry[role]
    this.enemies.push({
      ...actor(p, Math.round(hp * (this.waves?.resistance ?? 1)), radius),
      role,
      awake,
      yaw: angle(p, this.player),
      fireTimer: this.rng.range(0.55, 1.32),
      turn: this.rng.range(0.5, 2.7),
      strafe: this.rng.pick([1, -1]),
      burst: 0,
      warning: 0,
    })
  }

  event(type: EventType, p: Point, yaw = 0, value = 0) {
    this.events.push({ type, ...copy(p), yaw, value })
  }

  step(cmd: Command) {
    if (this.state !== 'active' || this.waves?.choices.length) return
    this.elapsed += STEP
    this.chainTime = Math.max(0, this.chainTime - STEP)
    if (this.chainTime === 0) this.chain = 0
    for (const b of this.level.cover) b.flash = Math.max(0, b.flash - STEP)
    this.control(cmd)
    if (!this.engaged) {
      this.engaged = !!(cmd.move.x || cmd.move.z || cmd.fire || cmd.grenade || cmd.roll || this.elapsed >= 2.25)
    }
    this.repath -= STEP
    if (this.repath <= 0) {
      this.nav.update(this.player)
      this.spreadSquad()
      if (this.waypoint) {
        if (distance(this.player, this.waypoint) < 1.48) this.plot()
        else this.trail = this.nav.trail(this.player, this.waypoint)
      }
      this.repath = 0.19
    }
    for (const enemy of this.enemies) if (this.engaged && enemy.hp > 0) this.think(enemy)
    if (this.kit.ranks.drone) this.wingman()
    this.patrol?.follow(this, STEP)
    this.projectiles()
    this.airSupport()
    if (!this.exfil && this.player.hp > 0) this.orders.advance(this, STEP)
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].hp <= 0) this.enemies.splice(i, 1)
    }
    if (this.player.hp <= 0) {
      this.state = 'lost'
      this.event('lost', this.player)
      return
    }
    this.collect()
    this.objectives()
  }

  move(a: Point & Pick<Actor, 'radius' | 'stride' | 'velocity'>, vx: number, vz: number, accel: number) {
    const oldX = a.x,
      oldZ = a.z
    if (this.patrol && !(a === this.player && this.player.rolling) && wading(a)) {
      vx *= 0.798
      vz *= 0.798
    }
    a.velocity.x = damp(a.velocity.x, vx, accel, STEP)
    a.velocity.z = damp(a.velocity.z, vz, accel, STEP)
    a.x += a.velocity.x * STEP
    a.z += a.velocity.z * STEP
    this.constrain(a, a.radius)
    a.stride += Math.hypot(a.x - oldX, a.z - oldZ) * 2.9
  }

  private constrain(a: Point, radius: number) {
    const { width, depth, cover } = this.level
    for (const b of cover) if (b.hp > 0) pushOutside(a, radius, b)
    a.x = clamp(a.x, -width / 2 + radius, width / 2 - radius)
    a.z = clamp(a.z, -depth / 2 + radius, depth / 2 - radius)
    if (this.practice) a.z = Math.max(a.z, line + radius)
  }

  private control(cmd: Command) {
    const p = this.player
    tickActor(p)
    if (
      this.mode === 'recruit' &&
      p.hp < 60 &&
      this.elapsed - (this.lastHit?.time ?? -10) > 6 &&
      Math.floor(this.elapsed * 6) > Math.floor((this.elapsed - STEP) * 6)
    )
      p.hp++
    p.invulnerable = Math.max(0, p.invulnerable - STEP)
    p.grenadeTimer = Math.max(0, p.grenadeTimer - STEP)
    p.rollCooldown = Math.max(0, p.rollCooldown - STEP)
    const { x, z } = cmd.move
    const len = Math.max(1, Math.hypot(x, z))
    if (cmd.target && distance(p, cmd.target) > 0.12) p.yaw = angle(p, cmd.target)
    else if (cmd.aim.x || cmd.aim.z) p.yaw = Math.atan2(cmd.aim.x, cmd.aim.z)
    else if (!cmd.fire && (x || z)) p.yaw = Math.atan2(x, z)
    if (cmd.strike && this.support >= this.kit.requiredKills && !this.strike) {
      this.support = 0
      this.strike = { ...copy(p), yaw: cmd.atPress?.strikeYaw ?? p.yaw, time: 0, hits: 0 }
      this.event('strike', p, this.strike.yaw)
    }
    if (cmd.roll && !p.rollCooldown) {
      p.rollYaw = cmd.atPress?.rollYaw ?? (x || z ? Math.atan2(x, z) : p.yaw)
      p.rollCooldown = this.kit.cooldown
      p.invulnerable = ROLL_TIME + 0.12
      p.rolling = ROLL_TIME
      this.event('roll', p, p.rollYaw)
    }
    if (p.reload > 0) {
      p.reload = Math.max(0, p.reload - STEP)
      if (p.reload === 0) {
        p.ammo = this.weapon.clip
        this.event('loaded', p)
      }
    }
    // An action tapped mid-roll takes effect on landing, even if the
    // right stick has been released or turned since the button press.
    if (cmd.grenade && p.grenades && p.grenadeTimer <= p.rolling) {
      this.queuedThrow = cmd.atPress?.grenade ?? {
        yaw: p.yaw,
        range: cmd.target ? distance(p, cmd.target) : FRAG_DEFAULT,
      }
    }
    if (cmd.reload && !p.reload && p.ammo < this.weapon.clip) this.queuedReload = true
    if (p.rolling > 0) {
      const speed = lerp(8, 17, p.rolling / ROLL_TIME)
      this.move(p, Math.sin(p.rollYaw) * speed, Math.cos(p.rollYaw) * speed, 120)
      p.rolling = Math.max(0, p.rolling - STEP)
      if (p.rolling === 0) p.velocity = { x: 0, z: 0 }
      return
    }
    const speed = this.kit.speed * (cmd.fire && !p.reload && this.loadout !== 'smg' ? 5.45 : 6.15)
    this.move(p, (x / len) * speed, (z / len) * speed, 25)
    if (this.queuedThrow) {
      const range = clamp(this.queuedThrow.range, 1, FRAG_RANGE)
      const yaw = this.queuedThrow.yaw
      this.queuedThrow = undefined
      const to = along(p, yaw, range)
      this.grenades.push({ ...copy(p), from: copy(p), to, time: 0, duration: flightTime(range) })
      p.grenades--
      p.grenadeTimer = 0.62
      this.event('throw', p, yaw)
    }
    const w = this.weapon
    if (cmd.fire && !this.practice?.finished && p.fireTimer <= 0 && p.ammo && !p.reload) {
      const yaw = cmd.atPress?.shotYaw ?? p.yaw
      for (let i = 0; i < w.pellets; i++) {
        const spread =
          w.pellets === 1
            ? this.rng.range(-w.spread, w.spread)
            : (((i + this.rng.next()) / w.pellets) * 2 - 1) * w.spread
        this.shoot(p, yaw + spread, w.speed, w.damage, true)
        this.shots++
      }
      p.ammo--
      p.fireTimer += w.interval
      p.recoil = 0.09
      this.event('shot', p, yaw)
    }
    if ((!p.ammo || cmd.reload || this.queuedReload) && p.ammo < w.clip && !p.reload) {
      p.reload = w.reload
      this.event('reload', p)
    }
    this.queuedReload = false
  }

  clear(from: Point, to: Point, pad = 0.05, except?: Cover) {
    return !this.level.cover.some(
      (b) => b !== except && b.hp > 0 && hitBox(from, to.x - from.x, to.z - from.z, b, pad) <= 1,
    )
  }

  // A shared navigation field can send an entire squad through the same
  // corner. When several riflemen are blocked, let each one claim a
  // different open firing position it can reach without crossing cover.
  private spreadSquad() {
    const p = this.player
    const { width, depth } = this.level
    for (const e of this.enemies) {
      const range = distance(e, p)
      if (
        !e.awake ||
        e.role === 'rusher' ||
        range > 14 ||
        this.clear(e, p) ||
        !this.enemies.some((o) => o !== e && o.awake && distance(o, e) < 3.72)
      ) {
        e.flank = undefined
        continue
      }
      if (e.flank && distance(e, e.flank) > 1 && this.clear(e.flank, p) && this.clear(e, e.flank, e.radius - 0.01))
        continue
      e.flank = undefined
      let best = 9.4
      for (let i = 0; i < 18; i++) {
        const pos = along(p, (i * TAU) / 18, infantry[e.role].range)
        if (Math.abs(pos.x) > width * 0.5 - 0.7 || Math.abs(pos.z) > depth * 0.5 - 0.7) continue
        let cost = distance(pos, e)
        if (cost > best || !this.clear(pos, p) || !this.clear(e, pos, e.radius - 0.01)) continue
        for (const o of this.enemies) {
          if (o === e || !o.awake) continue
          cost += Math.max(0, 3.72 - distance(o.flank ?? o, pos)) * 1.49
        }
        if (cost < best) {
          e.flank = pos
          best = cost
        }
      }
    }
  }

  private think(e: Enemy) {
    const p = this.player
    const dist = distance(e, p)
    if (!e.awake) {
      if (dist > 10.5 && (dist > 14 || !p.recoil)) return
      e.awake = true
    }
    tickActor(e)
    const info = infantry[e.role]
    const target = angle(e, p)
    const visible = dist < 14 && this.clear(e, p)
    const sniper = e.role === 'sniper'
    const locking = sniper && e.warning > 0
    if (!locking || e.warning > 0.36) {
      e.yaw += deltaAngle(e.yaw, target) * (1 - Math.exp(-STEP * 9))
    }
    e.turn -= STEP
    if (e.turn <= 0) {
      e.turn = this.rng.range(0.7, 2.2)
      e.strafe *= -1
    }
    let forward = visible ? clamp((dist - info.range) * 0.75, -0.6, 1) : 1
    let side = e.strafe * (visible && !sniper ? 0.48 : 0)
    if (locking || e.burst) forward = side = 0
    const steer =
      visible && (dist < info.range + 1 || this.clear(e, p, e.radius))
        ? target
        : angle(e, e.flank ?? this.nav.steer(e, e.radius, p))
    let vx = Math.sin(steer) * forward + Math.cos(steer) * side
    let vz = Math.cos(steer) * forward - Math.sin(steer) * side
    for (const other of this.enemies) {
      if (other === e || other.hp <= 0) continue
      const d = distance(e, other)
      if (d > 0 && d < 1.65) {
        const push = (1.65 - d + Math.max(0, 1.38 - d) * 1.72) / d
        vx += (e.x - other.x) * push
        vz += (e.z - other.z) * push
      }
    }
    const speed = (info.speed * (this.waves?.speed ?? 1)) / Math.max(1, Math.hypot(vx, vz))
    this.move(e, vx * speed, vz * speed, 9)
    // Actors yield to the player. Never pin the operator to a wall.
    const gap = distance(p, e)
    if (gap < p.radius + e.radius && !p.rolling) {
      const away = gap > 0.001 ? angle(p, e) : e.yaw + Math.PI
      e.x = p.x + Math.sin(away) * (p.radius + e.radius)
      e.z = p.z + Math.cos(away) * (p.radius + e.radius)
      this.constrain(e, e.radius)
    }
    if (e.fireTimer > 0) return
    if (locking) {
      e.warning = Math.max(0, e.warning - STEP)
      if (e.warning) return
    } else {
      if (!visible || dist > info.range + 3.3) {
        e.burst = 0
        return
      }
      if (sniper) {
        this.event('warning', e)
        e.warning = 1.2
        return
      }
    }
    if (!e.burst) e.burst = info.burst
    const yaw = e.yaw + this.rng.range(-info.spread, info.spread)
    this.shoot(
      e,
      yaw,
      info.speedShot * difficulty[this.mode].projectile * (this.waves?.velocity ?? 1),
      info.damage,
      false,
    )
    this.event('enemyShot', e, yaw, info.damage)
    e.recoil = 0.1
    e.burst--
    e.fireTimer = e.burst ? 0.135 : info.interval * difficulty[this.mode].reload * this.rng.range(0.85, 1.2)
  }

  shoot(
    p: Point & { role?: Role },
    yaw: number,
    speed: number,
    damage: number,
    friendly: boolean,
    owner?: Round['owner'],
  ) {
    this.rounds.push({
      ...copy(p),
      origin: copy(p),
      shooter: p.role,
      owner,
      velocity: { x: Math.sin(yaw) * speed, z: Math.cos(yaw) * speed },
      pierced: friendly && !owner && this.loadout === 'marksman' ? [] : undefined,
      damage,
      friendly,
      life: friendly ? 0.75 : 1.65,
      heavy: damage >= 28,
    })
  }

  private projectiles() {
    for (let i = this.rounds.length - 1; i >= 0; i--) {
      const r = this.rounds[i]
      const dx = r.velocity.x * STEP,
        dz = r.velocity.z * STEP
      let time = Infinity
      let target: Enemy | Cover | Soldier | undefined
      for (const b of this.level.cover) {
        if (b.hp <= 0 || r.owner === b) continue
        const t = hitBox(r, dx, dz, b, 0.035)
        if (t < time) {
          time = t
          target = b
        }
      }
      if (r.friendly) {
        for (const e of this.enemies) {
          if (e.hp <= 0 || r.pierced?.includes(e)) continue
          const t = hitCircle(r, dx, dz, e, e.radius + 0.13)
          if (t < time) {
            time = t
            target = e
          }
        }
      } else if (!this.player.rolling) {
        const t = hitCircle(r, dx, dz, this.player, 0.43)
        if (t < time) {
          time = t
          target = this.player
        }
      }
      r.x += dx * Math.min(1, time)
      r.z += dz * Math.min(1, time)
      r.life -= STEP
      if (this.practice && !target && (r.z <= -7.481 || r.z >= 8 || Math.abs(r.x) >= 10)) {
        // Stop misses at the timber backstop and the side barriers.
        this.event('spark', r, Math.atan2(dx, dz))
        r.life = 0
      }
      if (target) {
        const yaw = Math.atan2(dx, dz)
        // The reticle confirms direct hits by the operator only. A piercing
        // round can confirm multiple contacts but counts once for accuracy.
        const direct = r.friendly && !r.owner && Number.isFinite(target.hp)
        const rear = 'kind' in target && target.kind === 'tank' && dz > 0 && r.z <= target.z - target.d / 2
        const damage = rear ? r.damage * 2 : r.damage
        if (direct) {
          this.event('confirm', r, yaw, Number(damage >= target.hp))
          if (!r.pierced?.length) this.hits++
        }
        if ('kind' in target) {
          this.event('spark', r, yaw, direct && target.kind !== 'crate' ? damage : 0)
          if (r.friendly && rear) {
            // Only direct fire into the engine deck. Rate-limit the callout,
            // but apply damage from every pellet in a shotgun volley.
            if (this.elapsed - this.lastRearHit > 0.68) {
              this.event('rear', target, yaw)
              this.lastRearHit = this.elapsed
            }
            this.damageCover(target, damage, true)
          } else if (
            r.friendly ||
            (target.kind !== 'relay' && target.kind !== 'gate' && target.kind !== 'tank' && target.kind !== 'railgun')
          ) {
            this.damageCover(target, r.damage, r.friendly)
          }
        } else if ('role' in target) {
          this.damageEnemy(target, r.damage, yaw)
          if (!r.owner && this.loadout === 'shotgun' && target.hp > 0) {
            const force = target.role === 'heavy' ? 0.91 : 2.73
            target.velocity.x += Math.sin(yaw) * force
            target.velocity.z += Math.cos(yaw) * force
          }
          if (r.pierced && r.pierced.length < 2 && r.life > 0) {
            r.pierced.push(target)
            r.damage *= 0.83
            continue
          }
        } else {
          const source =
            r.owner && r.owner !== 'ally' ? (r.owner.kind === 'tank' ? 'tank' : 'railgun') : (r.shooter ?? 'rifle')
          this.hurt(r.damage, yaw, r.origin, source)
        }
      }
      if (target || r.life <= 0) this.rounds.splice(i, 1)
    }
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i]
      g.time += STEP
      g.x = lerp(g.from.x, g.to.x, g.time / g.duration)
      g.z = lerp(g.from.z, g.to.z, g.time / g.duration)
      if (g.time >= g.duration) {
        this.explode(g.to, this.kit.radius, this.kit.power, true)
        this.grenades.splice(i, 1)
      }
    }
  }

  private wingman() {
    const p = this.player
    const bob = Math.sin(this.elapsed * 2.91)
    const d = (this.drone ??= { ...copy(p), yaw: p.yaw, height: 2.7, cooldown: 0.2 })
    d.x = damp(d.x, p.x - 1.46 + 0.23 * bob, 6, STEP)
    d.z = damp(d.z, p.z + 0.75, 6, STEP)
    d.height = 2.821 + 0.117 * bob
    d.cooldown -= STEP
    if (d.cooldown > 0) return
    let target: Enemy | undefined
    let nearest = 9.88
    for (const e of this.enemies) {
      if (e.hp <= 0) continue
      const dist = distance(d, e)
      if (dist >= nearest || !this.clear(d, e)) continue
      nearest = dist
      target = e
    }
    if (!target) {
      d.cooldown = 0.09
      d.yaw = p.yaw
      return
    }
    d.yaw = angle(d, target)
    d.cooldown = 0.52 / (1 + (this.kit.ranks.drone - 1) * 0.57)
    this.event('drone', d, d.yaw, nearest)
    this.damageEnemy(target, 22, d.yaw)
  }

  private airSupport() {
    const s = this.strike
    if (!s) return
    s.time += STEP
    while (s.hits < STRIKE_COUNT && s.time >= STRIKE_DELAY + s.hits * STRIKE_STEP) {
      const at = along(s, s.yaw, STRIKE_START + s.hits * STRIKE_GAP)
      this.explode(at, 3.74, 254, true)
      s.hits++
    }
    if (s.time > STRIKE_DELAY + STRIKE_COUNT * STRIKE_STEP + 0.74) this.strike = undefined
  }

  private explode(p: Point, radius: number, power: number, friendly: boolean) {
    this.event(friendly ? 'frag' : 'blast', p, 0, radius)
    const damage = (a: Point) => Math.round(power * clamp(1.35 - (distance(p, a) / radius) * 1.35, 0, 1))
    for (const e of this.enemies) {
      if (e.hp > 0 && damage(e)) this.damageEnemy(e, damage(e), angle(p, e))
    }
    for (const b of this.level.cover) {
      if (b.hp <= 0 || b.hp === Infinity || !damage(b)) continue
      this.damageCover(b, damage(b), friendly)
    }
    if (!friendly && damage(this.player))
      this.hurt(Math.ceil(damage(this.player) * 0.16), angle(p, this.player), p, 'barrel')
  }

  private damageCover(b: Cover, damage: number, friendly: boolean) {
    if (b.hp === Infinity || b.hp <= 0) return
    b.hp -= damage
    b.flash = 0.09
    if (b.hp > 0) return
    if (b.kind === 'plate' && this.practice) {
      this.practice.down++
      this.event('plate', b)
      return
    }
    this.refreshRoutes()
    if (b.kind === 'barrel') this.explode(b, 4, 180, false)
    else if (b.kind === 'railgun' && this.train) {
      this.train.disable(this, b)
      this.explode(b, 4.74, 243, true)
    } else if (b.kind === 'tank') {
      this.event('tank', b, 0, this.award(5000))
      this.explode(b, 5.9, 425, true)
      this.drop(b, 'medkit')
      this.drop({ x: b.x + 1.7, z: b.z }, 'frag')
    } else if (b.kind === 'gate') {
      this.event('barricade', b, 0, this.award(750))
      this.explode(b, 3.3, 139, true)
      this.drop({ x: b.x + 3.15, z: b.z }, 'medkit')
      this.drop({ x: b.x - 3.15, z: b.z }, 'frag')
    } else if (b.kind === 'relay') {
      this.event('relay', b, 0, this.award(1000))
      this.explode(b, 3.5, 140, true)
      this.drop(b, 'medkit')
    } else {
      this.event('shatter', b)
      if (friendly) this.drop(b, this.rng.pick(['medkit', 'frag']))
    }
  }

  private damageEnemy(e: Enemy, damage: number, yaw: number) {
    e.hp -= damage
    e.awake = true
    e.flash = 0.09
    e.impact = {
      time: this.elapsed,
      yaw,
      force: clamp(damage * 0.008 + 0.53, 0.53, 1.41) / (e.role === 'heavy' ? 1.4 : 1),
    }
    this.event('blood', e, yaw, damage)
    if (e.hp > 0) return
    this.kills++
    if (this.player.hp > 0 && this.kit.ranks.medic && this.kills % 3 === 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2 * this.kit.ranks.medic)
    }
    if (!this.strike && this.support < this.kit.requiredKills) {
      this.support++
      if (this.support === this.kit.requiredKills) this.event('ready', this.player)
    }
    this.chain = Math.min(5, this.chain + 1)
    this.chainTime = 3.4
    const value = (e.role === 'heavy' ? 250 : e.role === 'sniper' ? 150 : 100) * this.chain
    this.event('kill', e, yaw, this.award(value))
    const supplyInterval = this.waves ? 6 : 4
    if (this.kills % supplyInterval === 0) this.drop(e, this.kills % (supplyInterval * 2) === 0 ? 'frag' : 'medkit')
  }

  hurt(damage: number, yaw: number, origin: Point = this.player, source: Source = 'rifle') {
    const p = this.player
    if (p.hp <= 0 || p.invulnerable) return
    damage = Math.round(damage * difficulty[this.mode].damage * (this.waves?.power ?? 1))
    this.lastHit = { time: this.elapsed, damage: Math.min(p.hp, damage), source, from: copy(origin), at: copy(p) }
    p.hp = Math.max(0, p.hp - damage)
    p.flash = 0.15
    p.invulnerable = 0.32
    this.event('hurt', p, yaw, damage)
  }

  drop(p: Point, kind: Supply) {
    const item = { ...copy(p), kind, time: SUPPLY_TIME, yaw: Math.sin(p.x * 2 + p.z * 4) * 0.419 }
    this.constrain(item, CASE_RADIUS)
    this.supplies.push(item)
  }

  private collect() {
    const p = this.player
    for (let i = this.supplies.length - 1; i >= 0; i--) {
      const s = this.supplies[i]
      s.time -= STEP
      // Moving armor can otherwise park on a case and block collection.
      for (const v of this.vehicles) if (v.hp > 0) pushOutside(s, CASE_RADIUS, v)
      if (distance(s, p) < 1.45) {
        if (s.kind === 'medkit' && p.hp < p.maxHp) {
          const amount = Math.min(35, p.maxHp - p.hp)
          p.hp += amount
          this.event('medkit', p, 0, amount)
          s.time = 0
        }
        if (s.kind === 'frag' && p.grenades < this.kit.capacity) {
          p.grenades++
          this.event('resupply', p)
          s.time = 0
        }
      }
      if (s.time <= 0) this.supplies.splice(i, 1)
    }
  }

  reinforce(roles: Role[]) {
    for (const role of roles) this.tryReinforce(role)
  }

  tryReinforce(role: Role) {
    const { width, depth } = this.level
    if (this.enemies.length >= 18) return false
    for (let attempt = 0; attempt < 14; attempt++) {
      const pos = along(this.player, this.rng.range(0, TAU), this.rng.range(12, 15))
      pos.x = clamp(pos.x, -width / 2 + 1, width / 2 - 1)
      pos.z = clamp(pos.z, -depth / 2 + 1, depth / 2 - 1)
      if (distance(pos, this.player) < 10.2 || !this.clear(pos, pos, 0.73)) continue
      if (this.enemies.some((e) => distance(pos, e) < 1.37)) continue
      this.spawn(pos, role, true)
      return true
    }
    return false
  }

  private objectives() {
    if (this.practice) {
      if (this.practice.cleared) this.state = 'won'
      return
    }
    if (!this.exfil) {
      if (!this.orders.cleared) return
      this.exfil = true
      this.event('extract', this.level.extract)
    }
    this.reinforcements -= STEP
    if (
      this.reinforcements <= 0 &&
      this.enemies.length < 12 &&
      !(this.patrol && distance(this.player, this.level.extract) < 8)
    ) {
      this.reinforcements = 4.25
      this.reinforce(['rifle', 'rusher', 'rifle'])
    }
    const inside = distance(this.level.extract, this.player) < EXTRACT_RADIUS
    this.extraction = clamp(this.extraction + STEP * (inside ? 1 : -0.35), 0, this.extractionTime)
    if (this.extraction >= this.extractionTime) {
      this.award(2000)
      this.state = 'won'
      this.event('won', this.player)
    }
  }
}
