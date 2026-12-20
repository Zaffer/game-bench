// Test harness: build, serve, drive system Chrome with playwright-core.
//   import { build, openGame, Checks } from './harness';
// Screenshots land in tests/out/. Nothing here needs a display (headless Chrome with GPU via ANGLE/Vulkan).
import { chromium, type Browser, type BrowserContext, type ConsoleMessage, type Page } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { start, type StaticServer } from '../tools/serve';

export const ROOT = resolve(import.meta.dir, '..');
export const OUT_DIR = join(ROOT, 'tests', 'out');
export const CHROME_ARGS = ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'];

export type BuildMode = 'dev' | 'prod';
/** Run the real build script. Returns the output directory. Throws with the build log on failure. */
export async function build(mode: BuildMode = 'prod', extraArgs: string[] = []): Promise<string> {
  const args = ['bun', 'run', join(ROOT, 'tools/build.ts'), ...(mode === 'dev' ? ['--dev'] : []), ...extraArgs];
  const proc = Bun.spawn(args, { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  if (code !== 0) throw new Error(`build (${mode}) failed with exit code ${code}\n${out}\n${err}`);
  const i = extraArgs.indexOf('--out');
  return resolve(ROOT, i >= 0 ? extraArgs[i + 1] : mode === 'dev' ? '.cache/dev' : 'dist');
}
/** Build warnings printed by tools/build.ts (placeholder art, missing files ...). */
export async function buildWithLog(mode: BuildMode = 'prod', extraArgs: string[] = []): Promise<{ dir: string; log: string; warnings: string[] }> {
  const args = ['bun', 'run', join(ROOT, 'tools/build.ts'), ...(mode === 'dev' ? ['--dev'] : []), ...extraArgs];
  const proc = Bun.spawn(args, { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  const log = out + '\n' + err;
  if (code !== 0) throw new Error(`build (${mode}) failed with exit code ${code}\n${log}`);
  const i = extraArgs.indexOf('--out');
  const warnings = [...log.matchAll(/!!! WARNING: (.*)/g)].map(m => m[1]);
  return { dir: resolve(ROOT, i >= 0 ? extraArgs[i + 1] : mode === 'dev' ? '.cache/dev' : 'dist'), log, warnings };
}

/** Serve a directory on a free port. */
export function serve(dir: string): StaticServer { return start(dir, 0, { quiet: true }); }

export interface OpenOpts {
  /** directory to serve (default dist). Ignored when `url` is given. */
  dir?: string;
  url?: string;
  /** appended to the URL, e.g. 'agent=1' */
  query?: string;
  viewport?: { width: number; height: number };
  deviceScaleFactor?: number;
  touch?: boolean;
  mobile?: boolean;
  headless?: boolean;
  /** reuse a browser (several pages / contexts in one test) */
  browser?: Browser;
  /** wait for window.gloamwick to exist before returning (default true) */
  waitForBoot?: boolean;
  bootTimeout?: number;
}

export interface Session {
  browser: Browser; context: BrowserContext; page: Page; server: StaticServer | null; url: string;
  /** console.error output + uncaught exceptions + failed requests, in order */
  errors: string[];
  consoleErrors: string[]; pageErrors: string[]; failedRequests: string[];
  /** every console line (type: text) */
  console: string[];
  booted: boolean;
  screenshot(name: string): Promise<string>;
  /** tap a key (KeyboardEvent.code names: 'Enter', 'KeyW', 'Space' ...) */
  tap(code: string, holdMs?: number): Promise<void>;
  /** hold one or more keys for ms, then release */
  hold(codes: string | string[], ms: number): Promise<void>;
  down(code: string): Promise<void>;
  up(code: string): Promise<void>;
  click(x: number, y: number, button?: 'left' | 'right'): Promise<void>;
  sleep(ms: number): Promise<void>;
  /** poll a function in the page until it returns truthy; returns that value or null on timeout (never throws) */
  waitFor<T>(fn: string | (() => T), timeoutMs?: number, label?: string): Promise<T | null>;
  /** window.gloamwick.observe() (null if the agent API is missing) */
  observe(): Promise<any>;
  eval<T>(fn: string | (() => T | Promise<T>)): Promise<T>;
  close(): Promise<void>;
}

export async function launch(headless = true): Promise<Browser> {
  return chromium.launch({ channel: 'chrome', headless, args: CHROME_ARGS });
}

export async function openGame(opts: OpenOpts = {}): Promise<Session> {
  mkdirSync(OUT_DIR, { recursive: true });
  const server = opts.url ? null : serve(opts.dir ?? join(ROOT, 'dist'));
  const base = opts.url ?? server!.url + 'index.html';
  const url = opts.query ? base + (base.includes('?') ? '&' : '?') + opts.query : base;
  const ownBrowser = !opts.browser;
  const browser = opts.browser ?? await launch(opts.headless ?? true);
  const context = await browser.newContext({
    viewport: opts.viewport ?? { width: 1280, height: 720 },
    deviceScaleFactor: opts.deviceScaleFactor ?? 1,
    hasTouch: !!opts.touch, isMobile: !!opts.mobile,
    serviceWorkers: 'allow',
  });
  const page = await context.newPage();
  const errors: string[] = [], consoleErrors: string[] = [], pageErrors: string[] = [], failedRequests: string[] = [], lines: string[] = [];
  page.on('console', (m: ConsoleMessage) => {
    const text = m.text();
    lines.push(`${m.type()}: ${text}`);
    if (m.type() === 'error') { consoleErrors.push(text); errors.push('console.error: ' + text); }
  });
  page.on('pageerror', (e: Error) => { pageErrors.push(String(e.stack || e)); errors.push('pageerror: ' + String(e.message || e)); });
  page.on('requestfailed', (r) => {
    const why = r.failure()?.errorText ?? '';
    if (why.includes('ERR_ABORTED')) return;                    // navigations / cancelled preloads
    failedRequests.push(`${r.url()} ${why}`); errors.push(`request failed: ${r.url()} ${why}`);
  });
  page.on('response', (r) => { if (r.status() >= 400) { failedRequests.push(`${r.status()} ${r.url()}`); errors.push(`HTTP ${r.status()}: ${r.url()}`); } });

  let booted = false;
  await page.goto(url, { waitUntil: 'load', timeout: 30_000 });
  if (opts.waitForBoot !== false) {
    try { await page.waitForFunction('!!window.gloamwick', undefined, { timeout: opts.bootTimeout ?? 15_000 }); booted = true; }
    catch { booted = false; }
  }
  const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
  const s: Session = {
    browser, context, page, server, url, errors, consoleErrors, pageErrors, failedRequests, console: lines, booted,
    async screenshot(name) {
      const p = join(OUT_DIR, name.endsWith('.png') ? name : name + '.png');
      await page.screenshot({ path: p });
      return p;
    },
    async tap(code, holdMs = 60) { await page.keyboard.down(code); await sleep(holdMs); await page.keyboard.up(code); await sleep(30); },
    async hold(codes, ms) {
      const list = Array.isArray(codes) ? codes : [codes];
      for (const c of list) await page.keyboard.down(c);
      await sleep(ms);
      for (const c of list) await page.keyboard.up(c);
    },
    down: (code) => page.keyboard.down(code),
    up: (code) => page.keyboard.up(code),
    async click(x, y, button = 'left') { await page.mouse.move(x, y); await page.mouse.down({ button }); await sleep(50); await page.mouse.up({ button }); },
    sleep,
    async waitFor(fn, timeoutMs = 5000, _label) {
      try { const h = await page.waitForFunction(fn as any, undefined, { timeout: timeoutMs, polling: 50 }); return await h.jsonValue() as any; }
      catch { return null; }
    },
    async observe() {
      try { return await page.evaluate('window.gloamwick ? window.gloamwick.observe() : null'); } catch (e) { return { error: String(e) }; }
    },
    eval: (fn) => page.evaluate(fn as any),
    async close() {
      try { await context.close(); } catch { /* ignore */ }
      if (ownBrowser) { try { await browser.close(); } catch { /* ignore */ } }
      server?.stop();
    },
  };
  return s;
}

// ---------- tiny check recorder so a script can report everything it found instead of dying on the first failure ----------
export type Owner = 'meta' | 'other';
export interface CheckResult { name: string; ok: boolean; owner: Owner; detail: string }
export class Checks {
  results: CheckResult[] = [];
  /** owner = whose code a failure most likely points at: 'meta' (build/platform/agent/save) or 'other' (game modules) */
  check(name: string, ok: unknown, owner: Owner = 'meta', detail = ''): boolean {
    const r = { name, ok: !!ok, owner, detail };
    this.results.push(r);
    console.log(`${r.ok ? '  ok  ' : ' FAIL '} ${name}${detail ? '  - ' + detail : ''}${!r.ok ? `   [${owner === 'meta' ? 'meta/platform' : 'another module'}]` : ''}`);
    return r.ok;
  }
  get failed(): CheckResult[] { return this.results.filter(r => !r.ok); }
  summary(): string {
    const f = this.failed, mine = f.filter(r => r.owner === 'meta'), theirs = f.filter(r => r.owner === 'other');
    let s = `\n${this.results.length - f.length}/${this.results.length} checks passed`;
    if (mine.length) s += `\n  meta/platform failures:\n` + mine.map(r => `    - ${r.name}${r.detail ? ': ' + r.detail : ''}`).join('\n');
    if (theirs.length) s += `\n  failures in other modules (or modules not finished yet):\n` + theirs.map(r => `    - ${r.name}${r.detail ? ': ' + r.detail : ''}`).join('\n');
    return s;
  }
}
