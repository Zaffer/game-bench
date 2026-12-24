// Playtest runner: bun tools/pt.js <scenario.js> [--w 1280 --h 720] [--wgpu] [--touch] [--url "index.html?agent=1"]
// scenario exports default async ({page, shot, log, sleep}) => {...}
import { chromium } from 'playwright-core';
import { makeServer } from './serve.js';
import { join, resolve } from 'node:path';
const a = process.argv.slice(2);
const opt = (n, d) => { const i = a.indexOf('--' + n); return i >= 0 ? a[i + 1] : d; };
const flag = (n) => a.includes('--' + n);
const srv = makeServer(join(process.cwd(), 'dist'), 0);
const args = ['--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required', '--mute-audio'];
if (flag('wgpu')) args.push('--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan');
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args });
const ctx = await browser.newContext({ viewport: { width: +opt('w', 1280), height: +opt('h', 720) }, hasTouch: flag('touch'), isMobile: flag('touch') });
const page = await ctx.newPage();
const errs = [];
page.on('console', (m) => { const t = m.text(); if (/GL Driver|GPU stall|No available adapters|WebGPU is not available/.test(t)) return; if (m.type() === 'error' || m.type() === 'warning' || flag('v')) console.log(`[${m.type()}] ${t}`); if (m.type() === 'error') errs.push(t); });
page.on('pageerror', (e) => { console.log('[pageerror]', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')); errs.push(e.message); });
await page.goto(`http://localhost:${srv.port}/${opt('url', 'index.html?agent=1')}`);
const out = opt('out', '/tmp/claude-1000/s/428389697393/scratchpad');
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
const sleep = (ms) => page.waitForTimeout(ms);
const log = (...x) => console.log(...x);
try { const mod = await import(resolve(a[0])); await mod.default({ page, shot, log, sleep, errs }); } catch (e) { console.log('[scenario error]', e.message); }
console.log(errs.length ? `ERRORS: ${errs.length}` : 'no page errors');
await browser.close(); srv.stop(true);
