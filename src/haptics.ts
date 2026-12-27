import type { Battle } from './game/battle'
import { distance } from './game/math'
import type { Loadout } from './game/equipment'

type Pulse = [duration: number, strong: number, weak: number]
const recoil: Record<Loadout, Pulse> = {
  carbine: [53, 0.08, 0.28],
  shotgun: [136, 0.61, 0.77],
  smg: [31, 0.025, 0.19],
  marksman: [92, 0.32, 0.66],
}

/** Send at most one pulse per frame. Preserve heavy impacts when a shot
 * fires during the same frame, or during the falloff of a nearby blast. */
export class Haptics {
  private current?: GamepadHapticActuator
  private until = 0
  private weight = 0
  private blocked = false

  stop() {
    if (!this.current) return
    try {
      this.current.reset().catch(() => {})
    } catch {
      /* Disconnected. */
    }
    this.current = undefined
    this.until = 0
  }

  respond(b: Battle, device?: GamepadHapticActuator) {
    if (!device || this.blocked || !device.playEffect) return
    let pulse: Pulse | undefined
    for (const e of b.events) {
      let next: Pulse | undefined
      if (e.type === 'hurt') next = [183, 0.78, 0.44]
      if (e.type === 'roll') next = [89, 0.19, 0.18]
      if (e.type === 'loaded') next = [46, 0, 0.26]
      if (e.type === 'shot') next = recoil[b.loadout]
      if (e.type === 'blast' || e.type === 'frag') {
        const nearby = 1 - distance(b.player, e) / 10
        if (nearby > 0.08) next = [169, 0.69 * nearby, 0.37 * nearby]
      }
      if (next && (!pulse || next[1] > pulse[1])) pulse = next
    }
    if (!pulse) return
    const [duration, strongMagnitude, weakMagnitude] = pulse
    const now = performance.now()
    if (this.until > now && strongMagnitude <= this.weight) return
    this.weight = strongMagnitude
    this.until = now + duration * 0.84
    this.current = device
    try {
      device.playEffect('dual-rumble', { duration, strongMagnitude, weakMagnitude }).catch(() => {
        this.blocked = true
      })
    } catch {
      this.blocked = true
    }
  }
}
