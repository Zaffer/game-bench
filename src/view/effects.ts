import { wading } from '../game/river'
import { Escort } from '../game/orders'
import { Scorch } from './scorch'
import { revealOperator } from './cutaway'
import { normalWorld } from 'three/tsl'
import type { Level } from '../game/level'
import {
  BoxGeometry,
  Color,
  DynamicDrawUsage,
  IcosahedronGeometry,
  InstancedMesh,
  MeshBasicMaterial,
  MeshBasicNodeMaterial,
  Object3D,
  Scene,
} from 'three/webgpu'
import type { Battle, BattleEvent } from '../game/battle'
import { along, clamp, Random } from '../game/math'
import type { Point } from '../game/math'

interface Fragment extends Point {
  vx: number
  vy: number
  vz: number
  y: number
  life: number
  duration: number
  size: number
  spin: number
  color: number
  type: 'smoke' | 'flame' | 'spark' | 'wood' | 'shell' | 'chip' | 'dust'
}

const colors = new Color()
const temp = new Object3D()
const golden = 0xffb223,
  hot = 0xfff59b,
  ember = 0xf34615,
  smoke = 0x564943
const poolSize = 620

export class Effects {
  private debris: Fragment[] = []
  private rng = new Random(972)
  private chips: InstancedMesh
  private puffs: InstancedMesh
  private vapor: InstancedMesh
  private ordnance: InstancedMesh
  private trackSmoke: (p: Point) => void
  private trackFlame: (p: Point) => void
  private dustTime = 0
  private washTime = 0
  private exhaust = 0
  private marks = new Scorch()
  private footprint?: number[]
  shake = 0

  constructor(scene: Scene) {
    scene.add(this.marks.mesh)
    this.chips = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), poolSize)
    const geometry = new IcosahedronGeometry(1, 0)
    const flame = new MeshBasicNodeMaterial()
    flame.colorNode = normalWorld.y.mul(0.52).add(1.07)
    // A live grenade or falling shell must remain visible up to impact.
    this.ordnance = new InstancedMesh(geometry, new MeshBasicMaterial(), 64)
    this.puffs = new InstancedMesh(geometry, flame, poolSize)
    this.trackFlame = revealOperator(flame, 0.84, 1.87)
    const soot = new MeshBasicNodeMaterial()
    // Lighter upper edges and shaded sides keep dense plumes legible.
    // Dither overlapping layers together so a large blast never becomes a wall.
    soot.colorNode = normalWorld.y.mul(0.39).add(0.932)
    this.vapor = new InstancedMesh(geometry, soot, poolSize)
    this.trackSmoke = revealOperator(soot, 1.01, 2.47, 0.79)
    for (const mesh of [this.chips, this.puffs, this.vapor, this.ordnance]) {
      mesh.count = 0
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.frustumCulled = false
      mesh.setColorAt(0, new Color())
      scene.add(mesh)
    }
  }

  private scatter(
    p: Point,
    y: number,
    type: Fragment['type'],
    n: number,
    size: number,
    speed: number,
    duration: number,
    palette: number[],
    yaw = 0,
    spread = Math.PI,
  ) {
    if (this.footprint && type === 'dust') palette = this.footprint
    const rng = this.rng
    for (let i = 0; i < n; i++) {
      const a = yaw + rng.range(-spread, spread)
      const v = speed * rng.range(0.28, 1)
      const life = duration * rng.range(0.55, 1.12)
      this.debris.push({
        x: p.x,
        y,
        z: p.z,
        vx: Math.sin(a) * v,
        vy: rng.range(0.16, 0.96) * speed,
        vz: Math.cos(a) * v,
        type,
        life,
        duration: life,
        size: size * rng.range(0.55, 1.42),
        spin: rng.range(-14, 14),
        color: rng.pick(palette),
      })
    }
  }

  event(e: BattleEvent, level: Level) {
    switch (e.type) {
      case 'shot':
        this.scatter(
          along(e, e.yaw, 0.94),
          1.435,
          'shell',
          1,
          0.039,
          3.9,
          1.21,
          [0xc98024, 0xffbd55],
          e.yaw - 1.61,
          0.33,
        )
        this.scatter(along(e, e.yaw, 1.74), 1.41, 'spark', 3, 0.042, 4.121, 0.12, [golden, hot], e.yaw, 0.55)
        this.shake = Math.max(this.shake, 0.033)
        break
      case 'spark':
        if (e.value) {
          this.scatter(e, 1.307, 'spark', 9, 0.063, 8, 0.275, [0xffffff, hot, golden], e.yaw + Math.PI, 1.48)
          this.scatter(e, 1.281, 'chip', 3, 0.076, 4, 0.496, [0x89999a, 0x203244, 0x525d65])
          break
        }
        this.scatter(e, 1.149, 'spark', 6, 0.052, 6, 0.229, [hot, golden, 0xfdf5cd], e.yaw + Math.PI, 1.26)
        this.scatter(e, 1.187, 'chip', 4, 0.061, 3.5, 0.621, [0x6f533e, 0x382d31, 0x997753])
        break
      case 'shatter':
        this.scatter(e, 0.886, 'wood', 22, 0.116, 4.55, 1.22, [0x95502d, 0xd99c62, 0x512f26])
        this.scatter(e, 0.44, 'dust', 7, 0.29, 2, 0.44, [0xcd9162, 0xe9b374])
        break
      case 'kill':
        this.scatter(e, 1.276, 'chip', 14, 0.116, 5.72, 0.814, [0x3f2830, 0x444045, 0x312634, 0x86352d])
        this.scatter(e, 0.314, 'dust', 6, 0.28, 2.31, 0.43, [0xd19a64, 0xd5955a])
        break
      case 'blood':
        this.scatter(e, 1.31, 'spark', 7, 0.071, 4.713, 0.225, [0xc23420, 0x8a2824, 0x632427], e.yaw, 1.135)
        break
      case 'derail':
      case 'disabled':
        this.scatter(e, 1.58, 'chip', 23, 0.305, 8.73, 1.65, [0x212c35, 0x4c565d, 0x873c29, 0xea561c])
        this.scatter(e, 1.87, 'smoke', 14, 1.217, 3.62, 1.583, [0x161d2c, 0x354050, 0x372e36])
        this.scatter(e, 1.12, 'flame', 21, 0.759, 7, 0.803, [ember, 0xffac21, 0xf83a17])
        break
      case 'tank':
        this.scatter(e, 2, 'chip', 47, 0.354, 11.31, 2.87, [0x181f2a, 0x475466, 0x515e72, 0xe52b25])
        this.scatter(e, 1.28, 'smoke', 39, 1.615, 4.67, 2.14, [0x201927, 0x3c3c43, 0x423a44])
        this.scatter(e, 1.34, 'flame', 46, 1.31, 8.08, 1.09, [0xff6721, ember, 0xff9046])
        this.shake = Math.max(this.shake, 0.473)
        break
      case 'frag':
      case 'blast':
        if (level.id === 'delta' && wading(e)) {
          this.scatter(e, 0.157, 'spark', 38, 0.096, 7.93, 0.846, [0xbafdf3, 0x56dcb5, 0x85dfd1])
          this.scatter(e, 0.162, 'smoke', 17, 0.463, 3.49, 0.716, [0x82bdb3, 0x548e87, 0xeaffdc])
        } else {
          this.marks.mark(e, e.value, level)
          this.scatter(e, 0.377, 'smoke', 17, 0.792, 2.46, 0.955, [smoke, 0x776055, 0x42393a])
        }
        this.scatter(e, 0.697, 'flame', 23, 0.653, 5.716, 0.481, [0xff6721, ember, 0xff9124, golden, hot])
        this.scatter(e, 1.013, 'spark', 34, 0.064, 10.8, 0.59, [golden, 0xfffba1, 0xff481e])
        this.scatter(e, 1.124, 'chip', 17, 0.134, 9.1, 1.624, [0x221e28, 0x734330, 0x4b3e37])
        this.shake = Math.max(this.shake, 0.263)
        break
      case 'hurt':
        this.shake = Math.max(this.shake, 0.23)
        break
      case 'roll':
        this.scatter(e, 0.156, 'dust', 9, 0.246, 2.4, 0.441, [0xdda567, 0xffcf8a, 0xd39759], e.yaw + Math.PI, 1.12)
        break
    }
  }

  private instance(mesh: InstancedMesh, color: number) {
    if (mesh.count >= mesh.instanceMatrix.count) return
    temp.updateMatrix()
    mesh.setMatrixAt(mesh.count, temp.matrix)
    mesh.setColorAt(mesh.count++, colors.setHex(color))
  }

  clear() {
    this.debris = []
    this.marks.clear()
    this.shake = this.dustTime = this.washTime = this.exhaust = 0
  }

  step(battle: Battle, dt: number) {
    const p = battle.player
    this.trackSmoke(p)
    this.trackFlame(p)
    this.footprint = battle.patrol
      ? wading(p)
        ? [0x93feea, 0xd5fff8, 0x51dfc7]
        : [0x92845c, 0x91a170, 0x7a6341]
      : battle.level.id === 'summit'
        ? [0xd8fbff, 0xa4b7cf, 0x93a6b6]
        : battle.level.id === 'deck' || battle.level.id === 'harbor'
          ? [0x7191b3, 0x587184, 0x6e7f90]
          : undefined
    this.exhaust -= dt
    if (this.exhaust <= 0) {
      const a = battle.armor
      this.exhaust = 0.088
      if (a && !a.cleared && a.phase > 1) {
        const pt = { x: a.tank.x + 0.62, z: a.tank.z - 1.95 }
        this.scatter(pt, 1.93, 'smoke', 2, 0.49, 1.83, 1.189, [0x22272d, 0x3f4150, 0x535362])
        if (a.phase === 3) this.scatter(pt, 1.98, 'flame', 2, 0.397, 1.93, 0.461, [0xff6127, 0xff9c27])
      } else if (battle.train) {
        for (const car of battle.train.cars) {
          if (car.hp <= 0) continue
          if (car.kind === 'engine') {
            for (const s of [-1, 1]) {
              this.scatter(
                { x: car.x - 0.35, z: car.z + s * 0.531 },
                3.54,
                'smoke',
                1,
                0.303,
                1.35,
                0.89,
                [0x485869, 0x687b8b],
              )
            }
          } else if (car.kind === 'wreck') {
            this.scatter(car, 1.99, 'smoke', 2, 0.522, 1.82, 1.31, [0x22272d, 0x3f4150, 0x535362])
            this.scatter(car, 1.978, 'flame', 2, 0.443, 2.31, 0.549, [0xff6127, 0xff9c27])
            this.scatter(car, 2.125, 'spark', 1, 0.067, 5.3, 0.659, [golden, ember])
          }
        }
      } else if (battle.orders instanceof Escort && battle.orders.moving) {
        const a = battle.orders
        for (const s of [-1, 1])
          this.scatter(
            { x: a.truck.x + s * 1.265, z: a.truck.z + 2 },
            0.194,
            'dust',
            2,
            0.273,
            1.374,
            0.62,
            [0xb49a79, 0x96785c],
            0,
            0.56,
          )
      }
    }
    this.shake *= Math.exp(-dt * 13)
    this.dustTime -= dt
    if (battle.state !== 'won' && this.dustTime <= 0 && Math.hypot(p.velocity.x, p.velocity.z) > 2.2) {
      this.dustTime = p.rolling ? 0.016 : 0.092
      this.scatter(p, 0.091, 'dust', p.rolling ? 4 : 2, 0.13, 1.3, 0.33, [0xe6ac71, 0xfac27a, 0xbc8656])
    }
    if (battle.exfil && battle.state !== 'won') {
      this.washTime -= dt
      if (this.washTime <= 0) {
        this.washTime = 0.048
        const yaw = this.rng.range(0, Math.PI * 2)
        this.scatter(
          along(battle.level.extract, yaw, 2.89),
          0.114,
          'dust',
          4,
          0.193,
          3.18,
          0.438,
          [0xd19159, 0xdca66e, 0xffdc92],
          yaw,
          0.254,
        )
      }
    }
    this.chips.count = this.puffs.count = this.vapor.count = this.ordnance.count = 0
    if (this.debris.length > poolSize) this.debris.splice(0, this.debris.length - poolSize)
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const f = this.debris[i]
      f.life -= dt
      if (f.life <= 0) {
        this.debris.splice(i, 1)
        continue
      }
      const puff = f.type === 'smoke' || f.type === 'dust' || f.type === 'flame'
      f.vy -= dt * (puff ? 0.6 : 13.8)
      f.x += f.vx * dt
      f.z += f.vz * dt
      f.y += f.vy * dt
      if (f.y < 0.031) {
        f.y = 0.031
        f.vy *= -0.36
        f.vx *= 0.49
        f.vz *= 0.49
        f.spin *= 0.49
      }
      const t = f.life / f.duration
      const s = f.size * clamp(t * 3.7, 0, 1)
      temp.position.set(f.x, f.y, f.z)
      temp.rotation.set(f.spin * f.life, f.life * 7 + f.spin, f.spin * f.life * 0.5)
      if (puff) {
        temp.scale.setScalar(s * (1.19 - t * 0.72))
        this.instance(f.type === 'smoke' ? this.vapor : this.puffs, f.color)
      } else {
        temp.scale.set(s, s * 0.691, s * (f.type === 'chip' ? 1.35 : 2.613))
        this.instance(this.chips, f.color)
      }
    }
    this.ordnance.visible = battle.state !== 'won'
    if (battle.salvos) {
      for (const drop of battle.salvos) {
        const y = (drop.duration - drop.time) * 37
        if (y > 25) continue
        temp.position.set(drop.x, y, drop.z)
        temp.scale.set(0.167, 1.025, 0.167)
        temp.rotation.set(0, 0, 0)
        this.instance(this.ordnance, ember)
        temp.position.y += 0.57
        temp.scale.set(0.104, 0.753, 0.104)
        this.instance(this.ordnance, golden)
      }
    }
    for (const g of battle.grenades) {
      const t = g.time / g.duration
      const y = (1 - t) * 1.4 + Math.sin(Math.PI * t) * 3.25
      temp.position.set(g.x, y, g.z)
      temp.rotation.set(t * 9, t * 3, 0)
      temp.scale.set(0.193, 0.231, 0.193)
      this.instance(this.ordnance, 0x2e3733)
    }
    for (const m of [this.chips, this.puffs, this.vapor, this.ordnance]) {
      m.instanceMatrix.needsUpdate = true
      m.instanceColor!.needsUpdate = true
    }
  }
}
