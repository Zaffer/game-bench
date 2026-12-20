// bun tests/scratch/calm/logic.ts — fishing state machine + loot tables + cooking resolution (no engine).
import { FishingSession, CATCHES, catchTable, castQuality, waitTime, FISH_IDS, type CastCtx, type FishResult } from '../../../src/calm/fishing';
import { resolveDish, DISHES, INGREDIENTS } from '../../../src/calm/cooking';
import { makeRng } from '../../../src/core/game';

let fails = 0, n = 0;
function ok(c: boolean, msg: string): void { n++; if (!c) { fails++; console.log('FAIL ' + msg); } }
const DT = 1 / 60;
type Bot = 'perfect' | 'never' | 'always' | 'early' | 'sleepy';
function play(ctx: CastCtx, seed: number, bot: Bot, force?: string): { r: FishResult; reel: number; wait: number; fish: string; events: string[] } {
  const rng = makeRng(seed), s = new FishingSession(ctx, rng.next);
  const events: string[] = []; let reel = 0, wait = 0, pressT = 0;
  for (let i = 0; i < 60 * 60 && s.phase !== 'done'; i++) {
    let held = false;
    if (s.phase === 'cast') held = s.t < 0.8;                       // release at ~0.72 power
    else if (s.phase === 'wait') { wait += DT; held = bot === 'early' && s.t > 0.5 && s.t < 0.7; }
    else if (s.phase === 'bite') { held = bot !== 'sleepy' && s.t > 0.25 && pressT++ < 3; }
    else if (s.phase === 'reel') { reel += DT; held = bot === 'always' ? true : bot === 'never' ? false : s.tension < s.zone; }
    const ev = s.step(DT, held);
    if (ev) { events.push(ev); if (ev === 'cast' && force) s.fish = CATCHES.find(c => c.id === force)!; }
  }
  return { r: s.result, reel, wait, fish: s.fish ? s.fish.id : '', events };
}
// every catch can be landed by a steady hand, in 2.5..8 s of reeling
for (const c of CATCHES) {
  const ctx: CastCtx = { region: c.regions[0], phase: c.when ? c.when[0] : 'day' };
  let worst = 0, best = 99;
  for (let seed = 1; seed <= 20; seed++) {
    const g = play(ctx, seed * 7919, 'perfect', c.id);
    ok(g.r === 'catch', `${c.id} seed ${seed}: perfect play -> ${g.r}`);
    ok(g.events.join() === ['cast', ...g.events.filter(e => e === 'nibble'), 'bite', 'hooked', 'catch'].join(), `${c.id}: event order ${g.events}`);
    worst = Math.max(worst, g.reel); best = Math.min(best, g.reel);
    ok(g.wait >= 1.5 && g.wait <= 9.1, `${c.id}: wait ${g.wait.toFixed(2)}`);
  }
  ok(best >= 2 && worst <= 8, `${c.id}: reel time ${best.toFixed(1)}..${worst.toFixed(1)} s`);
  if (c.id === 'pond_roach' || c.id === 'lamp_fish') console.log(`  ${c.id}: reel ${best.toFixed(1)}..${worst.toFixed(1)} s`);
}
const pond: CastCtx = { region: 'pond', phase: 'day' };
ok(play(pond, 5, 'never').r === 'escape', 'slack line escapes: ' + play(pond, 5, 'never').r);
ok(play(pond, 5, 'always').r === 'snap', 'tight line snaps: ' + play(pond, 5, 'always').r);
ok(play(pond, 5, 'early').r === 'early', 'pressing while waiting reels in nothing');
ok(play(pond, 5, 'sleepy').r === 'miss', 'ignoring the bite loses it');
// cast quality + wait shaping
ok(castQuality(0.7) === 1 && castQuality(0.1) < 0.2 && castQuality(1) > 0.5, 'cast quality band');
const avg = (ctx: CastCtx) => { const r = makeRng(11); let t = 0; for (let i = 0; i < 2000; i++) t += waitTime(ctx, 0.5, r.next); return t / 2000; };
ok(avg({ region: 'pond', phase: 'dusk' }) < avg(pond) * 0.75, 'dusk bites sooner');
ok(avg({ region: 'pond', phase: 'day', rain: true }) < avg(pond) * 0.85, 'rain bites sooner');
// loot tables: region/time gating, every fish reachable somewhere, exclusion works
const ids = (ctx: CastCtx) => catchTable(ctx).map(e => e.def.id);
ok(!ids(pond).includes('tallow_eel') && ids({ region: 'pond', phase: 'night' }).includes('tallow_eel'), 'eel is a night fish');
ok(!ids(pond).includes('sea_bream') && ids({ region: 'beach', phase: 'day' }).includes('sea_bream'), 'bream is a sea fish');
ok(!ids({ region: 'marsh', phase: 'night', exclude: ['drowned_locket'] }).includes('drowned_locket'), 'locket only once');
const seen = new Set<string>();
for (const region of ['pond', 'marsh', 'beach'] as const) for (const phase of ['dawn', 'day', 'dusk', 'night'] as const) {
  const t = ids({ region, phase }); t.forEach(i => seen.add(i));
  ok(t.filter(i => FISH_IDS.includes(i)).length >= 2, `${region}/${phase} has >=2 fish`);
}
ok(CATCHES.every(c => seen.has(c.id)) && FISH_IDS.length >= 6, 'all catches reachable; ' + FISH_IDS.length + ' fish');
// cooking
const dish = (...p: string[]) => { const d = resolveDish(p); return d ? d.id : null; };
ok(dish() === null, 'empty pot');
ok(dish('pond_roach') === 'grilled_fish', 'one fish -> grilled: ' + dish('pond_roach'));
ok(dish('pond_roach', 'mud_loach', 'saltwort') === 'fishers_stew', 'stew: ' + dish('pond_roach', 'mud_loach', 'saltwort'));
ok(dish('tallow_eel', 'egg') === 'eel_pie', 'eel pie: ' + dish('tallow_eel', 'egg'));
ok(dish('strand_crab', 'sea_bream') === 'strand_chowder', 'chowder');
ok(dish('lamp_fish', 'saltwort') === 'lampfish_broth', 'broth');
ok(dish('lamp_fish') === 'grilled_fish', 'a lone lamp-fish is just grilled');
ok(dish('berries', 'bread') === 'sweet_porridge', 'porridge');
ok(dish('meat', 'mushroom') === 'hearth_roast', 'roast');
ok(dish('saltwort') === 'herb_tea' && dish('saltwort', 'honey') === 'herb_tea', 'tea');
ok(dish('berries') === 'pot_luck', 'pot luck fallback');
ok(dish('a', 'b', 'nonsense') === null, 'unknown ingredients ignored');
ok(dish('pond_roach', 'pond_roach', 'pond_roach', 'saltwort') === 'grilled_fish', 'only three slots count');
// every dish is reachable from some pot of <=3 known ingredients
const all = Object.keys(INGREDIENTS), made = new Set<string>();
for (const a of all) { made.add(dish(a)!); for (const b of all) { made.add(dish(a, b)!); for (const c of all) made.add(dish(a, b, c)!); } }
ok(DISHES.every(d => made.has(d.id)), 'every dish reachable: missing ' + DISHES.filter(d => !made.has(d.id)).map(d => d.id));
ok(DISHES.every(d => d.heal > 0 && d.heal <= 0.6 && d.dur <= 240), 'buffs stay modest');
console.log(fails ? `${fails}/${n} FAILED` : `OK: ${n} checks`);
process.exit(fails ? 1 : 0);
