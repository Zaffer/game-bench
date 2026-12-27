import { rollingStock } from './train'
import type { Assignment } from './orders'
import type { Point, Rect } from './math'

export type CoverKind =
  | 'plate'
  | 'engine'
  | 'railgun'
  | 'wreck'
  | 'sandbags'
  | 'crate'
  | 'barrel'
  | 'container'
  | 'hut'
  | 'rock'
  | 'relay'
  | 'truck'
  | 'palm'
  | 'mast'
  | 'carrier'
  | 'gate'
  | 'tank'
  | 'pine'
export interface Cover extends Rect {
  kind: CoverKind
  hp: number
  maxHp: number
  flash: number
}
export type Role = 'rifle' | 'rusher' | 'heavy' | 'sniper'
export interface Guard extends Point {
  role: Role
  recruitRole?: Role
}
export interface Level {
  id: string
  name: string
  assignment: Assignment
  briefing: string
  width: number
  depth: number
  start: Point
  extract: Point
  cover: Cover[]
  guards: Guard[]
}

function layout() {
  const cover: Cover[] = []
  const guards: Guard[] = []
  function add(kind: CoverKind, x: number, z: number, w: number, d: number, hp = Infinity) {
    cover.push({ kind, x, z, w, d, hp, maxHp: hp, flash: 0 })
  }
  function guard(role: Role, x: number, z: number, recruitRole?: Role) {
    guards.push({ role, x, z, recruitRole })
  }
  const crate = (x: number, z: number) => add('crate', x, z, 1.35, 1.35, 54)
  const drum = (x: number, z: number) => add('barrel', x, z, 0.88, 0.88, 20)
  const wall = (x: number, z: number, w = 3.8, d = 0.95) => add('sandbags', x, z, w, d)

  return { cover, guards, add, guard, crate, drum, wall }
}

export function outpost(): Level {
  const { cover, guards, add, guard, crate, drum, wall } = layout()
  // South gate. An open centre lane and two flanking routes.
  wall(-5.5, 16)
  wall(5.5, 16)
  crate(-7.7, 17.3)
  crate(6.5, 14.6)
  drum(4.6, 14.8)
  add('container', -10.8, 16.7, 2.6, 6)
  add('truck', 10.42, 19.1, 3.1, 5.39)
  add('palm', -8.58, 14.26, 0.58, 0.58)
  add('palm', 12.22, 14.1, 0.61, 0.61)
  add('palm', -12.26, 21.15, 0.61, 0.61)
  add('palm', 14.64, 7.312, 0.59, 0.59)
  add('palm', -10.1, 4.59, 0.62, 0.62)
  add('palm', -15.37, -0.36, 0.62, 0.62)
  add('palm', -13.51, -14.21, 0.62, 0.62)
  add('palm', 4.9, -15.7, 0.62, 0.62)
  add('palm', 16.5, -12.9, 0.62, 0.62)
  add('truck', -6.38, -6.85, 2.87, 5.23)
  add('truck', 8.53, 0.63, 2.87, 5.23)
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
  add('container', 14, 0.4, 2.6, 6)
  wall(-4, -4, 0.95, 3.5)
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
    id: 'relay',
    assignment: { kind: 'raid' },
    briefing: 'Destroy both satellite relays, then hold the northern landing pad for pickup.',
    name: 'Black Relay',
    width: 38,
    depth: 50,
    start: { x: 0, z: 20.2 },
    extract: { x: 0, z: -20 },
    cover,
    guards,
  }
}

export function harbor(): Level {
  const { cover, guards, add, guard, crate, drum, wall } = layout()
  const stacks = (x: number, z: number, vertical = false) => {
    add('container', x, z, vertical ? 2.64 : 6.1, vertical ? 6.1 : 2.64)
  }
  const stations = [
    { x: -15, z: 3 },
    { x: 15, z: -7 },
  ]
  // Each uplink has a protected landward side and an open quay.
  for (const p of stations) {
    const s = Math.sign(p.x)
    add('mast', p.x + s * 4.3, p.z - 0.7, 1.56, 1.56)
    stacks(p.x + s * 0.9, p.z - 6.66)
    stacks(p.x - s * 2.5, p.z + 6.45)
    crate(p.x + s * 0.6, p.z + 4.34)
    crate(p.x - s * 3.8, p.z - 3.36)
    wall(p.x - s * 4.43, p.z + 0.94, 0.95, 3.66)
    drum(p.x - s * 6.15, p.z + 1.6)
    guard('rifle', p.x - s * 1.55, p.z - 2.4)
    guard('heavy', p.x + s * 0.5, p.z - 0.24)
    guard('rifle', p.x + s * 3.16, p.z + 4.16)
    guard('rusher', p.x - s * 5.25, p.z - 1.8)
    guard('sniper', p.x + s * 6.2, p.z - 5.3)
  }
  // Entry lane
  wall(-4.68, 16.3)
  wall(5.57, 16.3)
  stacks(-11.72, 18.37, true)
  stacks(-15.38, 17.4, true)
  stacks(11.5, 17.9, true)
  add('truck', 17.5, 13.63, 2.91, 5.28)
  crate(6.4, 17.78)
  drum(-2.32, 15.9)
  crate(-6.07, 14.8)
  guard('rifle', 2.5, 13.36)
  guard('rifle', -1.44, 12.1)
  guard('rusher', 7.46, 13.63)
  guard('rusher', -8.45, 11.94)
  stacks(1.72, 9.64)
  crate(-2.62, 9.57)
  guard('sniper', -5.05, 7.1)
  // Cross-dock container maze
  stacks(-5.38, 1.48, true)
  stacks(-2.24, 0.84, true)
  stacks(5.75, -2.91, true)
  wall(3.1, 4.56)
  drum(6.15, 3.9)
  crate(8.07, 5.31)
  add('truck', 12.88, 6.29, 2.91, 5.28)
  guard('heavy', 8.32, 7.46)
  guard('rifle', 2.63, 0.92)
  guard('rifle', -4.64, -4.01)
  guard('rusher', -6.97, -5.5)
  // Security checkpoint, with the helo berth just beyond it.
  stacks(-13.8, -12.58, true)
  stacks(-10.77, -13.77, true)
  stacks(-18.52, -17.78)
  wall(1.63, -9.73, 5.08)
  drum(3.56, -11.02)
  crate(-1.4, -11.5)
  stacks(9.81, -17.17, true)
  stacks(16.76, -19.37)
  crate(-6.45, -16.62)
  drum(-4.72, -15.31)
  guard('sniper', 5.05, -14.47)
  guard('rifle', -4.06, -12.38)
  guard('heavy', -6.87, -18.98)
  guard('rusher', 7.64, -19.13)
  return {
    id: 'harbor',
    name: 'Ghost Harbor',
    assignment: { kind: 'capture', stations },
    briefing: 'Hold each uplink for eight seconds. Step out to heal without losing progress, then extract.',
    width: 46,
    depth: 50,
    start: { x: 0, z: 20.55 },
    extract: { x: 0, z: -19.32 },
    cover,
    guards,
  }
}

export function canyon(): Level {
  const { cover, guards, add, guard, crate, drum, wall } = layout()
  const rocks = (x: number, z: number, w = 4.25, d = 4.4) => add('rock', x, z, w, d)
  add('carrier', 0, 25, 2.95, 5.27)
  for (const s of [-1, 1]) {
    rocks(s * 10.7, 29.7, 6, 5.43)
    rocks(s * 14, 16.7, 4.88, 6.1)
    rocks(s * 14.4, -4.6, 5.43, 3.91)
    rocks(s * 12.81, -21.2, 5.37, 4.51)
    wall(s * 7.1, 21)
    crate(s * 7.86, 22.46)
    guard('rifle', s * 5.56, 18.78)
    guard('rusher', s * 9.1, 16.52)
    guard('rifle', s * 10, -17.7)
  }
  // Ram barriers. Either can be taken out before the armored van gets there.
  for (const z of [10, -10]) {
    add('gate', 0, z, 6.74, 1.17, 430)
    wall(-6.42, z, 3.11, 0.91)
    wall(6.42, z, 3.11, 0.91)
    drum(-4, z + 1.31)
    drum(3.76, z - 0.92)
    crate(6.66, z + 1.41)
    crate(-6.66, z - 1.44)
    add('hut', z > 0 ? -11.94 : 11.94, z - 1.43, 5.6, 4.3)
    guard('heavy', 0, z - 1.77)
    guard('rifle', 4.13, z - 2.67)
    guard('rifle', -4.2, z + 3.64)
    guard('sniper', z > 0 ? 10 : -10, z - 2.41)
  }
  add('truck', -7.12, 1.07, 2.73, 5.21)
  rocks(8.96, 0.21, 5.59, 6.4)
  crate(5.32, -1.83)
  drum(-5.24, 1.28)
  rocks(-8.517, -23.71, 2.76, 3.66)
  add('container', 6.57, -21.73, 2.64, 6.05)
  wall(-1.54, -31.27)
  crate(-4.95, -30.91)
  crate(5.31, -29.64)
  guard('heavy', -5.99, -25.33)
  guard('rusher', 7.32, -27.31)
  guard('rifle', 3.9, -30.19)
  guard('rusher', -3.4, 3.27)
  guard('rusher', 3.2, 2.049)
  guard('sniper', -2.1, -4.16)
  return {
    id: 'canyon',
    name: 'Copper Run',
    assignment: { kind: 'escort', destination: -20 },
    briefing:
      'Stay in the convoy ring to keep the truck moving. Shoot through both barricades and reach the airlift.',
    width: 34,
    depth: 68,
    start: { x: 3.46, z: 26.73 },
    extract: { x: 0, z: -27.516 },
    cover,
    guards,
  }
}

export function summit(): Level {
  const { cover, guards, add, guard, crate, drum, wall } = layout()
  add('tank', 0, -2, 4.42, 5.34, 3150)
  for (const s of [-1, 1]) {
    const pine = (x: number, z: number) => add('pine', x * s, z, 0.75, 0.75)
    pine(4.5, 22)
    pine(9.6, 19.2)
    pine(14.15, 20.18)
    pine(16.7, 10)
    pine(16.11, -1.49)
    pine(13.1, -13.8)
    pine(16.7, -14.81)
    pine(8.37, -20.36)
    add('rock', 13.8 * s, 15.4, 4.74, 4.08)
    wall(s * 5.24, 16.48, 4.44)
    crate(s * 8.25, 16)
    drum(s * 3.21, 15.06)
    guard('rifle', s * 1.71, 13.47)
    guard('rusher', s * 9, 12.6)
    guard('rifle', s * 7.32, 9.83)
    // Split retaining walls around a broad central basin.
    add('hut', s * 13.98, 6.4, 5.89, 4.7)
    wall(s * 8.59, 1.21, 1, 4.1)
    crate(s * 10, 2)
    drum(s * 10, -0.87)
    add('mast', s * 14.7, -6.7, 1.56, 1.56)
    guard('heavy', s * 11.2, -2.5, 'rifle')
    wall(s * 8.17, -8.47, 4.08)
    crate(s * 8.11, -9.91)
    drum(s * 5.47, -8.1)
    guard('rifle', s * 6.7, -9.99)
    guard('rusher', s * 13.21, -12.83)
    add('container', s * 8.22, -15.2, 2.64, 6.14)
    add('rock', s * 13.83, -19.8, 7.4, 4.25)
  }
  wall(-0.8, 9.23, 6.06)
  crate(-2.82, 10.56)
  drum(0.1, 8.05)
  guard('sniper', -4.91, 6.5)
  guard('heavy', 0.1, -13.4)
  guard('sniper', 3.32, -18.43)
  wall(1.3, -12.17, 4.36)
  crate(4.29, -12.14)
  return {
    id: 'summit',
    name: 'Iron Crown',
    assignment: { kind: 'armor' },
    briefing: 'Evade red mortar circles. Flank the tank and shoot the yellow rear grille for double damage.',
    width: 38,
    depth: 48,
    start: { x: 0, z: 20.91 },
    extract: { x: 0, z: -18.745 },
    cover,
    guards,
  }
}

/** Jungle river camp. Two stranded patrols on opposite banks, reached
 * through fords or over any of the three plank crossings. */
export function delta(): Level {
  const { cover, guards, add, guard, crate, drum, wall } = layout()
  const palm = (x: number, z: number) => add('palm', x, z, 0.59, 0.59)
  const rock = (x: number, z: number, w: number, d: number) => add('rock', x, z, w, d)
  const sites = [
    { x: -15.37, z: 7.83 },
    { x: 14.14, z: -9.53 },
  ]
  for (const s of [-1, 1]) {
    wall(s * 5.85, 22.19, 5.21)
    crate(s * 8.79, 23.61)
    palm(s * 10.27, 22.8)
    rock(s * 18.16, 25.21, 7.4, 5.2)
    palm(s * 3.44, 29.3)
    guard('rifle', s * 2.72, 19.73)
    guard('rusher', s * 9.82, 17.95)
    palm(s * 21.81, 18.76)
    rock(s * 21.52, -2.77, 3.56, 3.23)
    palm(s * 22.11, -6.2)
    palm(s * 12.27, -25.32)
    rock(s * 17.73, -25.45, 7.65, 4.81)
    wall(s * 5.72, -20.78, 4.46)
    crate(s * 7.97, -19.41)
    palm(s * 20.92, -19.45)
    guard('rifle', s * 6.65, -23.17)
  }
  add('truck', -3.48, 13.98, 2.73, 5.21)
  drum(-1.46, 12.44)
  wall(3.17, 10, 5.87)
  crate(5.78, 11.48)
  palm(7.18, 12.63)
  add('hut', 14.63, 15.48, 7.36, 5.42)
  wall(17.1, 8.6, 4.77)
  crate(18.54, 9.98)
  guard('sniper', 7.54, 7.76)
  guard('rifle', 15.47, 6.83)
  // Western camp
  add('hut', -16.76, 15.29, 6.72, 4.87)
  palm(-20.54, 12.61)
  wall(-11.33, 10.48, 1.07, 4.59)
  crate(-10.02, 11.81)
  drum(-9.83, 8.97)
  crate(-19.81, 7.92)
  wall(-18.16, 4.88, 4.29)
  guard('heavy', -14.94, 11.46, 'rifle')
  guard('rifle', -18.52, 6.15)
  guard('rusher', -8.27, 4.66)
  palm(-5.66, 4.82)
  // Across the river
  add('container', -15.49, -10.9, 2.6, 6)
  wall(-10.33, -12.49, 4.71)
  crate(-11.81, -11.17)
  palm(-18.78, -14.59)
  drum(-13.48, -9.52)
  guard('sniper', -11.95, -6.52)
  guard('rifle', -5.17, -9.85)
  rock(-2.1, -7.73, 4.2, 3.48)
  palm(-3.52, -4.93)
  wall(1.97, -15.99, 5.67)
  crate(0.21, -14.65)
  drum(3.79, -14.63)
  guard('heavy', 0.33, -18.15)
  guard('rusher', -7.14, -17.35)
  // Eastern bivouac
  add('hut', 15.69, -16.31, 6.42, 5.11)
  palm(19.84, -13.93)
  wall(9.28, -10.96, 1.07, 5.12)
  crate(7.98, -11.63)
  drum(7.88, -8.89)
  wall(17.63, -5.48, 4.09)
  crate(18.57, -6.78)
  guard('rifle', 16.53, -8)
  guard('heavy', 13.48, -12.56, 'rifle')
  guard('rusher', 6.12, -6.69)
  guard('sniper', 12.37, -20.76)
  return {
    id: 'delta',
    name: 'Lost Patrol',
    assignment: { kind: 'rescue', sites },
    briefing: 'Hold each ring to revive a soldier. Your squad will follow you and cover the retreat to the pad.',
    width: 48,
    depth: 62,
    start: { x: 0, z: 26.86 },
    extract: { x: 0, z: -25.84 },
    cover,
    guards,
  }
}

/** The train occupies a clear right of way. Open approaches on both ends
 * let players get behind the guns or aim a strike along the moving cars. */
export function terminal(): Level {
  const { cover, guards, add, guard, crate, drum, wall } = layout()
  cover.push(...rollingStock())
  for (const s of [-1, 1]) {
    const boxcar = (x: number, z: number) => add('container', x * s, z, 6.24, 2.643)
    boxcar(14.25, 23.87)
    boxcar(23.63, 22.6)
    wall(s * 6.57, 20.85, 5.16)
    crate(s * 8.47, 22.19)
    add('mast', s * 4.84, 26.17, 1.46, 1.46)
    drum(s * 5.14, 19.46)
    add('truck', s * 22.67, 14.63, 2.73, 5.21)
    add('hut', s * 12.62, 14.72, 6.67, 5.47)
    wall(s * 4.86, 10.21, 5.71)
    crate(s * 7.85, 11.53)
    drum(s * 6.46, 8.91)
    boxcar(28.18, 7.41)
    wall(s * 17.56, 6.1, 4.35)
    crate(s * 16.13, 7.41)
    add('mast', s * 11.18, 4.34, 1.46, 1.46)
    guard('rifle', s * 2.34, 18.16)
    guard('rusher', s * 7.19, 15.22)
    guard('rifle', s * 3.59, 7.6)
    guard('heavy', s * 14.09, 7.5, 'rifle')
    guard('sniper', s * 18.63, 4.13)
    guard('rusher', s * 24.55, 9.61)
    // Goods yard and switching station across the tracks.
    boxcar(24.08, -12.4)
    wall(s * 8.44, -10.4, 4.77)
    crate(s * 7.25, -11.78)
    drum(s * 9.97, -9.17)
    add('mast', s * 15.1, -9.32, 1.46, 1.46)
    add('hut', s * 17.86, -18.02, 7.25, 5.31)
    boxcar(10.89, -25.26)
    boxcar(19.54, -24.93)
    add('truck', s * 27.94, -21.17, 2.73, 5.21)
    guard('rifle', s * 4.27, -14.81)
    guard('rifle', s * 11.46, -19.18)
    guard('rusher', s * 14.52, -13.87)
  }
  wall(0.17, 15.49, 4.37)
  crate(-2.04, 14.14)
  wall(-1.07, -17.81, 6.74)
  crate(2.64, -19.21)
  drum(-1.96, -16.42)
  guard('heavy', -0.42, -19.51, 'rifle')
  guard('sniper', 6.94, -22.95)
  return {
    id: 'terminal',
    name: 'Midnight Rail',
    assignment: { kind: 'train' },
    briefing: 'Destroy all three rail guns. The center gun calls artillery. Aim airstrikes along the tracks.',
    width: 64,
    depth: 58,
    start: { x: 0, z: 24.58 },
    extract: { x: 0, z: -23.912 },
    cover,
    guards,
  }
}

/** The centre of this flight deck stays clear for armor every fifth wave. */
export function flightDeck(): Level {
  const { cover, guards, add, wall, crate, drum } = layout()
  add('tank', 0, 0, 4.42, 5.34, 0)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      wall(7.76 * s, 5.12 * t, 4.26)
      add('container', 13.22 * s, 9.66 * t, 2.65, 6.03)
      crate(10.64 * s, 10.83 * t)
      drum(8.36 * s, 6.426 * t)
      wall(4.96 * s, 12.24 * t, 1.06, 3.68)
    }
    wall(s * 11.7, 0, 0.95, 4.77)
    crate(s * 13.28, 1.217 * s)
    crate(s * 6.74, -6.47 * s)
    drum(s * 12.95, -1.63 * s)
    add('truck', s * 16.04, s * 3.06, 2.74, 5.25)
  }
  return {
    id: 'deck',
    name: 'Last Stand',
    assignment: { kind: 'waves' },
    briefing: 'Survive escalating waves and upgrade your kit. A tank attacks every fifth wave.',
    width: 36,
    depth: 34,
    start: { x: 0, z: 4.75 },
    extract: { x: 0, z: -12.42 },
    cover,
    guards,
  }
}

export const missions = [outpost, harbor, canyon, summit, delta, terminal]
export const operations = [...missions, flightDeck]
export const SURVIVAL = operations.length - 1
