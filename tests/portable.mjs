import { SURVIVAL } from '../src/game/level.ts'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { mkdir } from 'node:fs/promises'
import { harness } from './harness.mjs'

process.env.URL = pathToFileURL('release/Operation Dustline.html').href
const { browser, url, close } = await harness()
const errors = []
const remote = []
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 720 }, offline: true })
  page.setDefaultTimeout(12000)
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) remote.push(r.url())
  })
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().startsWith('Sound unavailable')) errors.push(m.text().slice(0, 230))
  })
  await page.addInitScript(() => {
    window.loaded = []
    const decode = BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData = async function (...args) {
      const output = await decode.apply(this, args)
      window.loaded.push(output.duration)
      return output
    }
  })
  const click = (key) => page.locator('[data-action="' + key + '"]:visible').click()
  await mkdir('test-results/offline', { recursive: true })
  await page.goto(url)
  await page.waitForSelector('canvas[data-backend]', { state: 'attached' })
  const renderer = await page.locator('#battlefield').getAttribute('data-backend')
  if (!process.env.DEFAULT_GPU) assert.equal(renderer, 'webgpu')
  await page.waitForSelector('#logo.printed')
  await page.screenshot({ path: 'test-results/offline/home.png' })
  await click('missions')
  await page.waitForFunction(() => [...document.querySelectorAll('.mission img')].every((img) => img.naturalWidth))
  await page.waitForFunction(() => window.loaded.length >= 11)
  assert.equal(await page.evaluate(() => window.loaded.length), 11)
  console.log(renderer, await page.evaluate(() => window.loaded.length), 'clips')
  await click('launch-3')
  await page.waitForFunction(() => window.loaded.length === 12)
  await page.waitForSelector('#menu[hidden]', { state: 'attached' })
  await page.mouse.move(450, 155)
  await page.mouse.down()
  await page.waitForTimeout(638)
  await page.mouse.up()
  assert.ok(Number(await page.locator('[data-field=ammo]').innerText()) < 32)
  await page.screenshot({ path: 'test-results/offline/battle.png' })
  await page.keyboard.press('Escape')
  await click('home')
  await click('armory')
  await page.waitForSelector('.weapon-model canvas')
  await click('gun-shotgun')
  await click('equip')
  await click('survival')
  await page.waitForFunction(() => document.querySelector('.recon img').naturalWidth)
  await click('launch-' + SURVIVAL)
  await page.waitForSelector('#menu[hidden]', { state: 'attached' })
  assert.equal(await page.locator('[data-field=name]').textContent(), 'Breach 12')
  await page.keyboard.press('Escape')
  await click('home')
  assert.deepEqual(remote, [])
  console.log('PASS file URL, offline, campaign, armory, survival, no external requests')
} finally {
  await close()
  assert.deepEqual(errors, [])
}
