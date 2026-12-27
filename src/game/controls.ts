import type { Point } from './math'

export interface Command {
  move: Point
  // Mouse uses a world target. Sticks and key pairs give a direction.
  target?: Point
  aim: Point
  fire: boolean
  grenade: boolean
  strike: boolean
  roll: boolean
  reload: boolean
}

export function neutral(): Command {
  return {
    move: { x: 0, z: 0 }, aim: { x: 0, z: 0 },
    fire: false, grenade: false, strike: false, roll: false, reload: false,
  }
}
