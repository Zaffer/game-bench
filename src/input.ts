import type { Battle } from './game/battle'
import type { Command } from './game/controls'
import { angle, along, clamp, deltaAngle, distance } from './game/math'
import type { Point } from './game/math'
import type { Stage } from './view/stage'

export type Device = 'mouse' | 'keys' | 'touch' | 'pad'
interface Stick { id: number; cx: number; cy: number; value: Point }

interface Actions {
  pause: () => void
  activate: () => void
  cycle: (vertical: number, horizontal: number) => void
}
type Trigger = 'roll' | 'grenade' | 'reload' | 'strike'
const deadzone = .19

function stick(x: number, z: number, threshold = deadzone) {
  const magnitude = Math.hypot(x, z)
  const length = clamp((magnitude - threshold) / (1 - threshold), 0, 1)
  const ratio = magnitude ? length / magnitude : 0
  return { x: x * ratio, z: z * ratio }
}

export class Input {
  device: Device = 'mouse'
  active = false
  pointer = {x: innerWidth * .5, y: innerHeight * .3}
  left?: Stick
  right?: Stick
  private down = new Set<string>()
  private shots = false
  private tap=false
  private keyAim?:Point
  private padBlocked=false
  private repeatIn=0
  private direction=0
  private triggers = new Set<Trigger>()
  private buttons: boolean[] = []
  private padMove: Point = { x:0, z:0 }
  private padAim: Point = { x:0, z:0 }
  assist = true

  constructor(el: HTMLElement, private actions: Actions) {
    if (matchMedia('(pointer: coarse)').matches) this.device = 'touch'
    window.addEventListener('keydown', e => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Escape' || e.code === 'KeyP') {
        actions.pause()
        return
      }
      if (!this.active) return
      this.down.add(e.code)
      if (e.code.startsWith('Arrow')) {
        this.device = 'keys'
        this.keyAim=this.arrow()
      } else if (/^Key[WASD]$/.test(e.code) && this.device!=='mouse') this.device='keys'
      if (e.code === 'Space' || e.code === 'ShiftLeft') this.triggers.add('roll')
      if (e.code === 'KeyG' || e.code === 'KeyE') this.triggers.add('grenade')
      if (e.code === 'KeyQ') this.triggers.add('strike')
      if (e.code === 'KeyR') this.triggers.add('reload')
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    })
    window.addEventListener('keyup',e => this.down.delete(e.code))
    el.addEventListener('contextmenu', e => e.preventDefault())
    // Pointer down/up only represent the *first* button pressed and the
    // *last* released. Mouse events preserve each button in a chord.
    el.addEventListener('mousedown',e=>{
      if (!this.active || (e.target instanceof Element && e.target.closest('button'))) return
      e.preventDefault()
      this.device='mouse'
      this.pointer={x:e.clientX,y:e.clientY}
      if (e.button===0) this.shots=this.tap=true
      if (e.button===2) this.triggers.add('grenade')
    })
    window.addEventListener('mouseup',e=>{if(e.button===0) this.shots=false})
    el.addEventListener('pointerdown',e => {
      if (!this.active || (e.target instanceof Element && e.target.closest('button'))) return
      if (e.pointerType === 'touch') {
        e.preventDefault()
        this.device = 'touch'
        const side = e.clientX < innerWidth * .5 ? 'left' : 'right'
        if (!this[side]) {
          this[side] = {id: e.pointerId, cx:e.clientX, cy:e.clientY, value:{x:0,z:0}}
          el.setPointerCapture(e.pointerId)
        }
      }
    })
    window.addEventListener('pointermove',e => {
      if (!this.active) return
      if (e.pointerType === 'touch') {
        for (const s of [this.left, this.right]) if (s?.id === e.pointerId) {
          const r = this.stickSize
          s.value = stick((e.clientX - s.cx) / r, (e.clientY - s.cy) / r, .115)
        }
      } else {
        this.device = 'mouse'
        this.pointer = {x:e.clientX,y:e.clientY}
      }
    })
    const release = (e: PointerEvent) => {
      if (this.left?.id === e.pointerId) this.left = undefined
      if (this.right?.id === e.pointerId) this.right = undefined
      if (e.pointerType !== 'touch' && (e.type==='pointercancel' || !(e.buttons&1))) this.shots = false
    }
    window.addEventListener('pointerup',release)
    window.addEventListener('pointercancel',release)
    for (const b of el.querySelectorAll<HTMLElement>('[data-trigger]')) {
      b.addEventListener('pointerdown',e => {
        e.preventDefault()
        if (this.active) this.triggers.add(b.dataset.trigger as Trigger)
      })
    }
  }

  get stickSize() { return clamp(Math.min(innerWidth / 9, innerHeight / 6.2), 43, 75) }

  reset() {
    this.left = this.right = undefined
    this.shots=this.tap=false
    this.keyAim=undefined
    this.down.clear()
    this.triggers.clear()
  }

  poll() {
    if(this.padBlocked) return
    let pad:Gamepad|null|undefined
    try {
      pad=navigator.getGamepads?.().find(p => p?.connected && p.mapping==='standard' && p.axes.length>=4)
    } catch {
      // Embedded sites can disallow the gamepad API via Permissions Policy.
      this.padBlocked=true
    }
    if (!pad) {
      if (this.device==='pad') {
        this.device=matchMedia('(pointer: coarse)').matches?'touch':'mouse'
        if(this.active) this.actions.pause()
      }
      this.padMove = this.padAim = {x:0,z:0}
      this.buttons = []
      return
    }
    const held = pad.buttons.map(b => b.pressed)
    const tapped = (i: number) => held[i] && !this.buttons[i]
    this.padMove = stick(pad.axes[0],pad.axes[1])
    this.padAim = stick(pad.axes[2],pad.axes[3])
    if (this.padMove.x || this.padMove.z || this.padAim.x || this.padAim.z || held.some(Boolean)) this.device = 'pad'
    if (tapped(9) || tapped(1)) this.actions.pause()
    else if (this.active) {
      this.direction=0
      if (tapped(0) || tapped(4)) this.triggers.add('roll')
      if (tapped(5) || tapped(6)) this.triggers.add('grenade')
      if (tapped(3)) this.triggers.add('strike')
      if (tapped(2)) this.triggers.add('reload')
    } else {
      const vertical=Number(!!held[13])-Number(!!held[12]) || (Math.abs(this.padMove.z)>.6?Math.sign(this.padMove.z):0)
      const horizontal=Number(!!held[15])-Number(!!held[14]) || (Math.abs(this.padMove.x)>.6?Math.sign(this.padMove.x):0)
      const dir=vertical||horizontal*2
      if (tapped(0)) this.actions.activate()
      else if (dir && (this.direction!==dir || performance.now()>=this.repeatIn)) {
        this.actions.cycle(vertical,vertical?0:horizontal)
        this.repeatIn=performance.now()+(this.direction===dir?161:414)
      }
      this.direction=dir
    }
    this.buttons = held
  }

  private arrow() {
    const key=(code:string)=>Number(this.down.has(code))
    return {x:key('ArrowRight')-key('ArrowLeft'),z:key('ArrowDown')-key('ArrowUp')}
  }

  read(stage: Stage, battle: Battle): Command {
    const key = (code: string) => Number(this.down.has(code))
    const move = { x:key('KeyD') - key('KeyA'), z:key('KeyS') - key('KeyW') }
    const arrow=this.keyAim??this.arrow()
    this.keyAim=undefined
    const analog = this.device === 'pad'
    const walk = this.left?.value ?? (analog ? this.padMove : move)
    const direction = this.right?.value ?? (analog ? this.padAim : arrow)
    const mouse = this.device === 'mouse' && !(arrow.x || arrow.z)
    const aim = this.assist && !mouse ? this.correct(direction,battle) : direction
    const target = mouse ? stage.unproject(this.pointer.x,this.pointer.y) : undefined
    const command = {
      move: walk, aim, target, fire: this.shots || this.tap || !!(aim.x || aim.z) || (analog && !!this.buttons[7]),
      strike: this.triggers.has('strike'), grenade: this.triggers.has('grenade'), reload: this.triggers.has('reload'), roll: this.triggers.has('roll'),
    }
    this.tap=false
    this.triggers.clear()
    stage.aim(target ?? along(battle.player,aim.x || aim.z ? Math.atan2(aim.x, aim.z) : battle.player.yaw, 6))
    return command
  }

  private correct(direction: Point, battle: Battle) {
    if (!direction.x && !direction.z) return direction
    const intended = Math.atan2(direction.x,direction.z)
    const player = battle.player
    let best = 1, aim = intended
    for (const enemy of [...battle.enemies,...battle.targets]) {
      const dist = distance(player,enemy)
      const yaw = angle(player,enemy)
      const diff = Math.abs(deltaAngle(intended,yaw))
      const score = diff / (this.device === 'keys' ? .41 : .237) + dist * .012
      if (score >= best || dist > 14) continue
      if (!battle.clear(player,enemy,.05,'role' in enemy ? undefined : enemy)) continue
      aim = yaw
      best = score
    }
    return { x:Math.sin(aim),z:Math.cos(aim) }
  }
}
