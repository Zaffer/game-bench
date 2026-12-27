import { outfits } from '../src/progress.ts'
import { harness } from './harness.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
const { browser, url, close } = await harness()
try {
  const dir = process.env.SHOTS || 'test-results/portraits'
  await mkdir(dir, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 256, height: 256 } })
  page.on('pageerror', (e) => console.error(e.message))
  await page.goto(url + 'tests/portraits.html')
  await page.waitForFunction(() => window.portrait !== undefined, { timeout: 12000 })
  for (const key of outfits) {
    const data = await page.evaluate((key) => window.portrait(key), key)
    await writeFile(dir + '/' + key + '.webp', Buffer.from(data, 'base64'))
    console.log(key, data.length)
  }
} finally {
  await close()
}
