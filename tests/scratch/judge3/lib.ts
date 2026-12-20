// Judge helpers: one-shot play sessions in a persistent browser profile (so the game's own saves carry over like a player's browser).
import { chromium, type Page } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { CHROME_ARGS } from '../../harness';
import { start } from '../../../tools/serve';

export const DIR = '/tmp/claude-1000/s/884287991987/scratchpad/frozen3';
export const SHOTS = '/home/james/CODE/game-bench-f52-v07/tests/scratch/judge3/shots';
const PORT = 47832;

export interface J {
  page: Page; errors: string[]; lines: string[];
  shot(name: string): Promise<void>;
  tap(code: string, holdMs?: number): Promise<void>;
  hold(codes: string | string[], ms: number): Promise<void>;
  sleep(ms: number): Promise<void>;
  ev<T = any>(js: string): Promise<T>;
  obs(): Promise<any>;
  ui(): Promise<any>;
  close(): Promise<void>;
}

export async function open(opts: { query?: string; viewport?: { width: number; height: number }; touch?: boolean; profile?: string } = {}): Promise<J> {
  mkdirSync(SHOTS, { recursive: true });
  const profile = `/tmp/claude-1000/s/884287991987/scratchpad/judge3-profile-${opts.profile ?? 'main'}`;
  mkdirSync(profile, { recursive: true });
  const server = start(DIR, PORT, { quiet: true });
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chrome', headless: true, args: CHROME_ARGS,
    viewport: opts.viewport ?? { width: 1280, height: 720 }, hasTouch: !!opts.touch, isMobile: !!opts.touch,
  });
  const page = context.pages()[0] ?? await context.newPage();
  const errors: string[] = [], lines: string[] = [];
  page.on('console', m => { lines.push(`${m.type()}: ${m.text()}`); if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + String(e.message || e)));
  page.on('response', r => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  const url = `http://127.0.0.1:${PORT}/index.html` + (opts.query ? '?' + opts.query : '');
  await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  try { await page.waitForFunction('!!window.gloamwick', undefined, { timeout: 15000 }); } catch { console.log('NO window.gloamwick after 15s'); }
  const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
  const j: J = {
    page, errors, lines,
    async shot(name) { await page.screenshot({ path: `${SHOTS}/${name}.png` }); },
    async tap(code, holdMs = 60) { await page.keyboard.down(code); await sleep(holdMs); await page.keyboard.up(code); await sleep(40); },
    async hold(codes, ms) { const l = Array.isArray(codes) ? codes : [codes]; for (const c of l) await page.keyboard.down(c); await sleep(ms); for (const c of l) await page.keyboard.up(c); },
    sleep,
    ev: (js) => page.evaluate(js) as any,
    obs: () => page.evaluate('window.gloamwick ? window.gloamwick.observe() : null') as any,
    ui: () => page.evaluate('window.gloamwick ? window.gloamwick.ui.state() : null') as any,
    async close() { if (errors.length) console.log('ERRORS:', JSON.stringify(errors.slice(0, 20), null, 1)); try { await context.close(); } catch {} server.stop(); },
  };
  return j;
}

/** compact one-line summary of an observation */
export function brief(o: any): string {
  if (!o) return 'null';
  const p = o.players?.[0] ?? {};
  const ents = (o.entities ?? []).map((e: any) => `${e.kind}:${e.def ?? e.name ?? '?'}@${e.dx?.toFixed?.(1)},${e.dy?.toFixed?.(1)}${e.hostile ? '!' : ''}${e.anim ? '/' + e.anim : ''}${e.hp != null ? ' hp' + e.hp : ''}`).join(' | ');
  const pr = (o.interact ?? o.prompts ?? []).map((x: any) => `[${x.text}${x.dx != null ? ' @' + x.dx.toFixed(1) + ',' + x.dy.toFixed(1) : ''}]`).join(' ');
  return `phase=${o.phase} t=${o.time?.phase}/${o.time?.clock} hp=${p.hp}/${p.maxHp ?? p.hpMax} st=${p.stamina} fl=${p.flame} flask=${p.flasks} wax=${p.wax} pos=${JSON.stringify(p.pos ?? p.position ?? [p.x, p.y])} obj="${o.objective}" ents: ${ents} prompts: ${pr}${o.dialog ? ' DIALOG ' + JSON.stringify(o.dialog) : ''}${o.screen ? ' SCREEN ' + JSON.stringify(o.screen).slice(0, 300) : ''}`;
}
