import { harness } from './harness.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const { browser, url, close } = await harness()
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 680 } })
  page.setDefaultTimeout(15000)
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 290))
    if (m.type() === 'warning') console.warn(m.text().slice(0, 290))
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await mkdir('test-results/recovery', { recursive: true })
  const click = (name) => page.locator('[data-action="' + name + '"]:visible').click()
  await page.goto(url)
  await page.waitForSelector('[data-backend]', { state: 'attached' })
  await page.evaluate(async () => {
    const path = performance.getEntriesByType('resource').find((r) => r.name.includes('/src/view/stage.ts')).name
    const { Stage } = await import(path)
    const render = Stage.prototype.render
    Stage.prototype.render = function (dt) {
      window.stage = this
      return render.call(this, dt)
    }
    window.snapshot = () => {
      const b = stage.battle
      return [
        b.level.id,
        b.elapsed,
        b.score,
        b.player.hp,
        b.player.ammo,
        b.train.guns[0].car.kind,
        b.train.guns[1].car.x,
      ]
    }
    window.disconnect = () => {
      const renderer = stage.renderer
      window.prior = renderer
      window.priorCanvas = renderer.domElement
      const backend = priorCanvas.dataset.backend
      if (backend === 'webgpu') {
        // Three suppresses its onDeviceLost callback on deliberate destroy.
        // Destroy the device, then inject the callback used for driver resets.
        renderer.backend.device.destroy()
        renderer.onDeviceLost({ api: 'WebGPU', reason: 'unknown', message: 'simulated driver reset' })
      } else {
        renderer.backend.gl.getExtension('WEBGL_lose_context').loseContext()
      }
      return backend
    }
  })
  const reset = async () => {
    if (process.env.DOWNGRADE)
      await page.evaluate(() => {
        if (navigator.gpu) navigator.gpu.requestAdapter = async () => null
      })
    const backend = await page.evaluate(() => window.disconnect())
    await page.waitForFunction(
      () =>
        window.priorCanvas !== document.querySelector('#battlefield') &&
        document.querySelector('#battlefield')?.dataset.backend &&
        !document.querySelector('#menu').inert,
    )
    const next = await page.locator('#battlefield').getAttribute('data-backend')
    console.log('Device replacement', backend, 'to', next)
    if (process.env.DOWNGRADE) assert.equal(next, 'webgl2')
    else if (!process.env.DEFAULT_GPU) assert.equal(next, 'webgpu')
  }
  await click('missions')
  await click('launch-5')
  await page.waitForFunction(() => window.stage?.battle.elapsed > 0.135)
  await page.evaluate(() => {
    const b = stage.battle
    b.train.disable(b, b.train.guns[0].car)
  })
  await page.mouse.move(535, 55)
  await page.mouse.down()
  await page.waitForTimeout(362)
  await reset()
  await page.mouse.up()
  await page.waitForSelector('[data-view=paused]')
  const state = await page.evaluate(() => window.snapshot())
  assert.ok(state[4] < 32 && state[5] === 'wreck')
  await page.waitForTimeout(319)
  assert.deepEqual(await page.evaluate(() => window.snapshot()), state)
  await click('resume')
  await page.waitForFunction((t) => stage.battle.elapsed > t + 0.29, state[1])
  const after = await page.evaluate(() => window.snapshot())
  console.log('Paused', state, 'resumed', after)
  assert.equal(after[4], state[4], 'No stuck fire after recovery')
  assert.equal(after[5], state[5])
  assert.notEqual(after[6], state[6])
  await page.screenshot({ path: 'test-results/recovery/playing.png' })
  await page.keyboard.press('Escape')
  await click('home')
  await click('armory')
  await click('uniforms')
  await click('wear-frost')
  await page.waitForSelector('.weapon-model canvas')
  await reset()
  await page.waitForSelector('.weapon-model canvas')
  await page.waitForTimeout(288)
  await page.screenshot({ path: 'test-results/recovery/armory.png' })
  await click('weapons')
  await click('equip')
  await click('deploy')
  await page.waitForFunction(() => window.stage?.battle.elapsed > 0.36 && window.stage.battle.score === 0)
  await page.keyboard.press('Escape')
  await click('home')
  console.log('PASS mid-mission recovery, armory and menu transitions')
} finally {
  await close()
  assert.deepEqual(errors, [])
}
