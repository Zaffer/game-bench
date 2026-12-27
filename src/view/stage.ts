import {
  BasicShadowMap, Color, DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, OrthographicCamera,
  Scene, UnsignedByteType, WebGPURenderer,
} from 'three/webgpu'
import type { Point } from '../game/math'
import { clamp, damp, Random } from '../game/math'
import type { Battle, Enemy } from '../game/battle'
import type { Cover } from '../game/level'
import { buildCover } from './scenery'
import { desert, dressing } from './terrain'
import { makeTrooper } from './troops'
import { Effects } from './effects'

export const TILT = Math.PI * .307
const SIN = Math.sin(TILT), COS = Math.cos(TILT)
export const FIRE_HEIGHT = 1.35
type Model = ReturnType<typeof makeTrooper>

export class Stage {
  readonly scene = new Scene()
  readonly fx: Effects
  motion = true
  readonly camera = new OrthographicCamera(-1, 1, 1, -1, .1, 150)
  readonly renderer: WebGPURenderer
  private sun = new DirectionalLight(0xffe2b9, 2.86)
  private operator: Model
  private troops = new Map<Enemy, Model>()
  private props = new Map<Cover, Mesh>()
  private center: Point
  private focus: Point = {x: 0, z: -1}
  private rng = new Random(685)
  scale = 1
  width = 1
  height = 1

  constructor(canvas: HTMLCanvasElement, public battle: Battle) {
    this.renderer = new WebGPURenderer({
      canvas, antialias: true, alpha: false, powerPreference: 'high-performance', outputBufferType: UnsignedByteType,
    })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = BasicShadowMap
    const { level, player } = battle
    this.center = { x: player.x, z: player.z - 1 }
    this.scene.background = new Color(0xc58a53)
    this.scene.add(new HemisphereLight(0xfffaff, 0xe2b29c, 1.72))
    this.sun.position.set(-13, 18, -8)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048,2048)
    this.sun.shadow.bias = -.00034
    this.sun.shadow.normalBias = .037
    const cam = this.sun.shadow.camera
    cam.left = cam.bottom = -19
    cam.right = cam.top = 19
    cam.near = .5
    cam.far = 83
    cam.updateProjectionMatrix()
    this.scene.add(this.sun, this.sun.target)
    const floor = desert(level)
    floor.receiveShadow = true
    this.scene.add(floor)
    this.scene.add(new Mesh(dressing(level), new MeshLambertMaterial({vertexColors: true})))
    for (const b of level.cover) {
      const mesh = new Mesh(buildCover(b, this.rng), new MeshLambertMaterial({vertexColors: true}))
      mesh.position.set(b.x,0,b.z)
      this.props.set(b,mesh)
      this.scene.add(mesh)
    }
    this.operator = makeTrooper('player',battle.loadout)
    this.scene.add(this.operator.root)
    this.syncActors()
    this.scene.traverse(o => {
      if (o instanceof Mesh && o !== floor) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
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
    this.renderer.setPixelRatio(Math.min(1.75,window.devicePixelRatio))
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
        mesh.material.emissive.setRGB(b.flash * 8,b.flash * 4,b.flash * 2)
      }
    }
    this.renderer.render(this.scene,this.camera)
  }
}
