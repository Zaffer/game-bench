import { harness } from './harness.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const { browser, url, close } = await harness()
const errors = []
try {
  const dir = 'test-results/graphics'
  await mkdir(dir, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.setDefaultTimeout(18000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300))
  })
  const click = (name) => page.locator('[data-action="' + name + '"]:visible').click()
  const back = () => page.keyboard.press('Escape')
  const dimensions = () =>
    page.evaluate(() => {
      const canvas = document.querySelector('#battlefield')
      const overlay = document.querySelector('#overlay')
      return {
        backend: canvas.dataset.backend,
        scene: [canvas.width, canvas.height],
        ui: [overlay.width, overlay.height],
      }
    })
  const play = async (key) => {
    await page.waitForSelector('#game:not([hidden])')
    await page.waitForSelector('#menu[hidden]', { state: 'attached' })
    await page.mouse.move(513, 143)
    await page.mouse.down()
    await page.waitForFunction(() => Number(document.querySelector('[data-field=ammo]').textContent) < 29)
    await page.mouse.up()
    const size = await dimensions()
    console.log(key, size)
    await page.screenshot({ path: dir + '/' + key + '.png' })
    assert.deepEqual(size.ui, [1280, 800])
    if (!process.env.DEFAULT_GPU) assert.equal(size.backend, 'webgpu')
    return size.scene[0] * size.scene[1]
  }
  await page.goto(url)
  await click('settings')
  await click('graphics-performance')
  await back()
  await click('deploy')
  const low = await play('performance')
  await back()
  await click('settings')
  await click('graphics-high')
  await back()
  await back()
  assert.equal(
    low,
    (await dimensions()).scene.reduce((a, b) => a * b),
  )
  await back()
  await click('home')
  await click('missions')
  await click('launch-5')
  const high = await play('high')
  assert.equal(high, 1024000)
  await back()
  await click('home')
  await click('armory')
  await page.waitForSelector('.weapon-model canvas')
  await click('equip')
  await click('settings')
  await click('graphics-auto')
  await back()
  await click('survival')
  await page.locator('[data-action^="launch-"]:visible').click()
  const auto = await play('auto')
  if (auto < high) assert.ok(auto >= low)
  await back()
  await click('home')
  await click('settings')
  await click('graphics-performance')
  await page.reload()
  await click('settings')
  assert.equal(await page.getAttribute('[data-action=graphics-performance]', 'aria-pressed'), 'true')
  await back()
  await click('deploy')
  assert.equal(await play('persisted'), low)
  console.log('PASS preset changes across pause, campaign, Survival and reload')
} finally {
  await close()
  assert.deepEqual(errors, [])
}
