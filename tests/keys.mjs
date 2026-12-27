import { harness } from './harness.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const { browser, url, close } = await harness()
const errors = []
try {
  await mkdir('test-results/keys', { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const shot = (name) => page.screenshot({ path: 'test-results/keys/' + name + '.png' })
  const button = (name) => page.locator('[data-action="' + name + '"]:visible')
  const click = async (name) => button(name).click()
  const field = (name) => page.locator('[data-field="' + name + '"]')
  const key = (name) => page.keyboard.press(name)
  const bind = async (name, code) => {
    await click('key-' + name)
    await key(code)
  }
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url)
  await click('controls')
  await page.evaluate(() => document.fonts.ready)
  await shot('default')
  await bind('west', 'ArrowLeft')
  assert.equal(await button('key-fireLeft').textContent(), 'A')
  await click('key-grenade')
  await shot('listening')
  await key('Escape')
  assert.equal(await button('key-grenade').textContent(), 'G')
  await bind('grenade', 'f')
  await bind('strike', 'e')
  await bind('roll', 'ShiftRight')
  await bind('map', 't')
  await bind('fireUp', 'w')
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    const overflow = await page.locator('.panel').evaluate((el) => el.scrollWidth - el.clientWidth)
    assert.equal(overflow, 0)
    await shot('layout-' + width)
  }
  await page.reload()
  await click('deploy')
  await page.waitForSelector('#menu[hidden]', { state: 'attached' })
  await page.keyboard.down('w')
  await page.waitForFunction(() => Number(document.querySelector('[data-field=ammo]').textContent) < 30)
  await page.keyboard.up('w')
  assert.equal(await field('rollKey').textContent(), 'RShft')
  assert.equal(await field('fragKey').textContent(), 'F')
  assert.equal(await field('strikeKey').textContent(), 'E')
  await key('f')
  await page.waitForFunction(() => document.querySelector('[data-field=grenades]').textContent === '2')
  await shot('deployed')
  await key('t')
  await page.waitForSelector('[data-view=paused]:visible')
  await key('t')
  await page.waitForSelector('#menu[hidden]', { state: 'attached' })
  await key('Escape')
  await click('controls')
  await click('defaults')
  assert.equal(await button('key-west').textContent(), 'A')
  await key('Escape')
  await click('resume')
  await page.waitForFunction(() => document.querySelector('[data-field=fragKey]').textContent === 'G')
  assert.equal(await field('rollKey').textContent(), 'Space')
  await key('m')
  await page.waitForSelector('[data-view=paused]:visible')
  assert.deepEqual(errors, [])
  console.log('PASS key swap, cancel, persistence, directional fire, grenade, HUD, pause, reset')
} finally {
  await close()
}
