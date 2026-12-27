import './ui/menu.css'
import './ui/hud.css'
import './ui/chart.css'
import './ui/review.css'
import { Review } from './ui/review'
import { ReplayTape } from './game/replay'
import { Shell } from './ui/shell'
import { Hud } from './ui/hud'
import { readProfile, recordRun, saveProfile, profileStorage } from './profile'
import { Mixer } from './audio'
import { Radio } from './radio'
import { Input } from './input'
import { clamp, distance } from './game/math'
import { Battle, STEP } from './game/battle'
import { operations, SURVIVAL } from './game/level'
import { rangeSite } from './game/range'
import type { Loadout } from './game/equipment'
import type { Showcase } from './view/showcase'
import type { Stage } from './view/stage'
import type { Overlay } from './ui/overlay'

const profile = readProfile()
const audio = new Mixer(profile)
const field = document.querySelector<HTMLElement>('#game')!
let canvas = document.querySelector<HTMLCanvasElement>('#battlefield')!
const hud = new Hud(document.querySelector('#hud')!)
let tape = new ReplayTape()
let review: Review | undefined
const shell: Shell = new Shell(profile, {
  deploy,
  resume,
  home,
  settings,
  select,
  review: watch,
  device: () => input.device,
  noAudio: () => audio.unavailable,
})
shell.sessionOnly = !profileStorage()
const input = new Input(field, {
  pause,
  mapOpen: () => shell.screen === 'paused',
  activate: () => (review ? review.toggle() : shell.navigate(0, 0)),
  cycle: (v, h) => (review ? review.move(v, h) : shell.navigate(v, h)),
})
input.threshold = profile.deadzone
const graphics = Promise.all([import('./view/stage'), import('./ui/overlay')])
let stage: Stage
let overlay: Overlay
let bench: Showcase | undefined
let inspecting = false
let battle: Battle
let radio: Radio
let previous = 0
let accumulator = 0
let session = 0
let ready = false
let recovering = false
let preset = profile.graphics

function connected() {
  stage.renderer.onDeviceLost = () => void reconnect()
  shell.renderer = canvas.dataset.backend === 'webgpu' ? 'WebGPU' : 'WebGL 2'
  ready = true
}

function replaceCanvas() {
  const fresh = canvas.cloneNode(false) as HTMLCanvasElement
  delete fresh.dataset.backend
  canvas.remove()
  field.prepend(fresh)
  canvas = fresh
}

async function reconnect() {
  if (recovering) return
  if (review) closeReview()
  if (shell.screen === 'live') pause()
  recovering = true
  ready = false
  const menu = document.querySelector<HTMLElement>('#menu')!
  menu.inert = true
  shell.renderer = 'Reconnecting…'
  try {
    for (const webgl of [false, true]) {
      replaceCanvas()
      try {
        await stage.reconnect(canvas, webgl)
      } catch (error) {
        console.warn('Unable to restore graphics', error)
        continue
      }
      connected()
      overlay?.resize()
      overlay?.draw(0)
      return
    }
    shell.renderer = 'Offline'
    shell.show('error')
  } finally {
    menu.inert = false
    recovering = false
  }
}

const site = (index: number | 'range') => (index === 'range' ? rangeSite() : operations[index]())

async function prepare(index: number | 'range' = profile.mission, weapon = profile.loadout) {
  const [{ Stage, chooseQuality }] = await graphics
  preset = profile.graphics
  battle = new Battle(site(index), weapon, Math.floor(Math.random() * 1e9), profile.mode)
  stage = new Stage(canvas, battle, await chooseQuality(preset), profile.outfit)
  try {
    await stage.init()
  } catch (error) {
    // If a device failed after claiming the canvas, the built-in fallback
    // may need a fresh surface to initialize a WebGL context.
    console.warn('Retrying graphics initialization on a fresh canvas', error)
    replaceCanvas()
    await stage.reconnect(canvas, true)
  }
  connected()
}
function failed(error: unknown) {
  shell.renderer = 'Offline'
  console.error('Unable to start graphics', error)
}
const boot = prepare().catch(failed)

function settings() {
  shell.sessionOnly = !saveProfile(profile)
  audio.update()
  input.bind(profile.keys)
  input.assist = profile.assist
  input.swapPad = profile.swapPad
  input.autoFire = profile.autoFire
  input.threshold = profile.deadzone
  input.swapTouch = profile.swapTouch
  if (stage) {
    stage.motion = profile.shake
    stage.lead = profile.lead
  }
}

function restoreCanvas() {
  if (canvas.parentElement === field) return
  field.prepend(canvas)
  stage.resize()
}

async function deploy(index: number | 'range' = profile.mission, weapon: Loadout = profile.loadout) {
  tape = new ReplayTape()
  audio.stopRadio()
  field.classList.remove('airborne')
  radio = new Radio()
  if (index !== 'range' && index !== SURVIVAL) profile.mission = index
  const id = ++session
  shell.show('loading')
  await boot
  if (id !== session) return
  const changed = profile.graphics !== preset
  if (changed) {
    ready = false
    if (stage) {
      stage.renderer.onDeviceLost = () => {}
      await stage.renderer.dispose()
    }
    replaceCanvas()
    await prepare(index, weapon).catch(failed)
  }
  if (!ready) {
    shell.show('error')
    return
  }
  restoreCanvas()
  const [, { Overlay }] = await graphics
  if (
    !changed &&
    (overlay ||
      battle.mode !== profile.mode ||
      battle.loadout !== weapon ||
      stage.outfit !== profile.outfit ||
      battle.level.id !== site(index).id)
  ) {
    battle = new Battle(site(index), weapon, Math.floor(Math.random() * 1e9), profile.mode)
    stage.restart(battle, profile.outfit)
  }
  settings()
  field.hidden = false
  overlay = new Overlay(document.querySelector('#overlay')!, stage, input, hud)
  input.pointer = { x: innerWidth / 2, y: innerHeight * 0.273 }
  stage.resize()
  stage.render(0)
  if (battle.practice) hud.rangeRecord(profile.range[weapon])
  hud.update(battle, input)
  overlay.draw(0)
  accumulator = 0
  resume()
}

function select(choice: number) {
  const w = battle.waves
  if (!w || shell.screen !== 'supply') return
  const key = choice === 3 ? 'extract' : w.choices[choice]
  if (key && w.choose(battle, key)) {
    tape.select(key)
    accumulator = 0
    resume()
  }
}

function resume() {
  if (!ready) {
    shell.show('error')
    return
  }
  previous = performance.now()
  input.activate(stage)
  audio.update('battle', battle)
  shell.show('live')
}

function pause() {
  if (recovering) return
  if (review) return closeReview()
  if (shell.screen === 'live') {
    if (battle.state === 'won') {
      reportVictory()
      return
    }
    input.active = false
    input.reset()
    audio.update('pause')
    shell.show('paused', battle)
  } else shell.back()
}

function watch() {
  if (!ready || !tape.length || review) return
  shell.show('review')
  field.classList.remove('airborne')
  field.classList.add('reviewing')
  audio.stopRadio()
  review = new Review(tape.view(), stage, overlay, audio, closeReview)
  previous = performance.now()
}

function closeReview() {
  review?.close()
  review = undefined
  overlay.replay = undefined
  field.classList.remove('reviewing')
  field.classList.toggle('airborne', battle.state === 'won')
  // Restore the original result. There is no active input or simulation
  // until deploy builds a new battle.
  shell.show(battle.state === 'won' ? 'won' : 'lost', battle)
}

function reportVictory() {
  audio.update('end')
  shell.show('won', battle)
}

function home() {
  tape = new ReplayTape()
  session++
  input.reset()
  input.active = false
  field.hidden = true
  audio.update('menu')
  shell.show('home')
}

function frame(now: number) {
  requestAnimationFrame(frame)
  if (recovering) return
  input.poll()
  if (shell.screen === 'controls') shell.sticks(input.leftTilt, input.rightTilt)
  if (ready && shell.screen === 'armory') {
    if (!inspecting) {
      inspecting = true
      void import('./view/showcase').then(({ Showcase }) => {
        bench = new Showcase()
      })
    }
    const slot = document.querySelector<HTMLElement>('.weapon-model')
    if (slot && bench) bench.render(stage.renderer, slot, shell.selection, now, shell.uniform)
    return
  }
  if (ready) restoreCanvas()
  if (shell.screen !== 'live' && !review) return
  const dt = Math.max(0, Math.min(0.1, (now - previous) / 1000))
  previous = now
  if (review) return review.advance(dt)
  if (stage.departing) {
    stage.render(dt)
    if (stage.departed) reportVictory()
    return
  }
  accumulator += dt
  while (accumulator >= STEP) {
    tape.step(battle, input.read(stage, battle))
    accumulator -= STEP
  }
  for (const e of battle.events) {
    audio.event(e, battle)
    stage.fx.event(e, battle.level)
    overlay.event(e)
  }
  if (profile.rumble && battle.events.length) input.feedback(battle)
  const call = radio.update(battle)
  if (call) audio.transmit(call)
  hud.teach(battle)
  battle.events.length = 0
  if (battle.train) audio.railway(battle)
  audio.hover(!battle.exfil ? 0 : clamp(1 - distance(battle.player, battle.level.extract) / 28, 0.125, 1) * 0.827)
  stage.render(dt)
  hud.update(battle, input, profile.captions ? radio.caption(battle.elapsed) : '')
  overlay.draw(dt)
  if (battle.waves?.choices.length) {
    input.active = false
    input.reset()
    recordRun(profile, battle)
    shell.sessionOnly = !saveProfile(profile)
    audio.update('pause')
    shell.show('supply', battle)
  } else if (battle.state !== 'active') {
    input.active = false
    input.reset()
    recordRun(profile, battle)
    shell.sessionOnly = !saveProfile(profile)
    if (battle.state === 'won' && !battle.practice) {
      field.classList.add('airborne')
      audio.hover(1.26)
    } else {
      audio.update('end')
      shell.show(battle.state, battle)
    }
  }
}

document.querySelector('#pause')!.addEventListener('click', pause)
field.addEventListener('pointerdown', () => {
  if (shell.screen === 'live' && battle.state === 'won') reportVictory()
})
window.addEventListener('blur', () => {
  review?.pause()
  if (input.active) pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) review?.pause()
  if (document.hidden && input.active) pause()
})
window.addEventListener('resize', () => {
  if (!ready || canvas.parentElement !== field) return
  stage.resize()
  overlay?.resize()
  if (!field.hidden) {
    stage.render(0)
    overlay.draw(0)
  }
})
window.addEventListener('keydown', (e) => {
  if (recovering) return
  if (review) return review.key(e)
  if (shell.screen === 'live') return
  if (shell.screen === 'supply' && /^Digit[123]$/.test(e.code) && !e.repeat) select(Number(e.key) - 1)
  if (e.code === 'Enter' && document.activeElement === document.body && !e.repeat) {
    e.preventDefault()
    shell.navigate(0, 0)
  }
  if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && !(document.activeElement instanceof HTMLInputElement)) {
    e.preventDefault()
    shell.navigate(0, e.code === 'ArrowLeft' ? -1 : 1)
  }
  if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
    e.preventDefault()
    shell.navigate(e.code === 'ArrowUp' ? -1 : 1, 0)
  }
})
requestAnimationFrame(frame)
