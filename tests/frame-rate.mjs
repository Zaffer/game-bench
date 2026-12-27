// Measure live frame delivery, including the HUD, audio, enemy updates and
// weapon effects. No replacement clock, input adapter or screenshots.
import { harness } from './harness.mjs'
import { operations, SURVIVAL } from '../src/game/level.ts'
import { presets } from '../src/profile.ts'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const quality = process.argv[2] || 'auto'
assert.ok(presets.includes(quality), 'Choose auto, performance or high')
const env = process.env.DEFAULT_GPU ? 'default' : 'webgpu'
const { browser, url, close } = await harness()
const stats = []
const errors = []
try {
  await mkdir('test-results/timing', { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(10000)
  await page.goto(url)
  const click = (id) => page.locator('[data-action="' + id + '"]:visible').click()
  const key = (k) => page.keyboard.press(k)
  await page.waitForSelector('[data-backend]', { state: 'attached' })
  await click('settings')
  await click('graphics-' + quality)
  await click('mode-recruit')
  await key('Escape')
  for (let i = 0; i < operations.length; i++) {
    await click(i === SURVIVAL ? 'survival' : 'missions')
    await click('launch-' + i)
    await page.waitForSelector('#menu[hidden]', { state: 'attached' })
    await page.mouse.move(633, 157)
    await page.mouse.down()
    await page.keyboard.down('w')
    await page.waitForTimeout(790)
    await page.keyboard.up('w')
    await page.mouse.move(730, 231)
    await page.waitForTimeout(250)
    const result = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const times = []
          let last, start
          const measure = (t) => {
            start ??= t
            if (last !== undefined) times.push(t - last)
            last = t
            const dt = t - start
            if (dt < 5500) return requestAnimationFrame(measure)
            const read = (selector) => document.querySelector('[data-field=' + selector + ']').textContent
            const scene = document.getElementById('battlefield')
            const active = document.querySelector('#menu').hidden
            times.sort((a, b) => a - b)
            resolve({
              active,
              mission: read('mission'),
              backend: scene.dataset.backend,
              scene: scene.width + 'x' + scene.height,
              fps: Number(((times.length * 1000) / dt).toFixed(1)),
              medianMs: Math.round(times[Math.floor(0.5 * times.length)]),
              p95Ms: Math.round(times[Math.floor(0.95 * times.length)]),
              ammo: read('ammo'),
              timer: read('timer'),
            })
          }
          requestAnimationFrame(measure)
        }),
    )
    await page.mouse.up()
    if (env === 'webgpu') assert.equal(result.backend, 'webgpu')
    stats.push(result)
    console.log(
      i,
      result.mission,
      result.backend,
      result.scene,
      result.fps,
      result.medianMs,
      result.p95Ms,
      result.timer,
      result.active,
    )
    await writeFile('test-results/timing/fps-' + env + '-' + quality + '.json', JSON.stringify(stats, null, 2))
    if (result.active) await key('Escape')
    await click('home')
    assert.deepEqual(errors, [])
  }
} finally {
  await close()
}
