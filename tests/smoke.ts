// Smoke test of the PRODUCTION build, driven like a player (keyboard + mouse) in system Chrome.
//   bun run tests/smoke.ts            build dist/ then test it
//   bun run tests/smoke.ts --no-build test dist/ as it is
// Every check is tagged with who most likely owns a failure: meta/platform (build, PWA, save, agent API)
// or another module (render, sim, input, ui ... which may simply not be finished yet).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { buildWithLog, openGame, Checks, ROOT, type Session } from './harness';

const c = new Checks();
const DIST = join(ROOT, 'dist');
const noBuild = process.argv.includes('--no-build');

function dirSize(dir: string): number {
  let n = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); n += e.isDirectory() ? dirSize(p) : statSync(p).size; }
  return n;
}
function finish(): never { console.log(c.summary()); process.exit(c.failed.length ? 1 : 0); }

// ---------------------------------------------------------------- build
console.log('--- build');
if (!noBuild) {
  try {
    const b = await buildWithLog('prod');
    c.check('production build succeeds', true);
    for (const w of b.warnings) c.check('build warning: ' + w, false, /placeholder|bake|index\.html/i.test(w) ? 'other' : 'meta');
  } catch (e) {
    const msg = String((e as Error).message);
    const missing = [...msg.matchAll(/Could not resolve:? "([^"]+)"/g)].map(m => m[1]);
    const theirs = /Could not resolve|error: .*\n\s+at src\/(?!meta\/)/.test(msg) && !/at (src\/meta|tools\/(build|serve|icons))/.test(msg);
    c.check('production build succeeds', false, theirs ? 'other' : 'meta', missing.length ? 'modules not there yet: ' + [...new Set(missing)].join(', ') : msg.split('\n').filter(l => /error|FAILED/i.test(l)).slice(0, 8).join(' | '));
    console.log(msg.split('\n').slice(-40).join('\n'));
    finish();
  }
}
if (!existsSync(join(DIST, 'index.html')) || !existsSync(join(DIST, 'game.js'))) { c.check('dist/ has index.html + game.js', false, 'meta', 'run `bun run build`'); finish(); }

// ---------------------------------------------------------------- static checks on dist/
console.log('--- dist/');
const js = readFileSync(join(DIST, 'game.js'), 'utf8');
c.check("no dev hooks in dist/game.js ('__dbg')", !js.includes('__dbg'), 'other');
const total = dirSize(DIST);
c.check('dist/ under 19 MB', total < 19 * 1024 * 1024, 'meta', (total / 1048576).toFixed(2) + ' MB');
try {
  const gj = JSON.parse(readFileSync(join(DIST, 'game.json'), 'utf8'));
  c.check('game.json {id,title,tagline}', gj.id === 'gloamwick' && gj.title === 'Gloamwick' && typeof gj.tagline === 'string' && gj.tagline.length > 20);
} catch (e) { c.check('game.json {id,title,tagline}', false, 'meta', String(e)); }
c.check('AGENTS.md shipped', existsSync(join(DIST, 'AGENTS.md')) && readFileSync(join(DIST, 'AGENTS.md'), 'utf8').includes('gloamwick.observe'));
const html = readFileSync(join(DIST, 'index.html'), 'utf8');
c.check('index.html: relative URLs only, no other hosts', !/(?:src|href)\s*=\s*["']\/(?!\/)/.test(html) && !/(?:src|href)\s*=\s*["'](?:https?:)?\/\//.test(html), 'other');
c.check('index.html links the manifest', /rel=["']manifest["']/.test(html), 'other');
const sw = readFileSync(join(DIST, 'sw.js'), 'utf8');
c.check('service worker stamped (build id + precache list)', !sw.includes('__BUILD_ID__') && !sw.includes('"__PRECACHE__"') && sw.includes('./game.js'));

// ---------------------------------------------------------------- in the browser
console.log('--- browser');
let s: Session | null = null;
const errorOwner = (errs: string[]) => errs.some(e => /src\/meta|meta\/|\[gloamwick\] agent|service worker|sw\.js|manifest/i.test(e)) ? 'meta' as const : 'other' as const;
try {
  s = await openGame({ dir: DIST, viewport: { width: 1280, height: 720 }, bootTimeout: 20_000 });
  const page = s.page;
  const g = <T = any>(expr: string) => page.evaluate(expr) as Promise<T>;
  c.check('page boots and installs window.gloamwick', s.booted, s.errors.length ? errorOwner(s.errors) : 'meta', s.errors.slice(0, 4).join(' | '));
  if (!s.booted) { await s.screenshot('title.png'); console.log(s.console.slice(-20).join('\n')); throw new Error('boot failed'); }

  await s.sleep(800);
  let o = await s.observe();
  const titleText = (await g<any>('gloamwick.ui.state()')).text as string;
  await s.screenshot('title.png');
  c.check('title screen is up', o.phase === 'title', 'other', 'phase=' + o.phase);
  c.check('title screen shows text', typeof titleText === 'string' && titleText.length > 8, 'other', JSON.stringify(titleText.slice(0, 120)));
  c.check('no errors while booting', s.errors.length === 0, errorOwner(s.errors), s.errors.slice(0, 5).join(' | '));
  const bootErrors = s.errors.length;

  // --- New Game, by keyboard, the way a player would ---
  await page.mouse.move(640, 360);
  for (let i = 0; i < 8; i++) {
    const f = (await g<any>('gloamwick.ui.state()')).focused as string | null;
    if (f && /new|begin|start|set out/i.test(f)) break;
    await s.tap('ArrowDown');
  }
  await s.tap('Enter');
  let phase = await s.waitFor<string>(`(() => { const p = gloamwick.observe().phase; return p !== 'title' && p; })()`, 6000);
  if (!phase) { await s.tap('Enter'); phase = await s.waitFor<string>(`(() => { const p = gloamwick.observe().phase; return p !== 'title' && p; })()`, 4000); }
  c.check('New Game starts from the keyboard', !!phase, 'other', 'phase=' + (phase || 'title') + ' focused=' + JSON.stringify((await g<any>('gloamwick.ui.state()')).focused));

  // --- get through any opening dialogue/cards ---
  for (let i = 0; i < 60; i++) {
    o = await s.observe();
    if (o.phase === 'playing') { await s.sleep(400); if ((await s.observe()).phase === 'playing') break; }
    await s.tap('Enter'); await s.sleep(220);
  }
  o = await s.observe();
  c.check('reaches free play', o.phase === 'playing', 'other', 'phase=' + o.phase + (o.dialog ? ' dialog=' + JSON.stringify(o.dialog.text) : '') + (o.screen ? ' screen=' + o.screen.id : ''));

  // --- walk about for 3 s, attack ---
  const p0 = o.players?.[0];
  await s.hold('KeyD', 1500);
  const pMid = (await s.observe()).players?.[0];
  await s.hold('KeyS', 1500);
  const p1 = (await s.observe()).players?.[0];
  const moved = p0 && p1 && pMid ? Math.hypot(p1.x - p0.x, p1.y - p0.y) + Math.hypot(pMid.x - p0.x, pMid.y - p0.y) : 0;
  c.check('WASD moves the player', moved > 0.5, 'other', p0 && p1 ? `(${p0.x},${p0.y}) -> (${p1.x},${p1.y})` : 'no player in observe()');
  await s.click(820, 330); await s.sleep(120); await s.click(820, 330); await s.sleep(120);
  await s.tap('KeyK'); await s.sleep(300);
  await s.tap('Space'); await s.sleep(500);
  await s.screenshot('play.png');
  const canvasInfo = await g<any>(`new Promise(res => requestAnimationFrame(() => { try {
    const src = document.getElementById('game'); const t = document.createElement('canvas'); t.width = 64; t.height = 36;
    const x = t.getContext('2d'); x.drawImage(src, 0, 0, 64, 36); const d = x.getImageData(0, 0, 64, 36).data; const seen = new Set();
    for (let i = 0; i < d.length; i += 4) seen.add((d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | (d[i + 2] >> 3));
    res({ colours: seen.size, w: src.width, h: src.height }); } catch (e) { res({ colours: 0, error: String(e) }); } }))`);
  c.check('the canvas is drawing a scene (not blank)', canvasInfo.colours >= 8, 'other', JSON.stringify(canvasInfo));

  // --- agent API on the real game ---
  o = await s.observe();
  const pl = o.players?.[0];
  c.check('observe(): phase/story/time/area', typeof o.phase === 'string' && o.story && o.story.completed === false && o.time && typeof o.area === 'string' && o.area.length > 0, 'meta', JSON.stringify({ phase: o.phase, story: o.story, time: o.time, area: o.area }));
  c.check('observe(): player vitals', !!pl && ['hp', 'maxHp', 'stamina', 'flame', 'flask', 'wax', 'x', 'y', 'facing'].every(k => k in pl) && pl.hp > 0, pl ? 'meta' : 'other', JSON.stringify(pl));
  c.check('observe(): entities are an array of {id,kind,def,dx,dy}', Array.isArray(o.entities) && o.entities.every((e: any) => 'id' in e && 'kind' in e && 'dx' in e && 'dy' in e), 'meta', `${o.entities?.length} visible`);
  c.check('observe() is concise', JSON.stringify(o).length < 9000, 'meta', JSON.stringify(o).length + ' chars');
  await g('gloamwick.setStepLock(true)');
  const tA = (await s.observe()).t; await s.sleep(250); const tB = (await s.observe()).t;
  c.check('step lock holds the world still', tA === tB, 'meta', `${tA} -> ${tB}`);
  o = await g(`gloamwick.act({ move: [-1, 0], noInterrupt: true }, 500)`);
  const pa = o.players?.[0];
  c.check('act() advances sim time under the lock and moves the player', o.acted && o.acted.ms >= 490 && o.acted.ms <= 510 && pa && Math.hypot(pa.x - pl.x, pa.y - pl.y) > 0.4, 'meta', JSON.stringify({ acted: o.acted, from: [pl?.x, pl?.y], to: [pa?.x, pa?.y] }));
  o = await g(`gloamwick.press('Attack', 300)`);
  c.check('press() works under the lock', !!o.acted, 'meta', JSON.stringify(o.acted));
  o = await g(`gloamwick.press('Journal', 100)`);
  c.check('the journal opens for the agent', o.phase === 'menu' && !!o.screen, 'other', JSON.stringify({ phase: o.phase, screen: o.screen }));
  await s.screenshot('journal.png');
  o = await g(`gloamwick.ui.actions(['cancel'])`);
  if (o.phase !== 'playing') o = await g(`gloamwick.ui.actions(['cancel'])`);
  c.check('...and closes again', o.phase === 'playing', 'other', JSON.stringify({ phase: o.phase, screen: o.screen }));
  await g('gloamwick.setStepLock(false)');

  // --- PWA ---
  const reg = await g<any>(`Promise.race([navigator.serviceWorker.ready.then(r => ({ scope: r.scope, active: !!r.active })), new Promise(r => setTimeout(() => r(null), 8000))])`);
  c.check('service worker registered with the game folder as scope', !!reg && reg.active && reg.scope === s.server!.url, 'meta', JSON.stringify(reg));
  const man = await g<any>(`fetch(document.querySelector('link[rel="manifest"]')?.href || './manifest.webmanifest').then(r => r.json()).catch(e => ({ error: String(e) }))`);
  c.check('manifest: name, relative start_url/scope, fullscreen, landscape, icons', man.name === 'Gloamwick' && man.start_url === './index.html' && man.scope === './' && man.display === 'fullscreen' && man.orientation === 'landscape' && man.icons?.length >= 3, 'meta', JSON.stringify(man).slice(0, 160));
  const cacheKeys = await g<string[]>('caches.keys()');
  c.check('Cache Storage names all start with gloamwick:', cacheKeys.length > 0 && cacheKeys.every(k => k.startsWith('gloamwick:')), 'meta', cacheKeys.join(', '));

  // --- storage hygiene ---
  await g(`(() => { document.dispatchEvent(new Event('visibilitychange')); })()`);
  await s.sleep(2300);
  const keys = await g<string[]>('Object.keys(localStorage)');
  const bad = keys.filter(k => !k.startsWith('gloamwick:'));
  c.check('every localStorage key starts with gloamwick:', bad.length === 0, 'other', bad.join(', ') || keys.join(', '));
  const bytes = await g<number>(`Object.keys(localStorage).reduce((n, k) => n + k.length + localStorage[k].length, 0)`);
  c.check('localStorage under 500 kB', bytes < 500_000, 'meta', bytes + ' chars');

  const late = s.errors.slice(bootErrors);
  c.check('no console errors or exceptions during play', late.length === 0, errorOwner(late), late.slice(0, 6).join(' | '));
} catch (e) {
  c.check('smoke script ran to the end', false, 'other', String((e as Error).message || e).split('\n')[0]);
  if (s) { try { await s.screenshot('smoke-failure.png'); } catch { /* ignore */ } }
} finally {
  if (s) await s.close();
}
console.log('\nscreenshots: tests/out/title.png, tests/out/play.png');
finish();
