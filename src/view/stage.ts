import {
  PCFShadowMap, Color, DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, OrthographicCamera,
  Scene, UnsignedByteType, WebGPURenderer,
} from 'three/webgpu'
import type { Point } from '../game/math'
import { clamp, damp, Random } from '../game/math'
import type { Battle, Enemy } from '../game/battle'
import type { Cover } from '../game/level'
import { buildCover } from './scenery'
import { desert, dressing } from './terrain'
import { makeTrooper } from './troops'
import { StrikeView } from './strike'
import { Airlift } from './airlift'
import { Markers } from './markers'
import { FieldShadows } from './shadows'
import { Effects } from './effects'

export const TILT = Math.PI * .307
const SIN = Math.sin(TILT), COS = Math.cos(TILT)
export const FIRE_HEIGHT = 1.35
type Model = ReturnType<typeof makeTrooper>

export interface Quality {
  msaa: boolean
  shadows: number
  pixelRatio: number
  maxPixels?: number
}

export async function chooseQuality(): Promise<Quality> {
  // Probe before creating the canvas context so software adapters never pay for MSAA.
  const adapter = await navigator.gpu?.requestAdapter({powerPreference:'high-performance'}).catch(()=>null)
  const software = !adapter || adapter.info?.isFallbackAdapter || adapter.info?.architecture === 'swiftshader'
  return software
    ? {msaa:false, shadows:0, pixelRatio:1, maxPixels:690000}
    : {msaa:true, shadows:2048, pixelRatio:Math.min(1.75,devicePixelRatio), maxPixels:3700000}
}

export class Stage {
  readonly scene = new Scene()
  readonly fx: Effects
  motion = true
  readonly camera = new OrthographicCamera(-1, 1, 1, -1, .1, 150)
  readonly renderer: WebGPURenderer
  private sun = new DirectionalLight(0xffe2b9, 2.86)
  private strike = new StrikeView()
  private airlift = new Airlift()
  private markers = new Markers()
  private decals?: FieldShadows
  private operator: Model
  private troops = new Map<Enemy, Model>()
  private props = new Map<Cover, Mesh>()
  private center: Point
  private focus: Point = {x: 0, z: -1}
  private rng = new Random(685)
  scale = 1
  width = 1
  height = 1

  constructor(canvas: HTMLCanvasElement, public battle: Battle,
    private quality: Quality = {msaa:true, shadows:2048,pixelRatio:Math.min(1.75,devicePixelRatio)}) {
    this.renderer = new WebGPURenderer({
      canvas, antialias: quality.msaa, alpha: false, powerPreference: 'high-performance', outputBufferType: UnsignedByteType,
    })
    this.renderer.shadowMap.enabled = !!quality.shadows
    this.renderer.shadowMap.type = PCFShadowMap
    const { level, player } = battle
    this.center = { x: player.x, z: player.z - 1 }
    this.scene.background = new Color(0xc58a53)
    this.scene.add(new HemisphereLight(0xfffaff, 0xe2b29c, 1.72))
    this.sun.position.set(-13, 18, -8)
    this.sun.castShadow = !!quality.shadows
    this.sun.shadow.mapSize.set(quality.shadows,quality.shadows)
    this.sun.shadow.bias = -.00034
    this.sun.shadow.normalBias = .037
    const cam = this.sun.shadow.camera
    cam.left = cam.bottom = -19
    cam.right = cam.top = 19
    cam.near = .5
    cam.far = 83
    cam.updateProjectionMatrix()
    this.scene.add(this.sun, this.sun.target)
    const extras = new Mesh(dressing(level), new MeshLambertMaterial({vertexColors: true}))
    this.scene.add(extras)
    const fixed: Mesh[] = [extras]
    for (const b of level.cover) {
      const mesh = new Mesh(buildCover(b, this.rng), new MeshLambertMaterial({vertexColors: true}))
      mesh.position.set(b.x,0,b.z)
      this.props.set(b,mesh)
      if (!isFinite(b.maxHp)) fixed.push(mesh)
      this.scene.add(mesh)
    }
    const floor = desert(level,quality.shadows ? [] : fixed)
    floor.receiveShadow = true
    this.scene.add(floor)
    this.operator = makeTrooper('player',battle.loadout)
    this.scene.add(this.operator.root)
    this.syncActors()
    this.scene.traverse(o => {
      if (o instanceof Mesh && o !== floor) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    if (!quality.shadows) {
      this.decals = new FieldShadows()
      this.scene.add(this.decals.mesh)
    }
    this.scene.add(this.markers.root,this.airlift.root,this.strike.root)
    this.fx = new Effects(this.scene)
    this.resize()
  }

  async init() {
    await this.renderer.init()
    this.renderer.domElement.dataset.backend = 'isWebGPUBackend' in this.renderer.backend ? 'webgpu' : 'webgl2'
    this.render(0)
  }

  resize() {
    this.width = window.innerWidth
    this.height = window.innerHeight
    const limit = this.quality.maxPixels ?? Infinity
    const maxRatio = Math.sqrt(limit / (this.width * this.height))
    this.renderer.setPixelRatio(Math.min(maxRatio,this.quality.pixelRatio))
    this.renderer.setSize(this.width,this.height,false)
    this.scale = Math.min(this.width / 18, this.height / 16)
    const halfW = this.width * .5 / this.scale, halfH = this.height * .5 / this.scale
    Object.assign(this.camera,{left: -halfW, right: halfW, top: halfH, bottom: -halfH})
    this.camera.updateProjectionMatrix()
  }

  // Project input on the same horizontal plane as the weapon muzzle.
  world(x: number, y: number): Point {
    return {
      x: this.center.x + (x - this.width / 2) / this.scale,
      z: this.center.z + ((y - this.height / 2) / this.scale + FIRE_HEIGHT * COS) / SIN,
    }
  }

  screen(p: Point, height: number) {
    return {
      x: this.width / 2 + (p.x - this.center.x) * this.scale,
      y: this.height / 2 + ((p.z - this.center.z) * SIN - height * COS) * this.scale,
    }
  }

  aim(at: Point) {
    const p = this.battle.player
    const dx = at.x - p.x, dz = at.z - p.z
    this.focus.x = clamp(dx * .215, -2.45, 2.45)
    this.focus.z = clamp(dz * .215, -2.1, 2.1)
  }

  private syncActors() {
    const battle = this.battle
    this.operator.sync(battle.player,battle.elapsed)
    for (const e of battle.enemies) {
      let model = this.troops.get(e)
      if (!model) {
        model = makeTrooper(e.role, e.role === 'sniper' ? 'marksman' : e.role === 'rusher' ? 'smg' : 'carbine')
        model.root.traverse(o => {
          if (o instanceof Mesh) o.castShadow = o.receiveShadow = true
        })
        this.scene.add(model.root)
        this.troops.set(e, model)
      }
      model.sync(e,battle.elapsed)
    }
    for (const [e, model] of this.troops) {
      if (e.hp <= 0) {
        this.discard(model)
        this.troops.delete(e)
      }
    }
  }

  private discard(model: Model) {
    this.scene.remove(model.root)
    model.root.traverse(o => {
      if (o instanceof Mesh) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
  }

  restart(battle: Battle) {
    this.discard(this.operator)
    for (const model of this.troops.values()) this.discard(model)
    this.troops.clear()
    this.fx.clear()
    this.battle = battle
    this.operator = makeTrooper('player',battle.loadout)
    this.operator.root.traverse(o => {
      if (o instanceof Mesh) o.castShadow = o.receiveShadow = true
    })
    this.scene.add(this.operator.root)
    const meshes = [...this.props.values()]
    this.props.clear()
    battle.level.cover.forEach((b,i) => this.props.set(b,meshes[i]))
    this.center = { x:battle.player.x, z:battle.player.z-1 }
    this.focus = { x:0,z:-1 }
    this.render(0)
  }

  render(dt: number) {
    const p = this.battle.player
    const c = this.center
    c.x = damp(c.x, p.x + this.focus.x, 8, dt)
    c.z = damp(c.z, p.z - .8 + this.focus.z, 8, dt)
    this.camera.position.set(c.x, 45 * SIN, c.z + 45 * COS)
    this.camera.lookAt(c.x,0,c.z)
    this.fx.step(this.battle,dt)
    if (this.motion && this.fx.shake > .002) {
      this.camera.position.x += this.rng.range(-1,1) * this.fx.shake
      this.camera.position.z += this.rng.range(-1,1) * this.fx.shake
    }
    this.sun.position.set(c.x - 26,36,c.z - 16)
    this.sun.target.position.set(c.x,0,c.z)
    this.syncActors()
    for (const [b, mesh] of this.props) {
      mesh.visible = b.hp > 0
      if (mesh.material instanceof MeshLambertMaterial) {
        const mat = mesh.material
        mat.emissive.setRGB(b.flash * 8,b.flash * 4,b.flash * 2)
        const edge = b.z - b.d/2 - p.z
        const tall = b.kind === 'hut' || b.kind === 'container' || b.kind === 'relay' || b.kind === 'rock' || b.kind === 'truck'
        const occluded = b.kind === 'palm' ? Math.hypot(b.x-p.x,b.z-2.49-p.z)<3.1 :
          tall && Math.abs(p.x-b.x) < b.w/2+.36 &&
          edge > 0 && edge < (b.kind === 'hut' || b.kind === 'relay' ? 2.91 : 1.87)
        if (mat.transparent !== occluded) {
          mat.transparent = occluded
          mat.depthWrite = !occluded
          mat.opacity = occluded ? (b.kind === 'palm' ? .129 : .16) : 1
          mat.needsUpdate = true
        }
      }
    }
    this.strike.sync(this.battle.strike)
    this.markers.sync(this.battle)
    this.airlift.sync(this.battle,dt)
    this.decals?.sync(this.battle,this.props)
    this.renderer.render(this.scene,this.camera)
  }
}
