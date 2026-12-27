import type { Ranger } from '../game/patrol'
import { carriedWeapon } from './arsenal'
import { Group, Mesh, MeshLambertNodeMaterial } from 'three/webgpu'
import { interleavedGradientNoise, materialOpacity, screenCoordinate } from 'three/tsl'
import type { Enemy, Soldier } from '../game/battle'
import { ROLL_TIME } from '../game/equipment'
import type { Loadout } from '../game/equipment'
import type { Level, Role } from '../game/level'
import { clamp, deltaAngle, hitBox, TAU } from '../game/math'
import { Kit } from './geometry'
import type { Outfit } from '../progress'
import { wardrobe, insignia } from './uniforms'
import type { Uniform } from './uniforms'

const steel = 0x35404a
const edge = 0x65727a
const ink = 0x151924
const light = 0xffe19a
type Team = Role | 'player' | 'ranger'
const uniforms: Record<Team, Uniform> = {
  ranger: { jacket: 0x417368, pants: 0x355053, vest: 0x263d46, helmet: 0x268e9a, strap: 0x749781, id: 0x67ffdf },
  player: wardrobe.dune,
  rifle: { jacket: 0x434352, pants: 0x343344, vest: 0x292533, helmet: 0xb72c29, strap: 0x876c67, id: 0xff3327 },
  heavy: { jacket: 0x443846, pants: 0x323043, vest: 0x171b2b, helmet: 0x44414b, strap: 0x776763, id: 0xf42f22 },
  rusher: { jacket: 0xc4432e, pants: 0x372937, vest: 0x443039, helmet: 0x36303a, strap: 0x78514c, id: 0xff4833 },
  sniper: { jacket: 0x59455e, pants: 0x473a49, vest: 0x292639, helmet: 0x6e4155, strap: 0x895765, id: 0xff3150 },
}

function helmet(k: Kit, team: Team, u: Uniform, outfit: Outfit) {
  k.drum(0, 1.65, 0.17, 0.29, 0.49, ink, 8, 1.06)
  // Mask, side comms and a continuous tinted visor
  k.box(0, 1.61, 0.41, 0.42, 0.27, 0.21, 0x26252c, 0.06, 1.06)
  k.box(0, 1.75, 0.404, 0.61, 0.22, 0.29, ink, 0.09)
  k.box(0, 1.75, 0.435, 0.565, 0.14, 0.28, u.id, 0.09)
  k.box(-0.067, 1.79, 0.577, 0.24, 0.045, 0.015, team === 'player' ? light : 0xffb285)
  for (const s of [-1, 1]) {
    k.box(0.318 * s, 1.72, 0.13, 0.153, 0.32, 0.29, steel, 0.042)
    k.box(0.39 * s, 1.71, 0.13, 0.04, 0.21, 0.22, ink)
  }
  if (team === 'rusher') {
    k.lathe(
      0,
      1.85,
      0.12,
      ink,
      [
        [-0.04, 0.34, 0.85],
        [0.15, 0.28, 1],
        [0.21, 0.12, 1],
      ],
      9,
    )
    k.drum(0, 1.91, 0.13, 0.36, 0.115, u.id)
    return
  }
  if (team === 'player' && outfit !== 'dune' && outfit !== 'night') return
  k.lathe(
    0,
    1.9,
    0.135,
    u.helmet,
    [
      [-0.08, 0.39, 0.57],
      [0.055, 0.405, 0.87],
      [0.196, 0.336, 1],
      [0.249, 0.2, 1],
    ],
    10,
    1.15,
  )
  const sand = team === 'player' && outfit === 'dune'
  k.drum(0, 1.896, 0.133, 0.427, 0.085, sand ? 0x574c3a : ink, 10)
  k.box(0, 1.884, 0.46, 0.51, 0.086, 0.34, u.helmet, 0.06)
  k.box(0, 2.031, 0.5, 0.189, 0.212, 0.117, steel, 0.027)
  k.box(0, 2.104, 0.523, 0.12, 0.075, 0.1, ink)
  for (const s of [-1, 1]) {
    k.box(0.32 * s, 2.015, 0.11, 0.11, 0.08, 0.32, sand ? 0x77654b : ink, 0.03)
    k.box(0.18 * s, 2.12, 0.09, 0.095, 0.048, 0.28, sand ? 0xae8f64 : outfit === 'night' ? u.strap : u.id, 0.015)
  }
  if (team === 'player') {
    k.box(0, 2.148, -0.075, 0.2, 0.04, 0.183, 0x3b3d3a, 0.028)
    k.box(0, 2.172, -0.075, 0.1, 0.017, 0.14, sand ? 0xffd693 : u.id)
    k.beam([0.36, 1.67, 0.21], [0.26, 1.604, 0.52], 0.036, 0.036, ink)
    k.box(0.24, 1.604, 0.53, 0.105, 0.07, 0.065, ink)
  } else k.box(0, 2.148, 0.11, 0.14, 0.045, 0.43, u.id)
}

function body(team: Team, u: Uniform, outfit: Outfit) {
  const k = new Kit()
  const heavy = team === 'heavy'
  k.box(0, 1.035, 0, 0.73, 0.78, 0.54, u.jacket, 0.125, 1.12)
  k.box(0, 1.147, 0.005, 0.845, 0.6, 0.66, u.vest, 0.106, 0.93)
  k.box(0, 0.844, 0, 0.851, 0.137, 0.69, ink, 0.08)
  for (const s of [-1, 1]) {
    k.box(s * 0.255, 1.202, 0, 0.117, 0.55, 0.72, u.strap, 0.025)
    k.box(s * 0.173, 1.038, 0.341, 0.266, 0.289, 0.162, u.strap, 0.03)
    k.box(s * 0.173, 1.125, 0.401, 0.28, 0.112, 0.086, u.vest, 0.023)
    k.box(s * 0.438, 0.846, -0.085, 0.178, 0.25, 0.293, u.strap, 0.026)
    k.box(s * 0.462, 0.883, -0.085, 0.18, 0.085, 0.307, u.vest, 0.022)
    // Padded shoulder and sleeve
    k.beam([0.398 * s, 1.37, 0.04], [0.565 * s, 1.087, 0.35], 0.318, 0.337, u.jacket, 7)
    k.box(s * 0.49, 1.385, 0.14, 0.34, 0.322, 0.42, heavy ? u.id : u.jacket, 0.067, 0.9)
    k.box(s * 0.531, 1.495, 0.12, 0.19, 0.136, 0.251, u.vest, 0.024)
    k.box(s * 0.535, 1.566, 0.115, 0.118, 0.015, 0.173, u.id)
  }
  k.box(0, 1.246, -0.398, 0.691, 0.673, 0.336, u.vest, 0.064)
  k.box(0, 1.266, -0.563, 0.533, 0.427, 0.141, u.jacket, 0.038)
  k.box(0, 1.38, -0.611, 0.547, 0.134, 0.089, u.strap)
  k.beam([-0.31, 1.526, -0.418], [-0.35, 1.961, -0.47], 0.031, 0.031, ink)
  if (heavy) {
    for (const s of [-1, 1]) k.drum(0.217 * s, 1.324, -0.532, 0.18, 0.773, u.id)
  }
  k.beam([-0.55, 1.08, 0.34], [-0.231, 1.235, 0.648], 0.25, 0.25, u.jacket, 7)
  k.beam([0.55, 1.08, 0.33], [0.088, 1.228, 0.936], 0.248, 0.248, u.jacket, 7)
  k.box(-0.206, 1.241, 0.668, 0.211, 0.22, 0.234, ink, 0.045)
  k.box(0.088, 1.274, 0.958, 0.199, 0.212, 0.212, ink, 0.05)
  k.lathe(
    0,
    1.535,
    0.03,
    u.id,
    [
      [-0.098, 0.366, 0.55],
      [0.005, 0.47, 0.98],
      [0.117, 0.363, 1],
    ],
    9,
    1.055,
  )
  helmet(k, team, u, outfit)
  if (team === 'player') insignia(k, outfit)
  return k.build()
}

function leg(u: Uniform, jointed: boolean) {
  const k = new Kit()
  k.box(0, -0.247, 0, 0.335, 0.54, 0.35, u.pants, 0.052, 1.08)
  k.box(0, -0.343, 0.05, 0.371, 0.14, 0.35, u.vest, 0.033)
  k.box(0, -0.462, 0.151, 0.281, 0.24, 0.131, u.strap, 0.037)
  if (jointed) return k.build()
  shin(k, u)
  return k.build()
}

function shin(k: Kit, u: Uniform) {
  k.box(0, -0.618, -0.044, 0.29, 0.325, 0.323, u.pants, 0.038)
  k.box(0, -0.756, 0.036, 0.325, 0.24, 0.507, ink, 0.052, 0.91)
}

export function gun(kind: Loadout | 'heavy') {
  const k = new Kit()
  const marksman = kind === 'marksman',
    smg = kind === 'smg',
    shotgun = kind === 'shotgun'
  const length = marksman ? 1.77 : smg ? 1.21 : 1.5
  k.box(0, 0, 0.178, 0.142, 0.192, 0.36, ink, 0.019)
  k.box(0, 0.02, 0.585, 0.191, 0.208, 0.567, steel, 0.021)
  k.box(0, -0.136, 0.65, 0.125, 0.35, 0.163, ink)
  k.box(0, 0.006, 0.977, 0.171, 0.17, smg ? 0.284 : 0.485, shotgun ? 0xae6b32 : ink, 0.015)
  k.box(0, 0.124, 0.708, 0.127, 0.04, 0.75, edge)
  k.box(0, 0.149, 0.666, 0.097, 0.024, 0.65, ink)
  k.beam([0, 0, 0.93], [0, 0, length], shotgun ? 0.145 : 0.095, 0.095, edge, 8)
  k.beam([0, 0, length - 0.16], [0, 0, length + 0.02], 0.135, 0.135, ink, 8)
  if (marksman) {
    k.beam([0, 0.22, 0.319], [0, 0.22, 0.946], 0.181, 0.181, ink, 8)
    k.beam([0, 0.22, 0.944], [0, 0.22, 0.95], 0.134, 0.134, 0x8cdaff, 8)
  } else k.box(0, 0.194, 0.599, 0.129, 0.132, 0.118, ink)
  if (kind === 'heavy') {
    k.box(0, -0.069, 0.711, 0.46, 0.41, 0.34, 0x42353a, 0.056)
    k.box(0, 0.029, 1.164, 0.27, 0.21, 0.5, steel, 0.038)
  }
  return k.build()
}

function pieces(team: Team, kind: Loadout, outfit: Outfit = 'dune') {
  const u = team === 'player' ? wardrobe[outfit] : uniforms[team]
  return {
    torso: body(team, u, outfit),
    leg: leg(u, team === 'ranger'),
    accent: u.id,
    gun: team === 'player' ? carriedWeapon(kind) : gun(team === 'heavy' ? 'heavy' : kind),
  }
}

// Only the model parts are immutable. Per-soldier transforms and the material
// (hit flash) belong to a single rig. The four infantry sets live for the
// session so waves never need to upload a new copy for each reinforcement.
const shared = new Map<Role, ReturnType<typeof pieces>>()

export function ranger() {
  return assemble('ranger', pieces('ranger', 'carbine'))
}

export function operator(kind: Loadout, outfit: Outfit = 'dune') {
  return assemble('player', pieces('player', kind, outfit))
}

export function infantry(role: Role) {
  let parts = shared.get(role)
  if (!parts) {
    parts = pieces(role, role === 'sniper' ? 'marksman' : role === 'rusher' ? 'smg' : 'carbine')
    shared.set(role, parts)
  }
  const unit = assemble(role, parts)
  let slide: number | undefined
  return {
    ...unit,
    fall(e: Enemy, time: number, level: Level) {
      const impact = e.impact
      if (!impact || time - impact.time > 0.68) return false
      // Keep recoil out of the simulation. The actor is already retired, so
      // no collision or AI queries can target a fallen soldier.
      const { yaw, force } = impact
      const dx = Math.sin(yaw),
        dz = Math.cos(yaw)
      if (slide === undefined) {
        slide = force
        for (const c of level.cover) {
          if (c.hp <= 0) continue
          const t = hitBox(e, dx * force, dz * force, c, e.radius)
          slide = Math.min(slide, t * force)
        }
      }
      const age = time - impact.time
      const offset = slide * (1 - Math.pow(1 - clamp(age / 0.41, 0, 1), 3))
      unit.root.position.set(e.x + dx * offset, 0, e.z + dz * offset)
      unit.topple(e, yaw, force, age)
      return true
    },
    reset() {
      slide = undefined
      unit.stand()
    },
    retire() {
      unit.root.removeFromParent()
      unit.material.dispose()
    },
  }
}

const coverage = interleavedGradientNoise(screenCoordinate).lessThan(materialOpacity)

function assemble(team: Team, parts: ReturnType<typeof pieces>) {
  const mat = new MeshLambertNodeMaterial({ vertexColors: true })
  if (team !== 'player' && team !== 'ranger') mat.maskNode = coverage
  const root = new Group()
  const rig = new Group()
  const torso = new Mesh(parts.torso, mat)
  const weapon = new Mesh(parts.gun, mat)
  const legs = new Group()
  const left = new Mesh(parts.leg, mat),
    right = new Mesh(parts.leg, mat)
  left.position.set(0.209, 0.854, 0)
  right.position.set(-0.209, 0.854, 0)
  legs.add(left, right)
  let kneel: ((progress: number) => void) | undefined
  if (team === 'ranger') {
    const k = new Kit()
    k.transform([0, 0.401, 0], [0, 0, 0], () => shin(k, uniforms.ranger))
    const geometry = k.build()
    const forward = new Mesh(geometry, mat),
      rear = new Mesh(geometry, mat)
    forward.position.y = rear.position.y = -0.401
    left.add(forward)
    right.add(rear)
    kneel = (down) => {
      legs.position.y = -0.323 * down
      left.rotation.x -= 1.397 * down
      forward.rotation.x = 1.397 * down
      right.rotation.x -= 0.432 * down
      rear.rotation.x = 1.948 * down
    }
  }
  weapon.position.set(-0.165, 1.345, 0.252)
  weapon.rotation.y = 0.098
  torso.add(weapon)
  let scarf: Mesh | undefined
  if (team === 'player') {
    const fabric = new Kit()
    fabric.box(0, 0, -0.211, 0.233, 0.062, 0.451, parts.accent, 0.026)
    fabric.transform([0, 0, -0.409], [-0.298, 0.045, 0], () => {
      fabric.box(0, 0, -0.146, 0.235, 0.061, 0.313, parts.accent)
      fabric.transform([0, 0, -0.291], [-0.315, 0.121, 0.11], () => {
        fabric.box(0.056, 0, -0.113, 0.117, 0.059, 0.241, parts.accent)
        fabric.box(-0.058, 0, -0.161, 0.117, 0.059, 0.332, parts.accent)
      })
    })
    scarf = new Mesh(fabric.build(), mat)
    scarf.position.set(0.218, 1.555, -0.335)
    torso.add(scarf)
  }
  rig.add(torso, legs)
  root.add(rig)
  root.traverse((child) => {
    if (child instanceof Mesh) child.castShadow = child.receiveShadow = true
  })
  root.scale.setScalar(team === 'heavy' ? 1.241 : team === 'player' ? 1.04 : 0.935)
  return {
    root,
    material: mat,
    inspect(time: number) {
      torso.position.y = 0.012 * Math.sin(time * 3.16)
      torso.rotation.y = -0.07 + 0.022 * Math.sin(time * 1.56)
      legs.rotation.y = 0.247
      left.rotation.x = 0.121
      right.rotation.x = -0.137
      if (scarf) {
        scarf.rotation.x = -0.858 + 0.056 * Math.sin(time * 3.612)
        scarf.rotation.z = 0.202
        scarf.rotation.y = -0.256 + 0.071 * Math.cos(time * 3.28)
      }
    },
    stand() {
      mat.color.setScalar(1)
      mat.opacity = 1
      torso.position.set(0, 0, 0)
      weapon.rotation.set(0, 0.098, 0, 'XYZ')
      root.visible = true
    },
    topple(e: Enemy, yaw: number, force: number, age: number) {
      // Rotate about the hips, with a short ballistic lift and a smaller
      // rebound on landing. Dither the model out as a whole at rest.
      const t = clamp(age / 0.29, 0, 1)
      mat.opacity = 1 - clamp((age - 0.41) / 0.27, 0, 1)
      const bounce = Math.sin(Math.PI * clamp((age - 0.29) / 0.117, 0, 1))
      const pitch = 1.535 * t * (1.3 - 0.3 * t) - 0.113 * bounce
      const retreat = -0.854 * Math.sin(pitch)
      const lift = 0.51 * Math.sin(pitch) + force * 0.847 * t * (1 - t) + 0.044 * bounce
      rig.rotation.set(pitch, yaw, 0, 'YXZ')
      rig.position.set(retreat * Math.sin(yaw), lift, retreat * Math.cos(yaw))
      const dir = deltaAngle(yaw, e.yaw)
      const side = dir < 0 ? -1 : 1
      torso.rotation.y = side * Math.max(Math.abs(dir), 1.52 * t)
      torso.position.set(0, 0, 0)
      weapon.rotation.set(-0.37 * Math.sin(t * Math.PI), 0.098 + t * (side * 1.39 - torso.rotation.y), 0, 'YXZ')
      legs.rotation.y = Math.PI
      left.rotation.x = 0.26 * t + 0.39 * Math.sin(t * Math.PI)
      right.rotation.x = 0.39 * t - 0.45 * Math.sin(t * Math.PI)
      mat.emissive.setRGB(1, 0.51, 0.26).multiplyScalar(clamp(0.91 - age * 9.9, 0, 1))
      mat.color.setScalar(1 - 0.68 * t)
    },
    sync(a: Soldier | Enemy | Ranger, time: number) {
      const speed = Math.hypot(a.velocity.x, a.velocity.z)
      const moving = clamp(speed * 0.34, 0, 1)
      const cycle = Math.sin(a.stride) * moving
      const roll = 'rolling' in a && a.rolling ? 1 - a.rolling / ROLL_TIME : 0
      root.position.set(a.x, 0, a.z)
      torso.rotation.y = a.yaw
      torso.position.y = 0.045 * Math.abs(cycle) + 0.016 * Math.sin(time * 4 + a.x)
      if ('impact' in a && a.impact) {
        const jolt = a.flash * 1.39 * a.impact.force
        torso.position.x = jolt * Math.sin(a.impact.yaw)
        torso.position.z = jolt * Math.cos(a.impact.yaw)
      }
      if (moving > 0.1) legs.rotation.y = Math.atan2(a.velocity.x, a.velocity.z)
      else legs.rotation.y = a.yaw
      left.rotation.x = -0.59 * cycle
      right.rotation.x = 0.59 * cycle
      const reload = 'reload' in a && a.reload ? 1 : 0
      weapon.position.z = 0.252 - a.recoil * 1.13
      weapon.rotation.x = -a.recoil * 0.81 - reload * 0.91
      if (scarf) {
        scarf.rotation.x = -0.52 + 0.31 * moving + 0.105 * Math.cos(time * 10)
        scarf.rotation.y = -0.175 + 0.176 * Math.sin(time * 7.6)
      }
      if (roll && 'rollYaw' in a) {
        rig.rotation.set(roll * TAU, a.rollYaw, 0, 'YXZ')
        torso.rotation.y = legs.rotation.y = 0
        const phase = Math.sin(roll * Math.PI)
        const h = 1 - 0.54 * phase
        rig.scale.y = h
        const offset = 1 - Math.cos(roll * TAU)
        rig.position.set(
          -Math.sin(a.rollYaw) * Math.sin(roll * TAU) * h,
          h * offset + 0.22 * phase,
          -Math.cos(a.rollYaw) * Math.sin(roll * TAU) * h,
        )
      } else {
        rig.rotation.set(0, 0, 0)
        rig.position.set(0, 0, 0)
        rig.scale.y = 1
      }
      if ('progress' in a) {
        // Wait on one knee with the rifle lowered, then stand to cover the team.
        const down = clamp((1 - a.progress) * 7, 0, 1)
        torso.position.y -= 0.323 * down
        torso.rotation.z = 0.19 * down
        weapon.rotation.x += 0.318 * down
        kneel?.(down)
      } else mat.emissive.setRGB(a.flash * 8, a.flash * 4, a.flash * 2.7)
    },
  }
}
