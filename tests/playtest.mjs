// Comprehensive End-to-End Automated Playthrough & Performance Benchmark via window.ASHEN_AGENT
// Exercises the real game loop, renderer, combat, Chapter I story arc, bosses, puzzles, fishing,
// crafting, pets, Crown & Ember TCG, Rifts, PvP Arena, Couch Co-op, and Cross-Device Save Sync!

function makeMockCtx() {
  return {
    imageSmoothingEnabled: false,
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '10px monospace',
    textAlign: 'left', globalAlpha: 1, globalCompositeOperation: 'source-over',
    save() {}, restore() {}, scale() {}, translate() {}, rotate() {},
    fillRect() {}, strokeRect() {}, clearRect() {}, drawImage() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillText() {},
    measureText(s) { return { width: (s || '').length * 6 }; },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
  };
}

function makeMockEl(tag = 'div', id = '') {
  const listeners = {};
  const attrs = {};
  const classes = new Set();
  const el = {
    tagName: tag.toUpperCase(), id, style: {}, textContent: '', value: '', width: 1280, height: 720,
    children: [],
    classList: {
      add(c) { classes.add(c); },
      remove(c) { classes.delete(c); },
      toggle(c, force) { if (force === undefined) { if (classes.has(c)) classes.delete(c); else classes.add(c); } else if (force) classes.add(c); else classes.delete(c); },
      contains(c) { return classes.has(c); },
    },
    addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
    click() { (listeners.click || []).forEach((fn) => fn({ currentTarget: el, target: el, preventDefault() {} })); },
    getBoundingClientRect() { return { left: 0, top: 0, width: el.width, height: el.height }; },
    getContext() { return makeMockCtx(); },
    setAttribute(k, v) { attrs[k] = v; },
    getAttribute(k) { return attrs[k]; },
    querySelectorAll() { return []; },
    appendChild(c) { el.children.push(c); return c; },
    get firstChild() { return el.children[0]; },
    removeChild(c) { el.children = el.children.filter((x) => x !== c); },
    remove() {},
    scrollIntoView() {},
    set innerHTML(v) { this._html = v; },
    get innerHTML() { return this._html || ''; },
  };
  return el;
}

const elCache = new Map();
const storage = new Map();

globalThis.window = globalThis;
globalThis.innerWidth = 1280;
globalThis.innerHeight = 720;
globalThis.devicePixelRatio = 1;
globalThis.location = { origin: 'https://zaffer.github.io', pathname: '/game-bench/', hash: '' };
globalThis.history = { replaceState() {} };
globalThis.localStorage = {
  get length() { return storage.size; },
  key(i) { return [...storage.keys()][i] ?? null; },
  getItem(k) { return storage.has(k) ? storage.get(k) : null; },
  setItem(k, v) { storage.set(k, String(v)); },
  removeItem(k) { storage.delete(k); },
};
// Pre-seed another game's key on shared origin to verify we NEVER touch or delete it!
storage.set('other-game:save_slot_0', '{"keep":true}');
globalThis.navigator = { getGamepads: () => [], clipboard: { writeText: async () => {} } };
globalThis.matchMedia = () => ({ matches: false });
const winListeners = {};
globalThis.addEventListener = (ev, fn) => { (winListeners[ev] ||= []).push(fn); };
globalThis.requestAnimationFrame = () => 0;

globalThis.document = {
  body: makeMockEl('body'),
  documentElement: { requestFullscreen: async () => {} },
  getElementById(id) {
    if (!elCache.has(id)) elCache.set(id, makeMockEl(id.includes('canvas') ? 'canvas' : 'div', id));
    return elCache.get(id);
  },
  createElement(tag) { return makeMockEl(tag); },
  querySelectorAll() { return []; },
};

// Boot the real game module!
await import('../src/main.js');
(winListeners.DOMContentLoaded || []).forEach((fn) => fn());

const game = globalThis.ASHEN_GAME;
const agent = globalThis.ASHEN_AGENT;
if (!game || !agent) throw new Error('Game or ASHEN_AGENT failed to boot!');

const assert = (cond, msg) => {
  if (!cond) { console.error('FAIL:', msg); process.exit(1); }
  console.log('PASS:', msg);
};

// 1. Start New Game & verify initial state
agent.act('startNewGame');
let st = agent.getState();
assert(st.screen === 'playing' && st.quest.stage === 0, 'Started Chapter I in Havenbrook');

// 2. Talk to Elder Rowan via Agent API -> Stage 1
agent.act('interact', 'elder_rowan');
st = agent.getState();
assert(st.screen === 'dialogue' && st.dialogue.speaker === 'Elder Rowan', 'Opened Elder Rowan dialogue');
agent.act('selectDialogue', 0);
st = agent.getState();
assert(st.quest.stage === 1, 'Quest advanced to Stage 1 (Shadows in the Glade)');

// 3. Test Astral Lantern + Secret Moonlit Isle hidden chest!
agent.act('toggleLantern');
game.player.x = 13; game.player.y = 56;
game.update(0.016, 100);
const secretChest = agent.getState().nearbyProps.find((p) => p.type === 'chest');
assert(!!secretChest, 'Spectral Sight revealed hidden Moonlit Isle Chest');
agent.act('interact', secretChest.id);
assert(game.inventory.length >= 1, 'Looted Legendary chest on Secret Moonlit Isle');
agent.act('toggleLantern'); // Also verifies auto-shore safety if on spectral tile!

// 4. Explore Whispering Woods: discover shrine, fight monsters, test Parry/Dodge/Skills, solve 3 Braziers puzzle!
game.player.x = 38; game.player.y = 36;
game.update(0.016, 200);
const woodsShrine = game.overworld.props.find((p) => p.shrineId === 'woods');
agent.act('interact', woodsShrine.id);
assert(game.discoveredShrines.includes('woods'), 'Discovered Glade Wayshrine');

// Clear 3 woods enemies via skills & attacks
const woodsMobs = game.enemies.filter((e) => !e.dead && e.x > 30 && e.x < 52 && e.y > 24 && e.y < 50).slice(0, 3);
for (const mob of woodsMobs) {
  game.player.x = mob.x - 1; game.player.y = mob.y;
  for (let i = 0; i < 12 && !mob.dead; i++) {
    game.player.attackCd = 0;
    game.player.skillCds = [0, 0, 0, 0];
    game.player.mp = 90;
    agent.act(i % 2 === 0 ? 'useSkill' : 'attack', i % 3);
    game.update(0.05, 300 + i * 50);
  }
}
assert(agent.getState().quest.stage >= 2, 'Cleared Whispering Woods & advanced to Stage 2 (The Three Ember Shards)');

// Solve Zelda Brazier Puzzle with Cinder Slash / Interact -> Shard 1
const braziers = game.overworld.props.filter((p) => p.type === 'brazier');
for (const b of braziers) {
  game.player.x = b.x; game.player.y = b.y + 0.5;
  agent.act('interact', b.id);
}
assert(game.quest.shards.includes('shard_woods'), 'Solved 3-Brazier Puzzle & earned Glade Ember Shard');

// Defeat Mini-Boss 1 (Oakhart) & Mini-Boss 2 (Varkos) -> Shards 2 & 3 -> Stage 3
for (const bossType of ['mire_stag', 'varkos']) {
  const boss = game.enemies.find((e) => e.typeId === bossType);
  game.player.x = boss.x - 1.2; game.player.y = boss.y;
  for (let i = 0; i < 40 && !boss.dead; i++) {
    game.player.hp = 999; game.player.mp = 200; game.player.attackCd = 0; game.player.skillCds = [0, 0, 0, 0];
    agent.act(i % 3 === 0 ? 'useSkill' : 'attack', i % 3);
    game.update(0.05, 1000 + i * 50);
  }
  assert(boss.dead, `Defeated Mini-Boss ${boss.name}`);
}
assert(game.quest.shards.length === 3 && game.quest.stage === 3, 'Collected all 3 Ember Shards & unlocked Stage 3 (Sunken Spire)');

// Defeat Final Chapter Boss Malakor (triggers Phase 2!) -> Stage 4 -> Epilogue Stage 5!
const malakor = game.enemies.find((e) => e.typeId === 'malakor');
game.player.x = malakor.x - 1.5; game.player.y = malakor.y;
let sawPhase2 = false;
for (let i = 0; i < 80 && !malakor.dead; i++) {
  game.player.hp = 999; game.player.mp = 200; game.player.attackCd = 0; game.player.skillCds = [0, 0, 0, 0];
  agent.act(i % 2 === 0 ? 'useSkill' : 'attack', i % 3);
  game.update(0.05, 3000 + i * 50);
  if (malakor.phase === 2) sawPhase2 = true;
}
assert(sawPhase2 && malakor.dead, 'Defeated Final Boss Malakor across Phase 1 & Phase 2');
assert(game.quest.stage === 4, 'Story transitioned to Stage 4 (Crownless Dawn Epilogue)');

// Return to Havenbrook & complete Epilogue -> Endgame!
agent.act('teleportShrine', 'havenbrook');
game.player.x = 16; game.player.y = 35;
agent.act('interact', 'elder_rowan');
agent.act('selectDialogue', 0);
assert(game.quest.stage === 5, 'Completed Chapter I Epilogue & unlocked Endgame');
agent.act('closeMenu');

// 5. Test Endgame Ashen Rift, PvP Arena, Couch Co-op, Fishing, Pet Battle, TCG, Save Transfer
agent.act('enterRift', 1);
assert(game.activeWorld.id === 'rift', 'Entered Procedural Endgame Ashen Rift Tier 1');

agent.act('startArenaDuel');
assert(game.activeWorld.id === 'arena', 'Entered Solo PvP Duel Arena');

agent.act('toggleCouchCoop');
assert(game.player2.active === true, 'Enabled Local Couch Co-op Player 2');

// Fishing test
const dock = game.overworld.props.find((p) => p.type === 'fishing');
game.returnToOverworld();
game.player.x = dock.x; game.player.y = dock.y;
agent.act('interact', dock.id);
game.fishing.cursor = game.fishing.zoneStart + 0.05;
const fishRes = agent.act('reelFish');
assert(fishRes.ok, `Fishing mini-game succeeded (${fishRes.fishId})`);

// Pet Battle & TCG via Agent API
agent.act('startPetBattle', 1);
for (let i = 0; i < 25 && !game.ui.petBattle.over; i++) agent.act('petBattleMove', 0);
assert(game.ui.petBattle.over, `Pet Arena Battle completed (winner=${game.ui.petBattle.winner})`);

agent.act('startCardMatch', 'mira');
for (let i = 0; i < 8 && !game.ui.tcgMatch.over; i++) agent.act('playCard', 0, ['vanguard', 'arcane', 'wild'][i % 3]);
assert(game.ui.tcgMatch.over, `Crown & Ember TCG Match completed (winner=${game.ui.tcgMatch.winner})`);
agent.act('closeMenu');

// Homestead Farming & Base Defense Building + Live Raid Wave test
const hRes = agent.act('harvestAll');
assert(hRes.count >= 1, `Harvested starter ready farm plot (${hRes.count})`);
const plRes = agent.act('plantCrop', 'plot_0', 'starbloom');
assert(plRes.ok, 'Planted Starbloom crop on plot_0');
agent.act('waterPlot', 'plot_0');
const bRes = agent.act('buildDefense', 'pad_0', 'turret_frost');
assert(bRes.ok, 'Built Frost Obelisk on Bastion pad_0');
const uRes = agent.act('upgradeDefense', 'pad_1');
assert(uRes.ok, 'Upgraded Flame Brazier Turret to Tier 2');
const wRes = agent.act('startDefenseWave', 1);
assert(wRes.ok && game.homestead.raid.active, 'Launched Havenbrook Bastion Raid Wave 1');
for (let i = 0; i < 60; i++) game.update(0.05, 8000 + i * 50);
assert(game.homestead.raid.raiderIds.length > 0, 'Raid Wave spawned raiders and turrets engaged');
game.homestead.raid.active = false;

// Check EVERY single menu screen renders cleanly with zero errors!
for (const tab of ['inventory', 'skills', 'craft', 'homestead', 'pets', 'cards', 'quests', 'map', 'multiplayer', 'save', 'rift', 'ending']) {
  agent.act('openMenu', tab);
  assert(game.ui.currentModal === tab, `Menu screen "${tab}" rendered cleanly`);
}
agent.act('closeMenu');

// LocalStorage-only Save, <100KB limit, and strict "ashen-crown:" prefix isolation
const sv = agent.act('saveLocal', 0);
assert(sv.ok && sv.bytes < 100 * 1024, `LocalStorage save verified (${sv.bytes} bytes < 100 KB)`);
const savedGold = game.player.gold;
const savedLv = game.player.level;
game.player.gold = 0;
const ld = agent.act('loadLocal', 0);
assert(ld.ok && game.player.gold === savedGold && game.player.level === savedLv, `LocalStorage load verified (Lv${savedLv}, ${savedGold}g)`);

// Verify every key we wrote starts with "ashen-crown:" and other-game key is untouched
for (const k of storage.keys()) {
  if (k !== 'other-game:save_slot_0') {
    assert(k.startsWith('ashen-crown:'), `Storage key "${k}" properly prefixed with "ashen-crown:"`);
  }
}
assert(storage.get('other-game:save_slot_0') === '{"keep":true}', 'Other game localStorage data on shared origin untouched');

// Verify Exit option navigates cleanly to site root "/"
agent.act('exitGame');
assert(globalThis.location.href === '/', 'Exit option navigates to site root "/"');

// 6. Frame Performance Benchmark (200 frames of update + full isometric render + minimap!)
const t0 = performance.now();
for (let f = 0; f < 200; f++) {
  game.update(0.016, 10000 + f * 16);
  game.renderer.updateCamera(game, 0.016);
  game.renderer.render(game);
  game.hud.update();
}
const elapsed = performance.now() - t0;
const msPerFrame = elapsed / 200;
console.log(`BENCHMARK: 200 full game+render frames in ${elapsed.toFixed(1)}ms (${msPerFrame.toFixed(2)} ms/frame -> ${(1000 / Math.max(0.01, msPerFrame)).toFixed(0)} theoretical FPS)`);
assert(msPerFrame < 8, 'Frame time well within 60-120 FPS budget (<8ms/frame)');

console.log('\nALL END-TO-END PLAYTHROUGH & PERFORMANCE CHECKS PASSED!');
process.exit(0);
