// Audio sanity: tee everything that reaches the destination into an analyser; report peak / RMS per scene.
// usage: bun run tests/play/audio.ts [dir]
import { chromium } from 'playwright-core';
import { serve, CHROME_ARGS } from '../harness';
const dir = process.argv[2] || 'dist';
const srv = serve(dir);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: CHROME_ARGS });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => {
  const w = window as any; w.__au = { peak: 0, sum: 0, n: 0, ctxs: 0 };
  const orig = AudioNode.prototype.connect as any;
  const taps = new WeakMap<BaseAudioContext, AnalyserNode>();
  (AudioNode.prototype as any).connect = function (dest: any, ...rest: any[]) {
    try {
      if (dest && dest === this.context.destination && !taps.has(this.context)) {
        const an = this.context.createAnalyser(); an.fftSize = 2048; taps.set(this.context, an); w.__au.ctxs++;
        const buf = new Float32Array(2048);
        setInterval(() => { an.getFloatTimeDomainData(buf); let p = 0, s = 0; for (let i = 0; i < buf.length; i++) { const v = Math.abs(buf[i]); if (v > p) p = v; s += v * v; } if (p > w.__au.peak) w.__au.peak = p; w.__au.sum += s / buf.length; w.__au.n++; w.__au.state = this.context.state; }, 40);
      }
      if (dest && dest === this.context.destination) orig.call(this, taps.get(this.context));
    } catch (e) { /* ignore */ }
    return orig.call(this, dest, ...rest);
  };
});
const page = await ctx.newPage();
const errors: string[] = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto(srv.url + 'index.html');
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const tap = async (c: string) => { await page.keyboard.down(c); await sleep(60); await page.keyboard.up(c); };
const snap = async (label: string) => {
  const r = await page.evaluate(() => { const a = (window as any).__au; const o = { peak: +a.peak.toFixed(3), rms: +(Math.sqrt(a.sum / Math.max(1, a.n))).toFixed(4), n: a.n, ctxs: a.ctxs, state: a.state }; a.peak = 0; a.sum = 0; a.n = 0; return o; });
  console.log('AUDIO', label, JSON.stringify(r));
};
await sleep(1500); await tap('Enter'); await sleep(2500); await snap('title');
await tap('Enter'); await sleep(1500); for (let i = 0; i < 8; i++) { await tap('Enter'); await sleep(300); }
await sleep(4000); await snap('opening (music + ambience)');
for (let i = 0; i < 12; i++) { await tap('KeyJ'); await sleep(180); await tap('Space'); await sleep(200); }
await snap('attacks + dodges');
await page.keyboard.down('KeyD'); await sleep(4000); await page.keyboard.up('KeyD'); await snap('walking');
console.log('errors', errors.slice(0, 3));
await browser.close(); srv.stop?.(); process.exit(0);
