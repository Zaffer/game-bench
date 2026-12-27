import { harness } from './harness.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const { browser, url, close } = await harness()
const errors = []
try {
  const dir = 'test-results/chart'
  await mkdir(dir, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 960, height: 640 } })
  const click = (name) => page.locator('[data-action="' + name + '"]:visible').click()
  const key = (name) => page.keyboard.press(name)
  const active = () => page.waitForSelector('#menu[hidden]', { state: 'attached' })
  const paused = () => page.waitForSelector('.pause canvas:visible')
  page.setDefaultTimeout(16000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url)
  await page.waitForSelector('[data-backend]', { state: 'attached' })
  await page.evaluate(() => document.fonts.ready)
  let clipped = false
  const snap = async (name) => {
    await page.mouse.move(0, 0)
    await page.screenshot({ path: dir + '/' + name + '.png' })
    const size = await page
      .locator('.pause')
      .evaluate((el) => [
        Math.max(...[el, ...el.querySelectorAll('.orders,.legend,button')].map((e) => e.scrollWidth - e.clientWidth)),
        el.scrollHeight - el.clientHeight,
      ])
    console.log(name, size)
    if (size.some((n) => n > 1)) clipped = true
  }
  for (const index of [5, 0, 1, 2, 3, 4, 6]) {
    await click(index === 6 ? 'survival' : 'missions')
    await click('launch-' + index)
    await active()
    await page.waitForTimeout(index === 6 ? 1170 : 370)
    await key('m')
    await paused()
    await snap('site-' + index)
    const canvas = page.locator('.chart canvas')
    const mask = () => canvas.evaluate((c) => c.toDataURL())
    const data = await mask()
    assert.ok(data.length > 20000)
    if (index === 5) {
      await click('plot')
      await key('ArrowDown')
      await key('ArrowLeft')
      await snap('editing')
      await key('Escape')
      assert.equal(await mask(), data, 'Cancel restores the previous chart')
      await click('plot')
      await key('ArrowUp')
      await key('Enter')
      await page.waitForSelector('.plot.marked')
      await snap('keyboard')
      await click('plot')
      assert.equal(await mask(), data)
    }
    const box = await canvas.boundingBox()
    await canvas.click({ position: { x: box.width * 0.615, y: box.height * 0.218 } })
    await page.waitForSelector('.plot.marked')
    const route = await mask()
    assert.notEqual(route, data)
    await click('controls')
    await key('Escape')
    assert.equal(await mask(), route)
    if (index === 5) {
      for (const [width, height] of [
        [1440, 900],
        [1280, 720],
        [768, 1024],
        [844, 390],
        [667, 375],
        [568, 320],
        [390, 844],
        [320, 568],
      ]) {
        await page.setViewportSize({ width, height })
        await snap(width + 'x' + height)
      }
      await page.setViewportSize({ width: 960, height: 640 })
    }
    await key('m')
    await active()
    await page.waitForTimeout(210)
    await page.screenshot({ path: dir + '/trail-' + index + '.png' })
    await key('Escape')
    await paused()
    await page.waitForSelector('.plot.marked')
    await click('plot')
    await page.waitForSelector('.plot:not(.marked)')
    await click('home')
  }
  assert.deepEqual(errors, [])
  assert.ok(!clipped)
  console.log('PASS pause and resume, seven charts, menu return and rotation')
} finally {
  await close()
}
