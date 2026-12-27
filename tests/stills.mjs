import { operations } from '../src/game/level.ts'
import { harness } from './harness.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
const { browser, url, close } = await harness()
try {
  const folder = process.env.SHOTS || 'test-results/stills'
  const page = await browser.newPage({ viewport: { width: 848, height: 300 } })
  page.on('pageerror', (e) => console.log(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 400))
  })
  await mkdir(folder, { recursive: true })
  await page.goto(url + 'tests/stills.html')
  const numbers = process.argv.slice(2).map(Number)
  for (const i of numbers.length ? numbers : operations.keys()) {
    const [slug, data] = await page.evaluate((i) => window.still(i), i)
    console.log(slug, data.length)
    await writeFile(folder + '/' + slug + '.webp', Buffer.from(data, 'base64'))
  }
} finally {
  await close()
}
