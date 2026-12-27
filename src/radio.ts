import type { Battle } from './game/battle'

export interface Call {
  bank: 'radio' | 'orders'
  start: number
  duration: number
  caption: string
}

function line(start: number, end: number, caption: string): Call {
  return { bank: 'radio', start, duration: end - start, caption }
}

function order(start: number, end: number, caption: string): Call {
  return { bank: 'orders', start, duration: end - start, caption }
}

// Short silent leads and tails keep each transmission independent.
export const calls = {
  raid: line(0.27, 2.46, 'Dust One, destroy both relays.'),
  capture: line(3.23, 5.61, 'Hold those uplinks until we’re in.'),
  escort: line(6.31, 8.96, 'Stay with the truck. Clear the road.'),
  armor: line(9.51, 12.08, 'Find that tank and take it out.'),
  waves: line(12.75, 15.08, 'They’re boarding! Hold the deck!'),
  one: line(15.79, 17.96, 'One down. One to go.'),
  secure: line(18.62, 20.48, 'First uplink secured.'),
  gate: line(21.15, 22.72, 'Roadblock ahead!'),
  sniper: line(23.32, 24.48, 'Sniper!'),
  ready: line(25.18, 26.67, 'Airstrike ready.'),
  pad: line(27.28, 30.16, 'Bird’s inbound. Get to the pad!'),
  mortar: line(30.77, 32.05, 'Mortars! Move!'),
  troops: line(32.8, 34.77, 'Reinforcements inbound!'),
  hurt: line(35.55, 37.91, 'You’re hit. Find cover!'),
  lost: line(38.63, 40.42, 'We’ve lost contact.'),
  won: line(41.15, 43.85, 'You’re clear. Let’s go home.'),
  tank: line(44.57, 46.45, 'Heavy armor moving in!'),
  wave: line(47.19, 49.38, 'Another wave incoming.'),
  rescue: order(0.04, 2.79, 'Dust One, get that patrol back on its feet.'),
  found: order(2.88, 4.97, 'Good work. Find the other man.'),
  defend: order(5.06, 7.56, 'Here they come! Defend that pad!'),
  train: order(7.65, 10.72, 'Dust One, knock out the guns on that train.'),
  twoGuns: order(10.81, 12.92, 'One gun down. Two to go.'),
  lastGun: order(13.01, 14.62, 'One gun left!'),
  artillery: order(14.71, 16.44, 'Artillery! Move!'),
  clear: order(16.53, 18.49, 'That’s it! Get to the chopper!'),
}

type Message = keyof typeof calls

/** Campaign orders override warnings. Never queue a late warning for a threat
 * the player may already have dealt with. Use game time so pausing is safe. */
export class Radio {
  private intro = true
  private busyUntil = 0
  private recent = new Map<Message, number>()
  private current?: Call

  update(b: Battle): Call | undefined {
    if (b.level.assignment.kind === 'practice') return
    const now = b.elapsed
    const play = (id: Message) => {
      const clip = calls[id]
      this.recent.set(id, now)
      this.busyUntil = now + clip.duration
      this.current = clip
      this.intro = false
      return clip
    }
    const has = (type: Battle['events'][number]['type']) => b.events.some((e) => e.type === type)
    if (has('lost')) return play('lost')
    if (has('won')) return play('won')
    if (has('extract')) return play(b.train ? 'clear' : 'pad')
    if (has('disabled') && b.train?.remaining) return play(b.train.remaining === 2 ? 'twoGuns' : 'lastGun')
    if (has('rescued')) return play('found')
    if (has('ambush')) return play('defend')
    if (has('relay') && b.remaining.length === 1) return play('one')
    if (has('captured') && !b.exfil) return play('secure')
    if (has('wave') && b.waves && b.waves.wave > 1) {
      if (b.armor) return play('tank')
      if (b.waves.wave % 2 === 0) return play('wave')
    }
    if (this.intro && now > 0.29) return play(b.level.assignment.kind)
    if (has('roadblock')) return play('gate')
    if (!b.events.length || now < this.busyUntil + 0.69) return
    const due = (id: Message, interval: number) => now - (this.recent.get(id) ?? -Infinity) > interval
    if (has('artillery') && due('artillery', 14)) return play('artillery')
    if (has('mortar') && due('mortar', 15)) return play('mortar')
    if (has('warning') && due('sniper', 19)) return play('sniper')
    if (has('hurt') && b.player.hp <= 32 && due('hurt', 31)) return play('hurt')
    if (has('ready') && due('ready', 12)) return play('ready')
    if (b.events.some((e) => e.type === 'phase' && e.value > 1) && due('troops', 16)) return play('troops')
  }

  caption(time: number) {
    return time < this.busyUntil + 0.37 ? (this.current?.caption ?? '') : ''
  }
}
