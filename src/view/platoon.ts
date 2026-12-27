import type { Scene } from 'three/webgpu'
import type { Battle, Enemy } from '../game/battle'
import type { Role } from '../game/level'
import { infantry } from './troops'

type Unit = ReturnType<typeof infantry>

/** Keep a bounded set of inactive rigs for busy reinforcement waves. Hidden
 * roots retain their pipelines, uniforms and shadow bindings between fights. */
export class Platoon {
  readonly active = new Map<Enemy, Unit>()
  private reserve: Record<Role, Unit[]> = { rifle: [], rusher: [], heavy: [], sniper: [] }
  constructor(private scene: Scene) {}

  private deploy(e: Enemy) {
    let unit = this.reserve[e.role].pop()
    if (unit) unit.reset()
    else {
      unit = infantry(e.role)
      this.scene.add(unit.root)
    }
    this.active.set(e, unit)
    return unit
  }

  private release(e: Enemy, unit: Unit) {
    this.active.delete(e)
    const reserve = this.reserve[e.role]
    const limit = e.role === 'rifle' ? 12 : 6
    if (reserve.length < limit) {
      reserve.push(unit)
      unit.root.visible = false
    } else unit.retire()
  }

  clear() {
    for (const [e, unit] of this.active) this.release(e, unit)
  }

  sync(b: Battle) {
    for (const [e, unit] of this.active) {
      if (e.hp <= 0 && !unit.fall(e, b.elapsed, b.level)) this.release(e, unit)
    }
    for (const e of b.enemies) {
      const unit = this.active.get(e) ?? this.deploy(e)
      unit.sync(e, b.elapsed)
    }
  }
}
