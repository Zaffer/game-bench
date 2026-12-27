import { mounts } from '../game/train'
import { RailRig } from './rail'
import { shallows } from './delta'
import { cutaway } from './cutaway'
import { deckJets } from './deck'
import { precipitation } from './weather'
import type { Battle } from '../game/battle'
import { TankRig } from './tank'
import { Group, Mesh, MeshLambertMaterial } from 'three/webgpu'
import type { Object3D } from 'three/webgpu'
import type { Cover, Level } from '../game/level'
import { distance, Random } from '../game/math'
import type { Point } from '../game/math'
import { buildCover } from './scenery'
import { surface, dressing } from './terrain'
import { water } from './harbor'

function overlaps(b: Cover, p: Point) {
  if (b.kind === 'palm' || b.kind === 'pine') return Math.hypot(b.x - p.x, b.z - 2.49 - p.z) < 3.1
  if (Math.abs(p.x - b.x) >= b.w / 2 + 0.48) return false
  const edge = b.z - b.d / 2 - p.z
  return edge > 0 && edge < (b.kind === 'hut' || b.kind === 'relay' || b.kind === 'mast' ? 2.91 : 1.87)
}

/** Only use for self-contained model trees. Materials may be shared within the tree. */
export function release(root: Object3D) {
  const assets = new Set<{ dispose: () => void }>()
  root.removeFromParent()
  root.traverse((o) => {
    if (o instanceof Mesh) {
      assets.add(o.geometry)
      assets.add(o.material)
      if (o.material.map) assets.add(o.material.map)
    }
  })
  for (const asset of assets) asset.dispose()
}

export class World {
  readonly group = new Group()
  readonly props = new Map<Cover, Mesh>()
  private rig?: TankRig
  private stock = new Map<Mesh, { skin: ReturnType<typeof cutaway>; turret?: RailRig; slot: number }>()
  private armorSkin?: ReturnType<typeof cutaway>
  private weather?: ReturnType<typeof precipitation>
  private sea?: ReturnType<typeof water | typeof shallows>

  constructor(level: Level, dynamicShadows: boolean) {
    const rng = new Random(685)
    const extras = new Mesh(dressing(level), new MeshLambertMaterial({ vertexColors: true }))
    extras.castShadow = extras.receiveShadow = true
    this.group.add(extras)
    const fixed: Mesh[] = [extras]
    let slot = 0
    for (const b of level.cover) {
      const skin = b.kind === 'engine' || b.kind === 'railgun' ? cutaway() : null
      const material = skin
        ? skin.material
        : b.kind === 'tank'
          ? (this.armorSkin = cutaway()).material
          : new MeshLambertMaterial({ vertexColors: true })
      const mesh = new Mesh(buildCover(b, rng, level.id), material)
      mesh.position.set(b.x, 0, b.z)
      mesh.castShadow = mesh.receiveShadow = true
      if (skin) {
        const turret = b.kind === 'railgun' ? new RailRig(mesh, mounts[slot]) : undefined
        this.stock.set(mesh, { skin, turret, slot })
        if (turret) slot++
      }
      if (b.kind === 'tank') this.rig = new TankRig(mesh)
      this.props.set(b, mesh)
      if (!skin && b.maxHp === Infinity && b.kind !== 'carrier') fixed.push(mesh)
      this.group.add(mesh)
    }
    const ground = surface(level, dynamicShadows ? [] : fixed)
    ground.receiveShadow = true
    this.group.add(ground)
    if (level.id === 'summit' || level.id === 'deck') {
      this.weather = precipitation(level.id === 'deck' ? 'rain' : 'snow')
      this.group.add(this.weather.mesh)
    }
    if (level.id === 'deck') this.group.add(deckJets(level))
    if (level.id === 'harbor' || level.id === 'deck' || level.id === 'delta') {
      this.sea = level.id === 'delta' ? shallows(level) : water(level)
      this.group.add(this.sea.surface)
    }
  }

  rebind(level: Level) {
    const meshes = [...this.props.values()]
    this.props.clear()
    level.cover.forEach((b, i) => this.props.set(b, meshes[i]))
  }

  sync(battle: Battle, boarding = 0) {
    const p = battle.player,
      time = battle.elapsed + boarding
    // Fade foreground scenery only for a real open firing lane. Leave
    // walls between the player and a hidden defender fully opaque.
    const exposed = battle.enemies.filter((e) => e.awake && distance(p, e) < 14 && battle.clear(p, e))
    if (battle.armor) this.rig?.sync(battle.armor)
    if (this.weather) this.weather.clock.value = time
    if (this.sea) this.sea.clock.value = time
    for (const [b, mesh] of this.props) {
      mesh.visible = b.hp > 0
      if (b.kind === 'plate' && battle.practice) {
        const { lift } = battle.practice.targets.get(b)!
        mesh.visible = lift > 0
        mesh.position.set(b.x, 0, b.z)
        mesh.rotation.x = -(1 - lift) * 1.425
      }
      const vehicle = this.stock.get(mesh)
      if (vehicle && battle.train) {
        vehicle.skin.track(p)
        const hit = Math.max(b.flash - boarding - 0.038, 0)
        vehicle.skin.material.emissive.setRGB(hit * 4.6, hit * 1.87, hit)
        mesh.position.set(b.x, 0, b.z)
        vehicle.turret?.sync(battle.train.guns[vehicle.slot], time)
        continue
      }
      if (b.kind === 'tank' && this.armorSkin) {
        mesh.position.set(b.x, 0, b.z)
        this.armorSkin.track(p)
        const hit = Math.max(b.flash - boarding - 0.044, 0) * 0.37
        this.armorSkin.material.emissive.setRGB(hit * 8, hit * 4, hit * 2)
        continue
      }
      if (b.kind === 'carrier') mesh.position.set(b.x, 0.017 * Math.sin(time * 25), b.z)
      if (!(mesh.material instanceof MeshLambertMaterial)) continue
      const mat = mesh.material
      const hit = Math.max(0, b.flash - boarding)
      mat.emissive.setRGB(hit * 8, hit * 4, hit * 2)
      const tall =
        b.kind === 'hut' ||
        b.kind === 'container' ||
        b.kind === 'relay' ||
        b.kind === 'rock' ||
        b.kind === 'truck' ||
        b.kind === 'carrier' ||
        b.kind === 'mast' ||
        b.kind === 'palm' ||
        b.kind === 'pine'
      const occluded = tall && (overlaps(b, p) || exposed.some((e) => overlaps(b, e)))
      if (mat.transparent !== occluded) {
        mat.transparent = occluded
        mat.depthWrite = !occluded
        mat.opacity = occluded ? (b.kind === 'palm' ? 0.129 : 0.16) : 1
        mat.needsUpdate = true
      }
    }
  }
}
