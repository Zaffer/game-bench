import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { harness } from './harness.mjs'

export async function verifyReplay(page, folder, hp) {
  const report = () => page.locator('.result').innerText()
  const saved = () => page.evaluate(() => localStorage.getItem('dustline.v1'))
  const click = (k) => page.locator('[data-review="' + k + '"]').click()
  const watch = () => page.locator('[data-action="review"]').click()
  const original = [await report(), await saved()]
  const snap = (k) => page.screenshot({ path: folder + '/replay-' + k + '.png' })
  const bar = page.locator('.track input')
  const tick = async () => Number(await bar.inputValue())
  const max = async () => Number(await bar.getAttribute('max'))
  const key = (k) => page.keyboard.press(k)
  await watch()
  await page.waitForSelector('.review')
  await page.waitForTimeout(562)
  await key('Space')
  const start = await tick()
  await page.waitForTimeout(155)
  assert.ok(start > 0)
  assert.equal(await tick(), start)
  await click('speed')
  assert.equal(await page.locator('[data-review=speed]').textContent(), '0.5×')
  await key('ArrowDown')
  assert.equal(await page.locator('[data-review=speed]').textContent(), '0.25×')
  await click('play')
  await page.waitForTimeout(940)
  await key('Space')
  const moved = (await tick()) - start
  console.log('quarter speed ticks', moved)
  assert.ok(moved >= 12 && moved < 54)
  await key('Period')
  assert.equal(await tick(), start + moved + 1)
  await key('ArrowRight')
  assert.equal(await tick(), start + moved + 61)
  const mid = Math.floor((await max()) * 0.71)
  await bar.fill(String(mid))
  assert.equal(await tick(), mid)
  for (const [width, height] of [
    [1280, 720],
    [667, 375],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    await page.mouse.move(3, 4)
    await snap(width)
    const clip = await page
      .locator('.review')
      .evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])
    assert.deepEqual(clip, [0, 0])
  }
  await page.setViewportSize({ width: 1100, height: 720 })
  await click('restart')
  assert.ok((await tick()) < 12)
  await key('ArrowDown')
  await page.waitForFunction(
    () => document.querySelector('.track input').value === document.querySelector('.track input').max,
  )
  await snap('end')
  const value = await page.locator('.readout strong span').textContent()
  console.log('end hp', value, 'length', await max(), 'marks', await page.locator('.track i').count())
  assert.equal(Number(value), hp)
  if (hp === 0) {
    const cause = await page.locator('.hit-source').innerText()
    assert.match(cause, /−\d+ HP/)
    await bar.fill('0')
    await bar.fill(String(await max()))
    assert.equal(await page.locator('.hit-source').innerText(), cause)
    console.log('fatal hit', cause)
  }
  await key('Escape')
  assert.deepEqual([await report(), await saved()], original)
  await watch()
  await click('exit')
  assert.deepEqual([await report(), await saved()], original)
  await page.locator('.result [data-action=deploy]').click()
  await page.waitForSelector('#menu[hidden]', { state: 'attached' })
  await page.waitForTimeout(380)
  assert.equal(await page.locator('.review').count(), 0)
  assert.equal(await page.locator('[data-field=hp]').innerText(), '100')
  await page.mouse.move(555, 190)
  await page.mouse.down()
  await page.waitForTimeout(468)
  await page.mouse.up()
  await snap('retry')
  await key('Escape')
  await page.waitForSelector('[data-view=paused]')
  console.log('PASS slowmo, arrow seek, single step, timeline, report, stats, records and retry')
}

if (import.meta.main) {
  const { browser, url, close } = await harness()
  const errors = []
  try {
    const folder = 'test-results/review'
    await mkdir(folder, { recursive: true })
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(18000)
    await page.goto(url)
    const click = (k) => page.locator('[data-action="' + k + '"]:visible').click()
    await click('missions')
    await click('mode-veteran')
    await click('launch-0')
    await page.waitForSelector('#menu[hidden]', { state: 'attached' })
    await page.mouse.move(411, 132)
    await page.keyboard.down('w')
    await page.waitForTimeout(1020)
    await page.keyboard.up('w')
    await page.waitForSelector('[data-view=lost]')
    await verifyReplay(page, folder, 0)
  } finally {
    await close()
    assert.deepEqual(errors, [])
  }
}
