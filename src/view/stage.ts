import { Wingman } from './wingman'
import {
  PCFShadowMap,
  Color,
  DirectionalLight,
  HemisphereLight,
  OrthographicCamera,
  Scene,
  UnsignedByteType,
  WebGPURenderer,
} from 'three/webgpu'
import type { Point } from '../game/math'
import type { Outfit } from '../progress'
import type { Graphics } from '../profile'
import { clamp, damp, distance, Random } from '../game/math'
import type { Battle } from '../game/battle'
import { release, World } from './world'
import { Platoon } from './platoon'
import { operator, ranger } from './troops'
import { StrikeView } from './strike'
import { Airlift } from './airlift'
import { Markers } from './markers'
import { FieldShadows } from './shadows'
import { Effects } from './effects'
import { TILT, FIRE_HEIGHT } from './projection'

const SIN = Math.sin(TILT),
  COS = Math.cos(TILT)

export interface Quality {
  msaa: boolean
  shadows: number
  pixelRatio: number
  maxPixels?: number
}

export async function chooseQuality(preset: Graphics = 'auto'): Promise<Quality> {
  // The DOM, reticle and hit feedback stay at native resolution for all
  // presets. Only the WebGPU scene pays the cost of a high sample count.
  const high = { msaa: true, shadows: 2048, pixelRatio: Math.min(1.75, devicePixelRatio), maxPixels: 3700000 }
  if (preset === 'high') return high
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null)
  const software = !adapter || adapter.info?.isFallbackAdapter || adapter.info?.architecture === 'swiftshader'
  if (preset === 'performance')
    return { msaa: false, shadows: 0, pixelRatio: 1, maxPixels: software ? 465000 : 1150000 }
  if (software) return { msaa: false, shadows: 0, pixelRatio: 1, maxPixels: 690000 }
  if (matchMedia('(pointer:coarse)').matches) {
    return { msaa: true, shadows: 0, pixelRatio: Math.min(1.55, devicePixelRatio), maxPixels: 1490000 }
  }
  return high
}

function makeRenderer(canvas: HTMLCanvasElement, quality: Quality, forceWebGL = false) {
  const renderer = new WebGPURenderer({
    canvas,
    forceWebGL,
    antialias: quality.msaa,
    alpha: false,
    powerPreference: 'high-performance',
    outputBufferType: UnsignedByteType,
  })
  renderer.shadowMap.enabled = !!quality.shadows
  renderer.shadowMap.type = PCFShadowMap
  return renderer
}

export class Stage {
  readonly scene = new Scene()
  readonly fx: Effects
  motion = true
  lead = true
  readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 150)
  renderer: WebGPURenderer
  private sun = new DirectionalLight(0xffe2b9, 2.86)
  private wingman?: Wingman
  private strike = new StrikeView()
  private airlift = new Airlift()
  get departing() {
    return this.battle.state === 'won' && !this.battle.practice
  }
  get departed() {
    return this.airlift.departed
  }
  private markers = new Markers()
  private decals?: FieldShadows
  private patrol: ReturnType<typeof ranger>[] = []
  private operator: ReturnType<typeof operator>
  private platoon = new Platoon(this.scene)
  private world: World
  private sky = new HemisphereLight()
  private center: Point
  private focus: Point = { x: 0, z: -1 }
  private rng = new Random(685)
  private wide = 0
  scale = 1
  width = 1
  height = 1

  constructor(
    canvas: HTMLCanvasElement,
    public battle: Battle,
    private quality: Quality = { msaa: true, shadows: 2048, pixelRatio: Math.min(1.75, devicePixelRatio) },
    public outfit: Outfit = 'dune',
  ) {
    this.renderer = makeRenderer(canvas, quality)
    const { level, player } = battle
    this.center = { x: player.x, z: player.z - 1 }
    this.scene.background = new Color(0xc58a53)
    this.scene.add(this.sky)
    this.sun.position.set(-13, 18, -8)
    this.sun.castShadow = !!quality.shadows
    this.sun.shadow.mapSize.set(quality.shadows, quality.shadows)
    this.sun.shadow.bias = -0.00034
    this.sun.shadow.normalBias = 0.037
    const cam = this.sun.shadow.camera
    cam.left = cam.bottom = -19
    cam.right = cam.top = 19
    cam.near = 0.5
    cam.far = 83
    cam.updateProjectionMatrix()
    this.scene.add(this.sun, this.sun.target)
    this.world = new World(level, !!quality.shadows)
    this.setLighting()
    this.operator = operator(battle.loadout, outfit)
    this.scene.add(this.world.group, this.operator.root)
    this.syncActors(0)
    if (!quality.shadows) {
      this.decals = new FieldShadows()
      this.scene.add(this.decals.mesh)
    }
    this.scene.add(this.markers.root, this.airlift.root, this.strike.root)
    this.fx = new Effects(this.scene)
    this.resize()
  }

  private setLighting() {
    const port = this.battle.level.id === 'harbor'
    this.sky.color.setHex(port ? 0xc1dcff : 0xfffaff)
    this.sky.groundColor.setHex(port ? 0x8294cb : 0xe2b29c)
    this.sky.intensity = port ? 1.53 : 1.72
    this.sun.color.setHex(port ? 0xffd0ba : 0xffe2b9)
    this.sun.intensity = port ? 2.49 : 2.86
    if (this.battle.level.id === 'deck') {
      this.sky.color.setHex(0xa5cefc)
      this.sky.groundColor.setHex(0x758abd)
      this.sky.intensity = 1.89
      this.sun.color.setHex(0xffc59b)
      this.sun.intensity = 2.195
    }
    if (this.battle.level.id === 'summit') {
      this.sky.color.setHex(0xcdedff)
      this.sky.groundColor.setHex(0x879ec7)
      this.sky.intensity = 1.51
      this.sun.color.setHex(0xffedd4)
      this.sun.intensity = 2.36
    }
    if (this.battle.level.id === 'terminal') {
      this.sky.color.setHex(0xc0ceff)
      this.sky.groundColor.setHex(0x686794)
      this.sky.intensity = 1.39
      this.sun.color.setHex(0xacd6ff)
      this.sun.intensity = 2.12
    }
    if (this.battle.level.id === 'delta') {
      this.sky.color.setHex(0xd8faff)
      this.sky.groundColor.setHex(0x6fb487)
      this.sky.intensity = 1.61
      this.sun.color.setHex(0xffedaf)
      this.sun.intensity = 2.927
    }
    if (this.battle.level.id === 'canyon') {
      this.sky.color.setHex(0xfad5c9)
      this.sky.groundColor.setHex(0xf99c71)
      this.sun.color.setHex(0xffd19e)
      this.sun.intensity = 3.75
    }
  }

  async init() {
    await this.renderer.init()
    this.render(0)
    this.renderer.domElement.dataset.backend = 'isWebGPUBackend' in this.renderer.backend ? 'webgpu' : 'webgl2'
  }

  /** Reupload the existing scene, including half-destroyed cover, moving
   * vehicles and particles. A fresh canvas can switch graphics APIs. */
  async reconnect(canvas: HTMLCanvasElement, forceWebGL: boolean) {
    this.renderer.onDeviceLost = () => {}
    await this.renderer.dispose()
    this.renderer = makeRenderer(canvas, this.quality, forceWebGL)
    this.resize()
    await this.init()
  }

  resize() {
    this.width = window.innerWidth
    this.height = window.innerHeight
    const limit = this.quality.maxPixels ?? Infinity
    const maxRatio = Math.sqrt(limit / (this.width * this.height))
    this.renderer.setPixelRatio(Math.min(maxRatio, this.quality.pixelRatio))
    this.renderer.setSize(this.width, this.height, false)
    this.frameView()
  }

  private frameView() {
    this.scale = Math.min(this.width / 18, this.height / 16) * (1 - 0.226 * this.wide)
    if (this.battle.practice) this.scale = Math.min(this.width / 21.51, this.height / 18.22)
    const halfW = (this.width * 0.5) / this.scale,
      halfH = (this.height * 0.5) / this.scale
    Object.assign(this.camera, { left: -halfW, right: halfW, top: halfH, bottom: -halfH })
    this.camera.updateProjectionMatrix()
  }

  // Project input on the same horizontal plane as the weapon muzzle.
  unproject(x: number, y: number): Point {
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
    const dx = at.x - p.x,
      dz = at.z - p.z
    // Keep the camera close to the operator even on rapid aim reversals.
    // Screen-space caps also bound movement on narrow portrait displays.
    const xLimit = Math.min(0.95, this.width / (24 * this.scale))
    const zLimit = Math.min(0.803, this.height / (24 * this.scale * SIN))
    this.focus.x = this.lead ? clamp(dx * 0.093, -xLimit, xLimit) : 0
    this.focus.z = this.lead ? clamp(dz * 0.093, -zLimit, zLimit) : 0
  }

  private syncActors(boarding: number) {
    const battle = this.battle
    // Boarding continues after the final tick. Reset the visual pose so a
    // hit, reload or roll at the edge of the pad doesn't last the whole lift.
    const actor = this.departing
      ? {
          ...battle.player,
          flash: 0,
          recoil: 0,
          rolling: 0,
          reload: 0,
          velocity: { x: 0, z: 0 },
        }
      : battle.player
    const time = battle.elapsed + boarding
    this.operator.sync(actor, time)
    battle.patrol?.team.forEach((r, i) => {
      if (!this.patrol[i]) {
        this.patrol[i] = ranger()
        this.scene.add(this.patrol[i].root)
      }
      this.patrol[i].sync(boarding ? { ...r, recoil: 0, velocity: { x: 0, z: 0 } } : r, time)
    })
    if (battle.drone && !this.wingman) {
      this.wingman = new Wingman()
      this.scene.add(this.wingman.body)
    }
    if (this.wingman) this.wingman.sync(battle.drone, time)
    this.platoon.sync(battle, boarding)
  }

  restart(battle: Battle, outfit = this.outfit) {
    this.outfit = outfit
    release(this.operator.root)
    this.platoon.clear()
    for (const r of this.patrol) release(r.root)
    this.patrol.length = 0
    this.fx.clear()
    if (this.battle.level.id !== battle.level.id) {
      release(this.world.group)
      this.world = new World(battle.level, !!this.quality.shadows)
      this.scene.add(this.world.group)
    } else this.world.rebind(battle.level)
    this.battle = battle
    this.setLighting()
    this.operator = operator(battle.loadout, outfit)
    this.scene.add(this.operator.root)
    this.center = { x: battle.player.x, z: battle.player.z - 1 }
    this.focus = { x: 0, z: -1 }
    this.wide = 0
    this.frameView()
    this.render(0)
  }

  /** Rewind a finished battle without rebuilding terrain or uploading new rigs. */
  review(battle: Battle, airTime: number) {
    this.platoon.clear()
    this.fx.clear()
    this.world.rebind(battle.level)
    this.battle = battle
    this.airlift.rewind(airTime)
    for (const { root } of [this.operator, ...this.patrol]) {
      root.visible = true
      root.rotation.set(0, 0, 0)
    }
    this.center = { x: battle.player.x, z: battle.player.z - 0.8 }
    this.focus = { x: 0, z: 0 }
    this.wide = battle.exfil ? clamp((12 - distance(battle.player, battle.level.extract)) / 7, 0, 1) : 0
    this.frameView()
    this.render(0)
  }

  render(dt: number) {
    const p = this.battle.player
    const c = this.center
    // Widen the view on approach so defenders and the arriving transport
    // stay in frame. Leave the normal field of view alone during the raid.
    const approach = this.battle.exfil ? clamp((12 - distance(p, this.battle.level.extract)) / 7, 0, 1) : 0
    if (this.wide !== approach) {
      this.wide = damp(this.wide, approach, 4.21, dt)
      if (Math.abs(this.wide - approach) < 0.001) this.wide = approach
      this.frameView()
    }
    c.x = damp(c.x, p.x + this.focus.x, 8, dt)
    c.z = damp(c.z, p.z - 0.8 + this.focus.z * (1 - this.wide * 0.65) - this.wide * 1.74, 8, dt)
    if (this.battle.practice) c.x = c.z = 0
    this.camera.position.set(c.x, 45 * SIN, c.z + 45 * COS)
    this.camera.lookAt(c.x, 0, c.z)
    this.fx.step(this.battle, dt)
    if (this.motion && this.fx.shake > 0.002) {
      this.camera.position.x += this.rng.range(-1, 1) * this.fx.shake
      this.camera.position.z += this.rng.range(-1, 1) * this.fx.shake
    }
    this.sun.position.set(c.x - 26, 36, c.z - 16)
    this.sun.target.position.set(c.x, 0, c.z)
    // The run is over, but in-flight effects, falling troops and weather
    // finish in real time without advancing the score, AI or replay.
    const boarding = this.departing ? this.airlift.boardingTime + dt : 0
    this.syncActors(boarding)
    this.world.sync(this.battle, boarding)
    this.strike.sync(p, this.battle.strike, boarding)
    this.markers.sync(this.battle)
    this.markers.root.visible = this.battle.state !== 'won'
    this.airlift.sync(this.battle, dt, this.operator.root, this.patrol)
    this.decals?.sync(this.battle, this.world.props, this.platoon.active, boarding)
    this.renderer.render(this.scene, this.camera)
  }
}
