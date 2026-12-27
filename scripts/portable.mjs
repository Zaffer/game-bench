// Make an offline HTML edition of the same Vite entry. All assets stay in
// memory until the last write. The hosted build in dist/ is left untouched.
import { build } from 'vite'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { extname } from 'node:path'
import assert from 'node:assert/strict'

const types = {
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
}
async function asData(path) {
  const type = types[extname(path)]
  assert.ok(type, 'Unknown embedded asset type ' + path)
  const bytes = await readFile('public/' + path)
  return 'data:' + type + ';base64,' + bytes.toString('base64')
}
const files = {}
for (const folder of ['audio', 'art/sites', 'art/portraits']) {
  for (const name of (await readdir('public/' + folder)).sort()) {
    const path = folder + '/' + name
    files[path] = await asData(path)
  }
}

const { output } = await build({
  configFile: false,
  mode: 'portable',
  define: { __DUSTLINE_ASSETS__: JSON.stringify(files) },
  build: {
    write: false,
    copyPublicDir: false,
    modulePreload: false,
    cssCodeSplit: false,
    assetsInlineLimit: Infinity,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const asset = (ext) => {
  const match = output.filter((file) => file.fileName.endsWith(ext))
  assert.equal(match.length, 1, 'Expected one ' + ext + ' entry')
  return match[0]
}
const css = asset('.css').source.replace('/art/dustline.png', await asData('art/dustline.png'))
const js = asset('.js').code.replace(/<\/script/gi, '<\\/script')
const notices = await readFile('public/THIRD-PARTY-NOTICES.txt', 'utf8')
const html = asset('.html')
  .source.replace(/<link rel="preload"[^>]*>/, '')
  .replace('/mark.svg', await asData('mark.svg'))
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
  .replace(/<script type="module"[^>]*><\/script>/, () => '<script type="module">' + js + '</script>')
  .replace('</body>', () => '<script type="text/plain" id="third-party-notices">' + notices + '</script></body>')
assert.ok(!/<(script|link) [^>]*(src|href)="(?!data:)/.test(html), 'External resource remains')
assert.ok(!/url\(["']?(?!data:)\//.test(css), 'External style resource remains')
await mkdir('release', { recursive: true })
const target = 'release/Operation Dustline.html'
await writeFile(target, html)
console.log(target, (Buffer.byteLength(html) / 1048576).toFixed(2), 'MiB')
