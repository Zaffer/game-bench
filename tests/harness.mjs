// Browser tests own the local development server, so separate runs can't
// accidentally reuse a different checkout or leave a watcher behind.
import { chromium } from 'playwright'
import { createServer, preview } from 'vite'

export async function harness() {
  let url = process.env.URL,
    server,
    browser
  async function close() {
    try {
      await browser?.close()
    } finally {
      await server?.close()
    }
  }
  try {
    if (!url && process.env.HOSTED) {
      const host = await preview({
        base: '/games/dustline/',
        preview: { host: '127.0.0.1', port: 0 },
        logLevel: 'warn',
      })
      server = { close: () => new Promise((resolve) => host.httpServer.close(resolve)) }
      url = host.resolvedUrls.local[0]
    } else if (!url) {
      server = await createServer({
        server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
        logLevel: 'warn',
      })
      await server.listen()
      url = server.resolvedUrls.local[0]
    }
    // Enable the CPU WebGPU adapter for headless testing only. DEFAULT_GPU
    // leaves browser settings alone, including the normal WebGL fallback.
    browser = await chromium.launch({
      channel: process.env.CHANNEL || 'chrome',
      args: process.env.DEFAULT_GPU
        ? []
        : [
            '--enable-unsafe-webgpu',
            '--use-angle=swiftshader',
            '--enable-unsafe-swiftshader',
            '--enable-features=Vulkan',
            '--use-vulkan=swiftshader',
          ],
    })
    return { browser, url, close }
  } catch (e) {
    await close()
    throw e
  }
}
