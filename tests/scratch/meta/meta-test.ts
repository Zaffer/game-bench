// Exercises src/meta/** + sw.js + manifest against the stub boot (tests/scratch/meta/stub-main.ts).
//   bun run tests/scratch/meta/meta-test.ts
import { buildWithLog, openGame, Checks, ROOT } from '../../harness';
import { join } from 'node:path';

const c = new Checks();
const { dir } = await buildWithLog('prod', ['--entry', 'tests/scratch/meta/stub-main.ts', '--out', '.cache/meta-stub', '--no-bake']);
const s = await openGame({ dir });
const g = <T = any>(expr: string) => s.page.evaluate(expr) as Promise<T>;
try {
  c.check('boots, agent API installed', s.booted);
  c.check('help() mentions act/observe', (await g<string>('gloamwick.help()')).includes('observe()'));
  let o = await s.observe();
  c.check('title phase', o.phase === 'title', 'meta', JSON.stringify(o));
  c.check('title focused item read from DOM', o.screen?.focused === 'New Game', 'meta', JSON.stringify(o.screen));
  c.check('story not complete at start', o.story?.completed === false);

  // --- PWA ---
  const reg = await g<any>(`navigator.serviceWorker.ready.then(r => ({ scope: r.scope, active: !!r.active, script: r.active && r.active.scriptURL }))`);
  c.check('service worker active with relative scope', reg.active && reg.scope === s.server!.url, 'meta', JSON.stringify(reg));
  await s.waitFor(`caches.keys().then(k => k.length > 0)`, 5000);
  const cacheKeys = await g<string[]>('caches.keys()');
  c.check('cache names all start with gloamwick:', cacheKeys.length > 0 && cacheKeys.every(k => k.startsWith('gloamwick:')), 'meta', cacheKeys.join(','));
  const cached = await g<string[]>(`caches.open(${JSON.stringify(cacheKeys[0])}).then(c => c.keys()).then(ks => ks.map(k => k.url))`);
  c.check('precache holds shell + atlas', ['index.html', 'game.js', 'assets/atlas.png', 'assets/atlas.json'].every(f => cached.some(u => u.endsWith('/' + f))), 'meta', cached.length + ' entries');
  const man = await g<any>(`fetch('./manifest.webmanifest').then(r => r.json())`);
  c.check('manifest installable fields', man.name === 'Gloamwick' && man.short_name && man.start_url === './index.html' && man.scope === './' && man.id === './index.html'
    && man.display === 'fullscreen' && man.orientation === 'landscape' && man.background_color === '#0d0b14' && man.theme_color === '#0d0b14' && man.categories?.[0] === 'games', 'meta', JSON.stringify(man).slice(0, 200));
  const icons = await g<any[]>(`Promise.all((${JSON.stringify(man.icons)}).map(async ic => { const img = new Image(); img.src = ic.src.replace('./', './'); await img.decode(); return { src: ic.src, w: img.naturalWidth, h: img.naturalHeight, sizes: ic.sizes, purpose: ic.purpose }; }))`);
  c.check('icons 192 + 512 + maskable decode at declared size', icons.length === 3 && icons.every(i => `${i.w}x${i.h}` === i.sizes) && icons.some(i => i.purpose === 'maskable') && icons.some(i => i.sizes === '192x192'), 'meta', JSON.stringify(icons));
  c.check('manifest linked from the page', await g<boolean>(`!!document.querySelector('link[rel="manifest"]')`));

  // --- start a game through the menu ---
  o = await g(`gloamwick.act({press:['Attack']}, 100)`);
  c.check('act() before a game explains itself', o.phase === 'title' && /No game is running/.test(o.acted?.note ?? ''), 'meta', JSON.stringify(o.acted));
  o = await g(`gloamwick.ui.actions(['down','up','confirm'])`);
  c.check('ui.actions starts New Game', o.phase === 'playing', 'meta', o.phase);
  const p = o.players?.[0];
  c.check('observe() player shape', p && ['hp', 'maxHp', 'stamina', 'flame', 'flask', 'wax', 'x', 'y', 'facing'].every(k => k in p), 'meta', JSON.stringify(p));
  const wolf = o.entities?.find((e: any) => e.def === 'fogwolf');
  c.check('visible hostile reported with relative tiles + windup', wolf && wolf.hostile && wolf.dx === 3 && wolf.dy === 0 && wolf.windup && wolf.hp === 0.6 && wolf.dir === 'SE', 'meta', JSON.stringify(wolf));
  c.check('off-screen entity NOT reported', !o.entities.some((e: any) => e.def === 'offscreen_thing'), 'meta');
  c.check('npc name reported', o.entities.some((e: any) => e.name === 'Keeper Odalys'));
  c.check('area, time, objective, banner log', o.area === 'Stubfield' && o.time?.clock && o.objective === 'Speak to the Keeper' && o.log?.some((l: any) => l.kind === 'banner' && l.text.startsWith('Stubfield')), 'meta', JSON.stringify({ a: o.area, t: o.time, ob: o.objective, l: o.log }));

  // --- real-time act ---
  const x0 = p.x;
  o = await g(`gloamwick.act({move:[1,0], noInterrupt:true}, 400)`);
  c.check('real-time act moves the player for ~400 ms of sim time', o.players[0].x > x0 + 0.5 && o.acted.ms >= 390 && o.acted.ms < 520, 'meta', JSON.stringify({ x0, x: o.players[0].x, acted: o.acted }));
  await s.sleep(150);
  const still = await s.observe(); await s.sleep(200); const still2 = await s.observe();
  c.check('inputs are released after a real-time act', still.players[0].x === still2.players[0].x, 'meta');

  // --- step lock ---
  await g(`gloamwick.setStepLock(true)`);
  const t0 = (await s.observe()).t; await s.sleep(300);
  c.check('step lock freezes the world between calls', (await s.observe()).t === t0);
  const a0 = (await g<any>(`__stub.counts()`)).attacks;
  o = await g(`gloamwick.act({press:['Attack']}, 200)`);
  const a1 = (await g<any>(`__stub.counts()`)).attacks;
  c.check('a press is exactly one press edge', a1 - a0 === 1, 'meta', `${a0} -> ${a1}`);
  c.check('locked act advances exactly the requested sim time', o.acted.ms === 200, 'meta', JSON.stringify(o.acted));
  c.check('ground telegraph visible in observe()', o.telegraphs?.[0]?.shape === 'circle' && o.telegraphs[0].inMs > 0, 'meta', JSON.stringify(o.telegraphs));
  await g(`gloamwick.act({hold:['Heavy']}, 300)`);
  await g(`gloamwick.act({hold:['Heavy']}, 300)`);
  const h0 = (await g<any>(`__stub.counts()`)).heavyReleases;
  await g(`gloamwick.act({}, 50)`);
  const h1 = (await g<any>(`__stub.counts()`)).heavyReleases;
  c.check('hold persists across locked acts and releases once', h0 === 0 && h1 === 1, 'meta', `${h0} -> ${h1}`);
  let threw = '';
  try { await g(`gloamwick.act({press:['Jump']}, 50)`); } catch (e) { threw = String(e); }
  c.check('unknown button is rejected with the valid list', /unknown button "Jump"/.test(threw) && threw.includes('Dodge'));
  c.check('no state-mutation API', await g<boolean>(`Object.keys(gloamwick).sort().join() === 'act,advance,help,observe,press,releaseAll,setStepLock,ui,version' && Object.isFrozen(gloamwick)`));

  // --- walk to the NPC, talk, finish the "story" ---
  o = await s.observe();
  const npc = o.entities.find((e: any) => e.name === 'Keeper Odalys');
  o = await g(`gloamwick.act({toward:{dx:${npc.dx},dy:${npc.dy}}}, 3000)`);
  c.check('toward walks to a visible point and stops at the prompt', (o.acted.interrupted === 'prompt' || o.acted.arrived) && o.interact?.[0]?.text === 'Speak', 'meta', JSON.stringify({ acted: o.acted, interact: o.interact }));
  o = await g(`gloamwick.press('Interact')`);
  c.check('dialogue opens and is readable (say() fallback)', o.phase === 'dialog' && o.dialog?.speaker === 'Keeper Odalys' && /took your time/.test(o.dialog.text) && o.acted.interrupted === 'dialog', 'meta', JSON.stringify({ d: o.dialog, a: o.acted }));
  o = await g(`gloamwick.act({press:['Interact']}, 100)`);
  c.check('act() during dialogue is routed to the UI', o.dialog?.choices?.length === 2 && o.dialog.focus === 0 && o.acted.ui?.[0] === 'confirm', 'meta', JSON.stringify({ d: o.dialog, a: o.acted }));
  o = await g(`gloamwick.ui.actions(['down'])`);
  c.check('dialogue cursor is observable', o.dialog?.focus === 1, 'meta', JSON.stringify(o.dialog));
  o = await g(`gloamwick.ui.actions(['up','confirm'])`);
  c.check('story completion: observe().story', o.story.completed === true && o.story.ending === 'kindled' && o.phase === 'playing', 'meta', JSON.stringify(o.story));
  c.check('story completion: document.title', (await s.page.title()) === 'Gloamwick \u2014 STORY COMPLETE', 'meta', await s.page.title());
  c.check('story completion: console line', s.console.some(l => l.includes('[gloamwick] MAIN STORY COMPLETE: kindled')));

  // --- saves ---
  const keys = await g<string[]>('Object.keys(localStorage)');
  c.check('save written on completion; keys namespaced', keys.includes('gloamwick:save:1') && keys.every(k => k.startsWith('gloamwick:')), 'meta', keys.join(','));
  const pos = (await s.observe()).players[0];
  await g(`__stub.G.save.save(true)`);
  const blob = await g<any>(`JSON.parse(localStorage['gloamwick:save:1'])`);
  c.check('save blob shape {v,time,playtime,meta,sections}', blob.v === 1 && blob.time > 0 && typeof blob.playtime === 'number' && blob.meta.storyDone === true && blob.meta.area === 'Stubfield' && 'story-meta' in blob.sections && 'stub-world' in blob.sections, 'meta', JSON.stringify(blob).slice(0, 300));
  c.check('backup copy kept', await g<boolean>(`!!localStorage['gloamwick:save:1:bak']`));
  // throttle: 5 quick saves -> at most one write now, one coalesced later
  await g(`(() => { window.__w = 0; const set = Storage.prototype.setItem; Storage.prototype.setItem = function(k, v) { if (k === 'gloamwick:save:1') window.__w++; return set.call(this, k, v); }; for (let i = 0; i < 5; i++) __stub.G.save.save(); })()`);
  const wNow = await g<number>('__w'); await s.sleep(2300); const wLater = await g<number>('__w');
  c.check('save() is throttled and coalesced', wNow === 0 && wLater === 1, 'meta', `${wNow} then ${wLater}`);
  // size guard
  await g(`__stub.bloat(470000); __stub.G.save.save(true)`);
  const sz = await g<any>(`({ compacted: window.__compacted, bytes: localStorage['gloamwick:save:1'].length, usage: __stub.G.save.usage() })`);
  c.check('size guard compacts oversize sections, total < 500 kB', sz.compacted >= 1 && sz.bytes < 450000 && sz.usage < 500000, 'meta', JSON.stringify(sz));
  // settings
  await g(`(() => { const S = __stub.G.save; S.settings.volMusic = 0.25; S.settings.difficulty = 'grim'; S.saveSettings(); localStorage['gloamwick:settings'] = JSON.stringify({ ...JSON.parse(localStorage['gloamwick:settings']), shake: 'lots', bogus: 1 }); })()`);
  // corrupt the main save: the backup must carry us
  await g(`localStorage['gloamwick:save:1'] = '{"v":1,"sections":'`);
  await g(`localStorage['someone-elses-key'] = 'keep me'`);

  await s.page.reload({ waitUntil: 'load' });
  await s.page.waitForFunction('!!window.gloamwick');
  o = await s.observe();
  c.check('after reload: title, and the finished story is still announced', o.phase === 'title' && o.story.completed === true && o.story.ending === 'kindled', 'meta', JSON.stringify(o.story));
  const st = await g<any>(`({ ...__stub.G.settings, has: __stub.G.save.hasSave(), meta: __stub.G.save.meta() })`);
  c.check('settings merged over defaults, bad values ignored', st.volMusic === 0.25 && st.difficulty === 'grim' && st.shake === 1 && !('bogus' in st) && st.volMaster === 0.8, 'meta', JSON.stringify(st));
  c.check('corrupt save tolerated via backup (hasSave/meta)', st.has === true && st.meta?.area === 'Stubfield' && st.meta.storyDone === true, 'meta', JSON.stringify(st.meta));
  o = await g(`gloamwick.ui.actions(['down','confirm'])`);
  c.check('Continue restores position from the backup', o.phase === 'playing' && Math.abs(o.players[0].x - pos.x) < 0.11 && Math.abs(o.players[0].y - pos.y) < 0.11, 'meta', JSON.stringify({ want: [pos.x, pos.y], got: [o.players?.[0]?.x, o.players?.[0]?.y], phase: o.phase }));
  c.check('loaded save re-announces completion in the title bar', (await s.page.title()).includes('STORY COMPLETE'));
  // hidden tab -> pause + save
  await g(`localStorage.removeItem('gloamwick:save:1')`);
  await g(`(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); })()`);
  const hid = await g<any>(`({ paused: __stub.G.time.paused, saved: !!localStorage['gloamwick:save:1'] })`);
  await g(`(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); })()`);
  c.check('hidden tab: auto-pause + forced save, resumes when visible', hid.paused && hid.saved && (await g<boolean>('__stub.G.time.paused')) === false, 'meta', JSON.stringify(hid));
  // erase only touches our keys
  await g(`__stub.G.save.erase()`);
  const after = await g<string[]>('Object.keys(localStorage)');
  c.check('erase() removes only gloamwick: save keys', !after.includes('gloamwick:save:1') && !after.includes('gloamwick:save:1:bak') && after.includes('someone-elses-key') && after.includes('gloamwick:settings'), 'meta', after.join(','));

  // --- offline ---
  await g(`caches.open('other-game:v1').then(c => c.put('./x', new Response('theirs')))`);
  await s.context.setOffline(true);
  await s.page.goto(s.url + '?agent=1', { waitUntil: 'load' });
  const offline = await s.waitFor('!!window.gloamwick && gloamwick.observe().phase', 8000);
  c.check('offline reload works from the service worker cache (with ?agent=1)', offline === 'title', 'meta', String(offline));
  c.check('?agent=1 turns the step lock on', (await s.observe()).stepLock === true);
  c.check("other games' caches untouched", (await g<string[]>('caches.keys()')).includes('other-game:v1'));
  await s.context.setOffline(false);
  c.check('no console errors / page errors', s.errors.length === 0, 'meta', s.errors.slice(0, 6).join(' | '));
  await s.screenshot('meta-stub.png');
} catch (e) {
  c.check('test script ran to the end', false, 'meta', String((e as Error).stack || e));
} finally {
  await s.close();
}
console.log(c.summary());
void ROOT; void join;
process.exit(c.failed.length ? 1 : 0);
