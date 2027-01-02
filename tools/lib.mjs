// Headless Chrome + real-GPU WebGPU harness. Page screenshots do not contain the WebGPU canvas on this
// setup, so frames are read back from the swap-chain texture and composited under the DOM before the shot.
import { chromium } from 'playwright-core';

const ARGS = ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan',
  '--disable-vulkan-surface', '--autoplay-policy=no-user-gesture-required', '--mute-audio'];

function inject() {
  const orig = GPUCanvasContext.prototype.getCurrentTexture;
  const conf = GPUCanvasContext.prototype.configure;
  GPUCanvasContext.prototype.configure = function (d) { this.__dev = d.device; this.__fmt = d.format; d.usage = (d.usage ?? 16) | 1; return conf.call(this, d); };
  GPUCanvasContext.prototype.getCurrentTexture = function () { const t = orig.call(this); window.__last = { t, ctx: this }; return t; };
  window.__grab = () => new Promise((res) => {
    const start = performance.now();
    const tick = () => requestAnimationFrame(async () => {
      if (performance.now() - start > 8000) return res('timeout');
      const L = window.__last; if (!L) return tick();
      window.__last = null;
      try {
        const { t, ctx } = L, dev = ctx.__dev, w = t.width, h = t.height, bpr = Math.ceil(w * 4 / 256) * 256;
        const buf = dev.createBuffer({ size: bpr * h, usage: 1 | 8 });
        const enc = dev.createCommandEncoder();
        enc.copyTextureToBuffer({ texture: t }, { buffer: buf, bytesPerRow: bpr }, [w, h]);
        dev.queue.submit([enc.finish()]);
        await buf.mapAsync(1);
        const src = new Uint8Array(buf.getMappedRange()), out = new Uint8ClampedArray(w * h * 4), bgra = ctx.__fmt.startsWith('bgra');
        for (let y = 0; y < h; y++) for (let x = 0, i = y * bpr, o = y * w * 4; x < w; x++, i += 4, o += 4) {
          out[o] = src[i + (bgra ? 2 : 0)]; out[o + 1] = src[i + 1]; out[o + 2] = src[i + (bgra ? 0 : 2)]; out[o + 3] = 255;
        }
        buf.unmap(); buf.destroy();
        let c = document.getElementById('__shot');
        if (!c) { c = document.createElement('canvas'); c.id = '__shot'; }
        c.width = w; c.height = h;
        c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
        c.getContext('2d').putImageData(new ImageData(out, w, h), 0, 0);
        ctx.canvas.after(c);
        res('ok');
      } catch (e) { tick(); }
    });
    tick();
  });
  window.__ungrab = () => document.getElementById('__shot')?.remove();
}

export async function launch({ url = 'http://127.0.0.1:47811/', width = 1280, height = 720, verbose = true, touch = false } = {}) {
  const env = { ...process.env, VK_DRIVER_FILES: '/usr/share/vulkan/icd.d/nvidia_icd.json' };
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ARGS, env });
  return { browser, ...(await open(browser, { url, width, height, verbose, touch })) };
}
// One more player: a page of its own, with storage of its own, in a browser already running.
export async function open(browser, { url = 'http://127.0.0.1:47811/', width = 1280, height = 720, verbose = true, touch = false, name = '' } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage();
  page.setDefaultTimeout(9000);
  const errors = [];
  const origin = new URL(url).origin;
  // The first adapter request in a fresh headless GPU process fails; warm it up on a blank page.
  await page.goto(origin + '/__blank');
  for (let i = 0; i < 6; i++) {
    const v = await page.evaluate(async () => { try { const a = await navigator.gpu.requestAdapter(); if (!a) return ''; const d = await a.requestDevice(); d.destroy(); return a.info.vendor; } catch (e) { return ''; } });
    if (v === 'nvidia') break;
    await page.waitForTimeout(150);
  }
  page.on('console', (m) => { const t = m.text(); if (/GPU stall/.test(t)) return; if (m.type() === 'error' || m.type() === 'warning') errors.push(t); if (verbose) console.log(`${name}[${m.type()}]`, t.slice(0, 1200)); });
  page.on('pageerror', (e) => { const dup = errors.includes('PAGEERROR ' + e.message); errors.push('PAGEERROR ' + e.message); if (!dup) console.log(name + 'PAGEERROR', e.message, (e.stack ?? '').split('\n').slice(1, 4).join(' | ')); });
  await page.addInitScript(inject);
  await page.goto(url);
  const shot = async (path, opts = {}) => {
    const r = await page.evaluate(() => window.__grab());
    if (r !== 'ok') console.log('grab:', r);
    await page.screenshot({ path, type: path.endsWith('.jpg') ? 'jpeg' : 'png', ...(path.endsWith('.jpg') ? { quality: 88 } : {}), ...opts });
    await page.evaluate(() => window.__ungrab());
  };
  return { ctx, page, errors, shot };
}
