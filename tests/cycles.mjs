import { operations, SURVIVAL } from '../src/game/level.ts'
// Exercise scene teardown, canvas reparenting and GPU lifetimes under real
// browser input. A production URL disables dev-only renderer introspection.
import { harness } from './harness.mjs'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

const { browser, url, close } = await harness()
const loops = Number(process.argv[2] || 3)
const run = process.env.RUN || 'cycles'
const modes = ['carbine', 'smg', 'shotgun', 'marksman', 'carbine']
const missions = operations.map((create) => create().name)
const errors = []
const report = []
try {
  await mkdir('test-results/' + run, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 170))
  })
  const client = await page.context().newCDPSession(page)
  const click = (key) => page.locator('[data-action="' + key + '"]:visible').click()
  page.setDefaultTimeout(12000)
  await page.goto(url)
  await page.waitForSelector('[data-backend]', { state: 'attached' })
  console.log('backend', await page.getAttribute('#battlefield', 'data-backend'))
  if (!process.env.URL && !process.env.HOSTED) {
    await page.evaluate(async () => {
      const module = performance.getEntriesByType('resource').find((r) => r.name.includes('/src/view/stage.ts'))
      const { Stage } = await import(module.name)
      const render = Stage.prototype.render
      Stage.prototype.render = function (dt) {
        render.call(this, dt)
        window.measure = () => {
          const m = this.renderer.info.memory
          return {
            geometries: m.geometries,
            textures: m.textures,
            attributes: m.attributes,
            uniforms: m.uniformBuffers,
            programs: m.programs,
            textureBytes: m.texturesSize,
            bytes: m.total,
          }
        }
      }
    })
  }
  for (let index = 0; index < loops * missions.length; index++) {
    const i = index % missions.length
    await click('armory')
    await click('gun-' + modes[i % modes.length])
    await page.waitForSelector('.weapon-model #battlefield')
    await page.waitForTimeout(90)
    await click('equip')
    await click(i === SURVIVAL ? 'survival' : 'missions')
    const t = Date.now()
    await click('launch-' + i)
    await page.waitForSelector('#menu[hidden]', { state: 'attached' })
    const load = Date.now() - t
    await page.mouse.move(613, 180)
    await page.mouse.down()
    await page.keyboard.down('w')
    await page.waitForTimeout(280)
    await page.keyboard.press('g')
    await page.waitForTimeout(100)
    await page.keyboard.up('w')
    await page.mouse.up()
    await page.waitForTimeout(530)
    assert.equal(await page.locator('[data-field=grenades]').textContent(), '2')
    assert.equal(await page.locator('[data-field=mission]').textContent(), missions[i])
    await page.keyboard.press('Escape')
    await page.waitForSelector('[data-view=paused]')
    await click('home')
    await client.send('HeapProfiler.collectGarbage')
    const { usedSize, embedderHeapUsedSize } = await client.send('Runtime.getHeapUsage')
    const memory = await page.evaluate(() => window.measure?.())
    const counters = await client.send('Memory.getDOMCounters')
    const data = { index, load, name: missions[i], usedSize, embedderHeapUsedSize, ...counters, ...memory }
    report.push(data)
    console.log(
      index,
      missions[i],
      load + 'ms',
      Math.round(usedSize / 1024) + 'KB JS',
      counters.nodes,
      'DOM nodes',
      memory && [memory.geometries, memory.textures, memory.uniforms, Math.round(memory.bytes / 1024) + 'KB GPU'],
    )
    await writeFile('test-results/' + run + '/memory.json', JSON.stringify(report, null, 2))
    assert.deepEqual(errors, [])
  }
} finally {
  await close()
}
