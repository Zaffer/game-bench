import { verifyReplay } from './review.mjs'
import { SURVIVAL } from '../src/game/level.ts'
// Record a real-time combat session under the development server. The pilot
// hooks the input adapter in the test page only. Gameplay code remains intact.
import { harness } from './harness.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const [width, height] = (process.env.VIEW || '1366x768').split('x').map(Number)
const { browser, url, close } = await harness()
const [
  gun = 'carbine',
  manner = 'regular',
  ordinal = '1',
  every = '2.5',
  mission = '0',
  lastWave = '5',
  mode = 'regular',
] = process.argv.slice(2)
const folder = 'test-results/' + (process.env.RUN || 'field')
const errors = []
try {
  await mkdir(folder, { recursive: true })
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 270))
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url)
  await page.waitForSelector('canvas[data-backend]', { state: 'attached', timeout: 10000 })
  console.log('renderer', await page.locator('#battlefield').getAttribute('data-backend'))
  await page.evaluate(
    async ([manner, ordinal, lastWave]) => {
      const [{ Input }, { Pilot, resupply }, { STEP }] = await Promise.all([
        import(performance.getEntriesByType('resource').find((r) => r.name.includes('/src/input.ts')).name),
        import('/tests/pilot.ts'),
        import('/src/game/battle.ts'),
      ])
      const orig = Input.prototype.read
      let pilot, game
      const log = (window.report = { samples: 0, elapsed: 0, kills: 0, hp: 100 })
      Input.prototype.read = function (stage, battle) {
        if (game !== battle) {
          game = battle
          pilot = new Pilot(battle, manner, Number(ordinal))
          log.samples = 0
          window.snapshot = () => ({
            elapsed: game.elapsed,
            hp: game.player.hp,
            kills: game.kills,
            points: game.score,
            wave: game.waves?.wave,
          })
          window.pick = () => {
            const w = game.waves
            const option = resupply(game, Number(lastWave))
            return [option, option === 'extract' ? 3 : w.choices.indexOf(option)]
          }
        }
        const cmd = pilot.update(STEP)
        const at = cmd.target
        if (at) this.pointer = stage.screen(at, 1.35)
        orig.call(this, stage, battle)
        log.samples++
        if (cmd === this.previous) return { ...cmd, roll: false, reload: false, grenade: false }
        this.previous = cmd
        return cmd
      }
    },
    [manner, ordinal, lastWave],
  )
  const click = (name) => page.locator('[data-action="' + name + '"]:visible').click({ timeout: 3000 })
  await click('armory')
  await click('gun-' + gun)
  await click('equip')
  if (mission === '0' && mode === 'regular') await click('deploy')
  else {
    await click(Number(mission) === SURVIVAL ? 'survival' : 'missions')
    if (mode !== 'regular') await click('mode-' + mode)
    await click('launch-' + mission)
  }
  await page.waitForSelector('[data-view=loading]', { state: 'hidden' })
  let next = 0,
    frame = 0,
    prevTime = -1,
    stalled = 0,
    shot = 0
  while (true) {
    const current = await page.evaluate(() => ({
      ...window.report,
      ...window.snapshot?.(),
      screen: document.querySelector('#menu').dataset.view,
      playing: document.querySelector('#menu').hidden,
      airborne: document.querySelector('#game').classList.contains('airborne'),
    }))
    if (current.elapsed === prevTime) stalled++
    else stalled = 0
    assert.ok(stalled < 60, 'Gameplay clock stopped')
    prevTime = current.elapsed
    if (current.playing && current.airborne && shot < 6) {
      await page.screenshot({ path: folder + '/pickup-' + ++shot + '.png' })
    }
    if (current.elapsed >= next || !current.playing) {
      const name = String(++frame).padStart(2, '0')
      console.log(
        name,
        current.elapsed.toFixed(1),
        's',
        current.hp,
        'hp',
        current.kills,
        'kills',
        current.points,
        'score',
        current.playing ? 'active' : current.screen,
      )
      await page.screenshot({ path: folder + '/' + name + '.png' })
      if (current.playing) next += Number(every)
    }
    if (!current.playing && current.screen === 'supply') {
      const [option, index] = await page.evaluate(() => window.pick())
      console.log('wave', current.wave, 'selected', option)
      await click('pick-' + index)
    } else if (!current.playing || current.elapsed > (Number(mission) === SURVIVAL ? 60 * Number(lastWave) : 100))
      break
    await page.waitForTimeout(150)
  }
  assert.ok(await page.evaluate(() => window.report.samples > 0), 'Pilot did not connect to gameplay')
  if (process.env.REVIEW) await verifyReplay(page, folder, await page.evaluate(() => window.snapshot().hp))
  assert.deepEqual(errors, [])
} finally {
  await close()
}
