// Render actual gameplay frames at a fixed cadence for a video export.
// Simulate 4 physics steps per frame and advance the same Web Audio mix
// alongside the game. Wall time here is unrelated to live performance.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { harness } from './harness.mjs'
import { missions } from '../src/game/level.ts'
import { weapons } from '../src/game/equipment.ts'
import { difficulty } from '../src/game/difficulty.ts'

const [id = '0', loadout = 'carbine', start = '0', end = '25', mode = 'recruit', ordinal = '2'] =
  process.argv.slice(2)
assert.ok(Number.isInteger(Number(id)) && missions[Number(id)], 'Pick a campaign mission by index')
assert.ok(Object.hasOwn(weapons, loadout) && Object.hasOwn(difficulty, mode), 'Unknown weapon or mode')
assert.ok(
  Number(start) >= 0 && Number(end) > Number(start) && Number(end) <= 100,
  'Choose a clip within the first 100 seconds',
)
const folder = 'test-results/' + (process.env.RUN || 'capture-' + id)
const fps = 30,
  sampleRate = 48000
const [width, height] = (process.env.VIEW || '1280x720').split('x').map(Number)
const { browser, url, close } = await harness()
try {
  await mkdir(folder, { recursive: true })
  const page = await browser.newPage({ viewport: { width, height } })
  const client = await page.context().newCDPSession(page)
  const errors = []
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) console.log(m.type(), m.text().slice(0, 210))
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  await page.addInitScript(
    ({ loadout, mission, mode, duration, sampleRate, graphics, music }) => {
      localStorage.setItem('dustline.v1', JSON.stringify({ loadout, mission, mode, graphics, music }))
      const raf = window.requestAnimationFrame
      window.requestAnimationFrame = (cb) => {
        if (cb.name !== 'frame') return raf(cb)
        window.stepFrame = cb
        return -1
      }
      // Let the mixer schedule directly on an offline timeline. Only the
      // capture driver is allowed to advance that clock.
      window.AudioContext = function () {
        const context = new OfflineAudioContext(2, Math.ceil(duration * sampleRate), sampleRate)
        window.audioClock = context
        window.resumeClock = context.resume.bind(context)
        context.resume = async () => {}
        return context
      }
    },
    {
      loadout,
      mission: Number(id),
      mode,
      duration: Number(end) + 1,
      sampleRate,
      graphics: process.env.QUALITY || 'high',
      music: Number(process.env.MUSIC || '0'),
    },
  )
  await page.goto(url)
  await page.waitForSelector('canvas[data-backend]', { state: 'attached', timeout: 30000 })
  console.log(await page.locator('canvas[data-backend]').getAttribute('data-backend'), folder)
  await page.evaluate(
    async ({ ordinal, fps }) => {
      const [{ Input }, { Pilot }, { STEP }] = await Promise.all([
        import(performance.getEntriesByType('resource').find((r) => r.name.includes('/src/input.ts')).name),
        import('/tests/pilot.ts'),
        import('/src/game/battle.ts'),
      ])
      let pilot
      Input.prototype.read = function (stage, battle) {
        window.battle = battle
        pilot ??= new Pilot(battle, 'expert', ordinal)
        const cmd = pilot.update(STEP)
        if (cmd.target) this.pointer = stage.screen(cmd.target, 1.35)
        if (cmd === this.previous) return { ...cmd, roll: false, reload: false, grenade: false }
        this.previous = cmd
        return cmd
      }
      window.now = performance.now()
      performance.now = () => window.now
      window.advance = async (index) => {
        const deadline = window.audioClock.suspend((index + 1) / fps)
        if (!index) window.soundtrack = window.audioClock.startRendering()
        else await window.resumeClock()
        await deadline
        window.stepFrame((window.now += 1000 / fps))
        const b = window.battle
        return {
          time: b?.elapsed,
          hp: b?.player.hp,
          kills: b?.kills,
          state: b?.state,
          view: document.querySelector('#menu').hidden ? 'live' : document.querySelector('#menu').dataset.view,
        }
      }
    },
    { ordinal: Number(ordinal), fps },
  )
  await page.mouse.click(5, 5)
  await page.waitForTimeout(800)
  await page.locator('[data-action=deploy]:visible').click()
  await page.waitForSelector('[data-view=loading]', { state: 'hidden' })
  await page.waitForTimeout(600)
  const first = Math.round(Number(start) * fps)
  let i = 0
  const then = Date.now()
  let frames = 0
  for (; i < Number(end) * fps; i++) {
    const state = await page.evaluate((i) => window.advance(i), i)
    if (i % fps === 0)
      console.log(
        i,
        (0.001 * (Date.now() - then)).toFixed(1) + 's',
        state.time?.toFixed(2),
        state.hp,
        state.kills,
        state.state,
        state.view,
      )
    assert.deepEqual(errors, [])
    if (i >= first) {
      const { data } = await client.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 })
      await writeFile(folder + '/' + String(i).padStart(5, '0') + '.jpg', Buffer.from(data, 'base64'))
      frames++
    }
    if (state.view === 'won' || state.view === 'lost') break
  }
  assert.ok(frames > 0, 'Mission ended before requested clip')
  const data = await page.evaluate(async () => {
    await window.resumeClock()
    const audio = await window.soundtrack
    const [left, right] = [audio.getChannelData(0), audio.getChannelData(1)]
    const result = new Int16Array(2 * audio.length)
    for (let k = 0; k < audio.length; k++) {
      result[2 * k] = Math.min(1, Math.max(-1, left[k])) * 32767
      result[2 * k + 1] = Math.min(1, Math.max(-1, right[k])) * 32767
    }
    return new Promise((resolve) => {
      const file = new FileReader()
      file.onload = () => resolve(file.result.split(',')[1])
      file.readAsDataURL(new Blob([result]))
    })
  })
  await writeFile(folder + '/audio.s16', Buffer.from(data, 'base64'))
  const manifest = { first, frames, fps, width, height, sampleRate, channels: 2, loadout, mode, mission: Number(id) }
  await writeFile(folder + '/clip.json', JSON.stringify(manifest, null, 2) + '\n')
  console.log('Rendered', first, 'to', first + frames - 1, 'at', fps, 'fps, stereo S16LE at', sampleRate, 'Hz')
} finally {
  await close()
}
