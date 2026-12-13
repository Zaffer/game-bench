// World content: interactables, village, points of interest, dungeons, story hooks.
import { G } from './state.js';
import { RNG, rand, randInt, chance, dist, pick, hash2 } from './util.js';
import { genDungeon, roomFreeSpot, WORLD_C, VILLAGE_BLD, THEMES, T, TERRAIN, OBJ } from './world.js';
import { SPAWNS, MON, ITEMS, LEGENDS, RARITY } from './data.js';
import { spr, text as drawText, addGlow, R } from './render.js';
import { tinted } from './pixel.js';
import { sfx, sfxAt, stinger } from './snd.js';
import { floater, burst, addFx, shake, part } from './combat.js';
import { rollItem, dropItem, dropGold, spawnDrop, addMat, makeItem, giveItem } from './items.js';
import { startQuest, questEvent, setFlag, isActive, isDone, stepOf, QUESTS } from './quests.js';
import { seedSpawns, spawnMonster } from './monsters.js';
import { LORE } from './story.js';

// ---- interactable rendering -----------------------------------------------------------------------------------
const animF = (n, speed = 7) => Math.floor(G.time * speed) % n;
const REND = {
  npc(ctx, sx, sy) {
    const p = G.player, set = G.S.human[this.spr];
    let dir = this.dir || 'fr';
    if (p && dist(p.x, p.y, this.x, this.y) < 6) { const dx = p.x - this.x, dy = p.y - this.y; dir = (dx + dy >= 0 ? 'f' : 'b') + (dx - dy >= 0 ? 'r' : 'l'); }
    const s = set[dir].idle[Math.floor(G.time * 2 + this.x) % 2];
    if (this.ghostly) { ctx.globalAlpha = 0.6 + 0.15 * Math.sin(G.time * 3); spr(s, sx, sy - 2); ctx.globalAlpha = 1; addGlow(this.x, this.y, 10, 1, '#86c9ea', 0.25); }
    else spr(s, sx, sy);
  },
  campfire(ctx, sx, sy) {
    const O = G.S.obj[this.hearth ? 'hearth' : 'campfire'];
    spr(this.lit ? O[animF(4)] : O.unlit, sx, sy + 2);
    if (this.lit) { addGlow(this.x, this.y, 8, this.hearth ? 2.2 : 1.5, '#f29a4a', 0.4); if (R.frame % 9 === 0) part(this.x + rand(-0.15, 0.15), this.y + rand(-0.15, 0.15), 12, rand(-0.3, 0.3), rand(-0.3, 0.3), rand(20, 36), 0.8, chance(0.5) ? '#f8c96a' : '#f29a4a', 1, -6); }
  },
  chest(ctx, sx, sy) { spr(G.S.obj[this.opened ? 'chestOpen' : this.rare ? 'chestRare' : 'chest'][0], sx, sy + 3); if (!this.opened && this.rare) addGlow(this.x, this.y, 6, 0.9, '#b783e6', 0.3); },
  entrance(ctx, sx, sy) { if (this.look === 'portal') { spr(G.S.obj.portal[animF(4)], sx, sy + 3); addGlow(this.x, this.y, 14, 1.4, '#8a52c4', 0.4); } else spr(G.S.obj.cave[0], sx, sy + 6); },
  exit(ctx, sx, sy) { spr(G.S.obj.portalGold[animF(4)], sx, sy + 3); addGlow(this.x, this.y, 14, 1.4, '#f29a4a', 0.35); },
  beacon(ctx, sx, sy) { const O = G.S.obj.beacon; spr(this.lit ? O.lit[animF(4)] : O.unlit, sx, sy + 3); if (this.lit) addGlow(this.x, this.y, 44, 3, '#f8c96a', 0.5); },
  tablet(ctx, sx, sy) { spr(G.S.obj.tablet[0], sx, sy + 3); if (!this.read) addGlow(this.x, this.y, 8, 0.8, '#f8c96a', 0.25 + 0.1 * Math.sin(G.time * 3)); },
  node(ctx, sx, sy) { const O = G.S.obj[this.sprK]; spr(O[this.depleted > G.time ? 1 : 0], sx, sy + 2); if (this.sprK === 'herb' && !(this.depleted > G.time)) addGlow(this.x, this.y, 5, 0.5, '#9be0c8', 0.25); },
  starore(ctx, sx, sy) { const s = G.S.obj.ore[this.depleted > G.time ? 1 : 0]; spr(this.depleted > G.time ? s : tinted(s, '#86c9ea'), sx, sy + 2); if (!(this.depleted > G.time)) { ctx.globalAlpha = 0.5; spr(s, sx, sy + 2); ctx.globalAlpha = 1; addGlow(this.x, this.y, 6, 1, '#86c9ea', 0.4); } },
  fishspot(ctx, sx, sy) { spr(G.S.obj.fishspot[animF(3, 3)], sx, sy); },
  brazier(ctx, sx, sy) { const O = G.S.obj.brazier; spr(this.lit ? O.lit[animF(3)] : O.unlit, sx, sy + 3); if (this.lit) addGlow(this.x, this.y, 16, 1.2, this.king ? '#f8c96a' : '#f29a4a', 0.4); },
  door(ctx, sx, sy) { const s = G.S.obj.doorGold[0]; ctx.drawImage(s.c, sx - 16, sy - 8 - s.ay); },
  sprite(ctx, sx, sy) { const O = G.S.obj[this.sprK]; const s = O[this.anim ? animF(O.length, this.anim) : 0]; spr(s, sx, sy + (this.oy ?? 3)); if (this.glow) addGlow(this.x, this.y, 12, 1.2, this.glow, 0.35); },
  cinder(ctx, sx, sy) { spr(G.S.obj.gloamfire[animF(4)], sx, sy + 2); addGlow(this.x, this.y, 8, 1, '#8a52c4', 0.4); },
  lantern(ctx, sx, sy) { const O = G.S.obj.beacon; spr(this.lit ? O.lit[animF(4)] : O.unlit, sx, sy + 3); addGlow(this.x, this.y, 44, this.lit ? 4 : 1.5, this.lit ? '#f8c96a' : '#8a52c4', 0.45); },
};
const OVER = {
  npc(ctx, sx, sy) {
    const p = G.player; if (!p) return;
    const mk = this.marker ? this.marker() : null;
    const near = dist(p.x, p.y, this.x, this.y) < 7;
    if (near) drawText(this.name, sx, sy - 30, '#fdeeb0');
    if (mk) drawText(mk, sx, sy - (near ? 37 : 30) + Math.round(Math.sin(G.time * 4) * 1.5), mk === '?' ? '#6cc56a' : '#f8c96a', 2);
  },
  label(ctx, sx, sy) { const p = G.player; if (p && this.label && dist(p.x, p.y, this.x, this.y) < 6) drawText(typeof this.label === 'function' ? this.label() : this.label, sx, sy - (this.lh || 34), this.lcol || '#fdeeb0'); },
};
export function mkInter(map, o) {
  const it = { reach: 1.9, ...o };
  it.render = REND[o.rend || o.kind] || REND.sprite;
  if (o.kind === 'npc') { it.overhead = OVER.npc; it.solid = 1; it.reach = 1.9; }
  else if (o.label) it.overhead = OVER.label;
  map.addInter(it);
  if (it.solid) map.blockInter(it, true);
  return it;
}
export function removeInter(map, it) { it.gone = true; it.hidden = true; if (it.solid) { it.solid = 0; map.refreshSolid(Math.floor(it.x), Math.floor(it.y)); } map.inter = map.inter.filter((x) => x !== it); }
const free = (map, x, y, r = 4) => map.nearestFree(x, y, r);

// ---- shared behaviours ---------------------------------------------------------------------------------------------
function useCampfire(it) {
  if (!it.lit) {
    it.lit = true; it.light = it.hearth ? 6 : 4.5;
    G.flags['camp_' + it.id] = true;
    sfx('campfire'); stinger('discover');
    burst(it.x, it.y, 8, ['#f8c96a', '#f29a4a', '#ffffff'], 24, 4, { up: 50 });
    addFx({ kind: 'ring', x: it.x, y: it.y, r0: 0.3, r: 4, col: '#f8c96a', life: 0.6, lw: 2 });
    if (it.id === 'stead' && G.steadClaim) G.steadClaim(it); else G.banner && G.banner('WAYSTONE KINDLED', it.name, 'camp');
    G.setRespawn && G.setRespawn(it);
    questEvent('use', { id: it.id });
    G.player.gainXp(Math.round(10 + G.player.level * 4));
    return;
  }
  G.openRest && G.openRest(it);
}
function useChest(it) {
  if (it.opened) return;
  it.opened = true; G.flags['chest_' + it.id] = true;
  sfx('chest');
  const lvl = it.level || G.player.level;
  burst(it.x, it.y, 8, ['#f8c96a', '#ffffff'], 16, 4, { up: 60 });
  dropGold(it.x, it.y, Math.round((20 + lvl * 9) * (it.rare ? 2.5 : 1) * rand(0.8, 1.3)));
  const n = it.rare ? 2 : 1;
  for (let i = 0; i < n; i++) dropItem(it.x, it.y, rollItem(lvl + 1, { mf: G.player.stats.mf, bonus: it.rare ? 0.8 : 0.3, minRarity: it.rare ? 2 : 1 }));
  if (chance(0.6)) spawnDrop(it.x, it.y, { kind: 'mat', id: pick(['essence', 'ore', 'herb', 'charm']), amount: 1 });
  if (it.rare && G.cardsForFamily) spawnDrop(it.x, it.y, { kind: 'mat', id: 'packCard', amount: 1 });
  if (it.onOpen) it.onOpen();
  questEvent('chest', { id: it.id });
}
function useNode(it) {
  if (it.depleted > G.time) { floater(it.x, it.y, 'DEPLETED', '#9a8fa8'); return; }
  it.depleted = G.time + 260;
  const n = it.mat === 'stariron' ? 1 : randInt(1, 2);
  addMat(it.mat, n);
  sfx(it.mat === 'herb' ? 'herb' : 'ore');
  burst(it.x, it.y, 6, it.mat === 'herb' ? ['#9be0c8', '#63a04a'] : ['#a9a6b3', '#f29a4a'], 8, 3);
  G.player.gainXp(Math.round(3 + G.player.level));
}
function useTablet(it) {
  const first = !it.read;
  it.read = true; G.flags['tablet_' + it.n] = true;
  const p = G.player;
  if (first) { p.tablets = (p.tablets || 0) + 1; p.attrPts += 1; sfx('secret'); stinger('discover'); }
  G.talk({ who: 'Wickbearer\'s Tablet ' + (it.n + 1) + ' of 8', lines: [LORE[it.n], first ? '(You feel a little more yourself. +1 attribute point.)' : '(You have read this before.)'], onDone: () => { if (first) questEvent('tablet'); } });
}
export function openDoors(map, quiet) {
  for (const d of map.inter.filter((x) => x.kind === 'door')) { burst(d.x, d.y, 10, ['#8a52c4', '#f8c96a'], 10, 3); removeInter(map, d); }
  map.sealOpen = true;
  if (!quiet) { sfx('door'); shake(4); G.banner && G.banner('THE SEAL BREAKS', 'The way to the heart lies open', 'camp'); }
}

// ---- the overworld ----------------------------------------------------------------------------------------------------
export function populateWorld(map) {
  const S = G.S, C = WORLD_C, P = map.pois;
  const rng = new RNG(map.seed + 99);
  const at = (dx, dy) => [C + dx + 0.5, C + dy + 0.5];
  // buildings
  for (const [k, dx, dy, w, d] of VILLAGE_BLD) map.props.push({ spr: S.bld[k], x: C + dx, y: C + dy, w, d });
  // decor objects
  const deco = [['lamp', 5, -2], ['lamp', -2, 5], ['lamp', -6, 2], ['lamp', 2, -6], ['well', 3, 3], ['banner', -7, -3], ['banner', -4, -8], ['crate', 9, -5], ['barrel', 10, -5], ['barrel', -1, -13], ['crate', 7, 8], ['barrel', 4, 7], ['hay', -6, 11], ['hay', -9, 8], ['bench', -3, 4], ['bench', 4, -4], ['table', 1, -10], ['anvil', 8, -5], ['forge', 6, -5], ['pot', 11, 0], ['pot', 12, 11], ['statue', -7, -11], ['crate', -9, 13], ['lamp', 8, 11], ['lamp', -9, 6], ['lamp', -8, -9]];
  for (const [o, dx, dy] of deco) map.setObj(C + dx, C + dy, o);
  for (let i = 0; i < 5; i++) { map.setObj(C - 9 + i, C + 12, 'fence'); }
  for (const [dx, dy] of [[-10, 3], [10, 3], [6, 12], [-3, 13], [12, -6], [-13, -1], [3, -14], [-14, 5]]) if (!map.o[(C + dy) * map.w + C + dx]) map.setObj(C + dx, C + dy, 'oak');

  const camp = (id, name, x, y, o = {}) => mkInter(map, { kind: 'campfire', id, name, x: x + 0.5, y: y + 0.5, solid: 1, lit: !!G.flags['camp_' + id] || !!o.lit, light: G.flags['camp_' + id] || o.lit ? (o.hearth ? 6 : 4.5) : 0, use: useCampfire, prompt: function () { return this.lit ? 'Rest at ' + this.name : id === 'stead' ? 'Rekindle the cold hearth' : 'Kindle the waystone'; }, mapIcon: 'camp', ...o });
  camp('village', 'Emberrest Hearth', C, C, { lit: true, hearth: true });
  G.flags.camp_village = true;

  const npc = (id, name, sprK, x, y, talk, marker, o = {}) => mkInter(map, { kind: 'npc', id, name, spr: sprK, x, y, use: (it) => { questEvent('talkto', { id }); talk(it); }, prompt: 'Talk to ' + name, marker, mapIcon: 'npc', ...o });
  const D = G.dialogs;
  npc('elder', 'Elder Maren', 'elder', ...at(-10, -1), D.elder, () => D.mark('elder'));
  npc('cook', 'Hesta', 'cook', ...at(-4, -8), D.cook, () => D.mark('cook'));
  npc('rook', 'Rook', 'rook', ...at(2, -9), D.rook, () => D.mark('rook'));
  npc('smith', 'Brann', 'smith', ...at(8, -3), D.smith, () => D.mark('smith'));
  npc('vex', 'Vex', 'vex', ...at(-1, -10), D.vex, () => D.mark('vex'));
  npc('merchant', 'Sil', 'merchant', ...at(6, 8), D.merchant, () => null);
  npc('keeper', 'Beastkeeper Odo', 'keeper', ...at(-6, 8), D.keeper, () => D.mark('keeper'));
  npc('kid', 'Tam', 'kid', ...at(2, 5), D.kid, () => null);
  npc('villagerA', 'Ilse', 'villagerA', ...at(-3, 2), D.villagerA, () => D.mark('villagerA'));
  npc('guard', 'Watchman Corwin', 'guard', ...at(-5, -7), D.guard, () => null);
  if (G.flags.orrinFate === 'cured') addOrrin(map);
  mkInter(map, { kind: 'cookpot', sprK: 'cookpot', anim: 4, x: C - 1.5, y: C - 7.5, solid: 1, use: () => G.openCook(), prompt: 'Cook', light: 1.5, label: 'COOKING POT', lh: 22 });
  mkInter(map, { kind: 'cardtable', sprK: 'cardtable', x: C + 0.5, y: C - 8.5, solid: 1, use: () => G.openCardTable(), prompt: 'Kindle table', label: 'KINDLE', lh: 20 });
  mkInter(map, { kind: 'stash', sprK: 'stash', x: C - 4.5, y: C - 1.5, solid: 1, use: () => G.openStash(), prompt: 'Open stash', label: 'STASH', lh: 20 });
  mkInter(map, { kind: 'board', sprK: 'board', x: C - 1.5, y: C - 4.5, solid: 1, use: () => G.openBounties(), prompt: 'Read the bounty board', label: 'BOUNTIES', lh: 28, mapIcon: 'board' });
  mkInter(map, { kind: 'arena', id: 'arena', sprK: 'arena', x: C - 8.5, y: C + 10.5, solid: 1, use: () => G.openArena(), prompt: 'Enter the companion arena', label: 'ARENA', lh: 38, mapIcon: 'arena' });
  mkInter(map, { kind: 'riftstone', id: 'riftstone', sprK: 'riftstone', anim: 5, x: C - 2.5, y: C + 12.5, solid: 1, use: () => G.openRift(), prompt: 'Touch the Riftstone', label: () => (G.flags.ending ? 'RIFTSTONE' : 'DORMANT STONE'), lh: 36, glow: '#8a52c4', light: 2, lightCol: '#8a52c4', mapIcon: 'rift' });

  // pond: Pim, the waystone and the first fight
  const pf = free(map, P.pond[0] - 6, P.pond[1] - 1); npc('fisher', 'Old Pim', 'fisher', pf[0], pf[1], D.fisher, () => D.mark('fisher'));
  const pc = free(map, P.pond[0] - 4, P.pond[1] + 7); P.pondCamp = [Math.floor(pc[0]), Math.floor(pc[1])]; // on the side facing away from the marsh
  camp('camp_pond', 'Pondside Waystone', P.pondCamp[0], P.pondCamp[1]);
  for (let i = 0; i < 4; i++) { const f = free(map, pc[0] - 2.5 + rng.range(-1.5, 1.5), pc[1] + 2.5 + rng.range(-1.5, 1.5)); map.spawns.push({ x: f[0], y: f[1], mon: 'gloamling', level: 1, once: true, tag: 'pondpack', group: 9001, cond: () => isActive('m_first') || isDone('m_first') }); }

  // waystones
  const camps = [['forest', 'Whisperwood Waystone', 'campForest'], ['marsh', 'Saltmarsh Waystone', 'campMarsh'], ['peaks', 'Frostpeak Waystone', 'campPeaks'], ['fields', 'Goldenreach Waystone', 'campFields'], ['ash', 'Ashen Waystone', 'campAsh']];
  for (const [id, name, poi] of camps) { const [x, y] = P[poi]; camp(id, name, x, y); for (const [dx, dy, o] of [[2, 1, 'log'], [-2, 1, 'log'], [1, -2, 'tent']]) if (!map.isSolid(x + dx, y + dy)) map.setObj(x + dx, y + dy, o); }

  // dungeon entrances + a waystone by each
  const ent = (id, poi, name, lvl, look) => { const [x, y] = P[poi]; mkInter(map, { kind: 'entrance', id, name, level: lvl, look, x: x + 0.5, y: y + 0.5, solid: 2, reach: 2.2, use: () => G.enterDungeon(id), prompt: 'Enter ' + name, label: () => name.toUpperCase() + ' - LV ' + lvl, lh: 40, light: 2, lightCol: '#8a52c4', mapIcon: 'dungeon' }); return [x, y]; };
  for (const [id, poi, name, lvl, cid, cname] of [['warren', 'beaconForest', 'The Rootwarren', 6, 'bForest', 'Rootwarren Waystone'], ['chapel', 'beaconMarsh', 'The Drowned Chapel', 9, 'bMarsh', 'Chapel Waystone'], ['hollow', 'beaconPeaks', 'Hoarfrost Hollow', 12, 'bPeaks', 'Hollow Waystone']]) {
    const [x, y] = ent(id, poi, name, lvl);
    const f = free(map, x + 3, y + 3); camp(cid, cname, Math.floor(f[0]), Math.floor(f[1]));
    for (const [dx, dy] of [[-2, 1], [2, -1]]) if (!map.isSolid(x + dx, y + dy)) map.setObj(x + dx, y + dy, 'pillar');
  }
  { const [x, y] = ent('spire', 'spire', 'The Hollow Spire', 15, 'portal'); for (const [dx, dy] of [[-2, 1], [1, -2], [-3, 2], [2, -3]]) if (!map.isSolid(x + dx, y + dy)) map.setObj(x + dx, y + dy, dx < -2 || dy < -2 ? 'statue' : 'pillar'); const f = free(map, x + 4, y + 4); camp('bSpire', 'Spirefoot Waystone', Math.floor(f[0]), Math.floor(f[1])); }
  ent('cellar', 'cellar', 'The Root Cellar', 3);

  // gloam gate: a scout keeps watch
  { const g = P.gate; const f = free(map, g[0] + 4, g[1] + 4); npc('scout', 'Scout Wren', 'scout', f[0], f[1], D.scout, () => null); if (G.flags.gateOpen) openGate(map, true); }

  // side-quest NPCs
  { const [x, y] = P.hermit; map.props.push({ spr: S.bld.hut, x: x - 1, y: y - 3, w: 2, d: 2 }); const f = free(map, x + 0.5, y + 0.5); npc('hermit', 'Hermit Aldous', 'hermit', f[0], f[1], D.hermit, () => D.mark('hermit')); }
  { const [x, y] = P.witch; map.props.push({ spr: S.bld.hut, x: x - 1, y: y - 3, w: 2, d: 2 }); const f = free(map, x + 0.5, y + 0.5); npc('witch', 'Mirelle the Marsh-Witch', 'witch', f[0], f[1], D.witch, () => D.mark('witch')); map.setObj(x + 2, y - 1, 'pot'); }
  { const [x, y] = P.ruins; for (const [dx, dy, o] of [[-2, -2, 'pillar'], [2, -2, 'pillar'], [-2, 2, 'pillar'], [3, 1, 'grave'], [-3, 0, 'grave'], [1, 3, 'statue']]) if (!map.isSolid(x + dx, y + dy)) map.setObj(x + dx, y + dy, o); if (G.flags.orrinFate !== 'slain' && G.flags.orrinFate !== 'cured') npc('orrin', 'Captain Orrin', 'husk', x + 0.5, y + 0.5, D.orrin, () => D.mark('orrin'), { cond: 1 }); }
  { const [x, y] = P.tower; for (const [dx, dy, o] of [[0, -2, 'pillar'], [-1, -2, 'pillar'], [1, -2, 'pillar']]) if (!map.isSolid(x + dx, y + dy)) map.setObj(x + dx, y + dy, o); const f = free(map, x + 0.5, y + 0.5); npc('ghost', 'The Watchman', 'ghost', f[0], f[1], D.ghost, () => D.mark('ghost'), { ghostly: true });
    const order = ['dawn', 'noon', 'dusk'];
    [[5, -4], [5, 5], [-4, 5]].forEach(([dx, dy], i) => { const b = free(map, x + dx, y + dy); mkInter(map, { kind: 'brazier', id: 'tower' + i, x: b[0], y: b[1], solid: 1, lit: !!G.flags.towerLit, light: G.flags.towerLit ? 3 : 0, label: order[i].toUpperCase() + ' BRAZIER', lh: 26, prompt: 'Light the ' + order[i] + ' brazier', use: (it) => towerBrazier(map, it, i) }); }); }
  { const [x, y] = P.grove; map.spawns.push({ x: x + 0.5, y: y + 0.5, mon: 'treantBlight', elite: ['thorned'], plus: 1, once: true, tag: 'blightbark', cond: () => !G.flags.blightDead }); }
  { const [x, y] = P.shipwreck; map.setObj(x, y, 'boat'); for (const [dx, dy, o] of [[1, 1, 'crate'], [-1, 2, 'barrel']]) if (!map.isSolid(x + dx, y + dy)) map.setObj(x + dx, y + dy, o); }
  // star-iron crater
  { const [x, y] = P.orefield; for (let i = 0; i < 4; i++) { const f = free(map, x + rng.range(-3, 3), y + rng.range(-3, 3)); mkInter(map, { kind: 'starore', rend: 'starore', id: 'star' + i, mat: 'stariron', x: f[0], y: f[1], solid: 1, use: useNode, prompt: 'Mine the Star-iron', light: 1.5, lightCol: '#86c9ea' }); } map.spawns.push({ x: x + 1.5, y: y + 2.5, mon: 'golemIce', group: 9002 }, { x: x - 2.5, y: y + 0.5, mon: 'golemIce', group: 9002 }); }

  // chests
  let cid = 0;
  const chest = (x, y, rare, lvl) => { const f = free(map, x, y, 5); const id = 'w' + (cid++); return mkInter(map, { kind: 'chest', id, x: f[0], y: f[1], solid: 1, rare, level: lvl, opened: !!G.flags['chest_' + id], use: useChest, prompt: 'Open chest', mapIcon: 'chest' }); };
  // gloamling camps with a chest
  for (const k of ['camp1', 'camp2', 'camp3', 'camp4', 'camp5', 'camp6']) {
    const [x, y] = P[k];
    for (const [dx, dy, o] of [[-2, -1, 'tent'], [2, 1, 'crate'], [1, -2, 'bones']]) if (!map.isSolid(x + dx, y + dy)) map.setObj(x + dx, y + dy, o);
    mkInter(map, { kind: 'campfireDecor', rend: 'cinder', x: x + 0.5, y: y + 0.5, solid: 1, light: 2.5, lightCol: '#8a52c4' });
    chest(x + 1.5, y + 2.5, k === 'camp4' || k === 'camp5');
    const g = 9100 + cid;
    for (const [mon, dx, dy, el] of [['gloamBrute', 1.5, 0.5, true], ['gloamling', -1.5, 1.5], ['gloamling', 0.5, -1.5], ['gloamDart', -2.5, -0.5], ['gloamShaman', 2.5, 2.5]]) { const f = free(map, x + dx, y + dy); map.spawns.push({ x: f[0], y: f[1], mon, group: g, elite: el ? ['vampiric'] : false }); }
  }
  chest(P.shipwreck[0] + 2, P.shipwreck[1] - 1, true); chest(P.ruins[0] + 3, P.ruins[1] + 3, false); chest(P.grove[0] - 2, P.grove[1] + 2, true); chest(P.tower[0] - 3, P.tower[1] - 3, false); chest(P.orefield[0] + 4, P.orefield[1] - 4, true);
  for (let i = 0; i < 16; i++) {
    for (let k = 0; k < 40; k++) {
      const x = rng.int(20, map.w - 20), y = rng.int(20, map.h - 20), b = map.biomeAt(x, y);
      if (b === 'village' || b === 'sea' || b === 'deep' || map.isSolid(x, y) || Math.hypot(x - C, y - C) < 30) continue;
      if (map.inter.some((it) => dist(it.x, it.y, x, y) < 14)) continue;
      chest(x + 0.5, y + 0.5, rng.chance(0.25)); break;
    }
  }
  // lore tablets
  const tabs = [at(-8, -12), [P.campFields[0] + 2.5, P.campFields[1] - 1.5], [P.shipwreck[0] - 1.5, P.shipwreck[1] - 2.5], [P.grove[0] + 2.5, P.grove[1] - 1.5], [P.ruins[0] - 1.5, P.ruins[1] + 3.5], [P.tower[0] + 2.5, P.tower[1] + 1.5], [P.hermit[0] + 2.5, P.hermit[1] + 1.5], [P.campAsh[0] - 2.5, P.campAsh[1] + 1.5]];
  tabs.forEach(([x, y], n) => { const f = free(map, x, y, 5); mkInter(map, { kind: 'tablet', n, x: f[0], y: f[1], solid: 1, read: !!G.flags['tablet_' + n], use: useTablet, prompt: 'Read the tablet', light: 1.2, mapIcon: 'tablet' }); });
  // gathering nodes
  let made = 0;
  for (let k = 0; k < 4000 && made < 70; k++) {
    const x = rng.int(12, map.w - 12), y = rng.int(12, map.h - 12), b = map.biomeAt(x, y);
    if (!['meadow', 'fields', 'forest', 'marsh'].includes(b) || map.isSolid(x, y) || map.t[y * map.w + x] === T.DIRT || map.t[y * map.w + x] === T.BOG) continue;
    if (map.inter.some((it) => Math.abs(it.x - x) < 5 && Math.abs(it.y - y) < 5)) continue;
    mkInter(map, { kind: 'node', sprK: 'herb', mat: 'herb', x: x + 0.5, y: y + 0.5, use: useNode, prompt: 'Gather Glowleaf', reach: 1.4 }); made++;
  }
  made = 0;
  for (let k = 0; k < 6000 && made < 44; k++) {
    const x = rng.int(12, map.w - 12), y = rng.int(12, map.h - 12), b = map.biomeAt(x, y);
    if (!['peaks', 'ash', 'forest', 'meadow', 'fields', 'beach'].includes(b) || map.isSolid(x, y) || map.t[y * map.w + x] === T.DIRT) continue;
    let nearRock = false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const o = map.o[(y + dy) * map.w + x + dx]; if (o && (OBJ[o].name.startsWith('cliff') || OBJ[o].name.startsWith('boulder'))) nearRock = true; }
    if (!nearRock && !(b === 'peaks' && rng.chance(0.02))) continue;
    if (map.inter.some((it) => Math.abs(it.x - x) < 5 && Math.abs(it.y - y) < 5)) continue;
    mkInter(map, { kind: 'node', sprK: 'ore', mat: 'ore', x: x + 0.5, y: y + 0.5, solid: 1, use: useNode, prompt: 'Mine ore' }); made++;
  }
  // fishing spots: water next to land near anchors
  const fishAnchors = [P.pond, P.pond, P.shipwreck, P.campForest, P.campMarsh, P.witch, P.campPeaks, P.campFields, P.hunt2, P.beaconMarsh];
  const spots = [];
  for (const [ax, ay] of fishAnchors) {
    let best = null;
    for (let k = 0; k < 500; k++) {
      const x = ax + rng.int(-13, 13), y = ay + rng.int(-13, 13);
      if (!map.inb(x, y)) continue;
      const t = map.t[y * map.w + x]; if (t !== T.WATER && t !== T.ICE) continue;
      let land = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!map.isSolid(x + dx, y + dy)) land = true;
      if (!land || spots.some((s) => dist(s[0], s[1], x, y) < 5)) continue;
      const d = dist(x, y, ax, ay); if (!best || d < best[2]) best = [x, y, d];
    }
    if (best) { spots.push(best); mkInter(map, { kind: 'fishspot', x: best[0] + 0.5, y: best[1] + 0.5, reach: 2.2, use: (it) => G.startFishing(it), prompt: 'Fish here', mapIcon: 'fish', depthBias: -1 }); }
  }
  // night hunts (endgame)
  for (const [poi, mon, flag] of [['hunt1', 'oldtusk', 'hunt_oldtusk'], ['hunt2', 'mothersilk', 'hunt_mothersilk'], ['hunt3', 'palewolf', 'hunt_palewolf']]) {
    const [x, y] = P[poi];
    map.spawns.push({ x: x + 0.5, y: y + 0.5, mon, once: true, boss: true, plus: 2, tag: flag, cond: () => !!G.flags.ending && !G.flags[flag] && G.isNight() });
  }
  map.refreshAllSolid();
  seedSpawns(map, map.seed + 5);
  // the Hearthstead (stead.js) comes last, so that nothing placed above moves because of it
  if (map.layStead) { map.layStead(); map.refreshAllSolid(); camp('stead', 'Hearthstead Hearth', P.stead[0], P.stead[1], { hearth: true, mapIcon: 'home' }); if (G.steadPopulate) G.steadPopulate(map); }
  // zone labels for the map
  map.zones = [['Emberrest', C, C], ['Hearthmeadow', C + 14, C + 18], ['Whisperwood', P.campForest[0] - 14, P.campForest[1] + 6], ['Saltmarsh', P.campMarsh[0] + 14, P.campMarsh[1] + 8], ['Frostpeak', P.campPeaks[0] + 8, P.campPeaks[1] - 14], ['Goldenreach', P.campFields[0], P.campFields[1] + 10], ['The Ashen Reach', P.campAsh[0] - 4, P.campAsh[1] - 4]];
}
export function addOrrin(map) {
  if (map.inter.some((i) => i.id === 'orrinHome')) return;
  mkInter(map, { kind: 'npc', id: 'orrinHome', name: 'Captain Orrin', spr: 'guard', x: WORLD_C - 6.5, y: WORLD_C - 4.5, prompt: 'Talk to Captain Orrin', mapIcon: 'npc',
    use: () => G.talk({ who: 'Captain Orrin', spr: 'guard', lines: [pick(['I remember the causeway. I remember losing it. And I remember you.', 'My daughter is taller than me now. I missed all of it. I will not miss the rest.', 'If the Gloam comes to this gate, it will find the marsh-watch still standing. Both of us.'])] }) });
}
function towerBrazier(map, it, i) {
  if (G.flags.towerLit) return;
  const seq = (map.towerSeq = map.towerSeq || []);
  if (it.lit) return;
  it.lit = true; it.light = 3; sfx('campfire'); seq.push(i);
  const brs = map.inter.filter((x) => x.kind === 'brazier' && String(x.id).startsWith('tower'));
  if (seq.length === 3) {
    if (seq[0] === 0 && seq[1] === 1 && seq[2] === 2) { setFlag('towerLit'); stinger('discover'); G.banner && G.banner('THE SIGNAL IS LIT', 'Somewhere, a long watch ends', 'camp'); for (const b of brs) burst(b.x, b.y, 16, ['#f8c96a', '#ffffff'], 20, 4, { up: 60 }); }
    else { setTimeout(() => { for (const b of brs) { b.lit = false; b.light = 0; } map.towerSeq = []; G.toast && G.toast('The flames gutter out. Dawn, noon, then dusk...', 'warn'); sfx('uiError'); }, 600); }
  }
}
export function openGate(map, quiet) {
  const P = map.pois;
  for (const [gx, gy] of P.gateTiles) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x = gx + dx, y = gy + dy; if (!map.inb(x, y)) continue;
    const o = map.o[y * map.w + x];
    if (o && OBJ[o].name === 'gloamWall' && Math.abs(dx) + Math.abs(dy) <= 2) { map.o[y * map.w + x] = 0; map.t[y * map.w + x] = T.DIRT; map.refreshSolid(x, y); map.touch(x, y); if (!quiet) burst(x + 0.5, y + 0.5, 10, ['#8a52c4', '#dcbcf5'], 6, 3, { up: 60 }); }
  }
  G.flags.gateOpen = true;
}

// ---- dungeons ------------------------------------------------------------------------------------------------------------
export const DUNGEONS = {
  warren: { theme: 'warren', level: 6, seed: 1101, rooms: 8, boss: 'thornmother', beacon: 'forest', name: 'The Rootwarren', poi: 'beaconForest', music: 'dungeon' },
  chapel: { theme: 'chapel', level: 9, seed: 2203, rooms: 9, boss: 'brinemaw', beacon: 'marsh', name: 'The Drowned Chapel', poi: 'beaconMarsh' },
  hollow: { theme: 'hollow', level: 12, seed: 3307, rooms: 9, boss: 'warden', beacon: 'peaks', name: 'Hoarfrost Hollow', poi: 'beaconPeaks' },
  spire: { theme: 'spire', level: 15, seed: 4409, rooms: 10, boss: 'lanternking', name: 'The Hollow Spire', poi: 'spire', size: 62, bossRoom: 17 },
  cellar: { theme: 'cave', level: 3, seed: 5501, rooms: 4, size: 40, name: 'The Root Cellar', poi: 'cellar' },
};
export function dungeonLevel(id) { const d = DUNGEONS[id], p = G.player; return Math.max(d.level, Math.min(d.level + 6, p.level)) + (G.worldTier ? Math.max(0, p.level - d.level - 6) : 0); }
export function buildDungeon(id) {
  const d = DUNGEONS[id];
  const wseed = G.maps.world && G.maps.world.seed !== 20261 ? G.maps.world.seed % 100000 : 0;
  const m = genDungeon(id, { theme: d.theme, seed: d.seed + wseed, rooms: d.rooms, boss: !!d.boss, size: d.size, bossRoom: d.bossRoom, name: d.name, music: d.music });
  const rng = new RNG(d.seed + wseed + 7);
  m.dun = id; m.fixedLevel = dungeonLevel(id); m.dangerLevel = m.fixedLevel; m.baseDark = m.dark;
  const th = THEMES[d.theme];
  const st = m.startRoom, br = m.bossRoom;
  mkInter(m, { kind: 'exit', x: st.cx + 0.5, y: st.cy + 0.5, use: () => G.leaveDungeon(), prompt: 'Leave ' + d.name, light: 3, lightCol: '#f29a4a', reach: 1.6, mapIcon: 'exit' });
  const rooms = m.rooms.filter((r) => r.tag === 'room').sort((a, b) => a.dist - b.dist);
  // ambient lights
  for (const r of m.rooms) m.lights.push({ x: r.cx + 0.5, y: r.cy + 0.5, r: r.tag === 'boss' ? 9 : 4.5, c: th.tint, i: r.tag === 'boss' ? 0.55 : 0.4 });
  // monsters
  let group = 1;
  const tbl = SPAWNS[d.theme === 'cave' ? 'cave' : d.theme];
  rooms.forEach((r, ri) => {
    const packs = r.w * r.h > 80 ? 3 : 2;
    for (let k = 0; k < packs; k++) {
      const [mid, , lo, hi] = rng.weighted(tbl.map((e) => [e, e[1]]));
      const n = rng.int(lo, hi);
      const elite = rng.chance(ri >= 2 ? 0.3 : 0.1) && k === 0;
      for (let i = 0; i < n; i++) { const f = roomFreeSpot(m, r, rng); m.spawns.push({ x: f[0], y: f[1], mon: mid, group, elite: elite && i === 0, respawn: 1e9 }); }
      group++;
    }
  });
  // chests in the two nearest side rooms... and the far ones hold the seal braziers
  const sealSet = d.boss ? rooms.slice(-2) : [];
  const chestRooms = rooms.filter((r) => !sealSet.includes(r)).filter((r, i) => i % 3 === 1).slice(0, 2);
  for (const r of sealSet) m.pois['seal' + sealSet.indexOf(r)] = [r.cx, r.cy];
  chestRooms.forEach((r, i) => { const f = roomFreeSpot(m, r, rng, 2); const cid = id + '_c' + i; mkInter(m, { kind: 'chest', id: cid, x: f[0], y: f[1], solid: 1, rare: i === 1 || !d.boss, level: m.fixedLevel, opened: !!G.flags['chest_' + cid], use: useChest, prompt: 'Open chest', mapIcon: 'chest' }); });
  if (d.boss) {
    // seal doors on the ring just outside the boss room
    const R0 = br.w / 2;
    for (let y = br.y - 3; y < br.y + br.h + 3; y++) for (let x = br.x - 3; x < br.x + br.w + 3; x++) {
      if (!m.inb(x, y) || !m.t[y * m.w + x] || m.isSolid(x, y)) continue;
      const dd = Math.hypot(x - br.cx, y - br.cy);
      if (dd > R0 + 0.4 && dd <= R0 + 1.5) mkInter(m, { kind: 'door', x: x + 0.5, y: y + 0.5, solid: 2, depthBias: 0 });
    }
    const sealRooms = rooms.slice(-2);
    m.sealNeed = sealRooms.length;
    sealRooms.forEach((r, i) => mkInter(m, { kind: 'brazier', id: id + '_b' + i, seal: true, x: r.cx + 0.5, y: r.cy + 0.5, solid: 1, lit: !!G.flags['dun_' + id + '_open'], light: G.flags['dun_' + id + '_open'] ? 3.5 : 0, label: 'SEAL BRAZIER', lh: 26, prompt: 'Light the seal brazier', mapIcon: 'brazier',
      use: (it) => { if (it.lit) return; it.lit = true; it.light = 3.5; sfx('campfire'); burst(it.x, it.y, 16, ['#f8c96a', '#f29a4a'], 14, 3, { up: 50 }); const lit = m.inter.filter((x) => x.seal && x.lit).length; if (lit >= m.sealNeed) { G.flags['dun_' + id + '_open'] = true; openDoors(m); } else G.toast && G.toast(`Seal brazier lit (${lit}/${m.sealNeed}). The boss door weakens.`, 'quest'); } }));
    if (G.flags['dun_' + id + '_open']) openDoors(m, true);
    // safety net: every seal brazier must be reachable with the doors shut
    m.refreshAllSolid();
    for (const b of m.inter.filter((x) => x.seal)) { const pa = m.path(st.cx + 1.5, st.cy + 1.5, b.x, b.y, 20000); if (!pa || pa.partial) { console.warn('unreachable seal brazier in', id); b.lit = true; b.light = 3.5; m.sealNeed--; } }
    if (m.sealNeed <= 0 && !m.sealOpen) openDoors(m, true);
    // the boss
    const bx = br.cx + 0.5, by = br.cy + 0.5;
    if (!G.flags['boss_' + id]) m.spawns.push({ x: bx, y: by, mon: d.boss, level: m.fixedLevel, once: true, boss: true, tag: 'boss_' + id });
    if (d.beacon) mkInter(m, { kind: 'beacon', id: d.beacon, x: bx, y: by - 5, solid: 1, lit: !!G.flags['beacon_' + d.beacon], light: G.flags['beacon_' + d.beacon] ? 9 : 0, reach: 2.2, label: 'BEACON', lh: 62, prompt: function () { return this.lit ? '' : G.flags['boss_' + id] ? 'Relight the Beacon' : ''; }, use: (it) => lightBeacon(m, it, id) });
    if (id === 'spire') {
      for (const [dx, dy] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) mkInter(m, { kind: 'brazier', king: true, x: bx + dx, y: by + dy, solid: 1, lit: true, light: 4, label: 'BRAZIER', lh: 26, prompt: function () { return this.lit ? '' : 'Relight the brazier'; }, use: (it) => { if (it.lit) return; it.lit = true; it.light = 4; sfx('campfire'); burst(it.x, it.y, 16, ['#f8c96a', '#f29a4a'], 14, 3, { up: 50 }); } });
      mkInter(m, { kind: 'lantern', id: 'greatlantern', x: bx, y: by - 6.5, solid: 1, lit: !!G.flags.ending && G.flags.ending !== 'scatter', reach: 2.4, light: 5, lightCol: '#8a52c4', label: 'THE GREAT LANTERN', lh: 62, prompt: () => (G.flags.boss_spire && !G.flags.ending ? 'Approach the Great Lantern' : ''), use: () => { if (G.flags.boss_spire && !G.flags.ending) G.dialogs.lantern(); } });
    }
    if (G.flags['boss_' + id]) addBossExit(m);
  } else {
    // treasure cave: a big chest at the far end
    const far = rooms[rooms.length - 1];
    const cid = id + '_big';
    mkInter(m, { kind: 'chest', id: cid, x: far.cx + 0.5, y: far.cy + 0.5, solid: 1, rare: true, level: m.fixedLevel + 1, opened: !!G.flags['chest_' + cid], use: useChest, prompt: 'Open chest', mapIcon: 'chest' });
    const f = roomFreeSpot(m, far, rng); m.spawns.push({ x: f[0], y: f[1], mon: 'slime', group: 99, elite: ['splitting'], respawn: 1e9 });
  }
  m.refreshAllSolid();
  return m;
}
export function addBossExit(m) {
  if (m.inter.some((x) => x.bossExit)) return;
  const br = m.bossRoom;
  mkInter(m, { kind: 'exit', bossExit: true, x: br.cx + 0.5, y: br.cy + 4.5, use: () => G.leaveDungeon(), prompt: 'Return to the surface', light: 3, lightCol: '#f29a4a', mapIcon: 'exit' });
}
function lightBeacon(m, it, dunId) {
  if (it.lit || !G.flags['boss_' + dunId]) { if (!it.lit) G.toast && G.toast('Something still guards the Beacon.', 'warn'); return; }
  it.lit = true; it.light = 9;
  const p = G.player;
  sfx('beacon'); stinger('beacon'); shake(8); R.flash = 1; R.flashCol = '#fdeeb0';
  addFx({ kind: 'beam', x: it.x, y: it.y, col: '#fdeeb0', life: 2.5, w: 14, h: 300, alpha: 0.8 });
  for (let i = 0; i < 3; i++) addFx({ kind: 'ring', x: it.x, y: it.y, r0: 0.5, r: 10 + i * 4, col: '#f8c96a', life: 0.8 + i * 0.3, lw: 3, light: 12 });
  burst(it.x, it.y, 40, ['#f8c96a', '#fdeeb0', '#ffffff'], 60, 7, { up: 90, life: 1.2 });
  m.dark = Math.max(0.25, m.dark - 0.35);
  G.flags.beacons = (G.flags.beacons || 0) + 1;
  p.skillPts += 1; p.recalc(); p.flask = p.flaskMax; p.hp = p.maxHp; p.mp = p.maxMp;
  p.gainXp(Math.round(G.xpToNext(p.level) * 0.7));
  const names = { forest: 'Whisperwood', marsh: 'Saltmarsh', peaks: 'Frostpeak' };
  G.banner && G.banner('BEACON RELIT', `${names[it.id]} burns again · ${G.flags.beacons} of 3`, 'beacon');
  G.toast && G.toast('+1 Flask charge · +1 Skill point', 'quest', 'flask');
  setFlag('beacon_' + it.id);
  if (G.flags.beacons >= 3 && !G.flags.gateOpen) { G.flags.gatePending = true; setTimeout(() => G.toast && G.toast('Far to the north, the Gloamwall shudders...', 'warn'), 3500); }
  G.save && G.save();
}
// hooks fired from main when a monster dies
export function onMonsterKilled(m) {
  const map = G.map;
  if (m.tag === 'blightbark') G.flags.blightDead = true;
  if (m.tag && m.tag.startsWith('hunt_')) { setFlag(m.tag); G.banner && G.banner('GLOAMLORD SLAIN', m.name, 'done'); dropItem(m.x, m.y, rollItem(m.level, { minRarity: 3, bonus: 1 })); }
  if (m.tag && m.tag.startsWith('boss_')) {
    const id = m.tag.slice(5);
    G.flags['boss_' + id] = true;
    G.banner && G.banner('VICTORY', m.name + ' has fallen', 'done');
    stinger('victory');
    addBossExit(map);
    // signature legendary on first kill
    const sig = { warren: 'thornheart', chapel: 'brinepincer', hollow: 'wardenplate', spire: 'kingscrown' }[id];
    if (sig && !G.flags['sig_' + id]) { G.flags['sig_' + id] = true; dropItem(m.x, m.y, makeItem({ legend: sig, ilvl: m.level })); }
    G.player.flask = G.player.flaskMax;
    if (id === 'spire') { map.dark = 0.6; for (const b of map.inter.filter((x) => x.king)) { b.lit = true; b.light = 4; } setTimeout(() => G.toast && G.toast('The Great Lantern waits.', 'quest'), 2500); }
    G.save && G.save();
  }
}
export { QUESTS, stepOf, isDone, isActive, startQuest, hash2, giveItem, spawnMonster, sfxAt, RARITY, LEGENDS, ITEMS, TERRAIN };
