import { harness } from './harness.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { missions } from '../src/game/level.ts'
import { outfits } from '../src/progress.ts'
const { browser, url, close } = await harness()
const errors = []
try {
  const dir = 'test-results/' + (process.env.RUN || 'armory')
  await mkdir(dir, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.setDefaultTimeout(9000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300))
  })
  const button = (name) => page.locator('[data-action="' + name + '"]:visible')
  const click = (name) => button(name).click()
  const preview = page.locator('.weapon-model canvas')
  const capture = async (name) => {
    await page.mouse.move(1, 1)
    await page.waitForTimeout(241)
    await page.screenshot({ path: dir + '/' + name + '.png' })
  }
  await page.goto(url)
  await page.waitForSelector('[data-backend]', { state: 'attached', timeout: 12000 })
  await click('armory')
  await click('gun-marksman')
  await preview.waitFor()
  await click('uniforms')
  for (const key of outfits) {
    await click('wear-' + key)
    await preview.waitFor()
    await capture('uniform-' + key)
    assert.equal(await button('issue').count(), key === 'dune' ? 1 : 0)
    if (key !== 'dune') assert.ok(await page.locator('.locked').isVisible())
  }
  const slot = await preview.boundingBox()
  const x = slot.x + slot.width / 2,
    y = slot.y + slot.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 44, y + 5, { steps: 3 })
  await page.mouse.up()
  await capture('long')
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 100, y + 146, { steps: 3 })
  await page.mouse.up()
  await capture('vertical')
  for (const [width, height] of [
    [1024, 768],
    [844, 390],
    [667, 375],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    await capture('gear-' + width)
    const fit = await page.evaluate(() => {
      const panel = document.querySelector('.panel')
      return {
        overflow: Math.max(
          ...[panel, ...panel.querySelectorAll('button,em,.locked')].map((el) => el.scrollWidth - el.clientWidth),
        ),
        extra: panel.scrollHeight - panel.clientHeight,
      }
    })
    console.log(width, fit)
    assert.ok(fit.overflow < 2)
    assert.ok(fit.extra <= 1)
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  // Old records are the only input to unlocks. The armory must refuse
  // a locked selection even if localStorage contains a stale outfit.
  const ids = missions.map((fn) => fn().id)
  const save = (data) => page.evaluate((data) => localStorage.setItem('dustline.v1', JSON.stringify(data)), data)
  await save({ outfit: 'night', records: { relay: 2300 } })
  await page.reload()
  await click('armory')
  await click('uniforms')
  assert.equal(await button('wear-dune').getAttribute('aria-pressed'), 'true')
  await click('wear-canopy')
  await click('issue')
  await page.reload()
  await click('armory')
  await click('uniforms')
  assert.equal(await button('wear-canopy').getAttribute('aria-pressed'), 'true')
  await save({ outfit: 'night', bestWave: 5, records: Object.fromEntries(ids.map((id) => [id, 3400])) })
  await page.reload()
  await click('armory')
  await click('gun-shotgun')
  await click('uniforms')
  await preview.waitFor()
  assert.equal(await button('wear-night').getAttribute('aria-pressed'), 'true')
  await capture('earned')
  await click('issue')
  await click('deploy')
  await page.waitForSelector('#menu[hidden]', { state: 'attached' })
  await capture('equipped')
  assert.equal(await page.locator('[data-field=name]').textContent(), 'Breach 12')
  assert.deepEqual(errors, [])
  console.log('PASS all six uniform previews, rotation, saved selection and deployment')
} finally {
  await close()
}
