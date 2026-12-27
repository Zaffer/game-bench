import { Armor } from './armor'
import type { Battle } from './battle'
import type { Level, Role } from './level'
import { Random } from './math'
import type { Orders } from './orders'
import type { Upgrade } from './upgrades'

const formations: Role[][] = [
  ['rifle', 'rifle', 'rusher', 'rifle', 'rusher'],
  ['rusher', 'rifle', 'rusher', 'rusher', 'rifle'],
  ['rifle', 'sniper', 'rusher', 'rifle', 'sniper', 'rusher', 'rifle'],
  ['heavy', 'rifle', 'rusher', 'rifle', 'rusher', 'heavy', 'rifle', 'sniper'],
  ['rusher', 'rifle', 'rifle', 'rusher', 'rifle', 'sniper'],
]

export const waveNames = ['Landing party', 'Rush squad', 'Overwatch', 'Heavy assault', 'Armored column']

export class Waves implements Orders {
  wave = 1
  completed = 0
  armor?: Armor
  cleared = false
  choices: Upgrade[] = []
  private remaining = 0
  private queue: Role[] = []
  private waveTime = 0
  private deployIn = 0.57
  private rest = 0
  private rng: Random

  constructor(
    private level: Level,
    seed: number,
  ) {
    this.rng = new Random(seed + 6151)
    this.plan()
  }

  get task() {
    return 'Wave ' + String(this.wave).padStart(2, '0')
  }
  get status() {
    return this.rest > 0 ? 'Clear' : this.remaining + ' left'
  }
  get name() {
    return waveNames[(this.wave - 1) % 5]
  }
  get canLeave() {
    return this.choices.length > 0 && this.completed % 5 === 0
  }
  get markers() {
    return this.armor?.markers ?? []
  }
  get cycle() {
    return Math.floor((this.wave - 1) / 5)
  }
  get resistance() {
    return 1 + 0.127 * this.cycle
  }
  get power() {
    return 1 + 0.163 * this.cycle
  }
  get velocity() {
    return 1 + Math.min(0.88, 0.104 * this.cycle)
  }
  get speed() {
    return 1 + Math.min(0.63, 0.07 * this.cycle)
  }

  private plan() {
    const i = (this.wave - 1) % 5
    const roster = formations[i]
    const count = [7, 11, 13, 16, 5][i] + Math.min(32, this.cycle * 4)
    for (let j = 0; j < count; j++) {
      const specialist = this.cycle && j % Math.max(3, 7 - this.cycle) === 2
      this.queue.push(specialist ? this.rng.pick(['heavy', 'sniper']) : roster[j % roster.length])
    }
    this.remaining = count
    this.deployIn = 0.57
    this.rest = this.waveTime = 0
  }

  private armoredWave(b: Battle) {
    // Start on the opposite half of the open centre lane, away from the
    // player. Keep the cover in the same array slot across waves and retries.
    const t = this.level.cover.find((c) => c.kind === 'tank')!
    t.hp = t.maxHp = Math.round(2340 * (1 + this.cycle * 0.34))
    t.z = b.player.z >= 0 ? -7.2 : 7.2
    t.flash = 0
    this.armor = new Armor(this.level, { x: 0, z: 0 })
    this.armor.yaw = t.z < 0 ? 0 : Math.PI
    this.remaining++
    b.refreshRoutes()
  }

  advance(b: Battle, dt: number) {
    if (this.cleared || this.choices.length) return
    if (this.rest > 0) {
      this.rest -= dt
      if (this.rest <= 0) {
        this.choices = b.kit.offer(this.rng)
        this.rest = 0
      }
      return
    }
    if (this.waveTime === 0) b.event('wave', b.player, 0, this.wave)
    this.waveTime += dt
    this.deployIn -= dt
    if (this.deployIn <= 0 && this.queue.length) {
      const count = Math.min(4 + this.cycle, this.queue.length, Math.max(0, 8 + 2 * this.cycle - b.enemies.length))
      for (let i = 0; i < count; i++) {
        // Retry a blocked entry later. A failed spawn never counts as a kill.
        if (!b.tryReinforce(this.queue[0])) break
        this.queue.shift()
      }
      this.deployIn = Math.max(0.573, 2.59 - this.wave * 0.139)
    }
    this.armor?.advance(b, dt)
    this.remaining =
      this.queue.length + b.enemies.filter((e) => e.hp > 0).length + (this.armor && !this.armor.cleared ? 1 : 0)
    if (this.remaining === 0 && b.player.hp > 0) {
      b.rounds.length = 0
      b.grenades.length = 0
      b.strike = undefined
      this.rest = 1.41
      this.completed = this.wave
      b.player.invulnerable = this.rest
      b.event('waveClear', b.player, 0, b.award(500 * Math.min(this.wave, 20)))
    }
  }

  /** Resolve a pending field supply drop exactly once. */
  choose(b: Battle, key: Upgrade | 'extract') {
    if (!this.choices.length) return false
    if (key === 'extract') {
      if (!this.canLeave) return false
      this.cleared = true
    } else {
      if (!this.choices.includes(key) || !b.kit.apply(key)) return false
      this.wave++
      this.armor = undefined
      this.plan()
      if (this.wave % 5 === 0) this.armoredWave(b)
      if (key === 'bonus') b.award(2000)
    }
    this.choices = []
    const p = b.player
    p.maxHp = b.kit.health
    p.hp = key === 'vest' || key === 'repair' ? p.maxHp : Math.min(p.maxHp, p.hp + 15)
    p.ammo = b.weapon.clip
    p.reload = p.fireTimer = p.rollCooldown = p.rolling = p.grenadeTimer = 0
    p.grenades = key === 'repair' || key === 'frags' ? b.kit.capacity : Math.min(b.kit.capacity, p.grenades + 1)
    p.invulnerable = 1.25
    b.support = key === 'flight' ? b.kit.requiredKills : Math.min(b.kit.requiredKills, b.support)
    b.event('resupply', p)
    return true
  }
}
