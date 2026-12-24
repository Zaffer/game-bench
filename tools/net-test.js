// Two-page network test: bun tools/net-test.js [scenario=tools/scn/net.js] [--rtc] [--v]
// One browser context, two pages (host + guest). Default transport: BroadcastChannel (?net=bc) so no internet is needed;
// --rtc uses the real trystero/WebRTC transport.
import { chromium } from 'playwright-core';
import { makeServer } from './serve.js';
import { join, resolve } from 'node:path';
import { cpSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { seal } from '../src/core/save.js';
const a = process.argv.slice(2);
const flag = (n) => a.includes('--' + n);
const scn = a.find((x) => !x.startsWith('--')) || 'tools/scn/net.js';
mkdirSync(join(process.cwd(), '.ptsnap'), { recursive: true });
const snap = mkdtempSync(join(process.cwd(), '.ptsnap', 'bp-'));
cpSync(join(process.cwd(), 'dist'), snap, { recursive: true });
const srv = makeServer(snap, 0);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
// a save past the tutorial (stage 2: contracts + sim pod open)
const d = JSON.stringify({ v: 1, stage: 2, scrap: 300, logs: { log1: 'read', log2: 'read' }, flags: { started: true } });
const saveStr = JSON.stringify({ d, h: seal(d) });
const errs = [];
const out = '/tmp/claude-1000/s/428389697393/scratchpad';
const only = a.find((x) => x.startsWith('--net=')); // --net=nostr | --net=torrent (with --rtc) to force one signalling strategy
const url = `http://localhost:${srv.port}/index.html?agent=1${flag('rtc') ? (only ? '&net=' + only.slice(6) : '') : '&net=bc'}`;
async function mk(name) {
  const page = await ctx.newPage();
  page.on('console', (m) => { const t = m.text(); if (/GL Driver|GPU stall|No available adapters|WebGPU is not available/.test(t)) return; if (m.type() === 'error' || m.type() === 'warning' || flag('v')) console.log(`[${name}:${m.type()}] ${t}`); if (m.type() === 'error') errs.push(name + ': ' + t); });
  page.on('pageerror', (e) => { console.log(`[${name}:pageerror]`, e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')); errs.push(name + ': ' + e.message); });
  await page.goto(url);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), saveStr);
  await page.reload();
  const bp = (fn, ...x) => page.evaluate(([fn, x]) => window.badPenny[fn](...x), [fn, x]);
  const info = () => page.evaluate(() => window.__bpNet.info());
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  return { page, bp, info, shot, name };
}
const host = await mk('host'), guest = await mk('guest');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (ok, what, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}${extra ? '  ' + extra : ''}`); if (!ok) fails++; };
try { const mod = await import(resolve(scn)); await mod.default({ host, guest, sleep, check, log: (...x) => console.log(...x), errs, rtc: flag('rtc') }); } catch (e) { console.log('[scenario error]', e.message, e.stack); fails++; }
console.log(errs.length ? `PAGE ERRORS: ${errs.length}\n${errs.slice(0, 8).join('\n')}` : 'no page errors');
console.log(fails ? `FAILED CHECKS: ${fails}` : 'ALL CHECKS PASSED');
await browser.close(); srv.stop(true);
rmSync(snap, { recursive: true, force: true });
process.exit(fails || errs.length ? 1 : 0);
