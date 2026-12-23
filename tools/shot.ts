// usage: bun tools/shot.ts <url> <out.png> <js to eval before shot> [w h] — GPU headless screenshot helper
import { chromium } from 'playwright-core';
const [, , url, out, js, w = '1600', h = '900'] = process.argv;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } }); p.on('console', m => { if (!/Autoplay/.test(m.text())) console.log('[' + m.type() + ']', m.text().slice(0, 600)); }); p.on('pageerror', e => console.log('ERR', e.message, e.stack?.slice(0, 500)));
await p.goto(url!); await p.waitForTimeout(800); if (js) { const r = await p.evaluate(js); if (r !== undefined) console.log(JSON.stringify(r)); } await p.screenshot({ path: out! }); await b.close();
