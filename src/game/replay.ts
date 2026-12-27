import { Battle, STEP } from './battle'
import type { Command } from './controls'
import type { Upgrade } from './upgrades'
import { clamp } from './math'
import { Navigation } from './navigation'

const interval = Math.round(1 / STEP)
const duration = 8 * interval
type Choice = Upgrade | 'extract'
interface Entry {
  command: Command
  choice?: Choice
  hurt: boolean
  kills: number
}
interface Block {
  initial: Battle
  actions: Entry[]
}

// A checkpoint is purely simulation state. Preserve class methods and
// object identity: the tank in the orders, the collision list and the
// level must still be the *same* tank. Navigation owns its typed buffers.
function checkpoint(battle: Battle) {
  const seen = new Map<object, object>()
  const duplicate = <T>(v: T): T => {
    if (!v || typeof v !== 'object') return v
    if (seen.has(v)) return seen.get(v) as T
    if (v instanceof Navigation) return v.fork(duplicate(battle.level)) as T
    const result = Array.isArray(v) ? [] : Object.create(Object.getPrototypeOf(v))
    seen.set(v, result)
    for (const key of Object.keys(v) as (keyof T)[]) result[key] = duplicate(v[key])
    return result
  }
  const snapshot = duplicate(battle)
  snapshot.events.length = 0
  return snapshot
}

/** A bounded history of fixed-step commands with one checkpoint per second.
 * Never records frames, wall time, user identifiers or raw device events. */
export class ReplayTape {
  private blocks: Block[] = []
  private choice?: Choice
  private extraction?: number

  select(choice: Choice) {
    this.choice = choice
  }

  step(b: Battle, command: Command) {
    if (b.practice || b.state !== 'active' || b.waves?.choices.length) {
      b.step(command)
      return
    }
    let block = this.blocks.at(-1)
    if (!block || block.actions.length === interval) {
      if (this.blocks.length > duration / interval) this.blocks.shift()
      block = { initial: checkpoint(b), actions: [] }
      this.blocks.push(block)
    }
    const hp = b.player.hp,
      kills = b.kills
    const input = { ...command }
    b.step(command)
    if (b.exfil) this.extraction ??= b.elapsed
    block.actions.push({ command: input, choice: this.choice, hurt: b.player.hp < hp, kills: b.kills - kills })
    this.choice = undefined
  }

  get length() {
    return this.blocks.reduce((n, block) => n + block.actions.length, 0)
  }

  view() {
    return new Playback(this.blocks, this.extraction)
  }
}

/** Play or seek on a disposable copy. Scrubbing never advances the live
 * session and never touches the profile, awards or permanent records. */
export class Playback {
  readonly frames: number
  readonly marks: { at: number; hurt: boolean }[] = []
  private offset: number
  tick = 0
  battle!: Battle
  command?: Command

  constructor(
    private blocks: Block[],
    private extraction?: number,
  ) {
    const total = blocks.reduce((n, block) => n + block.actions.length, 0)
    this.frames = Math.min(duration, total)
    this.offset = total - this.frames
    for (let i = 0; i < this.frames; i++) {
      const a = this.action(i)
      if (a.hurt || a.kills) this.marks.push({ at: i + 1, hurt: a.hurt })
    }
    this.seek(0)
  }

  private action(tick: number) {
    const index = tick + this.offset
    return this.blocks[Math.floor(index / interval)].actions[index % interval]
  }

  get ended() {
    return this.tick === this.frames
  }
  get airTime() {
    return Math.max(0, this.battle.elapsed - (this.extraction ?? Infinity))
  }

  seek(tick: number) {
    const end = clamp(Math.round(tick), 0, this.frames)
    const block = Math.floor(Math.min(this.frames - 1, end) + this.offset)
    const index = Math.floor(block / interval)
    this.battle = checkpoint(this.blocks[index].initial)
    this.tick = index * interval - this.offset
    this.command = this.tick > 0 ? this.action(this.tick - 1).command : undefined
    while (this.tick < end) this.next()
    this.battle.events.length = 0
  }

  next() {
    if (this.ended) return
    const a = this.action(this.tick++)
    const b = this.battle
    if (a.choice && b.waves?.choices.length) b.waves.choose(b, a.choice)
    this.command = a.command
    b.step(a.command)
  }
}
