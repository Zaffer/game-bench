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
      if (e.code.startsWith('Arrow')) this.device = 'keys'
      if (e.code === 'Space' || e.code === 'ShiftLeft') this.triggers.add('roll')
      if (e.code === 'KeyG' || e.code === 'KeyE') this.triggers.add('grenade')
      if (e.code === 'KeyQ') this.triggers.add('strike')
      if (e.code === 'KeyR') this.triggers.add('reload')
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    })
    window.addEventListener('keyup',e => this.down.delete(e.code))
    el.addEventListener('contextmenu', e => e.preventDefault())
    el.addEventListener('pointerdown',e => {
      if (!this.active || (e.target instanceof Element && e.target.closest('button'))) return
      e.preventDefault()
      if (e.pointerType === 'touch') {
        this.device = 'touch'
        const side = e.clientX < innerWidth * .5 ? 'left' : 'right'
        if (!this[side]) {
          this[side] = {id: e.pointerId, cx:e.clientX, cy:e.clientY, value:{x:0,z:0}}
          el.setPointerCapture(e.pointerId)
        }
      } else {
        this.device = 'mouse'
        this.pointer = { x:e.clientX, y:e.clientY }
        if (e.button === 0) this.shots = true
        if (e.button === 2) this.triggers.add('grenade')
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
      if (e.pointerType !== 'touch' && e.button === 0) this.shots = false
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
    this.shots = false
    this.down.clear()
    this.triggers.clear()
  }

  poll() {
    const pad = navigator.getGamepads?.().find(p => p?.connected && p.mapping === 'standard')
    if (!pad) {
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
      if (tapped(0) || tapped(4)) this.triggers.add('roll')
      if (tapped(5) || tapped(6)) this.triggers.add('grenade')
      if (tapped(3)) this.triggers.add('strike')
      if (tapped(2)) this.triggers.add('reload')
    } else {
      if (tapped(0)) this.actions.activate()
      if (tapped(12) || tapped(13) || tapped(14) || tapped(15)) {
        this.actions.cycle(+tapped(13) - +tapped(12), +tapped(15) - +tapped(14))
      }
    }
    this.buttons = held
  }

  read(stage: Stage, battle: Battle): Command {
    const key = (code: string) => Number(this.down.has(code))
    const move = { x:key('KeyD') - key('KeyA'), z:key('KeyS') - key('KeyW') }
    const arrow = { x:key('ArrowRight') - key('ArrowLeft'), z:key('ArrowDown') - key('ArrowUp') }
    const analog = this.device === 'pad'
    const walk = this.left?.value ?? (analog ? this.padMove : move)
    const direction = this.right?.value ?? (analog ? this.padAim : arrow)
    const mouse = this.device === 'mouse' && !(arrow.x || arrow.z)
    const aim = this.assist && !mouse ? this.correct(direction,battle) : direction
    const target = mouse ? stage.unproject(this.pointer.x,this.pointer.y) : undefined
    const command = {
      move: walk, aim, target, fire: this.shots || !!(aim.x || aim.z) || (analog && !!this.buttons[7]),
      strike: this.triggers.has('strike'), grenade: this.triggers.has('grenade'), reload: this.triggers.has('reload'), roll: this.triggers.has('roll'),
    }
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
      if ('role' in enemy && !battle.clear(player,enemy)) continue
      aim = yaw
      best = score
    }
    return { x:Math.sin(aim),z:Math.cos(aim) }
  }
}
