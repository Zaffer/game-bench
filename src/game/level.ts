import type { Point, Rect } from './math'

export type CoverKind = 'sandbags' | 'crate' | 'barrel' | 'container' | 'hut' | 'rock' | 'relay' | 'truck' | 'palm'
export interface Cover extends Rect {
  kind: CoverKind
  hp: number
  maxHp: number
  flash: number
}
export type Role = 'rifle' | 'rusher' | 'heavy' | 'sniper'
export interface Guard extends Point { role: Role }
export interface Level {
  name: string
  width: number
  depth: number
  start: Point
  extract: Point
  cover: Cover[]
  guards: Guard[]
}

export function outpost(): Level {
  const cover: Cover[] = []
  const guards: Guard[] = []
  function add(kind: CoverKind, x: number, z: number, w: number, d: number, hp = Infinity) {
    cover.push({ kind, x, z, w, d, hp, maxHp: hp, flash: 0 })
  }
  function guard(role: Role, x: number, z: number) { guards.push({ role, x, z }) }
  const crate = (x: number, z: number) => add('crate', x, z, 1.35, 1.35, 54)
  const drum = (x: number, z: number) => add('barrel', x, z, .88, .88, 20)
  const wall = (x: number, z: number, w = 3.8, d = .95) => add('sandbags', x, z, w, d)

  // South gate. An open centre lane and two flanking routes.
  wall(-5.5, 16)
  wall(5.5, 16)
  crate(-7.7, 17.3)
  crate(6.5, 14.6)
  drum(4.6, 14.8)
  add('container', -10.8, 16.7, 2.6, 6)
  add('truck', 10.42, 19.1, 3.1, 5.39)
  add('palm', -8.58, 14.26, .58, .58)
  add('palm', 12.22, 14.1, .61, .61)
  add('palm', -12.26, 21.15, .61, .61)
  add('palm', 14.64, 7.312, .59, .59)
  add('palm', -10.1, 4.59, .62, .62)
  add('palm', -15.37, -.36, .62, .62)
  add('palm', -13.51, -14.21, .62, .62)
  add('palm', 4.9, -15.7, .62, .62)
  add('palm', 16.5, -12.9, .62, .62)
  add('truck', -6.38, -6.85, 2.87, 5.23)
  add('truck', 8.53, .63, 2.87, 5.23)
  add('rock', -5, 23, 4, 2.7)
  add('rock', 5.8, 23.6, 2.5, 2.8)
  guard('rifle', -2.7, 13.7)
  guard('rifle', 3.4, 12.9)
  guard('rusher', 0, 10.2)

  // Motor pool
  add('hut', -13.9, 8, 6.5, 5)
  wall(-6.5, 7, 1, 4.2)
  crate(-5.1, 5.8)
  add('container', 8.5, 7, 6, 2.6)
  crate(12.7, 7)
  drum(4.45, 6)
  wall(0, 3)
  crate(-1.2, 1.7)
  guard('rifle', 3.25, 4)
  guard('rusher', -9, 6)
  guard('rifle', 10, 10.4)

  // West and east uplinks
  for (const side of [-1, 1]) {
    const z = side === -1 ? -3 : -10
    add('relay', 12.5 * side, z, 2.6, 2.6, 360)
    wall(10.8 * side, z + 4)
    wall(8.2 * side, z - 2, 1, 3.8)
    crate(14.8 * side, z - 1)
    drum(13.6 * side, z + 2.7)
    crate(7.7 * side, z + 3.8)
    guard('rifle', 8.2 * side, z + 1)
    guard('rifle', 14.6 * side, z + 5)
    guard('heavy', 10.1 * side, z - 3)
    guard('rusher', 15.5 * side, z - 3)
  }
  add('hut', 1.4, -6.8, 5.6, 6)
  add('container', -9, -12.5, 6, 2.6)
  add('container', 14, .4, 2.6, 6)
  wall(-4, -4, .95, 3.5)
  crate(5.3, -6.2)
  drum(5.5, -7.6)
  guard('sniper', -3, -10.3)
  guard('rifle', 6.4, -1.5)
  // North landing zone
  wall(0, -14.3, 4.5)
  crate(3.3, -14.3)
  drum(-3.1, -14.4)
  add('rock', -14, -19, 5, 5)
  add('rock', 12.5, -21, 4.4, 3)
  guard('rifle', -6, -17)
  guard('rifle', 6.1, -17)
  return {
    name: 'Black Relay', width: 38, depth: 50, start: { x: 0, z: 20.2 },
    extract: { x: 0, z: -20 }, cover, guards,
  }
}
