// Core game orchestration: world setup, update loop, rewards, progression, interaction.
import { G } from './state.js';
import { gfx, camera } from './gfx.js';
import { generateOverworld, POI, LORE, VILLAGE_NPCS, BIOMES, B } from './overworld.js';
import { Player } from './player.js';
import { addObj, dropPickup, drawWaystone, drawPortal, drawChest, drawLore, drawNode, drawNpc, drawLanternCore } from './objects.js';
import { rebuildGrid, addEntity, query } from './entity.js';
import { hooks, hit } from './combat.js';
import { updateFx, wordText, burst, embers, ring, flashCircle, particle } from './fx.js';
import { tickTimers, timers, CALLINGS } from './skills.js';
import { makeItem, RARITY } from './items.js';
import { sfx, playMusic } from './audio.js';
import { saveProfile } from './save.js';
import { renderWorld, prebake } from './render.js';
import { initSpawns, updateSpawns } from './spawns.js';
import { story } from './story.js';
import { ui } from './ui.js';
import { pets } from './pets.js';
import { farm } from './farm.js';
import { siege } from './siege.js';
import { rifts } from './rift.js';
import { CARDS, cardDropFor } from './cards.js';
import { makeController, input } from './input.js';
import { R, TAU, clamp, rng, hash2, dist } from './util.js';
import { T } from './terrain.js';

export const xpToNext = (l) => Math.round(40 * Math.pow(l, 1.6));
export const MAX_LEVEL = 40;
export const TALENT_CAP = 12;

export const game = {
  started: false, saveT: 0, respawnT: 0,
  start(profile, opts = {}) {
    G.save = profile;
    G.entities = []; G.groundFx = []; G.airFx = []; G.textFx = []; G.players = []; timers.length = 0;
    if (!G.overworld) G.overworld = generateOverworld();
    G.level = G.overworld;
    G.dayTime = profile.world.dayTime ?? 0.32;
    this.applyDifficulty();
    this.populateOverworld();
    const p1 = new Player(profile.hero, 0, makeController(['kb', 'touch', 'pad*']));
    G.players.push(p1);
    addEntity(p1);
    let pos = profile.world.pos;
    if (!pos || !G.level.walkable(Math.floor(pos[0]), Math.floor(pos[1]))) pos = [106.5, 109.8];
    G.inputLockT = 0.6;
    p1.x = pos[0]; p1.y = pos[1];
    camera.x = p1.x; camera.y = p1.y;
    prebake(G.level, p1.x, p1.y, 2);
    if (profile.hero2) this.addCouchPlayer(profile.hero2, profile.hero2Dev || 'pad1', true);
    pets.spawnActive();
    farm.init();
    siege.init();
    story.init();
    this.started = true;
    G.mode = 'play';
    this.updateLantern();
    this.lastBiome = -1;
  },
  applyDifficulty() {
    const d = (G.settings && G.settings.difficulty) || 'normal';
    const tier = G.save.endgame.ng || 0;
    G.diffHp = { story: 0.7, normal: 1, hard: 1.35 }[d] * (1 + tier * 0.6);
    G.diffDmg = { story: 0.6, normal: 1, hard: 1.3 }[d] * (1 + tier * 0.4);
    G.diffTele = { story: 1.3, normal: 1, hard: 0.85 }[d];
    G.maxAttackers = { story: 2, normal: 3, hard: 4 }[d];
  },
  addCouchPlayer(hero, dev, silent) {
    const p1 = G.players[0];
    const p = new Player(hero, G.players.length, makeController([dev]), { alt: true });
    if (dev.startsWith('pad')) p1.ctrl.devices = p1.ctrl.devices.map((d) => d === 'pad*' ? 'pad*' : d), p1.ctrl.excludePads = [+dev.slice(3)];
    else p1.ctrl.devices = p1.ctrl.devices.filter((d) => d !== 'kb');
    p.x = p1.x + 0.8; p.y = p1.y + 0.4;
    G.players.push(p); addEntity(p);
    G.partyScale = 1 + 0.6 * (G.players.length - 1);
    G.save.hero2 = hero; G.save.hero2Dev = dev;
    if (!silent) { ui.toast(`${hero.name} joined the adventure!`); sfx('quest'); }
    return p;
  },
  removeCouchPlayer() {
    const p = G.players.find((q) => q.slot === 1 && q.local);
    if (!p) return;
    p.remove = true; G.players = G.players.filter((q) => q !== p);
    G.players[0].ctrl.devices = ['kb', 'touch', 'pad*']; G.players[0].ctrl.excludePads = [];
    G.save.hero2 = null; G.partyScale = 1;
    ui.toast('Player 2 left.');
  },

  populateOverworld() {
    const S = G.save, W = S.world;
    // Great Lantern core (visual) + interaction
    addObj('lantern', 100.0, 100.0, { draw: drawLanternCore, range: 2.4, label: 'The Great Lantern', depthBias: 2, onUse: () => story.lanternUse() });
    // Waystones
    for (const k in POI.waystones) {
      const [x, y] = POI.waystones[k];
      addObj('waystone', x + 0.5, y + 0.5, { wsId: k, active: !!W.ws[k], draw: drawWaystone, light: W.ws[k] ? 36 : 0, lightCol: '#ffd36b', label: 'Waystone', onUse: (p, o) => this.useWaystone(p, o) });
    }
    // Rift portals
    const riftNames = { forest: 'Thornheart Hollow', fen: 'The Drowned Sanctum', peaks: 'Cinder Maw', final: 'The Hollow Spire' };
    const riftCols = { forest: '#7aaa52', fen: '#4ab0d0', peaks: '#ff6a2a', final: '#9b7bd0' };
    for (const k in POI.rifts) {
      const [x, y] = POI.rifts[k];
      addObj('rift', x + 0.5, y + 0.5, { riftId: k, col: riftCols[k], draw: drawPortal, light: 50, lightCol: riftCols[k], label: 'Enter ' + riftNames[k], riftName: riftNames[k], done: !!W.bosses[k], depthBias: 0.5,
        onUse: (p, o) => rifts.enterStory(k) });
    }
    // Endgame obelisk in the village
    addObj('obelisk', POI.obelisk[0] + 0.5, POI.obelisk[1] + 0.5, { col: '#c8a0ff', draw: drawPortal, light: 40, lightCol: '#c8a0ff', label: 'Deep Rift', sealed: !W.flags.endgame,
      canInteract: () => true, onUse: () => rifts.openDeepMenu() });
    // Veil to the Gloamheart
    const [vx, vy] = POI.veil;
    G.veil = addObj('veil', vx + 0.5, vy + 0.5, { range: 2.5, label: 'The Gloam Veil', draw: drawVeil, light: 50, lightCol: '#9b7bd0', onUse: () => story.veilUse() });
    this.updateVeil();
    // Lore stones
    LORE.forEach((l, i) => addObj('lore', l.at[0] + 0.5, l.at[1] + 0.5, { loreId: i, read: !!W.lore[i], draw: drawLore, label: 'Read: ' + l.title, onUse: (p, o) => this.readLore(o) }));
    // Chests (deterministic)
    this.placeChests();
    // Resource nodes
    this.placeNodes();
    // Village NPCs
    for (const n of VILLAGE_NPCS) {
      const o = addObj('npc', n.at[0], n.at[1], { npcId: n.id, kind: n.kind, name: n.name, draw: drawNpc, label: 'Talk to ' + n.name.split(' ')[0], range: 1.8, hittable: false, mirror: n.at[0] > 100,
        onUse: (p) => story.talk(n.id, p) });
      o.r = 0.3;
    }
    // Home bed / stash
    addObj('bed', POI.home[0] - 0.8, POI.home[1] + 1.6, { label: 'Rest at Home', draw: drawDoor, range: 1.4, onUse: (p) => this.rest(p) });
    addObj('stash', POI.home[0] + 1.2, POI.home[1] + 1.6, { label: 'Open Stash', draw: drawStash, range: 1.4, onUse: (p) => ui.open('stash', { p }) });
    addObj('board', POI.board[0] + 0.5, POI.board[1] + 0.5, { label: 'Bounty Board', draw: () => {}, range: 1.4, onUse: (p) => ui.open('bounties', { p }) });
    addObj('bell', 102.5, 111.5, { label: 'Ring the Siege Bell', draw: drawBell, range: 1.6, onUse: (p) => siege.bellMenu(p) });
    initSpawns();
  },
  updateVeil() {
    const open = G.save.world.hearts.length >= 3;
    const [vx, vy] = POI.veil;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) G.level.setDyn(vx + dx, vy + dy, !open && Math.abs(dx) + Math.abs(dy) <= 2 && (dx + dy === 0 || Math.abs(dx - dy) <= 1));
    if (G.veil) G.veil.open = open;
  },
  placeChests() {
    const L = G.overworld, W = G.save.world;
    const r = rng(4242);
    const per = { [B.MEADOW]: 4, [B.FOREST]: 6, [B.FEN]: 6, [B.PEAKS]: 6, [B.GLOAM]: 5, [B.FROST]: 3 };
    let id = 0;
    for (const bio in per) {
      let n = 0, tries = 0;
      while (n < per[bio] && tries++ < 4000) {
        const x = r.int(10, 190), y = r.int(10, 190);
        if (L.biome[y * L.w + x] != bio || !L.walkable(x, y) || dist(x, y, 100, 100) < 18 || !L.reach[y * L.w + x]) continue;
        if (L.g(x, y) === T.DIRT || L.g(x, y) === T.WOOD) continue;
        const cid = 'c' + id++;
        const tier = r() < 0.2 ? 2 : r() < 0.5 ? 1 : 0;
        addObj('chest', x + 0.5, y + 0.5, { chestId: cid, tier, used: !!W.opened[cid], draw: drawChest, label: 'Open Chest', biome: +bio, onUse: (p, o) => this.openChest(p, o) });
        n++;
      }
    }
  },
  placeNodes() {
    const L = G.overworld;
    const r = rng(777);
    const RES = { [B.MEADOW]: ['wood', 'stone', 'herb'], [B.FOREST]: ['wood', 'wood', 'herb', 'stone'], [B.FEN]: ['herb', 'wood', 'ore'], [B.PEAKS]: ['ore', 'stone', 'ember'], [B.GLOAM]: ['gloam', 'stone', 'gloam'], [B.FROST]: ['stone', 'ore', 'herb'] };
    for (let i = 0; i < 170; i++) {
      const x = r.int(8, 192), y = r.int(8, 192);
      if (!L.walkable(x, y) || dist(x, y, 100, 100) < 17 || !L.reach[y * L.w + x]) continue;
      const bio = L.biome[y * L.w + x];
      const res = r.pick(RES[bio]);
      const o = addObj('node', x + 0.5, y + 0.5, { res, hpN: 3, draw: drawNode, hittable: true, team: 3, r: 0.35, label: 'Gather ' + res, range: 1.3, maxHp: 999, hp: 999, armor: 0, untargetable: true, noNumbers: true,
        onUse: (p, o) => this.gather(p, o) });
      o.onHurt = (dmg, h) => { o.hp = 999; o.flashT = 0; if (h.src && h.src.isPlayer && G.time - (o.lastG || 0) > 0.3) { o.lastG = G.time; this.gather(h.src, o); } };
      o.canInteract = () => !o.depleted;
    }
  },
  gather(p, o) {
    if (o.depleted) return;
    o.shakeT = 0.15;
    sfx(o.res === 'wood' ? 'chop' : o.res === 'herb' ? 'plant' : 'mine', o);
    burst(o.x, o.y, 6, 5, o.res === 'wood' ? ['#8a5e36', '#c8a070'] : o.res === 'herb' ? ['#4f8b36', '#e04060'] : ['#8e8b96', '#55525c'], 3, 0.4);
    o.hpN--;
    if (o.hpN <= 0) {
      o.depleted = true; o.respawnAt = G.time + 240; o.used = true;
      const n = 2 + Math.floor(R() * 3) + (G.save.build.watch > 1 ? 1 : 0);
      for (let i = 0; i < n; i++) dropPickup(o.x, o.y, { mat: o.res, n: 1 });
      if (o.res === 'herb' && R() < 0.5) dropPickup(o.x, o.y, { seed: R() < 0.5 ? 'sunwheat' : R() < 0.5 ? 'heartberry' : R() < 0.5 ? 'emberroot' : 'frostmint', n: 1 });
      story.event('gather', o.res);
    }
  },
  openChest(p, o) {
    if (o.used) return;
    o.used = true; G.save.world.opened[o.chestId] = 1; G.save.stats.chests++;
    sfx('chest');
    const lvl = this.zoneLevel(o.x, o.y);
    const gold = Math.round((10 + lvl * 6) * (1 + o.tier) * (0.8 + R() * 0.4));
    for (let i = 0; i < 4 + o.tier * 3; i++) dropPickup(o.x, o.y, { gold: Math.ceil(gold / (4 + o.tier * 3)) });
    const items = 1 + o.tier;
    for (let i = 0; i < items; i++) dropPickup(o.x, o.y, { item: makeItem(lvl + o.tier, this.lootCalling(), { luck: o.tier * 0.5, rarity: o.tier === 2 && i === 0 ? (R() < 0.25 ? 3 : 2) : undefined }) });
    if (G.save.world.flags.cards && R() < 0.5 + o.tier * 0.2) dropPickup(o.x, o.y, { card: this.randomCard(o.biome) });
    if (R() < 0.4) dropPickup(o.x, o.y, { mat: ['wood', 'stone', 'ore', 'herb'][Math.floor(R() * 4)], n: 1 });
    burst(o.x, o.y, 10, 14, ['#ffe08a', '#c8a040', '#ffffff'], 4, 0.6);
    story.event('chest');
  },
  readLore(o) {
    const l = LORE[o.loreId];
    if (!o.read) { o.read = true; G.save.world.lore[o.loreId] = 1; this.giveXp(G.players[0].hero, Math.round(xpToNext(G.players[0].hero.level) * 0.08)); }
    ui.dialog([{ who: l.title, text: l.text }]);
    story.event('lore', o.loreId);
  },
  useWaystone(p, o) {
    const W = G.save.world;
    if (!o.active) {
      o.active = true; o.light = 36; W.ws[o.wsId] = 1;
      sfx('portal'); ring(o.x, o.y, 3, '#ffe08a', 0.6); flashCircle(o.x, o.y, 3, '#ffe08a');
      ui.toast('Waystone attuned. Fast travel unlocked.');
      story.event('waystone', o.wsId);
    }
    W.lastWs = o.wsId;
    this.refresh(true);
    this.save();
    ui.open('travel', { from: o.wsId });
  },
  refresh(quiet) {
    for (const p of G.players) { if (p.dead) continue; p.hp = p.maxHp; p.hero.flask.charges = p.hero.flask.max; p.focus = p.focusMax; }
    if (!quiet) ui.toast('Restored.');
  },
  rest(p) {
    const W = G.save.world;
    W.lastWs = 'village';
    ui.confirm('Rest until morning? (Saves your game and restores you.)', () => {
      ui.fade(() => {
        G.dayTime = 0.28; this.refresh(true);
        for (const pl of G.players) pl.hero.flask.charges = pl.hero.flask.max;
        farm.onRest(); pets.onRest(); initSpawns(true);
        G.save.buffMeal = G.save.buffMeal && G.save.buffMeal.persist ? G.save.buffMeal : G.save.buffMeal;
        this.save();
        ui.toast('You feel rested. Progress saved.');
      });
    });
  },

  zoneLevel(x, y) {
    const L = G.overworld;
    const bio = L.biome[Math.floor(y) * L.w + Math.floor(x)] || 0;
    const [lo, hi] = BIOMES[bio].lvl;
    const pl = Math.max(...G.players.map((p) => p.hero.level));
    const ng = (G.save.endgame.ng || 0) * 10;
    return clamp(pl - 1, lo, hi) + ng + (G.save.world.flags.endgame ? Math.max(0, pl - hi) : 0);
  },
  lootCalling() {
    const ps = G.players.filter((p) => p.local);
    const p = ps[Math.floor(R() * ps.length)] || G.players[0];
    return R() < 0.85 ? p.hero.calling : ['vanguard', 'ranger', 'arcanist'][Math.floor(R() * 3)];
  },
  randomCard(bio) {
    const pool = CARDS.filter((c) => !c.boss && (c.biome === undefined || c.biome === bio || R() < 0.3));
    return pool[Math.floor(R() * pool.length)].id;
  },

  // ---------- hooks ----------
  onKill(t, src, h) {
    if (t.type === 'mob' || t.boss) {
      const killer = src && (src.isPlayer ? src : src.owner) || null;
      G.save.stats.kills++;
      if (G.net && G.net.host && G.net.mode === 'coop' && t.rewards !== false) G.net.send('kill', { xp: t.xp || 0, lvl: t.lvl || 1, rank: t.rank || 0, boss: !!t.boss, x: +t.x.toFixed(1), y: +t.y.toFixed(1), id: t.mobId || t.bossId });
      if (t.elite) G.save.stats.elites++;
      story.event('kill', t.mobId || t.bossId, t);
      if (G.rift) rifts.onKill(t);
      if (G.siege) siege.onKill(t);
      if (t.rewards === false) return;
      // xp to all local players nearby
      for (const p of G.players) {
        if (!p.local || p.dead) continue;
        if (Math.hypot(p.x - t.x, p.y - t.y) > 25) continue;
        this.giveXp(p.hero, t.xp || 0, p);
        // flask charge
        const f = p.hero.flask;
        f.charges = Math.min(f.max, f.charges + (t.boss ? 3 : t.elite ? 1 : 0.2));
      }
      pets.onOwnerKill(t);
      this.dropLoot(t);
    }
  },
  dropLoot(t) {
    const lvl = t.lvl || 1;
    const gf = Math.max(...G.players.map((p) => p.stats.gold || 1));
    const rank = t.boss ? 3 : t.rank || 0;
    const gold = Math.round((2 + lvl * 1.4) * (1 + rank * 1.5) * gf * (0.6 + R() * 0.8) * (G.rift ? 1.3 : 1));
    if (R() < 0.55 || rank) dropPickup(t.x, t.y, { gold });
    let itemChance = [0.1, 0.55, 1, 1][rank] * (G.rift ? 1.4 : 1);
    let n = rank === 2 ? 2 : rank === 3 ? 4 : 1;
    for (let i = 0; i < n; i++) if (R() < itemChance) dropPickup(t.x, t.y, { item: makeItem(lvl, this.lootCalling(), { luck: rank * 0.4, rarity: rank === 2 && i === 0 ? 2 : undefined }) });
    const card = cardDropFor(t.mobId);
    if (card && G.save.world.flags.cards && R() < [0.07, 0.25, 0.45, 0][rank]) dropPickup(t.x, t.y, { card });
    if (t.def && t.def.tame && R() < 0.2) dropPickup(t.x, t.y, { seed: 'sunwheat', n: 1 });
    const bio = G.level.kind === 'overworld' ? G.overworld.biome[Math.floor(t.y) * 200 + Math.floor(t.x)] : -1;
    const mat = { [B.MEADOW]: 'herb', [B.FOREST]: 'wood', [B.FEN]: 'herb', [B.PEAKS]: 'ember', [B.GLOAM]: 'gloam', [B.FROST]: 'ore' }[bio];
    if (mat && R() < 0.12 + rank * 0.2) dropPickup(t.x, t.y, { mat, n: 1 });
  },
  collect(p, pk) {
    const w = pk.what, S = G.save;
    if (w.gold) { S.gold += w.gold; sfx('gold'); wordText(pk.x, pk.y, '+' + w.gold + 'g', '#ffd84a', false, 0.7); }
    else if (w.mat) { S.mats[w.mat] = (S.mats[w.mat] || 0) + (w.n || 1); sfx('pickup'); wordText(pk.x, pk.y, '+' + (w.n || 1) + ' ' + w.mat, '#d8d0c0', false, 0.7); story.event('mat', w.mat); }
    else if (w.seed) { S.farm.seeds[w.seed] = (S.farm.seeds[w.seed] || 0) + (w.n || 1); sfx('pickup'); wordText(pk.x, pk.y, '+' + w.seed + ' seed', '#9ad84a', false, 0.8); }
    else if (w.treat) { S.petTreats += w.n || 1; sfx('pickup'); wordText(pk.x, pk.y, '+treat', '#e0a060'); }
    else if (w.card) { S.cards.owned[w.card] = (S.cards.owned[w.card] || 0) + 1; sfx('card'); const c = CARDS.find((c) => c.id === w.card); wordText(pk.x, pk.y, 'Card: ' + (c ? c.name : w.card), '#c8a0ff', false, 1.2); ui.toast('New card: ' + (c ? c.name : w.card)); story.event('card'); }
    else if (w.heart) { story.gotHeart(w.heart); }
    else if (w.item) {
      if (p.hero.bag.length >= 30) { if (!pk.warned) { pk.warned = true; wordText(p.x, p.y, 'Bag full!', '#ff5a5a'); } return false; }
      p.hero.bag.push(w.item);
      sfx(w.item.r === 3 ? 'legendary' : 'pickup');
      if (w.item.r >= 2) ui.toast(`<span style="color:${RARITY[w.item.r].col}">${w.item.n}</span>`);
      ui.itemPicked(p, w.item);
    }
    return true;
  },
  giveXp(hero, n, p) {
    if (hero.level >= MAX_LEVEL) return;
    const meal = G.save.buffMeal;
    hero.xp += Math.round(n * (meal && meal.xp ? 1 + meal.xp : 1));
    while (hero.xp >= xpToNext(hero.level) && hero.level < MAX_LEVEL) {
      hero.xp -= xpToNext(hero.level);
      hero.level++;
      if (hero.level - 1 <= TALENT_CAP) hero.pts = (hero.pts || 0) + 1; else hero.glory = (hero.glory || 0) + 1;
      const pl = p || G.players.find((q) => q.hero === hero);
      if (pl) {
        pl.computeStats(); pl.hp = pl.maxHp; pl.focus = pl.focusMax;
        ring(pl.x, pl.y, 2.5, '#ffe08a', 0.8); flashCircle(pl.x, pl.y, 2, '#ffe08a', 0.4);
        for (let i = 0; i < 30; i++) particle(pl.x + (R() - 0.5), pl.y + (R() - 0.5), R() * 20, 0, 0, 20 + R() * 20, i % 2 ? '#ffe08a' : '#ffffff', 1, { float: true, fade: true });
        wordText(pl.x, pl.y, 'LEVEL UP', '#ffe08a', true, 1.6);
      }
      sfx('levelup');
      ui.levelUp(hero);
    }
  },

  // ---------- update ----------
  update(dt) {
    if (!this.started) return;
    G.time += dt;
    if (G.inputLockT > 0) G.inputLockT -= dt;
    G.save.stats.time += dt;
    if (G.save.buffMeal && G.save.stats.time > G.save.buffMeal.until) { G.save.buffMeal = null; for (const p of G.players) p.computeStats(); ui.toast('Your meal\u2019s effect has worn off.'); }
    if (G.level.kind === 'overworld' && !G.siege) G.dayTime = (G.dayTime + dt / 600) % 1; // 10 minute day
    G.save.world.dayTime = G.dayTime;
    tickTimers();
    rebuildGrid();
    for (const e of G.entities) e.update(dt);
    // cleanup
    let j = 0;
    for (const e of G.entities) if (!e.remove) G.entities[j++] = e;
    G.entities.length = j;
    updateFx(dt);
    if (G.flash > 0) G.flash -= dt * 2;
    // nodes respawn
    if (G.level.kind === 'overworld') {
      for (const e of G.entities) if (e.objKind === 'node' && e.depleted && G.time > e.respawnAt) { e.depleted = false; e.used = false; e.hpN = 3; }
      if (!G.netGuest) updateSpawns(dt);
    }
    this.pflowT = (this.pflowT || 0) - dt;
    if (this.pflowT <= 0) {
      this.pflowT = 0.4;
      const srcs = G.players.filter((p) => !p.dead).map((p) => [p.x, p.y]);
      if (srcs.length) G.level.buildPlayerFlow(srcs, G.level.kind === 'overworld' ? 22 : 40);
    }
    pets.update(dt);
    farm.update(dt);
    siege.update(dt);
    rifts.update(dt);
    story.update(dt);
    this.updateInteract();
    this.updateCamera(dt);
    this.updateArea();
    this.updateDeath(dt);
    // auto-save every 45s in the overworld
    this.saveT += dt;
    if (this.saveT > 45 && G.level.kind === 'overworld' && !G.siege) { this.saveT = 0; this.save(); }
  },
  updateCamera(dt) {
    const ps = G.players.filter((p) => p.local);
    if (!ps.length) return;
    let x = 0, y = 0, n = 0;
    for (const p of ps) { if (p.dead && ps.length > 1) continue; x += p.x; y += p.y; n++; }
    if (!n) { x = ps[0].x; y = ps[0].y; n = 1; }
    x /= n; y /= n;
    // look-ahead toward aim for single player
    if (ps.length === 1 && !ps[0].dead) { x += ps[0].aimx * 0.6; y += ps[0].aimy * 0.6; }
    if (G.bossCam) { x = x * 0.7 + G.bossCam.x * 0.3; y = y * 0.7 + G.bossCam.y * 0.3; }
    if (G.buildMode && G.buildCursor) { x = G.buildCursor.x + 0.5; y = G.buildCursor.y + 0.5; }
    const k = 1 - Math.exp(-dt * 7);
    camera.x += (x - camera.x) * k; camera.y += (y - camera.y) * k;
    G.leash = ps.length > 1 ? { w: gfx.W, h: gfx.H } : null;
    camera.update(dt * (G.settings ? G.settings.shake : 1));
  },
  updateArea() {
    const p = G.players[0];
    if (!p) return;
    if (G.level.kind !== 'overworld') return;
    const bio = G.overworld.biome[Math.floor(p.y) * 200 + Math.floor(p.x)];
    const inVillage = dist(p.x, p.y, 100, 100) < 16;
    const key = inVillage ? 'village' : bio;
    G.biome = bio;
    if (key !== this.lastBiome) {
      this.lastBiome = key;
      const name = inVillage ? 'Hearthmere' : BIOMES[bio].name;
      G.areaName = name;
      ui.areaBanner(name, inVillage ? 'The last lantern-lit village' : `Level ${BIOMES[bio].lvl[0]}–${BIOMES[bio].lvl[1]}`);
      if (!G.siege && !G.bossFight) playMusic(inVillage ? 'village' : BIOMES[bio].music);
      story.event('area', inVillage ? 'village' : BIOMES[bio].id);
    }
  },
  updateInteract() {
    G.interactTarget = null;
    for (const p of G.players) {
      if (!p.local || p.dead || p.puppet) continue;
      let best = null, bd = 1e9;
      for (const e of G.entities) {
        if (e.type !== 'obj' || !e.onUse) continue;
        if (e.canInteract && !e.canInteract(p)) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < (e.range || 1.5) && d < bd) { bd = d; best = e; }
      }
      const tame = pets.tameCandidate(p);
      if (tame && (!best || Math.hypot(tame.x - p.x, tame.y - p.y) < bd)) best = { tame, label: 'Befriend ' + tame.name + ' (treat)', p };
      if (best) {
        if (!G.interactTarget) G.interactTarget = { o: best, p };
        const it = p.intent;
        const enemiesNear = !!p.autoTarget && Math.hypot(p.autoTarget.x - p.x, p.autoTarget.y - p.y) < 3;
        if (it && (it.interact || (it.interactA && !enemiesNear))) {
          if (best.tame) pets.tryTame(p, best.tame);
          else if (best.objKind === 'node') { this.gather(p, best); p.state = 'lock'; p.stateT = 0; p.lockT = 0.3; p.pose = 'atk'; p.poseFrame = 1; }
          else best.interact(p);
          if (it.interactA) { it.attack = false; p.state = p.state === 'attack' ? 'free' : p.state; }
        }
      }
    }
  },
  updateDeath(dt) {
    const locals = G.players.filter((p) => p.local);
    if (!locals.length) return;
    // co-op revive: stand next to a downed ally
    for (const p of locals) {
      if (!p.dead) continue;
      const helper = locals.find((q) => q !== p && !q.dead && Math.hypot(q.x - p.x, q.y - p.y) < 1.5);
      if (helper) { p.reviveT = (p.reviveT || 0) + dt; if (p.reviveT > 2) { p.dead = false; p.hp = p.maxHp * 0.4; p.pose = 'idle'; p.toFree(); p.reviveT = 0; wordText(p.x, p.y, 'REVIVED', '#9ad84a', true); sfx('flask'); } }
      else p.reviveT = 0;
    }
    if (locals.every((p) => p.dead)) {
      this.respawnT += dt;
      if (this.respawnT > 0.05 && !this.deathShown) { this.deathShown = true; G.save.stats.deaths++; sfx('die'); ui.death(); }
    } else { this.respawnT = 0; this.deathShown = false; }
  },
  respawn() {
    this.deathShown = false; this.respawnT = 0;
    const W = G.save.world;
    if (G.rift) { rifts.fail(); return; }
    if (G.siege) siege.fail();
    // drop ember echo of lost gold
    const p0 = G.players[0];
    const lost = Math.floor(G.save.gold * 0.25);
    if (lost > 0 && G.level.kind === 'overworld') {
      G.save.gold -= lost;
      if (G.echo) G.echo.remove = true;
      W.echo = { x: p0.x, y: p0.y, gold: lost };
      this.spawnEcho();
    }
    const ws = POI.waystones[W.lastWs] || POI.waystones.village;
    for (const p of G.players) { if (!p.local) continue; p.dead = false; p.hp = p.maxHp; p.focus = p.focusMax; p.st = {}; p.hero.flask.charges = p.hero.flask.max; p.toFree(); p.pose = 'idle'; }
    this.teleport(ws[0] + 0.5, ws[1] + 1.8);
    initSpawns(true);
  },
  spawnEcho() {
    const e = G.save.world.echo;
    if (!e) return;
    G.echo = addObj('echo', e.x, e.y, { label: `Reclaim Ember Echo (${e.gold}g)`, light: 40, lightCol: '#ffb03a', range: 1.6,
      draw: (ctx, o) => { const [sx, sy] = camera.toScreen(o.x, o.y, 10 + Math.sin(G.time * 3) * 2); ctx.globalAlpha = 0.8; ctx.fillStyle = '#ffb03a'; ctx.fillRect(sx - 2, sy - 6, 5, 7); ctx.fillStyle = '#fff0a0'; ctx.fillRect(sx - 1, sy - 4, 3, 3); ctx.globalAlpha = 1; if (R() < 0.3) particle(o.x, o.y, 14, (R() - 0.5), (R() - 0.5), 6, '#ffb03a', 0.6, { float: true }); },
      onUse: (p, o) => { G.save.gold += e.gold; sfx('gold'); wordText(o.x, o.y, '+' + e.gold + 'g', '#ffd84a', true); G.save.world.echo = null; o.remove = true; G.echo = null; } });
  },
  teleport(x, y) {
    ui.fade(() => {
      for (const [i, p] of G.players.entries()) { if (!p.local) continue; p.x = x + i * 0.6; p.y = y + i * 0.3; p.kbx = p.kby = 0; }
      for (const pt of G.entities) if (pt.isPet) { pt.x = x + 0.5; pt.y = y + 0.8; }
      camera.x = x; camera.y = y;
      prebake(G.level, x, y, 2);
      this.lastBiome = -1;
    });
  },
  updateLantern() {
    const h = G.save.world.hearts.length;
    G.lanternPower = [0.25, 0.5, 0.75, 1][h] * (G.save.world.ending ? 1.15 : 1);
  },
  save() {
    if (!G.save || G.net && G.net.guest) return;
    const p = G.players[0];
    if (G.level.kind === 'overworld' && p && !p.dead) G.save.world.pos = [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10];
    pets.beforeSave();
    const n = saveProfile(G.save);
    ui.saveBlink();
    return n;
  },
  render(ctx) { if (this.started) renderWorld(ctx); },
};

hooks.kill = (t, src, h) => game.onKill(t, src, h);
hooks.playerHit = (p, dmg, h) => { camera.addShake(2.5); G.flash = Math.max(G.flash, 0.12); G.flashCol = '#a01020'; };
hooks.hitDealt = (src, t, dmg, h) => {
  if (src.isPlayer) {
    if (src.stats.loh && h.tag !== 'dot') src.heal(src.stats.loh);
    if (src.has('v_leech')) src.heal(dmg * 0.03);
    if (src.legend('thunderhead') && h.tag !== 'dot' && ++src.hitCount % 6 === 0 && !t.dead) {
      hit(t, src.hit(1.5, 'storm', { tag: 'skill', noReact: false }));
      import('./fx.js').then((f) => f.beam(t.x, t.y - 0.01, t.x, t.y, '#c8a0ff', 0.25, 80, 6));
    }
    if (h.elem && h.tag === 'reaction') G.save.stats.reactions++;
  }
  if (src.isPet && src.owner && src.owner.legend && src.owner.legend('beastbond')) src.owner.heal(src.owner.maxHp * 0.01);
};
G.collect = (p, pk) => game.collect(p, pk);

function drawVeil(ctx, o) {
  if (o.open) return;
  const [sx, sy] = camera.toScreen(o.x, o.y);
  for (let i = 0; i < 26; i++) {
    const a = i * 0.6 + G.time * 0.7;
    const x = sx + Math.sin(a * 1.3 + i) * 34, y = sy - 10 - ((i * 7 + G.time * 20) % 50);
    ctx.globalAlpha = 0.5; ctx.fillStyle = i % 3 ? '#3a2c48' : '#9b7bd0'; ctx.fillRect(Math.round(x), Math.round(y), 3, 3);
  }
  ctx.globalAlpha = 0.35; ctx.fillStyle = '#1a1024'; ctx.fillRect(sx - 36, sy - 60, 72, 64); ctx.globalAlpha = 1;
}
function drawDoor(ctx, o) {}
function drawStash(ctx, o) {
  const [sx, sy] = camera.toScreen(o.x, o.y);
  ctx.fillStyle = '#5e3f24'; ctx.fillRect(sx - 8, sy - 10, 16, 9); ctx.fillStyle = '#8a5e36'; ctx.fillRect(sx - 8, sy - 12, 16, 3); ctx.fillStyle = '#c8a040'; ctx.fillRect(sx - 1, sy - 9, 3, 3);
}
function drawBell(ctx, o) {
  const [sx, sy] = camera.toScreen(o.x, o.y);
  ctx.fillStyle = '#5e4027'; ctx.fillRect(sx - 8, sy - 26, 2, 26); ctx.fillRect(sx + 6, sy - 26, 2, 26); ctx.fillRect(sx - 9, sy - 28, 18, 3);
  const sw = G.siege ? Math.sin(G.time * 8) * 2 : 0;
  ctx.fillStyle = '#c8a040'; ctx.fillRect(sx - 4 + sw, sy - 24, 8, 7); ctx.fillRect(sx - 5 + sw, sy - 18, 10, 2); ctx.fillStyle = '#fff0a0'; ctx.fillRect(sx - 3 + sw, sy - 23, 2, 4);
}
