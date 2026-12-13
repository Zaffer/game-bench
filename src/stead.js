// The Hearthstead: an abandoned steading east of Emberrest that the player claims, farms and builds on.
//  - Farming: till soil, plant seeds, crops ripen with play time (faster when watered), harvest, cook or sell.
//  - Building: a free-placement build mode on the steading's 15x15 tiles: fences, walls, floors, furniture and
//    working pieces (well, scarecrow, hive, stash, cooking pot, ward-lantern). Furniture adds Comfort, and
//    resting at a comfortable hearth leaves you Well Rested.
//  - Sieges: dare the Gloam at your hearth and hold the steading through waves of night-things; ward-lanterns help.
//  - Gathering: strike trees for timber and rocks for fieldstone anywhere in the world.
// State lives in G.stead and is saved with the game: two 225-letter strings (floors, objects) and the crops.
import { G } from './state.js';
import { el, dist, rand, randInt, chance, hash2, rng, clamp, TAU } from './util.js';
import { Input, consume, screenDirToWorld } from './input.js';
import { R, toScreen, spr, text as drawText, addGlow, isNight } from './render.js';
import { T, OBJ, OID, STEAD_N, defObj } from './world.js';
import { ITEMS, CROPS, SPAWNS } from './data.js';
import { mkInter, removeInter } from './content.js';
import { addMat, hasMats, takeMats, rollItem, dropItem, dropGold } from './items.js';
import { spawnMonster } from './monsters.js';
import { burst, floater, part, spawnProj, addFx, shake } from './combat.js';
import { questEvent, startQuest } from './quests.js';
import { toast, banner, ic, panel } from './ui.js';
import { iconURL, spriteURL } from './sprites_icons.js';
import { sfx, music, stinger } from './snd.js';

const N = STEAD_N, NN = N * N, MID = (N * N - 1) / 2; // MID: the hearth's tile
const CATS = [['farm', 'Farm'], ['build', 'Build'], ['home', 'Comfort'], ['works', 'Works']];

// ch: the letter the piece is stored as. layer f = floor (terrain), o = object. obj: the world object it places.
// use: it becomes something the player can interact with. comfort: what it adds to the home's Comfort.
const PIECES = [
  { id: 'till', ch: 's', layer: 'f', cat: 'farm', name: 'Tilled soil', icon: 'soil', terrain: T.SOIL, cost: {}, desc: 'Turn the earth. Seeds are planted in tilled soil.' },
  ...Object.keys(CROPS).map((k) => ({ id: CROPS[k].seed, seed: k, cat: 'farm', name: ITEMS[CROPS[k].seed].name, icon: CROPS[k].seed, cost: { [CROPS[k].seed]: 1 }, desc: `${ITEMS[CROPS[k].seed].desc} Ripens in about ${Math.round(CROPS[k].grow / 60)} min; gives ${CROPS[k].yield[0] === CROPS[k].yield[1] ? CROPS[k].yield[0] : CROPS[k].yield.join('–')} ${ITEMS[CROPS[k].gives].name}.` })),
  { id: 'well', ch: 'W', cat: 'farm', name: 'Well', obj: 'well', cost: { stone: 8, wood: 2 }, comfort: 2, desc: 'Waters every crop within 2 tiles: they grow half again as fast.' },
  { id: 'scarecrow', ch: 'S', cat: 'farm', name: 'Scarecrow', obj: 'scarecrow', cost: { wood: 4, hide: 1 }, comfort: 1, desc: 'Crops within 3 tiles yield one more when harvested.' },
  { id: 'hive', ch: 'H', cat: 'farm', name: 'Beehive', obj: 'hive', use: 'hive', cost: { wood: 6 }, comfort: 1, desc: 'Makes Lantern Honey over time, faster with crops or flowers within 3 tiles.' },
  { id: 'fence', ch: 'f', cat: 'build', name: 'Fence', obj: 'fence', cost: { wood: 1 }, desc: 'A low wooden fence.' },
  { id: 'hedge', ch: 'h', cat: 'build', name: 'Hedge', obj: 'hedge', cost: { wood: 2 }, desc: 'A clipped green hedge.' },
  { id: 'wall', ch: 'w', cat: 'build', name: 'Low wall', obj: 'wallStoneLow', cost: { stone: 2 }, desc: 'Knee-high stone. Stops whatever walks.' },
  { id: 'hiwall', ch: 'T', cat: 'build', name: 'Stone wall', obj: 'wallStone', cost: { stone: 3 }, desc: 'A full wall. Blocks sight and arrows as well as feet.' },
  { id: 'cobble', ch: 'c', layer: 'f', cat: 'build', name: 'Cobbles', icon: 'stone', terrain: T.COBBLE, cost: { stone: 1 }, floor: 1, desc: 'A paved floor.' },
  { id: 'plank', ch: 'p', layer: 'f', cat: 'build', name: 'Boardwalk', icon: 'wood', terrain: T.PLANK, cost: { wood: 1 }, floor: 1, desc: 'A timber floor.' },
  { id: 'lamp', ch: 'L', cat: 'home', name: 'Lamp post', obj: 'lamp', cost: { wood: 1, ore: 1 }, comfort: 2, desc: 'Light for the long nights.' },
  { id: 'planter', ch: 'F', cat: 'home', name: 'Flower box', obj: 'planter', cost: { wood: 1, herb: 1 }, comfort: 2, desc: 'Bees like it. So will you.' },
  { id: 'bench', ch: 'n', cat: 'home', name: 'Bench', obj: 'bench', cost: { wood: 2 }, comfort: 1, desc: 'Somewhere to sit.' },
  { id: 'table', ch: 't', cat: 'home', name: 'Table', obj: 'table', cost: { wood: 3 }, comfort: 1, desc: 'Somewhere to eat.' },
  { id: 'barrel', ch: 'a', cat: 'home', name: 'Barrel', obj: 'barrel', cost: { wood: 2 }, comfort: 1, desc: 'Rainwater, or something better.' },
  { id: 'crate', ch: 'e', cat: 'home', name: 'Crate', obj: 'crate', cost: { wood: 2 }, comfort: 1, desc: 'Stores for the winter.' },
  { id: 'hay', ch: 'y', cat: 'home', name: 'Hay bale', obj: 'hay', cost: { wheat: 2 }, comfort: 1, desc: 'Baled Emberwheat straw.' },
  { id: 'pot', ch: 'o', cat: 'home', name: 'Clay pot', obj: 'pot', cost: { stone: 2 }, comfort: 1, desc: 'Fired in the hearth.' },
  { id: 'banner', ch: 'B', cat: 'home', name: 'Banner', obj: 'banner', cost: { wood: 1, hide: 1 }, comfort: 2, desc: 'So travellers know whose hearth this is.' },
  { id: 'tent', ch: 'N', cat: 'home', name: 'Tent', obj: 'tent', cost: { wood: 4, hide: 3 }, comfort: 3, desc: 'A roof, of sorts.' },
  { id: 'statue', ch: 'U', cat: 'home', name: 'Wickbearer statue', obj: 'statue', cost: { stone: 10, essence: 2 }, comfort: 4, desc: 'One of those who carried the lantern before you.' },
  { id: 'stash', ch: 'x', cat: 'works', name: 'Stash chest', obj: 'stash', use: 'stash', cost: { wood: 8, ore: 2 }, comfort: 2, desc: 'Opens your stash, the same one as in Emberrest.' },
  { id: 'cookpot', ch: 'k', cat: 'works', name: 'Cooking pot', obj: 'cookpot', use: 'cook', cost: { stone: 4, ore: 1 }, comfort: 2, desc: 'Cook what you grow, where you grow it.' },
  { id: 'ward', ch: 'V', cat: 'works', name: 'Ward-lantern', obj: 'ward', cost: { stone: 4, essence: 2 }, comfort: 1, desc: 'Burns whatever the Gloam sends during a siege, within 5 tiles.' },
  // what the steading was left with: not buildable, but clearing it pays
  { id: 'rock', ch: 'r', name: 'Rock', obj: 'rock', gives: { stone: 2 } },
  { id: 'stump', ch: 'u', name: 'Stump', obj: 'stump', gives: { wood: 2 } },
  { id: 'log', ch: 'l', name: 'Fallen log', obj: 'log', gives: { wood: 3 } },
  { id: 'bush', ch: 'b', name: 'Bramble', obj: 'bush', gives: { wood: 1 } },
  { id: 'ruin', ch: 'q', name: 'Ruined wall', obj: 'wallStoneLow', gives: { stone: 2 } },
];
const BY_ID = {}, BY_CH = {};
for (const p of PIECES) { BY_ID[p.id] = p; if (p.ch) BY_CH[p.ch] = p; if (!p.layer && !p.seed) p.layer = 'o'; }
const BUILDABLE = PIECES.filter((p) => p.cat);
const COMFORT = [[0, 'Bare'], [6, 'Homely'], [14, 'Cosy'], [26, 'Hearthwarm'], [40, 'A true home']];
// objects anywhere in the world that give building materials when struck
const STRIKE = {};
for (const k of ['oak', 'oakDark', 'oakAutumn', 'pine', 'pineSnow', 'dead', 'deadAsh', 'willow', 'stump', 'log']) STRIKE[k] = 'wood';
for (const k of ['boulder', 'boulderSnow', 'boulderAsh', 'rock', 'rockAsh', 'rockSnow', 'iceSpike', 'pillar', 'grave']) STRIKE[k] = 'stone';

let world = null;      // the overworld map the steading is on
let wellCover = null;  // per tile: a well is within 2
let crowCover = null;  // per tile: a scarecrow is within 3
let plots = {};        // tile index -> the interactable of that tilled tile
let works = {};        // tile index -> the interactable of a working piece
let bar = null, tickT = 0, ripeToastT = 0;
const struck = new Map(); // tile -> { n, until } for timber / fieldstone gathering
const B = { on: false, cat: 'farm', sel: 'till', remove: false, cx: -1, cy: -1, kx: 0, ky: 0, stepT: 0, lastKey: '', msg: '', msgT: 0 };
let siege = null;

const st = () => G.stead;
const xy = (i) => [world.stead.x0 + (i % N), world.stead.y0 + ((i / N) | 0)];
const idxOf = (tx, ty) => { const s = world && world.stead; if (!s) return -1; const x = tx - s.x0, y = ty - s.y0; return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x; };
export const claimed = () => !!G.flags.camp_stead;
const atHome = (pad = 5) => !!(world && G.player && G.map === world && world.atStead(G.player.x, G.player.y, pad));
const have = (id) => (G.player && G.player.mats[id]) || 0;
const costText = (c) => Object.keys(c).map((k) => `${c[k]} ${ITEMS[k].name}`).join(', ') || 'free';
const canPay = (c) => hasMats(c);

// ---------------------------------------------------------------- the layout
function defaultStead() {
  const F = new Array(NN).fill('.'), O = new Array(NN).fill('.');
  const s = world.stead, c = (N - 1) / 2;
  for (let i = 0; i < NN; i++) {
    const x = i % N, y = (i / N) | 0, d = Math.max(Math.abs(x - c), Math.abs(y - c));
    if (d <= 1 || s.base[i] === T.DIRT) continue; // keep the hearth's doorstep and the road clear
    const h = hash2(x + 31, y + 57, 4417);
    if (h < 0.07) O[i] = 'r'; else if (h < 0.11) O[i] = 'u'; else if (h < 0.135) O[i] = 'l'; else if (h < 0.2) O[i] = 'b';
  }
  // what is left of the old cottage: two runs of wall around the hearth
  for (const [x, y] of [[c - 2, c - 2], [c - 1, c - 2], [c, c - 2], [c + 1, c - 2], [c - 2, c - 1], [c - 2, c], [c + 2, c + 1], [c + 2, c + 2], [c + 1, c + 2]]) if (s.base[y * N + x] !== T.DIRT) O[y * N + x] = 'q';
  return { F, O, crops: {}, hives: {}, seed: 'sunroot', best: 0, built: 0 };
}
// G.stead as it goes into the save, and back
export function steadData() {
  const s = st(); if (!s) return null;
  return { f: s.F.join(''), o: s.O.join(''), c: Object.keys(s.crops).map((i) => { const c = s.crops[i]; return [+i, c.k, Math.round(c.g), c.w ? 1 : 0]; }), h: s.hives, seed: s.seed, best: s.best, built: s.built };
}
function steadFrom(d) {
  const s = defaultStead();
  if (!d || typeof d.f !== 'string' || d.f.length !== NN || typeof d.o !== 'string' || d.o.length !== NN) return s;
  s.F = [...d.f].map((ch) => (BY_CH[ch] && BY_CH[ch].layer === 'f' ? ch : '.'));
  s.O = [...d.o].map((ch) => (BY_CH[ch] && BY_CH[ch].layer === 'o' ? ch : '.'));
  s.O[MID] = '.';
  for (const [i, k, g, w] of d.c || []) if (CROPS[k] && s.F[i] === 's' && s.O[i] === '.') s.crops[i] = { k, g: +g || 0, w: !!w };
  s.hives = d.h && typeof d.h === 'object' ? d.h : {};
  s.seed = CROPS[d.seed] ? d.seed : 'sunroot'; s.best = d.best | 0; s.built = d.built | 0;
  return s;
}
function touch(tx, ty) { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) world.touch(tx + dx, ty + dy); world.mapImg = null; }
function applyFloor(i) {
  const s = st(), [tx, ty] = xy(i), p = BY_CH[s.F[i]];
  world.setT(tx, ty, p ? p.terrain : world.stead.base[i]);
  world.refreshSolid(tx, ty); touch(tx, ty);
  // a tilled tile is something to interact with: plant, water, harvest
  if (s.F[i] === 's' && !plots[i]) {
    const it = mkInter(world, { kind: 'plot', id: 'plot_' + tx + '_' + ty, name: 'Tilled soil', x: tx + 0.5, y: ty + 0.5, reach: 1.3, prompt: () => plotPrompt(i), use: () => plotUse(i), noShadow: true });
    it.render = plotRender; it.overhead = plotOverhead; it.tile = i; plots[i] = it;
  } else if (s.F[i] !== 's' && plots[i]) { removeInter(world, plots[i]); delete plots[i]; delete s.crops[i]; }
}
function applyObj(i) {
  const s = st(), [tx, ty] = xy(i), p = BY_CH[s.O[i]];
  if (works[i]) { removeInter(world, works[i]); delete works[i]; }
  world.setObj(tx, ty, p ? p.obj : null);
  world.refreshSolid(tx, ty);
  if (i === MID) { const h = world.inter.find((x) => x.id === 'stead'); if (h) world.blockInter(h, true); }
  if (p && p.use) {
    const o = { kind: 'work', id: p.id + '_' + tx + '_' + ty, name: p.name, x: tx + 0.5, y: ty + 0.5, reach: 1.7 };
    if (p.use === 'stash') Object.assign(o, { prompt: 'Open stash', use: () => G.openStash() });
    else if (p.use === 'cook') Object.assign(o, { prompt: 'Cook', use: () => G.openCook() });
    else if (p.use === 'hive') Object.assign(o, { prompt: () => (honeyAt(i) ? `Collect honey (${honeyAt(i)})` : ''), use: () => takeHoney(i) });
    const it = mkInter(world, o); it.render = () => {}; it.tile = i; works[i] = it; // the object itself is drawn by the map
    if (p.use === 'hive') { it.overhead = hiveOverhead; if (!s.hives[i]) s.hives[i] = Math.round(G.time); }
  }
  if (!p || p.use !== 'hive') delete s.hives[i];
}
function recover() {
  const s = st();
  wellCover = new Uint8Array(NN); crowCover = new Uint8Array(NN);
  for (let i = 0; i < NN; i++) {
    const r = s.O[i] === 'W' ? 2 : s.O[i] === 'S' ? 3 : 0; if (!r) continue;
    const x = i % N, y = (i / N) | 0, cov = s.O[i] === 'W' ? wellCover : crowCover;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < N && Y < N) cov[Y * N + X] = 1; }
  }
  G.steadComfort = comfort();
}
export function comfort() {
  const s = st(); if (!s) return { n: 0, tier: 0, name: COMFORT[0][1], next: COMFORT[1][0] };
  const cnt = {}; let floors = 0, n = 0;
  for (let i = 0; i < NN; i++) { const p = BY_CH[s.O[i]]; if (p && p.comfort) cnt[p.id] = (cnt[p.id] || 0) + 1; if (s.F[i] === 'c' || s.F[i] === 'p') floors++; }
  for (const id in cnt) n += Math.min(4, cnt[id]) * BY_ID[id].comfort; // variety counts: the fifth barrel adds nothing
  n += Math.min(6, Math.floor(floors / 4));
  let tier = 0; for (let k = 0; k < COMFORT.length; k++) if (n >= COMFORT[k][0]) tier = k;
  return { n, tier, name: COMFORT[tier][1], next: COMFORT[tier + 1] ? COMFORT[tier + 1][0] : null };
}
// Called by populateWorld once the overworld exists: put the steading's hearth, squatters and saved layout on it.
function populate(map) {
  world = map; plots = {}; works = {}; siege = null; struck.clear();
  if (!map.stead) return;
  const s = map.stead;
  map.atStead = (x, y, pad = 0) => x >= s.x0 - pad && y >= s.y0 - pad && x < s.x0 + N + pad && y < s.y0 + N + pad;
  // Nothing makes its home within sight of the steading: like the village, it is safe ground (and a siege is fought
  // against the siege, not against every pack in the district). Three squatters hold it until the hearth is lit.
  map.spawns = map.spawns.filter((sp) => sp.tag || !map.atStead(sp.x, sp.y, 13));
  for (const [dx, dy] of [[-2.5, 1.5], [1.5, 2.5], [2.5, -1.5]]) map.spawns.push({ x: s.cx + 0.5 + dx, y: s.cy + 0.5 + dy, mon: 'gloamling', level: 2, once: true, tag: 'steadpack', group: 9003, cond: () => !claimed() });
  G.stead = G.stead && G.stead.F ? G.stead : steadFrom(G.steadSaved);
  G.steadSaved = null;
  // anything the world put on these tiles before the steading existed stays, and cannot be built over
  s.taken = new Uint8Array(NN);
  for (const it of map.inter) { const i = idxOf(Math.floor(it.x), Math.floor(it.y)); if (i >= 0) { s.taken[i] = 1; G.stead.O[i] = '.'; } }
  s.taken[MID] = 1;
  for (let i = 0; i < NN; i++) { if (G.stead.F[i] !== '.') applyFloor(i); if (G.stead.O[i] !== '.') applyObj(i); }
  recover();
}
// while the hearth is cold the steading is somebody else's ruin
function claim(it) {
  const p = G.player;
  banner('THE HEARTH IS YOURS', 'The Hearthstead', 'beacon', 'Farm it · build it · come home to it');
  for (const [id, n] of [['seed_sunroot', 6], ['seed_glow', 2], ['wood', 12], ['stone', 8]]) addMat(id, n, true);
  toast('Found in the ruin: 6 Sunroot Seeds, 2 Glowleaf Cuttings, 12 Timber, 8 Fieldstone.', 'quest', 'home');
  startQuest('s_stead', true); questEvent('flag', {}); // the hearth is lit: whichever came first, the quest moves on
  setTimeout(() => { if (G.player === p) steadHint('stead'); }, 3500);
  for (const e of G.ents) if (e.tag === 'steadpack' && !e.dead) { burst(e.x, e.y, 8, '#8a52c4', 10, 3); e.gone = true; }
}

// ---------------------------------------------------------------- farming
const stageOf = (c) => Math.min(3, Math.floor((c.g / CROPS[c.k].grow) * 3));
const ripe = (c) => c.g >= CROPS[c.k].grow;
const watered = (i) => { const c = st().crops[i]; return !!(c && (c.w || wellCover[i])); };
function seedInHand() { const s = st(); if (have(CROPS[s.seed].seed)) return s.seed; return Object.keys(CROPS).find((k) => have(CROPS[k].seed)) || null; }
function plotPrompt(i) {
  if (B.on || !claimed()) return '';
  const c = st().crops[i];
  if (c) return ripe(c) ? 'Harvest ' + CROPS[c.k].name : watered(i) ? '' : 'Water the ' + CROPS[c.k].name;
  const k = seedInHand();
  return k ? `Plant ${CROPS[k].name} (${have(CROPS[k].seed)} left)` : '';
}
function near(i, r) { const out = []; const x = i % N, y = (i / N) | 0; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < N && Y < N) out.push(Y * N + X); } return out; }
function plotUse(i) {
  const s = st(), c = s.crops[i];
  if (!c) { const k = seedInHand(); if (k) plant(i, k); return; }
  // one press tends the whole patch around you: every ripe crop is cut, or every dry one watered
  if (ripe(c)) { let n = 0; for (const j of near(i, 1)) if (s.crops[j] && ripe(s.crops[j])) { harvest(j); n++; } if (n) sfx('herb'); return; }
  let n = 0;
  for (const j of near(i, 1)) { const d = s.crops[j]; if (d && !ripe(d) && !watered(j)) { d.w = true; n++; const [tx, ty] = xy(j); burst(tx + 0.5, ty + 0.5, 6, ['#86c9ea', '#c2e6f5'], 6, 2, { up: 30 }); } }
  if (n) { sfx('splash', { vol: 0.5 }); floater(G.player.x, G.player.y, 'WATERED', '#86c9ea'); steadHint('water'); }
}
function plant(i, k, quiet) {
  const s = st(), seed = CROPS[k].seed;
  if (!have(seed) || s.crops[i] || s.F[i] !== 's' || s.O[i] !== '.') return false;
  G.player.mats[seed]--;
  s.crops[i] = { k, g: 0, w: false }; s.seed = k;
  const [tx, ty] = xy(i);
  burst(tx + 0.5, ty + 0.5, 4, ['#6b4a32', '#80593c'], 5, 2, { up: 25 });
  if (!quiet) sfx('herb', { vol: 0.5, pitch: 0.8 });
  questEvent('plant', {});
  return true;
}
function harvest(i) {
  const s = st(), c = s.crops[i], C = CROPS[c.k], p = G.player, [tx, ty] = xy(i);
  const n = randInt(C.yield[0], C.yield[1]) + (crowCover[i] ? 1 : 0);
  addMat(C.gives, n, true);
  floater(tx + 0.5, ty + 0.5, `+${n} ${ITEMS[C.gives].name}`, '#c4de7c', { z: 20, life: 1 });
  burst(tx + 0.5, ty + 0.5, 8, ['#94c55c', '#f8c96a', '#ffffff'], 8, 3, { up: 45 });
  if (chance(C.seedBack)) { addMat(C.seed, 1, true); floater(tx + 0.5, ty + 0.5, '+1 SEED', '#e3c98f', { z: 30, life: 1 }); }
  p.gainXp(Math.round(3 + p.level * 1.2));
  // most crops resow themselves; a Starbloom flowers once
  if (c.k === 'star') delete s.crops[i]; else { c.g = 0; c.w = false; }
  questEvent('harvest', { id: c.k });
}
function growCrops(dt) {
  const s = st(); let news = null;
  for (const i in s.crops) { const c = s.crops[i], was = ripe(c); if (was) continue; c.g += dt * (watered(+i) ? 1.5 : 1); if (ripe(c)) news = c; }
  if (news && G.time > ripeToastT && !(G.map === world && world.atStead(G.player.x, G.player.y, 3))) { ripeToastT = G.time + 90; toast(`Your ${CROPS[news.k].name} is ripe at the Hearthstead.`, 'info', CROPS[news.k].gives === 'herb' ? 'herb' : ITEMS[CROPS[news.k].gives].icon); }
}
function plotRender(ctx, sx, sy) {
  const c = st().crops[this.tile]; if (!c) return;
  const S = G.S.crop[c.k], sg = stageOf(c), r = ripe(c);
  spr(S[r ? 3 : Math.min(2, sg)], sx, sy + (r ? Math.round(Math.sin(G.time * 3 + this.tile) * 0.6) : 0));
  if (r) { if ((R.frame + this.tile * 7) % 50 === 0) part(this.x + rand(-0.3, 0.3), this.y + rand(-0.3, 0.3), 8, 0, 0, rand(14, 26), 0.7, '#fdeeb0', 1, -4); if (c.k === 'glow' || c.k === 'star') addGlow(this.x, this.y, 8, 0.8, c.k === 'star' ? '#f8c96a' : '#9be0c8', 0.3); }
  else if (watered(this.tile) && (R.frame + this.tile * 11) % 90 === 0) part(this.x + rand(-0.3, 0.3), this.y + rand(-0.3, 0.3), 2, 0, 0, 10, 0.5, '#86c9ea', 1, 30);
}
function plotOverhead(ctx, sx, sy) {
  const c = st().crops[this.tile], p = G.player; if (!c || !p || B.on) return;
  if (dist(p.x, p.y, this.x, this.y) > 1.6) return;
  if (ripe(c)) drawText('RIPE', sx, sy - 16, '#f8c96a');
  else drawText(Math.floor((c.g / CROPS[c.k].grow) * 100) + '%', sx, sy - 14, watered(this.tile) ? '#86c9ea' : '#d2cfd9');
}
// honey: up to three jars wait in a hive; crops and flowers close by make the bees quicker
function honeyAt(i) {
  const s = st(), t0 = s.hives[i]; if (t0 === undefined) return 0;
  let bloom = 0; for (const j of near(i, 3)) if (s.crops[j] || s.O[j] === 'F') bloom++;
  return Math.min(3, Math.floor(((G.time - t0) * (bloom >= 3 ? 1.5 : 1)) / 210));
}
function takeHoney(i) { const n = honeyAt(i); if (!n) return; st().hives[i] = Math.round(G.time); addMat('honey', n); const [tx, ty] = xy(i); burst(tx + 0.5, ty + 0.5, 8, ['#f0c95a', '#f8e08a'], 14, 3, { up: 40 }); }
function hiveOverhead(ctx, sx, sy) { if (!B.on && honeyAt(this.tile)) drawText('HONEY', sx, sy - 26 + Math.round(Math.sin(G.time * 4) * 1.5), '#f0c95a'); }

// ---------------------------------------------------------------- building
// Can this piece go on that tile? -> '' or the reason why not
function blockedWhy(p, i) {
  const s = st();
  if (i < 0) return 'Outside your steading';
  if (world.stead.taken[i]) return 'Something is already here';
  if (p.seed) { if (s.O[i] !== '.') return 'Clear the tile first'; if (s.crops[i]) return 'Already planted'; if (s.F[i] !== 's' && s.F[i] !== '.') return 'Seeds need soil, not a floor'; return ''; }
  if (p.layer === 'f') { if (s.F[i] === p.ch) return 'Already ' + p.name.toLowerCase(); if (p.ch === 's' && s.O[i] !== '.') return 'Clear the tile first'; if (p.ch !== 's' && s.crops[i]) return 'A crop grows here'; return ''; }
  if (s.O[i] !== '.') return 'Something is already here';
  if (s.F[i] === 's') return 'This is tilled soil';
  return '';
}
// Put a piece down. Returns '' on success, else the reason it failed.
export function place(id, tx, ty, quiet) {
  const p = BY_ID[id], s = st();
  if (!p || !p.cat || !s || !claimed()) return 'Not available';
  if (!atHome()) return 'You are not at your Hearthstead';
  const i = idxOf(tx, ty), why = blockedWhy(p, i);
  if (why) return why;
  if (!canPay(p.cost)) return 'Needs ' + costText(p.cost);
  if (p.seed) {
    if (s.F[i] !== 's') { s.F[i] = 's'; applyFloor(i); }
    plant(i, p.seed, quiet);
  } else {
    takeMats(p.cost);
    if (p.layer === 'f') { const old = BY_CH[s.F[i]]; if (old) refund(old.cost); s.F[i] = p.ch; applyFloor(i); }
    else { s.O[i] = p.ch; applyObj(i); stepAside(tx, ty); }
    if (p.id !== 'till') { s.built++; questEvent('build', { id }); }
  }
  recover();
  if (!quiet) { sfx(p.layer === 'f' || p.seed ? 'step' : 'craft', { vol: 0.6 }); burst(tx + 0.5, ty + 0.5, 5, ['#d2cfd9', '#a8744a'], 6, 2, { up: 25 }); }
  return '';
}
// whoever stands where a solid piece has just gone up steps off it
function stepAside(tx, ty) {
  if (!world.isSolid(tx, ty)) return;
  for (const e of [G.player, G.coop && G.coop.p2, ...G.ents]) if (e && !e.dead && Math.floor(e.x) === tx && Math.floor(e.y) === ty) { const f = world.nearestFree(e.x, e.y, 4); e.x = f[0]; e.y = f[1]; }
}
function refund(cost) { for (const k in cost) addMat(k, cost[k], true); }
// Take up whatever is on a tile: the object first, then the crop, then the floor. Costs are returned in full.
export function removeAt(tx, ty, quiet) {
  const s = st(), i = idxOf(tx, ty);
  if (!s || i < 0 || !claimed()) return 'Outside your steading';
  if (!atHome()) return 'You are not at your Hearthstead';
  if (world.stead.taken[i]) return 'That stays';
  let got = null;
  if (s.O[i] !== '.') { const p = BY_CH[s.O[i]]; if (p.use === 'hive') takeHoney(i); got = p.gives || p.cost; s.O[i] = '.'; applyObj(i); if (p.gives) questEvent('clear', {}); }
  else if (s.crops[i]) { const c = s.crops[i]; if (c.g < CROPS[c.k].grow * 0.34 || c.k === 'star') got = { [CROPS[c.k].seed]: 1 }; delete s.crops[i]; }
  else if (s.F[i] !== '.') { got = BY_CH[s.F[i]].cost; s.F[i] = '.'; applyFloor(i); }
  else return 'Nothing to remove';
  if (got) { refund(got); const t = costText(got); if (t !== 'free' && !quiet) floater(tx + 0.5, ty + 0.5, '+' + t, '#e3c98f', { z: 18, life: 1 }); }
  recover();
  if (!quiet) { sfx('ore', { vol: 0.5 }); burst(tx + 0.5, ty + 0.5, 6, ['#807d8c', '#a8744a', '#63a04a'], 8, 2, { up: 30 }); }
  return '';
}

// ---- build mode: a cursor tile, a palette, and the same few buttons on every device
function setBuild(on) {
  if (on === B.on) return;
  if (on && (!claimed() || G.map !== world || !world.atStead(G.player.x, G.player.y, 3) || G.duel || siege)) { if (on && claimed() && !siege) toast('Build mode works at your Hearthstead.', 'info', 'home'); return; }
  B.on = on; G.building = on; B.lastKey = ''; B.remove = false;
  document.documentElement.classList.toggle('building', on);
  if (on) {
    const p = G.player, s = world.stead;
    p.auto = null; B.byKeys = true; B.mx = Input.mouse.x; B.my = Input.mouse.y;
    B.kx = clamp(Math.floor(p.x + Math.cos(p.facing) * 1.05), s.x0, s.x0 + N - 1); B.ky = clamp(Math.floor(p.y + Math.sin(p.facing) * 1.05), s.y0, s.y0 + N - 1);
    G.buildCam = [B.kx + 0.5, B.ky + 0.5];
    sfx('uiOpen'); steadHint('build'); drawBar();
  } else { G.buildCam = null; sfx('uiClose'); G.save && G.save(); }
  bar.classList.toggle('hidden', !on);
  if (on && G.steadBtn) { G.steadBtn.at = false; G.steadBtn.classList.add('hidden'); }
}
function steadHint(id) {
  const kb = Input.device === 'kb' || Input.device === 'mouse', pad = Input.device === 'pad';
  const H = {
    stead: `This steading is yours now. Open <b>Build</b> ${kb ? '(<kbd>B</kbd>) ' : ''}here to till soil, plant seeds and raise a home. Rest at its hearth like any waystone.`,
    build: pad ? 'Left stick moves the cursor · <kbd>A</kbd> place · <kbd>X</kbd> take up · <kbd>LB</kbd> <kbd>RB</kbd> piece · <kbd>LT</kbd> <kbd>RT</kbd> group · <kbd>B</kbd> done.'
      : Input.device === 'touch' ? 'Pick a piece below, then tap a tile inside the dashed line to place it. Drag on the left to look around. <b>Take up</b> removes and refunds.'
        : 'Click a tile to place, right-click to take up — or move the cursor with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> and press <kbd>J</kbd> / <kbd>E</kbd>. <kbd>1</kbd> <kbd>2</kbd> piece · <kbd>3</kbd> <kbd>4</kbd> group · <kbd>B</kbd> done.',
    water: 'Watered crops grow half again as fast. A <b>Well</b> waters everything within two tiles for you.',
    wood: `Timber! Strike trees for timber and rocks for fieldstone — the makings of a home${claimed() ? '' : ', should you ever find one'}.`,
  };
  if (G.flags['hint_' + id]) return;
  G.flags['hint_' + id] = true;
  const h = document.getElementById('hint'); h.innerHTML = H[id]; h.classList.remove('hidden');
  clearTimeout(steadHint.t); steadHint.t = setTimeout(() => h.classList.add('hidden'), 11000);
}
const pieceIcon = (p) => (p.icon ? iconURL(G.S, p.icon) : spriteURL(OBJ[OID[p.obj]].spr[0]));
function drawBar() {
  if (!bar || !G.player) return;
  const s = st(), sel = BY_ID[B.sel];
  bar.textContent = '';
  const tabs = el('div', { class: 'bb-tabs' }, ...CATS.map(([id, name]) => el('button', { class: 'bb-tab' + (B.cat === id && !B.remove ? ' on' : ''), 'data-cat': id, onclick: () => { pick(BUILDABLE.find((p) => p.cat === id && (id !== 'farm' || p.id === B.lastFarm)) || BUILDABLE.find((p) => p.cat === id)); } }, name)),
    el('button', { class: 'bb-tab rm' + (B.remove ? ' on' : ''), 'data-k': 'bb-remove', onclick: () => { B.remove = !B.remove; sfx('uiClick'); drawBar(); } }, ic('shovel'), 'Take up'),
    el('span', { class: 'bb-mats' }, ...['wood', 'stone', 'ore', 'hide', 'essence'].filter((k) => have(k) || k === 'wood' || k === 'stone').map((k) => el('span', { title: ITEMS[k].name }, ic(ITEMS[k].icon), ' ' + have(k)))),
    el('button', { class: 'btn small gold', 'data-k': 'bb-done', onclick: () => setBuild(false) }, 'Done'));
  const list = el('div', { class: 'bb-list' });
  for (const p of BUILDABLE.filter((x) => x.cat === B.cat)) {
    const ok = canPay(p.cost), n = p.seed ? have(p.id) : null;
    if (p.seed && !n && p.id !== B.sel) continue; // seeds you do not carry are not offered
    list.append(el('button', { class: 'bb-p' + (p.id === B.sel && !B.remove ? ' on' : '') + (ok ? '' : ' poor'), 'data-piece': p.id, title: p.name, onclick: () => pick(p) }, el('img', { class: 'ic', src: pieceIcon(p), alt: '' }), el('span', { class: 'nm' }, p.seed ? CROPS[p.seed].name : p.name), n !== null ? el('span', { class: 'q' }, '×' + n) : null));
  }
  const c = G.steadComfort || comfort();
  const info = B.remove ? el('div', { class: 'bb-info' }, el('b', {}, 'Take up'), el('span', { class: 'bb-desc' }, ': removes what is on a tile and gives back what it cost. Brambles, rocks and old walls yield timber and fieldstone.'))
    : el('div', { class: 'bb-info' }, el('b', { class: 'gold' }, sel.name), el('span', { class: 'bb-desc' }, ' — ' + sel.desc), ' ', el('span', { class: canPay(sel.cost) ? 'good' : 'bad' }, sel.seed ? `You carry ${have(sel.id)}.` : 'Costs ' + costText(sel.cost) + '.'), sel.comfort ? el('span', { class: 'dim' }, ` +${sel.comfort} Comfort.`) : null);
  bar.append(tabs, list, info, el('div', { class: 'bb-foot' }, `Comfort ${c.n}: ${c.name}` + (c.next ? ` (next at ${c.next})` : ''), B.msg && B.msgT > G.time ? el('span', { class: 'bad' }, ' · ' + B.msg) : null));
  B.sig = barSig();
  const on = list.querySelector('.bb-p.on'); if (on && list.scrollWidth > list.clientWidth) list.scrollLeft = Math.max(0, on.offsetLeft - list.clientWidth / 2 + on.offsetWidth / 2); // keep the chosen piece in view where the row scrolls
  if (s) s.sel = B.sel;
}
const barSig = () => { const p = G.player; return ['wood', 'stone', 'ore', 'hide', 'essence', 'herb', 'wheat', ...Object.keys(CROPS).map((k) => CROPS[k].seed)].map((k) => p.mats[k] || 0).join(',') + (B.msgT > G.time ? B.msg : ''); };
function pick(p) { if (!p) return; B.sel = p.id; B.cat = p.cat; B.remove = false; if (p.cat === 'farm') B.lastFarm = p.id; B.lastKey = ''; sfx('uiHover', { vol: 0.6 }); drawBar(); }
function cycle(d) { const l = BUILDABLE.filter((p) => p.cat === B.cat && (!p.seed || have(p.id) || p.id === B.sel)); pick(l[(l.indexOf(BY_ID[B.sel]) + d + l.length) % l.length]); }
function cycleCat(d) { const i = CATS.findIndex((c) => c[0] === B.cat); const id = CATS[(i + d + CATS.length) % CATS.length][0]; pick(BUILDABLE.find((p) => p.cat === id && (!p.seed || have(p.id)))); }
function act(tx, ty, remove) {
  const why = remove ? removeAt(tx, ty) : place(B.sel, tx, ty);
  if (why) { if (B.msg !== why || B.msgT < G.time) sfx('uiError', { vol: 0.5 }); B.msg = why; B.msgT = G.time + 2.5; }
  else B.msgT = 0;
  return !why;
}
// In build mode nobody walks: the stick or the move keys slide a cursor over the tiles (the view follows it), a
// mouse points at a tile, a finger taps one. The same few buttons place, take up and choose on every device.
function buildTick(dt) {
  const p = G.player, I = Input, s = world.stead;
  if (p.dead || G.map !== world || siege || G.duel) { setBuild(false); return; }
  if (consume('pause') || consume('build') || (I.device === 'pad' && consume('dodge'))) { I.pressed.pause = false; setBuild(false); return; }
  let rmClick = false;
  if (consume('skill1')) { if (I.mouse.rpressed || I.mouse.rdown) rmClick = true; else cycle(-1); } // a right click arrives as skill 1
  if (consume('skill2')) cycle(1);
  if (consume('skill3')) cycleCat(-1);
  if (consume('skill4')) cycleCat(1);
  consume('flask'); consume('pet');
  // the cursor: stepped a tile at a time while a direction is held (the eight screen directions are the grid's own)
  const im = Math.hypot(I.mx, I.my);
  if (im > 0.35) {
    B.stepT -= dt;
    if (B.stepT <= 0) {
      const [wx, wy] = screenDirToWorld(I.mx, I.my);
      B.kx = clamp(B.kx + Math.round(wx * 1.3), s.x0 - 1, s.x0 + N); B.ky = clamp(B.ky + Math.round(wy * 1.3), s.y0 - 1, s.y0 + N);
      B.stepT = B.moving ? 0.1 : 0.26; B.moving = true; B.byKeys = true;
    }
  } else { B.stepT = 0; B.moving = false; }
  const mouse = I.device === 'mouse' && I.mouse.seen;
  if (mouse && (Math.abs(I.mouse.x - B.mx) + Math.abs(I.mouse.y - B.my) > 3 || I.mouse.down || I.mouse.pressed || I.mouse.rdown || I.mouse.rpressed)) { B.byKeys = false; B.mx = I.mouse.x; B.my = I.mouse.y; }
  let tx = mouse && !B.byKeys ? Math.floor(I.mouse.wx) : B.kx, ty = mouse && !B.byKeys ? Math.floor(I.mouse.wy) : B.ky;
  let go = false, rm = B.remove;
  if (I.tap) { tx = B.kx = Math.floor(I.tap.wx); ty = B.ky = Math.floor(I.tap.wy); go = true; I.tap = null; }
  B.cx = tx; B.cy = ty;
  if (B.byKeys || !mouse) G.buildCam = [B.kx + 0.5, B.ky + 0.5]; // the view follows a cursor moved by hand, and stays put for a mouse
  const key = tx + ',' + ty + (rm ? 'r' : B.sel);
  if (consume('attack') || (I.device !== 'pad' && consume('dodge')) || (mouse && I.mouse.pressed)) go = true;
  else if ((I.held.attack || (mouse && I.mouse.down)) && key !== B.lastKey) go = true; // hold and move to lay a row
  if (consume('interact') || rmClick) { go = true; rm = true; }
  else if (mouse && I.mouse.rdown && key + 'x' !== B.lastKey) { go = true; rm = true; }
  if (go) { act(tx, ty, rm); B.lastKey = rm ? key + 'x' : key; }
  if (B.sig !== barSig()) drawBar();
}
// drawn over the world: the steading's corner posts in build mode, the cursor tile and a ghost of the piece
function drawOver(ctx) {
  if (!B.on || G.map !== world) return;
  const s = world.stead;
  const quad = (x, y, w, h) => { ctx.beginPath(); [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].forEach(([a, b], k) => { const [sx, sy] = toScreen(a, b); if (k) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); }); ctx.closePath(); };
  ctx.lineWidth = 1;
  quad(s.x0, s.y0, N, N); ctx.strokeStyle = 'rgba(26,20,35,0.5)'; ctx.lineWidth = 3; ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(248,201,106,0.9)'; ctx.setLineDash([5, 3]); ctx.stroke(); ctx.setLineDash([]);
  const i = idxOf(B.cx, B.cy), p = BY_ID[B.sel];
  let ok;
  if (B.remove) ok = i >= 0 && !s.taken[i] && (st().O[i] !== '.' || st().crops[i] || st().F[i] !== '.');
  else ok = !blockedWhy(p, i) && canPay(p.cost);
  quad(B.cx, B.cy, 1, 1);
  ctx.fillStyle = B.remove ? 'rgba(224,82,74,0.28)' : ok ? 'rgba(108,197,106,0.3)' : 'rgba(224,82,74,0.22)'; ctx.fill();
  ctx.strokeStyle = B.remove ? '#e0524a' : ok ? '#c4de7c' : '#e0524a'; ctx.stroke();
  if (!B.remove && ok && i >= 0) {
    const [sx, sy] = toScreen(B.cx + 0.5, B.cy + 0.5);
    ctx.globalAlpha = 0.6;
    if (p.seed) spr(G.S.crop[p.seed][1], sx, sy);
    else if (p.layer === 'f') ctx.drawImage(G.S.tiles[p.terrain][0], sx - 16, sy - 8);
    else { const d = OBJ[OID[p.obj]], sp = d.spr[0]; if (d.kind === 'block') ctx.drawImage(sp.c, sx - sp.ax, sy - 8 - sp.ay); else spr(sp, sx, sy); }
    ctx.globalAlpha = 1;
  }
  // what the working pieces reach
  if (!B.remove && (p.id === 'well' || p.id === 'scarecrow' || p.id === 'ward') && i >= 0) { const r = p.id === 'well' ? 2 : p.id === 'scarecrow' ? 3 : 5; if (p.id === 'ward') { const [sx, sy] = toScreen(B.cx + 0.5, B.cy + 0.5); ctx.beginPath(); ctx.ellipse(sx, sy, r * 22.63, r * 11.31, 0, 0, TAU); } else quad(B.cx - r, B.cy - r, r * 2 + 1, r * 2 + 1); ctx.strokeStyle = 'rgba(134,201,234,0.7)'; ctx.stroke(); }
}

// ---------------------------------------------------------------- gathering timber and fieldstone
// Any basic attack that lands on a tree or a rock knocks a little material loose. Three hits empty it for a while.
function onSwing(p, ang) {
  const m = G.map; if (!m || G.duel) return;
  for (const r of [0.8, 1.5]) {
    const tx = Math.floor(p.x + Math.cos(ang) * r), ty = Math.floor(p.y + Math.sin(ang) * r);
    if (!m.inb(tx, ty)) continue;
    const o = m.o[ty * m.w + tx]; if (!o) continue;
    const mat = STRIKE[OBJ[o].name]; if (!mat) continue;
    const key = m.id + ':' + (ty * m.w + tx), n = struck.get(key) || { n: 0, until: 0 };
    if (n.until > G.time) return;
    n.n++; struck.set(key, n);
    if (n.n >= 3) { n.n = 0; n.until = G.time + 200; }
    addMat(mat, 1, true);
    floater(tx + 0.5, ty + 0.5, '+1 ' + ITEMS[mat].name, mat === 'wood' ? '#cf9d68' : '#d2cfd9', { z: 24, life: 0.9 });
    burst(tx + 0.5, ty + 0.5, 5, mat === 'wood' ? ['#7d5236', '#a8744a', '#63a04a'] : ['#807d8c', '#a9a6b3'], 8, 2, { up: 35 });
    sfx(mat === 'wood' ? 'step' : 'ore', { vol: 0.5, pitch: mat === 'wood' ? 0.7 : 1.1 });
    steadHint('wood');
    return;
  }
}

// ---------------------------------------------------------------- the siege
// The Gloam answers a lit hearth. Waves come from the edges of the steading; ward-lanterns burn what comes near.
const siegeTierMax = () => Math.min(8, (st().best || 0) + 1);
function startSiege(tier) {
  const p = G.player, s = st();
  if (siege || !claimed() || !atHome(2) || G.duel || G.rift) return false;
  tier = Math.max(1, Math.min(siegeTierMax(), tier || siegeTierMax()));
  setBuild(false);
  siege = { tier, wave: 0, waves: tier >= 6 ? 5 : tier >= 3 ? 4 : 3, t: 2.5, mons: [], wardT: 1, lvl: Math.max(2, p.level + tier - 1) };
  if (!isNight()) G.dayTime = 0.84;
  banner('THE GLOAM COMES', 'Hold the Hearthstead', 'warn', `Siege tier ${tier} · ${siege.waves} waves`);
  music('boss'); sfx('gloam'); shake(5);
  G.steadSiege = siege;
  return true;
}
function nextWave() {
  const S = siege, s = world.stead; S.wave++;
  const n = 4 + S.wave + Math.floor(S.tier / 2), side = rand(TAU);
  toast(`Wave ${S.wave} of ${S.waves}`, 'warn');
  for (let k = 0; k < n; k++) {
    const a = side + (k % 2 ? 1 : -1) * rand(0, 0.9) + (k >= n - 2 ? Math.PI : 0); // most from one side, a few behind you
    const f = world.nearestFree(s.cx + 0.5 + Math.cos(a) * (N / 2 + 3.5), s.cy + 0.5 + Math.sin(a) * (N / 2 + 3.5), 5);
    const [id] = rng.weighted(SPAWNS.night.filter((e) => S.tier >= 2 || e[0] !== 'wraith').map((e) => [e, e[1]]));
    const m = spawnMonster(id, f[0], f[1], S.lvl, { aggro: true, elite: k === 0 && (S.wave === S.waves || S.tier >= 3) }); // a champion leads the last wave; from tier 3, every wave
    if (!m) continue;
    m.siege = true; m.sight = 40; m.home = [s.cx + 0.5, s.cy + 0.5];
    burst(f[0], f[1], 8, '#8a52c4', 10, 3, { up: 40 });
    S.mons.push(m);
  }
  S.t = 45;
}
function endSiege(won) {
  const S = siege, p = G.player, s = st(); siege = null; G.steadSiege = null;
  for (const m of S.mons) if (!m.dead && !m.gone) { burst(m.x, m.y, 8, '#8a52c4', 8, 2); m.gone = true; }
  if (G.boss && S.mons.includes(G.boss)) G.boss = null;
  music('village');
  if (!won) { toast('The siege is broken off. The hearth still burns.', 'warn'); return; }
  const first = S.tier > (s.best || 0);
  s.best = Math.max(s.best || 0, S.tier);
  G.dayTime = 0.24; // they are gone with the dawn
  banner('THE HEARTH HOLDS', `Siege tier ${S.tier} broken`, 'done', first && S.tier < 8 ? `Tier ${S.tier + 1} can now be dared` : '');
  stinger('victory'); sfx('beacon');
  const h = world.inter.find((x) => x.id === 'stead');
  addFx({ kind: 'ring', x: h.x, y: h.y, r0: 0.5, r: 10, col: '#f8c96a', life: 1, lw: 3, light: 10 });
  dropGold(h.x + 1, h.y + 1, 40 * S.tier + 12 * p.level);
  dropItem(h.x + 1, h.y + 1, rollItem(p.level + 1, { minRarity: S.tier >= 3 ? 3 : 2, bonus: 0.3 + S.tier * 0.1, mf: p.stats.mf }));
  addMat('essence', 1 + Math.floor(S.tier / 2), true); addMat('seed_star', first ? 2 : 1, true); if (S.tier === 1 && first) addMat('seed_melon', 2, true);
  if (G.flags.ending) addMat('shard', 1 + Math.floor(S.tier / 3), true);
  toast(`The Gloam left behind: ${first ? 2 : 1} Starbloom Seed${first ? 's' : ''}, ${1 + Math.floor(S.tier / 2)} Gloam Essence` + (G.flags.ending ? ', Rift Shards' : '') + '.', 'quest', 'seed_star');
  p.gainXp(Math.round(G.xpToNext(p.level) * (0.25 + 0.05 * S.tier)));
  questEvent('siege', {});
  G.save && G.save();
}
function siegeTick(dt) {
  const S = siege, p = G.player;
  if (p.dead || G.map !== world) { endSiege(false); return; }
  S.mons = S.mons.filter((m) => !m.dead && !m.gone);
  S.t -= dt;
  if (!S.mons.length && S.wave >= S.waves) { endSiege(true); return; }
  if (!S.mons.length && S.t > 1.5 && S.wave > 0) S.t = 1.5; // the field is clear: the next wave does not wait
  if (S.t <= 0 && S.wave < S.waves) nextWave();
  // stragglers that cannot find a way in come through the Gloam itself
  if (S.t <= 0 && S.wave >= S.waves) { S.t = 12; for (const m of S.mons) if (dist(m.x, m.y, p.x, p.y) > 9) { const f = world.nearestFree(p.x + rand(-3, 3), p.y + rand(-3, 3), 4); burst(m.x, m.y, 8, '#8a52c4', 8, 2); m.x = f[0]; m.y = f[1]; burst(m.x, m.y, 8, '#8a52c4', 8, 2); } }
  // ward-lanterns
  S.wardT -= dt;
  if (S.wardT <= 0) {
    S.wardT = 1.6;
    const lay = st().O;
    for (let i = 0; i < NN; i++) {
      if (lay[i] !== 'V') continue;
      const [tx, ty] = xy(i), x = tx + 0.5, y = ty + 0.5;
      let best = null, bd = 5;
      for (const m of S.mons) { const d = dist(x, y, m.x, m.y); if (d < bd) { bd = d; best = m; } }
      if (!best) continue;
      spawnProj({ x, y, z: 16, ang: Math.atan2(best.y - y, best.x - x), spd: 13, team: 0, src: p, dmg: p.stats.wmax * 0.55 + S.lvl * 2, elem: 'fire', kind: 'fire', life: 0.7, homing: best, turn: 9, kb: 1, status: ['burn', 3, p.stats.wmax * 0.15, 0.5] });
      sfx('magic', { vol: 0.25, pitch: 1.4 });
    }
  }
}
const siegeHud = () => (siege ? `<div class="qn">Siege · tier ${siege.tier}</div><div class="qs">${siege.wave ? `Wave ${siege.wave}/${siege.waves} · ${siege.mons.filter((m) => !m.dead && !m.gone).length} left` : 'They are coming…'}</div>` : '');

// ---------------------------------------------------------------- the hearth's window, and wiring
// extra rows in the rest window of the steading's own hearth
function restPanel(col, api) {
  const s = st(), c = comfort(), tm = siegeTierMax();
  const ripeN = Object.values(s.crops).filter(ripe).length, grow = Object.keys(s.crops).length - ripeN;
  col.append(el('h3', { style: { marginTop: '0.5rem' } }, 'Hearthstead'),
    el('button', { class: 'btn', 'data-k': 'stead-build', onclick: () => { api.close(); setBuild(true); } }, ic('hammer'), ' Build & plant'),
    el('button', { class: 'btn', 'data-k': 'stead-siege', disabled: !!siege, onclick: () => { api.close(); siegePanel(); } }, ic('skull'), ` Dare the Gloam (siege tier ${tm})`),
    el('div', { class: 'box', style: { fontSize: '0.82rem' } }, el('b', { class: 'gold' }, `Comfort ${c.n}: ${c.name}`), c.tier ? ` — resting here leaves you Well Rested (+${c.tier * 5}% experience, +${c.tier * 10} life, 10 min).` : ' — furnish your home and resting here will leave you Well Rested.', c.next ? el('span', { class: 'dim' }, ` Next at ${c.next}.`) : null,
      el('br'), `${Object.keys(s.crops).length ? `${ripeN} ripe, ${grow} growing` : 'Nothing planted'} · ${s.built} things built · best siege tier ${s.best || 0}`));
}
function siegePanel() {
  const tm = siegeTierMax(), wards = st().O.filter((c) => c === 'V').length;
  panel({ title: 'Dare the Gloam', cls: 'small', icon: 'skull', build: (b, api) => {
    b.append(el('p', { style: { marginTop: 0 } }, 'Feed the hearth until it can be seen from the Ashen Reach, and the Gloam will come for it. Hold the steading through every wave.'),
      el('p', { class: 'dim' }, `You have ${wards} ward-lantern${wards === 1 ? '' : 's'}. Each burns whatever comes within 5 tiles. Walls and fences turn the things that walk. Nothing you have built or planted can be harmed.`),
      el('p', { class: 'dim' }, 'Winning pays in gold, gear, Gloam Essence and Starbloom Seeds. Falling costs what any fall does.'));
    const row = el('div', { class: 'row', style: { flexWrap: 'wrap' } });
    for (let t = Math.max(1, tm - 2); t <= tm; t++) row.append(el('button', { class: 'btn' + (t === tm ? ' gold' : ''), 'data-k': 'siege-' + t, 'data-autofocus': t === tm, onclick: () => { api.close(); startSiege(t); } }, `Tier ${t}`));
    b.append(row);
  } });
}
function rested() {
  const c = comfort(); if (!c.tier) return;
  G.player.addBuff({ id: 'rested', name: 'Well Rested', dur: 600, xp: c.tier * 5, hp: c.tier * 10 });
  toast(`Home comforts: Well Rested (+${c.tier * 5}% experience).`, 'quest', 'home');
}
function tick(dt) {
  const s = st(); if (!s || !world || !G.player) return;
  tickT -= dt;
  if (tickT <= 0) { tickT = 1; growCrops(1); if (G.steadBtn) { const at = claimed() && !B.on && !siege && G.map === world && world.atStead(G.player.x, G.player.y, 1); if (G.steadBtn.at !== at) { G.steadBtn.at = at; G.steadBtn.classList.toggle('hidden', !at); } } }
  if (siege) siegeTick(dt);
  if (job) jobTick();
  if (B.on) buildTick(dt);
  else if (consume('build')) setBuild(true);
}
// ---- helpers for agents: gather on request, tend every plot at once
let job = null;
function gather(mat = 'wood') {
  const p = G.player, m = G.map; if (!p || !m) return false;
  let best = null, bd = 30;
  for (let ty = Math.max(0, Math.floor(p.y - 28)); ty < Math.min(m.h, p.y + 28); ty++) for (let tx = Math.max(0, Math.floor(p.x - 28)); tx < Math.min(m.w, p.x + 28); tx++) {
    const o = m.o[ty * m.w + tx]; if (!o || STRIKE[OBJ[o].name] !== mat) continue;
    const n = struck.get(m.id + ':' + (ty * m.w + tx)); if (n && n.until > G.time) continue;
    const d = dist(p.x, p.y, tx + 0.5, ty + 0.5); if (d < bd) { bd = d; best = [tx, ty]; }
  }
  if (!best) return false;
  job = { mat, tx: best[0], ty: best[1], had: have(mat), until: G.time + 40 };
  return { x: best[0], y: best[1] };
}
function jobTick() {
  const p = G.player, j = job, x = j.tx + 0.5, y = j.ty + 0.5, d = dist(p.x, p.y, x, y);
  const n = struck.get(G.map.id + ':' + (j.ty * G.map.w + j.tx));
  if (G.time > j.until || p.dead || have(j.mat) >= j.had + 3 || (n && n.until > G.time)) { job = null; return; }
  if (d > 1.45) { if (!p.auto || p.auto.tag !== j) { const f = G.map.nearestFree(x + Math.sign(p.x - x), y + Math.sign(p.y - y), 2); p.goTo(f[0], f[1]); if (p.auto) p.auto.tag = j; else job = null; } return; }
  p.auto = null;
  if (!p.atk) p.startAttack({ ang: Math.atan2(y - p.y, x - p.x) });
}
// harvest everything ripe and water everything dry, wherever the hero stands on the steading
function tend() {
  const s = st(); if (!s || !claimed() || G.map !== world || !world.atStead(G.player.x, G.player.y, 2)) return false;
  let cut = 0, wet = 0;
  for (const i in s.crops) { const c = s.crops[i]; if (ripe(c)) { harvest(+i); cut++; } else if (!watered(+i)) { c.w = true; wet++; } }
  return { harvested: cut, watered: wet };
}
// plain-data view for agents (WB.stead.state()) and tests
function info() {
  const s = st(); if (!s || !world) return null;
  const w = world.stead, c = comfort();
  const pieces = BUILDABLE.map((p) => ({ id: p.id, name: p.name, group: p.cat, cost: p.cost, affordable: canPay(p.cost) }));
  const placed = [], crops = [];
  for (let i = 0; i < NN; i++) { const [x, y] = xy(i); if (s.O[i] !== '.') placed.push({ id: BY_CH[s.O[i]].id, x, y }); if (s.F[i] !== '.' && s.F[i] !== 's') placed.push({ id: BY_CH[s.F[i]].id, x, y }); if (s.F[i] === 's') { const cr = s.crops[i]; crops.push(cr ? { x, y, crop: cr.k, grown: Math.min(100, Math.floor((cr.g / CROPS[cr.k].grow) * 100)), ripe: ripe(cr), watered: watered(i), id: plots[i].id } : { x, y, crop: null, id: plots[i].id }); } }
  return { claimed: claimed(), hearth: [w.cx + 0.5, w.cy + 0.5], from: [w.x0, w.y0], to: [w.x0 + N - 1, w.y0 + N - 1], building: B.on, cursor: B.on ? { x: B.cx, y: B.cy, piece: B.remove ? 'take up' : B.sel, refused: B.msgT > G.time ? B.msg : '' } : null, comfort: c.n, comfortName: c.name, built: s.built, siege: siege ? { tier: siege.tier, wave: siege.wave, waves: siege.waves, left: siege.mons.length } : null, bestSiege: s.best || 0,
    mats: Object.fromEntries(['wood', 'stone', 'ore', 'hide', 'essence', 'herb', 'honey', ...Object.keys(CROPS).map((k) => CROPS[k].seed)].map((k) => [k, have(k)])), pieces, placed, plots: crops };
}

export function initStead() {
  const S = G.S;
  // pieces that are not already world objects
  defObj('scarecrow', S.obj.scarecrow, 'tall', 1); defObj('hive', S.obj.hive, 'tall', 1, { anim: 2 }); defObj('planter', S.obj.planter, 'tall', 1);
  defObj('ward', S.obj.brazier.lit, 'tall', 1, { anim: 3, light: [3.6, '#f8c96a'] });
  bar = el('div', { id: 'buildbar', class: 'hidden' });
  document.getElementById('hud').append(bar);
  const btn = G.steadBtn = el('button', { id: 'steadbtn', class: 'mb hidden', title: 'Build & plant (B)', onclick: () => { btn.blur(); setBuild(true); } }, ic('hammer'), 'Build');
  document.getElementById('menubar').prepend(btn);
  G.steadPopulate = populate; G.steadClaim = claim; G.steadData = steadData; G.steadRestPanel = restPanel; G.steadRested = rested;
  G.steadTick = tick; G.drawOver = drawOver; G.onSwing = onSwing; G.steadHud = siegeHud;
  G.steadOff = () => { if (B.on) setBuild(false); if (siege) endSiege(false); };
  G.steadApi = { state: info, build: (id, x, y) => place(id, Math.floor(x), Math.floor(y)) || true, remove: (x, y) => removeAt(Math.floor(x), Math.floor(y)) || true, plant: (crop, x, y) => place(CROPS[crop] ? CROPS[crop].seed : crop, Math.floor(x), Math.floor(y)) || true, mode: (on = true) => { setBuild(!!on); return B.on; }, siege: (tier) => startSiege(tier), comfort, gather, tend,
    brief: () => { const s = st(), w = world && world.stead; if (!s || !w) return null; return { claimed: claimed(), hearth: [w.cx + 0.5, w.cy + 0.5], here: G.map === world && world.atStead(G.player.x, G.player.y, 1), building: B.on, ripe: Object.values(s.crops).filter(ripe).length, growing: Object.keys(s.crops).length, siege: !!siege }; } };
}
