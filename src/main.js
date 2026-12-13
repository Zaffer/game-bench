// Boot, main loop, map transitions, kills/rewards, save/load, title/death/ending screens.
import { G } from './state.js';
import { el, clamp, dist, rand, chance, pick, lerp, TAU } from './util.js';
import { buildWorldSprites } from './sprites_world.js';
import { buildCharSprites } from './sprites_chars.js';
import { buildIcons } from './sprites_icons.js';
import { defineObjects, genWorld, BIOMES, WORLD_C } from './world.js';
import { initRender, render, R, resize, isNight, invalidateChunks } from './render.js';
import { initInput, pollInput, endFrame, Input, consume } from './input.js';
import { updateCombat, burst, floater, addFx, spawnZone, shake, heal } from './combat.js';
import { createPlayer, restorePlayer, serializePlayer } from './player.js';
import { updateSpawner, resetSpawns, spawnMonster } from './monsters.js';
import { updateDrops, monsterLoot, makeItem, giveItem, rollItem, dropItem, addMat, randomLegend } from './items.js';
import { spawnPetEntity, petGainXp, tryTame, tameTarget, restPets, spawnAlly, addPet } from './pets.js';
import { populateWorld, buildDungeon, DUNGEONS, dungeonLevel, onMonsterKilled, openGate, mkInter, removeInter, addOrrin } from './content.js';
import { initDialogs, INTRO, ENDINGS, CREDITS } from './story.js';
import { QUESTS, startQuest, questEvent, setFlag, isActive, isDone, rewardXp, trackTarget } from './quests.js';
import { initUI, updateHUD, uiNav, showHUD, toast, banner, hint, explore, closeAll, uiOpen, panel, confirmBox, focusFirst, talk, inDialog, mapImage, canFullscreen, isInstalled, fullscreenButton, installButton } from './ui.js';
import { loadAudio, audioInit, sfx, music, stinger, audioSuspend, applyVolumes } from './snd.js';
import { ORIGINS, xpToNext, SKILLS, PASSIVES, ITEMS } from './data.js';
import { initActivities } from './activities.js';
import { initKindle } from './kindle.js';
import { initArena } from './arena.js';
import { initRift, updateRift } from './rift.js';
import { initAgent } from './agent.js';
import { initDuel, updateDuel } from './duel.js';
import { initCoop, updateCoop } from './coop.js';
import { initNet, updateNet } from './net.js';
import { buildSteadSprites } from './sprites_stead.js';
import { initStead } from './stead.js';

// The site's origin is shared with other games: everything this game stores starts with its id.
const ID = 'wickbound';
const SAVE_KEY = ID + ':save', SET_KEY = ID + ':settings';
const SAVE_MAX = 100000; // characters; all of the game's stored data must stay under 100 kB
// Earlier builds stored under wickbound_save_v1 / wickbound_settings_v1. Move those entries (they are this game's own)
// to the prefixed names once; if both exist, the newer save wins.
function migrateStorage() {
  try {
    for (const [old, key] of [['wickbound_save_v1', SAVE_KEY], ['wickbound_settings_v1', SET_KEY]]) {
      const v = localStorage.getItem(old); if (v === null) continue;
      const cur = localStorage.getItem(key);
      let take = cur === null;
      if (!take && key === SAVE_KEY) { try { take = (JSON.parse(v).t || 0) > (JSON.parse(cur).t || 0); } catch (e) { take = false; } }
      if (take) localStorage.setItem(key, v);
      localStorage.removeItem(old);
    }
  } catch (e) { /* storage unavailable: the game still runs, it just cannot save */ }
}
const DAY_LEN = 840;
const screenRoot = () => document.getElementById('screen-root');
G.isNight = isNight; G.xpToNext = xpToNext; G.frame = 0;
G.tele = { dmgTaken: 0, flasks: 0, bosses: [], levels: [], src: {}, deathsAt: [] }; G.onFlask = () => { G.tele.flasks++; };

// ---------------------------------------------------------------- map transitions
export function enterMap(map, x, y, o = {}) {
  const p = G.player;
  if (G.steadOff) G.steadOff();
  G.map = map; G.ents = []; G.projs = []; G.zones = []; G.drops = []; G.fx = []; G.parts = []; G.floaters = []; G.boss = null; G.focus = null; G.pet = null;
  for (const s of map.spawns) s.ent = null;
  if (!o.keepSpawns) resetSpawns(map);
  if (!map.free(x, y, 0.3)) [x, y] = map.nearestFree(x, y, 6);
  p.x = x; p.y = y; p.kx = p.ky = 0; p.auto = null; p.atk = null; p.roll = null; p.target = null;
  R.cx = x; R.cy = y; R.fade = 1; R.fadeTarget = 0;
  spawnPetEntity();
  if (G.coopEnter) G.coopEnter();
  explore(map, x, y, 12, map.outdoor);
  G.zoneName = null; zoneT = 0;
  if (!map.outdoor) { music(map.music); G.weather = map.theme === 'rift' ? { type: 'mote', amount: 0.5 } : null; if (map.dun && DUNGEONS[map.dun] && DUNGEONS[map.dun].boss && !map.sealOpen) hint('dungeon'); banner('', map.name, 'zone', map.fixedLevel ? 'Level ' + map.fixedLevel : ''); }
  updateSpawner(1);
}
G.enterMap = enterMap;
G.enterDungeon = (id) => {
  const p = G.player;
  sfx('door');
  let m = G.maps[id];
  if (!m) m = G.maps[id] = buildDungeon(id);
  m.fixedLevel = dungeonLevel(id); m.dangerLevel = m.fixedLevel;
  for (const s of m.spawns) if (s.boss) s.level = m.fixedLevel;
  G.returnPt = { x: p.x, y: p.y };
  enterMap(m, m.pois.start[0] + 1.5, m.pois.start[1] + 1.5);
  questEvent('enter', { id });
  save();
};
G.leaveDungeon = () => {
  if (G.rift) { G.endRift && G.endRift(false); return; }
  const w = G.maps.world;
  const d = DUNGEONS[G.map.dun];
  const pt = d ? w.pois[d.poi] : null;
  sfx('portal');
  const rp = G.returnPt || (pt ? { x: pt[0] + 1.5, y: pt[1] + 2.5 } : { x: WORLD_C + 1.5, y: WORLD_C + 1.5 });
  enterMap(w, rp.x, rp.y, { keepSpawns: true });
  if (G.flags.gatePending && !G.flags.gateOpen) toast('The Gloamwall trembles. Elder Maren will want to know.', 'quest');
  save();
};
G.setRespawn = (it) => { G.respawnId = it.id; };
G.interactWith = (it) => { if (!it || it.gone || !it.use) return; G.player.auto = null; it.use(it); };
G.findInteractAt = (wx, wy) => { let best = null, bd = 1.3; for (const it of G.map.inter) { if (!it.use || it.hidden) continue; const pr = typeof it.prompt === 'function' ? it.prompt() : it.prompt; if (!pr) continue; const d = dist(wx, wy, it.x, it.y - 0.4); if (d < bd) { bd = d; best = it; } } return best; };

// where does a quest step point? -> {x, y, map, label}
G.resolveAt = (at, step = {}) => {
  const w = G.maps.world, cur = G.map;
  const inWorld = cur === w;
  const exitOf = (label) => { const ex = cur.inter.find((i) => i.kind === 'exit'); return ex ? { x: ex.x, y: ex.y, map: cur.id, label } : null; };
  if (step.dun) {
    if (cur.dun === step.dun) {
      if (!cur.sealOpen && cur.sealNeed) { const b = cur.inter.filter((i) => i.seal && !i.lit); if (b.length) { const p = G.player; b.sort((a, c) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, c.x, c.y)); return { x: b[0].x, y: b[0].y, map: cur.id }; } }
      return { x: cur.pois.boss[0] + 0.5, y: cur.pois.boss[1] + 0.5 - (G.flags['boss_' + step.dun] ? 5 : 0), map: cur.id };
    }
    if (!inWorld) return exitOf('Leave this place');
    const pt = w.pois[DUNGEONS[step.dun].poi]; return { x: pt[0] + 0.5, y: pt[1] + 0.5, map: 'world' };
  }
  if (typeof at !== 'string') return null;
  const [kind, id] = at.split(':');
  let pt = null;
  if (kind === 'poi') { const q = w.pois[id]; if (q) pt = { x: q[0] + 0.5, y: q[1] + 0.5, map: 'world' }; }
  else if (kind === 'npc' || kind === 'inter') { const it = w.inter.find((i) => i.id === id); if (it) pt = { x: it.x, y: it.y, map: 'world' }; }
  if (pt && !inWorld) return exitOf('Return to the surface');
  return pt;
};

// ---------------------------------------------------------------- kills, rewards, death
G.onKill = (t, o = {}) => {
  const p = G.player;
  if (t.isPlayer || t.isAlly) return;
  if (!t.isMon) return;
  if (o.tamed) { questEvent('tame', {}); p.gainXp(t.xp); return; }
  p.kills++;
  const diff = p.level - t.level;
  const xp = Math.round(t.xp * (diff >= 8 ? 0.1 : diff >= 5 ? 0.45 : 1));
  if (xp > 0) { p.gainXp(xp); petGainXp(Math.round(xp * 0.6)); if (G.settings.showDmg && xp > 0 && !t.summoned) floater(t.x, t.y, '+' + xp + ' XP', '#b783e6', { z: 34, life: 0.9 }); }
  if (!t.noLoot) monsterLoot(t);
  const s = p.stats;
  if (p.pRank('bloodlust')) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.015 * p.pRank('bloodlust'));
  if (s.mok) p.mp = Math.min(p.maxMp, p.mp + s.mok);
  if (p._lungeT && G.time - p._lungeT < 0.7 && (p.skills.lunge || 0) >= 3 && p.cds.lunge > 0) p.cds.lunge *= 0.5;
  if (p._stepT && G.time - p._stepT < 3 && (p.skills.shadowstep || 0) >= 5) p.cds.shadowstep = 0;
  if (p.hasPower('cinderheart') && t.st.burn) spawnZone({ shape: 'circle', x: t.x, y: t.y, r: 2.2, delay: 0.1, dmg: s.wmax * s.skillMult * 1.2, elem: 'fire', team: 0, src: p, boom: true, skill: true });
  if (p.hasPower('hollowlantern') && chance(0.15) && G.ents.filter((e) => e.kind === 'wisp').length < 2) spawnAlly({ kind: 'wisp', x: t.x, y: t.y, life: 14, dmgMult: 0.5 });
  const boon = G.rift && G.rift.boons;
  if (boon) { if (boon.healOnKill) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * boon.healOnKill); if (boon.explodeOnKill && !o.fromBoon) spawnZone({ shape: 'circle', x: t.x, y: t.y, r: 1.9, delay: 0.12, dmg: s.wmax * s.dmgMult * boon.explodeOnKill, elem: 'gloam', team: 0, src: p, skill: true, fx: 'gloam' }); }
  if (t.elite) { hint('elite'); p.flask = Math.min(p.flaskMax, p.flask + 1); }
  if (t.tag === 'orrin') { setFlag('orrinFate', 'slain'); dropItem(t.x, t.y, rollItem(t.level + 1, { slot: 'ring', minRarity: 3 })); talk({ who: 'Captain Orrin', lines: ['...the causeway... is held. ...thank you.'] }); }
  questEvent('kill', { tag: t.tag, fam: t.def.fam, mid: t.mid });
  if (G.bountyKill) G.bountyKill(t);
  if (G.rift && G.riftKill) G.riftKill(t);
  onMonsterKilled(t);
  if (t === G.boss) { const c = G.tele.cur; if (c) G.tele.bosses.push({ name: c.name, lvl: c.lvl, plvl: c.plvl, dur: Math.round(G.time - c.t0), dmgTakenPct: Math.round(((G.tele.dmgTaken - c.dmg0) / p.maxHp) * 100), flasks: G.tele.flasks - c.fl0, deaths: p.deaths - c.d0 }); G.boss = null; zoneT = 0; }
};
G.onBossAggro = (m) => { if (m.def.mini && G.boss) return; G.boss = m; G.tele.cur = { name: m.name, lvl: m.level, plvl: G.player.level, t0: G.time, dmg0: G.tele.dmgTaken, fl0: G.tele.flasks, d0: G.player.deaths }; music(m.def.music || 'boss'); banner(m.def.title || '', m.name, 'warn'); };
G.onLevel = (lv) => { G.tele.levels.push([lv, Math.round(G.time), G.player.kills]); hint('level'); if (lv === 3) toast('Tip: every discipline is open to you. Mix skills freely.', 'info'); save(); };
G.onItem = (it) => { if (it.rarity >= 1) hint('loot'); };
G.grantReward = (r, Q) => {
  const p = G.player;
  const xp = rewardXp(r);
  if (xp) { p.gainXp(xp); toast(`+${xp} XP`, 'quest'); }
  if (r.gold) { p.gold += r.gold; toast(`+${r.gold} gold`, 'quest', 'coin'); }
  if (r.sp) { p.skillPts += r.sp; toast(`+${r.sp} skill point`, 'quest'); }
  if (r.take) for (const k in r.take) p.mats[k] = Math.max(0, (p.mats[k] || 0) - r.take[k]);
  if (r.mats) for (const k in r.mats) addMat(k, r.mats[k]);
  if (r.legend) giveItem(makeItem({ legend: r.legend, ilvl: p.level }));
  if (r.legendRandom) giveItem(makeItem({ legend: randomLegend(), ilvl: p.level }));
  if (r.item) giveItem(rollItem(p.level + 1, r.item));
  if (r.pet) addPet(r.pet, Math.max(1, p.level - 2));
  save();
};
G.onQuestDone = (id) => {
  if (id === 'm_wake') hint('move');
  if (id === 's_cards') toast('Vex, the tavern champion, wants a word.', 'quest');
};
G.respec = () => {
  const p = G.player, cost = 20 * p.level;
  confirmBox(`Unlearn all skills, passives and attributes for ${cost} gold?`, () => {
    if (!p.spend(cost)) { toast('Not enough gold.', 'warn'); return; }
    let sp = 0; for (const k in p.skills) sp += p.skills[k]; for (const k in p.passives) sp += p.passives[k];
    p.skills = {}; p.passives = {}; p.bar = [null, null, null, null]; p.skillPts += sp;
    const base = { might: 2, grace: 2, wit: 2, vigor: 2 }; const o = ORIGINS[p.origin].attr; for (const k in o) base[k] += o[k];
    let ap = 0; for (const k in base) { ap += p.attr[k] - base[k]; p.attr[k] = base[k]; }
    p.attrPts += ap; p.recalc(); sfx('levelup'); toast(`Refunded ${sp} skill points and ${ap} attribute points.`, 'quest');
  });
};
G.cureOrrin = () => {
  const w = G.maps.world, it = w.inter.find((i) => i.id === 'orrin');
  if (it) removeInter(w, it);
  setFlag('orrinFate', 'cured'); stinger('discover');
  addOrrin(w);
  giveItem(rollItem(G.player.level + 1, { slot: 'armor', minRarity: 3 }));
  talk({ who: 'Mirelle', spr: 'witch', lines: ['Hold the lamp steady. Steady! ...There. Look at his eyes.', 'He\'ll walk back to Emberrest on his own. He left this for you — said a captain pays his debts.'] });
};
G.fightOrrin = () => {
  const w = G.maps.world, it = w.inter.find((i) => i.id === 'orrin'); if (!it) return;
  const x = it.x, y = it.y; removeInter(w, it);
  const m = spawnMonster('huskKnight', x, y, Math.max(8, G.player.level), { elite: ['warded'], aggro: true });
  m.name = 'Captain Orrin'; m.tag = 'orrin';
};
G.fadeGhost = () => { const w = G.maps.world, it = w.inter.find((i) => i.id === 'ghost'); if (it) { burst(it.x, it.y, 14, ['#c2e6f5', '#ffffff'], 30, 3, { up: 50, life: 1.2 }); removeInter(w, it); G.flags.ghostGone = true; } };
G.openGateCinematic = () => {
  const w = G.maps.world;
  openGate(w, G.map !== w);
  sfx('beacon'); shake(8); stinger('discover');
  banner('THE GLOAMWALL PARTS', 'The road north is open', 'beacon');
  save();
};
G.onPlayerDeath = () => {
  const p = G.player;
  G.tele.deathsAt.push(`${G.map.id}@${Math.round(G.time)} L${p.level} by ${p.lastHurtBy ? p.lastHurtBy.name : '?'}`);
  G.mode = 'dead';
  const lost = Math.floor(p.gold * 0.25);
  p.gold -= lost;
  if (lost > 0 && !G.rift) G.cinder = { map: G.map.id, x: p.x, y: p.y, gold: lost };
  setTimeout(() => { if (G.mode === 'dead') deathScreen(lost); }, 1500);
};
function placeCinder() {
  const c = G.cinder; if (!c || !G.maps[c.map]) return;
  const m = G.maps[c.map];
  m.inter = m.inter.filter((i) => i.kind !== 'cinder');
  mkInter(m, { kind: 'cinder', x: c.x, y: c.y, light: 2, lightCol: '#8a52c4', label: 'YOUR CINDERS', lh: 22, prompt: 'Reclaim your cinders (' + c.gold + 'g)', use: (it) => { G.player.gold += c.gold; toast(`Reclaimed ${c.gold} gold.`, 'quest', 'coin'); sfx('gold'); removeInter(m, it); G.cinder = null; } });
}
function respawn() {
  const p = G.player;
  p.dead = false; p.hp = p.maxHp; p.mp = p.maxMp; p.sta = p.maxSta; p.flask = p.flaskMax; p.st = {}; p.iframes = 1.5; p.buffs = p.buffs.filter((b) => b.id === 'food'); p.recalc();
  G.mode = 'play'; G.screen = null; screenRoot().textContent = '';
  placeCinder();
  if (G.rift) { G.endRift(false); return; }
  if (!G.map.outdoor && G.map.dun) { // back to the dungeon entrance; the boss resets
    const m = G.map;
    for (const s of m.spawns) if (s.boss && s.ent) { s.ent.gone = true; s.ent = null; }
    for (const e of G.ents) if (e.summoned || e.minionOf) e.gone = true;
    if (m.baseDark !== undefined) m.dark = m.baseDark;
    for (const b of m.inter) if (b.king) { b.lit = true; b.light = 4; }
    enterMap(m, m.pois.start[0] + 1.5, m.pois.start[1] + 1.5, { keepSpawns: true });
  } else {
    const w = G.maps.world;
    const c = w.inter.find((i) => i.kind === 'campfire' && i.id === G.respawnId) || w.inter.find((i) => i.id === 'village');
    enterMap(w, c.x + 1.2, c.y + 1.2);
  }
  restPets(); sfx('campfire');
  save();
}
function deathScreen(lost) {
  G.screen = 'dead'; closeAll();
  const s = el('div', { class: 'screen dark' }, el('div', { class: 'deathtitle' }, 'YOUR LIGHT GUTTERS'),
    el('p', { class: 'dim', style: { maxWidth: '30rem' } }, G.rift ? 'The Rift spits you out. What you carried, you keep.' : (lost > 0 ? `You dropped ${lost} gold where you fell. Return to reclaim it. ` : '') + pick(['Roll through the red. It cannot touch you mid-roll.', 'Rest at a waystone to refill your flask — and bring food.', 'Elements matter. Watch for the word WEAK.', 'A companion can hold a foe\'s attention while you strike.', 'Shielded foes are open from behind, or just after they swing.', 'Upgrade your gear at the smith. Salvage what you don\'t wear.'])),
    el('button', { class: 'btn gold', style: { fontSize: '1.2rem', minWidth: '14rem' }, 'data-autofocus': true, onclick: respawn }, G.rift ? 'Return to Emberrest' : 'Rekindle'));
  screenRoot().append(s); setTimeout(() => focusFirst(s), 50);
}
G.respawnNow = respawn;

// ---------------------------------------------------------------- ending
G.chooseEnding = (kind) => {
  setFlag('ending', kind);
  const m = G.map, it = m.inter.find((i) => i.id === 'greatlantern');
  R.flash = 1; R.flashCol = '#fdeeb0'; shake(10); sfx('beacon'); stinger('victory'); music('victory');
  if (it) { it.lit = kind === 'kindle'; burst(it.x, it.y, 40, ['#f8c96a', '#fdeeb0', '#ffffff'], 80, 9, { up: 110, life: 1.6 }); for (let i = 0; i < 4; i++) addFx({ kind: 'ring', x: it.x, y: it.y, r0: 0.5, r: 12 + i * 4, col: '#f8c96a', life: 1 + i * 0.4, lw: 3, light: 14 }); }
  G.cutscene = true;
  setTimeout(() => endingScreen(kind), 2600);
};
function endingScreen(kind) {
  const E = ENDINGS[kind], p = G.player;
  G.screen = 'ending';
  let i = 0;
  const text = el('div', { class: 'crawl' });
  const btn = el('button', { class: 'btn gold', 'data-autofocus': true }, 'Continue ▸');
  closeAll(); showHUD(false);
  const s = el('div', { class: 'screen solid' }, el('div', { class: 'bigtitle' }, E.title), text, btn);
  const show = () => {
    text.textContent = '';
    if (i < E.lines.length) text.append(el('p', {}, E.lines[i]));
    else if (i === E.lines.length) { text.append(el('div', {}, ...CREDITS.map((c, k) => el('p', { class: k === 0 ? 'gold' : k < 2 ? '' : 'dim', style: { margin: '0.2rem 0', fontSize: k === 0 ? '1.8rem' : '1rem' } }, c)), el('p', { class: 'dim', style: { marginTop: '0.8rem', fontSize: '0.9rem' } }, `Level ${p.level} · ${p.kills} foes slain · ${p.deaths} deaths · ${Math.floor(p.playTime / 60)} minutes · ${p.tablets || 0}/8 tablets`))); btn.textContent = 'Continue your journey'; }
    else { finish(); }
  };
  const finish = () => {
    s.remove(); G.screen = null; G.cutscene = false; showHUD(true);
    G.worldTier = Math.max(1, G.worldTier || 0);
    G.dayTime = 0.27;
    const w = G.maps.world; const c = w.inter.find((x) => x.id === 'village');
    enterMap(w, c.x + 1.5, c.y + 1.5);
    startQuest('m_after');
    banner('CHAPTER COMPLETE', 'The endgame begins', 'beacon', 'Rifts · Night Hunts · World Tier 1');
    toast('The world now grows with you. Seek the Riftstone in Emberrest.', 'quest');
    save();
  };
  btn.onclick = () => { i++; sfx('uiClick'); show(); focusFirst(s); };
  screenRoot().append(s); show(); setTimeout(() => focusFirst(s), 50);
}

// ---------------------------------------------------------------- save / load
function packBits(a) { const out = new Uint8Array(Math.ceil(a.length / 8)); for (let i = 0; i < a.length; i++) if (a[i]) out[i >> 3] |= 1 << (i & 7); let s = ''; for (let i = 0; i < out.length; i++) s += String.fromCharCode(out[i]); return btoa(s); }
function unpackBits(str, a) { try { const s = atob(str); for (let i = 0; i < a.length; i++) a[i] = (s.charCodeAt(i >> 3) >> (i & 7)) & 1; } catch (e) { /* ignore */ } }
export function save(manual) {
  if (!G.player || G.mode === 'title' || G.noSave || G.duel) return;
  const p = G.player, w = G.maps.world;
  const inWorld = G.map === w;
  const data = {
    v: 1, t: Date.now(), player: serializePlayer(p), flags: G.flags, quests: G.quests, tracked: G.tracked, time: G.time, dayTime: G.dayTime,
    worldTier: G.worldTier || 0, riftBest: G.riftBest || 0, respawnId: G.respawnId, seed: w.seed, cinder: G.cinder, bounties: G.bounties, arenaRank: G.arenaRank || 0, cardWins: G.cardWins || {},
    pos: inWorld ? { x: p.x, y: p.y } : (G.returnPt || null), explored: packBits(w.explored), seen: w.inter.filter((i) => i.seen && i.id && i.kind !== 'plot' && i.kind !== 'work').map((i) => i.id),
    stead: G.steadData ? G.steadData() : null,
  };
  try {
    let str = JSON.stringify(data);
    // A full bag, stash, card collection and homestead come to about a third of the budget. This is only a safety net:
    // should a save ever outgrow it, the oldest stash items are left out rather than losing the whole save.
    const room = SAVE_MAX - 2000 - (localStorage.getItem(SET_KEY) || '').length;
    if (str.length > room) {
      data.player = { ...data.player, stash: [...data.player.stash] };
      while (str.length > room && data.player.stash.length) { data.player.stash.shift(); str = JSON.stringify(data); }
      if (!G.saveWarned) { G.saveWarned = true; toast('Your stash is too large to save in full. Sell or salvage some gear.', 'warn'); }
    }
    localStorage.setItem(SAVE_KEY, str); G.saveSize = str.length;
    if (manual) { toast('Game saved.', 'info'); sfx('uiClick'); }
  } catch (e) { if (manual) toast('Could not save: ' + e.message, 'warn'); }
  return data;
}
G.save = save;
function readSave() { try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
G.saveSettings = () => { try { localStorage.setItem(SET_KEY, JSON.stringify(G.settings)); } catch (e) { /* ignore */ } };

function resetState() {
  G.flags = {}; G.quests = {}; G.tracked = null; G.maps = {}; G.time = 0; G.dayTime = 0.31; G.worldTier = 0; G.riftBest = 0; G.rift = null; G.boss = null; G.cinder = null; G.bounties = null; G.arenaRank = 0; G.cardWins = {};
  G.ents = []; G.projs = []; G.zones = []; G.drops = []; G.fx = []; G.parts = []; G.floaters = []; G.respawnId = 'village'; G.returnPt = null; G.cutscene = false; G.log = [];
  if (G.steadOff) G.steadOff();
  G.stead = null; G.steadSaved = null;
}
function buildWorld(seed) {
  const w = genWorld(seed);
  G.maps.world = w;
  populateWorld(w);
  return w;
}
function startPlay() {
  G.mode = 'play'; G.screen = null; screenRoot().textContent = '';
  showHUD(true);
  placeCinder();
}
export function newGame(origin = 'blade', name = 'Wickbearer', o = {}) {
  resetState();
  G.player = createPlayer(origin, name);
  const w = buildWorld(o.seed || 20261);
  enterMap(w, WORLD_C + 1.5, WORLD_C + 2.5);
  startQuest('m_wake', true);
  startPlay();
  if (!o.quiet) { banner('CHAPTER ONE', 'The Hollow Lantern', 'beacon'); setTimeout(() => hint('move'), 1500); }
  save();
}
export function loadGame(d = readSave()) {
  if (!d) return false;
  resetState();
  G.flags = d.flags || {}; G.quests = d.quests || {}; G.tracked = d.tracked; G.time = d.time || 0; G.dayTime = d.dayTime ?? 0.31; G.worldTier = d.worldTier || 0; G.riftBest = d.riftBest || 0; G.respawnId = d.respawnId || 'village'; G.cinder = d.cinder || null; G.bounties = d.bounties || null; G.arenaRank = d.arenaRank || 0; G.cardWins = d.cardWins || {};
  G.player = restorePlayer(d.player);
  G.steadSaved = d.stead || null;
  const w = buildWorld(d.seed || 20261);
  if (d.explored) { unpackBits(d.explored, w.explored); w.mapImg = null; }
  if (d.seen) for (const it of w.inter) if (it.id && d.seen.includes(it.id)) it.seen = true;
  if (G.flags.ghostGone) { const g = w.inter.find((i) => i.id === 'ghost'); if (g) removeInter(w, g); }
  const pos = d.pos || { x: WORLD_C + 1.5, y: WORLD_C + 2.5 };
  enterMap(w, pos.x, pos.y);
  startPlay();
  return true;
}
G.newGame = newGame; G.loadGame = loadGame;

// ---------------------------------------------------------------- title & intro
function titleScreen() {
  G.mode = 'title'; G.screen = 'title'; G.player = null; G.rift = null;
  showHUD(false); closeAll();
  if (!G.maps.world || !G.titleWorld) { resetState(); const w = genWorld(20261); G.titleWorld = true; G.maps.world = w; G.flags = {}; populateWorld(w); w.refreshAllSolid(); }
  G.map = G.maps.world; G.ents = []; G.dayTime = 0.9; R.cx = WORLD_C; R.cy = WORLD_C; R.fade = 0; R.fadeTarget = 0;
  music('title');
  const sv = readSave();
  const menu = el('div', { class: 'menu' });
  if (sv) menu.append(el('button', { class: 'btn gold', 'data-autofocus': true, onclick: () => { audioInit(); sfx('uiClick'); G.titleWorld = false; loadGame(sv); } }, `Continue · Lv ${sv.player.level} ${ORIGINS[sv.player.origin].name}`));
  menu.append(el('button', { class: 'btn' + (sv ? '' : ' gold'), 'data-autofocus': !sv, onclick: () => { audioInit(); sfx('uiClick'); const go = () => originScreen(); if (sv) confirmBox('Start a new game? Your current save will be overwritten.', go, 'New game'); else go(); } }, 'New Game'));
  menu.append(el('button', { class: 'btn', onclick: () => { audioInit(); helpPanel(); } }, 'How to Play'));
  menu.append(el('div', { class: 'row appbtns' }, canFullscreen() && !isInstalled() ? fullscreenButton() : null, installButton(), el('button', { class: 'btn small', 'data-k': 'exit', onclick: () => { sfx('uiClick'); G.exitGame(); } }, 'Exit')));
  const s = el('div', { class: 'screen title' }, el('div', { class: 'titletop' }, el('div', { class: 'logo' }, 'WICKBOUND'), el('div', { class: 'sublogo' }, 'CHAPTER ONE · THE HOLLOW LANTERN')), menu,
    el('div', { class: 'foot' }, 'An isometric action RPG roguelike · keyboard, mouse, touch & gamepad · everything you see and hear is generated in your browser' + (G.offlineReady ? ' · offline ready' : '')));
  screenRoot().textContent = ''; screenRoot().append(s);
  setTimeout(() => focusFirst(s), 50);
}
G.toTitle = () => { if (G.duelAbort) G.duelAbort(); if (G.steadOff) G.steadOff(); save(); titleScreen(); };
// Exit leaves the game for the host site's home page. The site root is the one absolute path the game uses.
G.exitGame = () => { if (G.player) { if (G.duelAbort) G.duelAbort(); if (G.steadOff) G.steadOff(); save(); } location.href = '/'; };
function helpPanel() {
  panel({ title: 'How to Play', cls: 'mid', build: (b) => { b.append(el('div', { class: 'help' },
    el('p', {}, 'You are a Wickbearer. Explore the island of Vael, fight what the Gloam has twisted, and relight three Beacons before facing the Lantern King.'),
    el('p', {}, el('b', { class: 'gold' }, 'Fight: '), 'attack, dodge-roll through red warnings, use skills, drink your flask. Watch for the word WEAK.'),
    el('p', {}, el('b', { class: 'gold' }, 'Grow: '), 'level up, mix skills from three disciplines, hunt loot, upgrade it at the smith.'),
    el('p', {}, el('b', { class: 'gold' }, 'Breathe: '), 'fish, cook, befriend beasts, play Kindle at the tavern, read the old tablets — and claim the old steading east of the village to farm it and build a home.'),
    el('p', { class: 'dim' }, 'Keyboard: WASD move · J/click attack · Space roll · 1-4 skills · Q flask · E interact · R companion · B build (at your steading) · I/K/M/L/P menus. Gamepad and touch are fully supported — controls appear on screen.'))); } });
}
let shuffled = false;
function originScreen() {
  G.screen = 'origin';
  const mk = (k) => { const o = ORIGINS[k]; const cv = el('canvas', { width: 20, height: 28 }); cv.getContext('2d').drawImage(G.S.human[o.spr].fr.idle[0].c, 0, 0); return el('button', { class: 'btn origin', 'data-autofocus': k === 'blade', onclick: () => { sfx('uiClick'); introScreen(k, shuffled ? 1 + Math.floor(Math.random() * 1e9) : undefined); } }, cv, el('div', {}, el('b', {}, o.name), el('br'), el('small', {}, o.desc))); };
  const s = el('div', { class: 'screen dark' }, el('div', { class: 'bigtitle' }, 'WHO CARRIES THE LANTERN?'), el('p', { class: 'dim', style: { margin: 0 } }, 'This only sets your first weapon and skill. Every path stays open.'), el('div', { class: 'origins' }, mk('blade'), mk('ember'), mk('hunt')),
    el('div', { class: 'row' }, el('button', { class: 'btn small', title: 'Shuffled worlds keep the story but reshape the land, the dungeons and where things hide.', onclick: (e) => { shuffled = !shuffled; e.target.textContent = 'World: ' + (shuffled ? 'Shuffled — new land, new dungeons' : 'Canonical'); sfx('uiClick'); } }, 'World: ' + (shuffled ? 'Shuffled — new land, new dungeons' : 'Canonical')), el('button', { class: 'btn small', onclick: () => titleScreen() }, 'Back')));
  screenRoot().textContent = ''; screenRoot().append(s); setTimeout(() => focusFirst(s), 50);
}
function introScreen(origin, seed) {
  G.screen = 'intro';
  let i = 0;
  const text = el('div', { class: 'crawl' }, el('p', {}, INTRO[0]));
  const go = () => { G.titleWorld = false; newGame(origin, 'Wickbearer', { seed }); };
  const next = el('button', { class: 'btn gold', 'data-autofocus': true, onclick: () => { i++; sfx('uiClick'); if (i >= INTRO.length) go(); else { text.textContent = ''; text.append(el('p', {}, INTRO[i])); if (i === INTRO.length - 1) next.textContent = 'Wake'; } } }, 'Continue ▸');
  const s = el('div', { class: 'screen dark' }, text, el('div', { class: 'row' }, next, el('button', { class: 'btn small', onclick: go }, 'Skip')));
  screenRoot().textContent = ''; screenRoot().append(s); setTimeout(() => focusFirst(s), 50);
}

// ---------------------------------------------------------------- per-frame game logic
let zoneT = 0, saveT = 45, exploreT = 0, focusT = 0;
function updateZone(dt) {
  zoneT -= dt; if (zoneT > 0) return; zoneT = 0.5;
  const m = G.map, p = G.player;
  if (!m.outdoor) return;
  const home = m.atStead && m.atStead(p.x, p.y, 2);
  const b = home ? 'stead' : m.biomeAt(p.x, p.y);
  const B = BIOMES[b] || BIOMES.meadow;
  if (G.zoneName !== B.name) { const first = G.zoneName === null; G.zoneName = B.name; G.biome = b; if (!first || b !== 'village') banner('', B.name, 'zone', b === 'village' ? 'A safe haven' : home ? (G.flags.camp_stead ? 'Home' : 'An abandoned steading') : `Levels ${B.lvl[0]}–${B.lvl[1]}` + (G.worldTier ? ' · scaled to you' : '')); }
  if (!G.boss && !G.steadSiege) music(b === 'village' || (home && G.flags.camp_stead) ? 'village' : isNight() && (b === 'meadow' || b === 'fields' || b === 'beach') ? 'night' : B.music);
  const night = isNight();
  G.weather = b === 'marsh' ? { type: 'rain', amount: 1 } : b === 'peaks' ? { type: 'snow', amount: 0.8 } : b === 'ash' ? { type: 'ash', amount: 0.7 } : b === 'forest' ? { type: night ? 'firefly' : 'leaf', amount: 0.25 } : night && b !== 'village' && !home ? { type: 'firefly', amount: 0.3 } : (b === 'meadow' || b === 'fields') ? { type: 'leaf', amount: 0.08 } : null;
  if (night && !G._wasNight && b !== 'village' && !home) hint('night');
  G._wasNight = night;
  if (isActive('m_spire') && dist(p.x, p.y, m.pois.campAsh[0], m.pois.campAsh[1]) < 9) questEvent('reach', { poi: 'campAsh' });
}
function updateFocus() {
  const p = G.player, m = G.map;
  { const tg = G.rift ? null : trackTarget(); G.questDir = tg && tg.map === m.id ? { a: Math.atan2(tg.y - p.y, tg.x - p.x), d: dist(p.x, p.y, tg.x, tg.y) } : null; }
  let best = null, bd = 1e9;
  for (const it of m.inter) {
    if (!it.use || it.hidden) continue;
    const d = dist(p.x, p.y, it.x, it.y);
    if (d > (it.reach || 1.9)) continue;
    const pr = typeof it.prompt === 'function' ? it.prompt() : it.prompt;
    if (!pr) continue;
    if (d < bd) { bd = d; best = it; }
  }
  G.focus = best;
  const tt = tameTarget();
  if (tt && p.mats.charm > 0) hint('tame');
}
function tick(dt) {
  const p = G.player;
  G.frame++;
  G.time += dt;
  G.dayTime = (G.dayTime + dt / DAY_LEN) % 1;
  if (G.moveMarker && G.moveMarker.t > 0) G.moveMarker.t -= dt;
  if (G.assistTick) G.assistTick(dt);
  if (G.steadTick) G.steadTick(dt);
  p.update(dt);
  for (const e of G.ents) e.update(dt);
  if (G.ents.some((e) => e.gone)) G.ents = G.ents.filter((e) => !e.gone);
  updateCombat(dt);
  updateDrops(dt);
  updateSpawner(dt);
  if (G.rift) updateRift(dt);
  updateZone(dt);
  focusT -= dt; if (focusT <= 0) { focusT = 0.1; updateFocus(); }
  if (!p.dead && !G.cutscene) {
    if (consume('interact') && G.focus) G.interactWith(G.focus);
    if (consume('pet')) { if (!tryTame()) { if (G.pet && !G.pet.dead && G.pet.ability && G.pet.abCd <= 0) { const t = p.target && !p.target.dead ? p.target : null; G.pet.useAbility(t, t ? Math.atan2(t.y - G.pet.y, t.x - G.pet.x) : 0); } else floater(p.x, p.y, G.pet ? 'NOT READY' : 'NO COMPANION', '#9a8fa8'); } }
  }
  exploreT -= dt; if (exploreT <= 0) { exploreT = 0.3; explore(G.map, p.x, p.y, G.map.outdoor ? 12 : 9, G.map.outdoor); }
  saveT -= dt; if (saveT <= 0) { saveT = 60; if (G.map.outdoor && G.time - (p.combatT || -99) > 6 && !p.dead) save(); }
  // camera
  const lead = p.moving && !p.roll ? 0.9 : 0;
  const duo = G.coopCam ? G.coopCam(p) : null; // couch co-op: frame both heroes
  // build mode: the view follows the build cursor, held a little high because the palette covers the bottom of the screen
  const bc = G.building && G.buildCam;
  const tx = bc ? bc[0] + 2.2 : duo ? duo[0] : p.x + Math.cos(p.facing) * lead, ty = bc ? bc[1] + 2.2 : duo ? duo[1] : p.y + Math.sin(p.facing) * lead;
  const k = 1 - Math.exp(-dt * 7);
  R.cx = lerp(R.cx, tx, k); R.cy = lerp(R.cy, ty, k);
}
function menuKeys() {
  if (G.mode !== 'play' || G.screen) return;
  for (const a of ['inv', 'skills', 'map', 'quests', 'pets', 'cards', 'help']) if (consume(a)) { if (!uiOpen()) G.openMenu(a); }
  if (consume('pause')) { if (!uiOpen()) G.openMenu('system'); }
}
let last = 0, acc = 0;
const STEP = 1 / 60;
function simulate(sec) { // advance the simulation by sec seconds (used by the loop and by agents)
  let n = Math.round(sec / STEP);
  while (n-- > 0) {
    pollInput(STEP); uiNav();
    if (G.uiTick) G.uiTick(STEP);
    if (G.mode === 'play' || G.mode === 'dead') {
      const paused = (uiOpen() || G.screen) && !G.netActive;
      if (G.hitstop > 0 && !paused) { G.hitstop -= STEP; updateHUD(STEP); continue; } // keep buffered presses through the freeze
      else if (!paused) { tick(STEP); updateDuel(STEP); updateCoop(STEP); updateHUD(STEP); updateNet(STEP); }
      else { updateNet(STEP); updateDuel(STEP); }
      menuKeys();
    } else if (G.mode === 'title') { G.time += STEP; const a = G.time * 0.05; R.cx = WORLD_C + Math.cos(a) * 7; R.cy = WORLD_C + Math.sin(a) * 7; }
    endFrame();
  }
}
G.simulate = simulate;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (t - last) / 1000); last = t;
  R.fps = lerp(R.fps, 1 / Math.max(0.001, dt), 0.05);
  if (!G.agentMode) {
    acc += dt * (G.speed || 1);
    let steps = 0;
    while (acc >= STEP && steps < 6) { simulate(STEP); acc -= STEP; steps++; }
    if (steps === 6) acc = 0;
  } else { pollInput(0); uiNav(); endFrame(); }
  render(dt);
}

async function boot() {
  migrateStorage();
  try { Object.assign(G.settings, JSON.parse(localStorage.getItem(SET_KEY) || '{}')); } catch (e) { /* ignore */ }
  const q = new URLSearchParams(location.search);
  if (q.has('agent')) G.agentMode = q.get('agent') !== '0';
  R.zoom = G.settings.zoom || 1;
  G.S = { ...buildWorldSprites(), ...buildCharSprites() };
  buildIcons(G.S);
  buildSteadSprites(G.S);
  defineObjects(G.S);
  const cv = document.getElementById('game');
  initRender(cv);
  initInput(cv, { onGesture: audioInit });
  initUI(); initDialogs(); initActivities(); initArena(); initRift(); initDuel(); initCoop(); initNet(); initStead(); initAgent({ newGame, loadGame, save, simulate, titleScreen });
  await Promise.all([loadAudio(), initKindle()]);
  applyVolumes();
  document.addEventListener('visibilitychange', () => { audioSuspend(document.hidden); if (document.hidden) save(); });
  window.addEventListener('beforeunload', () => save());
  if (document.fonts && document.fonts.load) { try { await Promise.race([document.fonts.load('1rem Pixelify'), new Promise((r) => setTimeout(r, 1200))]); } catch (e) { /* ignore */ } }
  resize();
  titleScreen();
  if (q.has('new')) { G.titleWorld = false; newGame(q.get('new') || 'blade', 'Wickbearer', { quiet: q.has('quiet'), seed: +q.get('seed') || undefined }); }
  else if (q.has('continue') && readSave()) { G.titleWorld = false; loadGame(); }
  requestAnimationFrame((t) => { last = t; requestAnimationFrame(frame); });
  const ld = document.getElementById('loading'); ld.classList.add('out'); setTimeout(() => ld.remove(), 600);
  G.ready = true;
  initOffline();
}
// Offline play: a service worker caches the game's files; the page tells it what it loaded.
function initOffline() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  const here = location.origin + location.pathname;
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (!e.data || !e.data.offlineReady) return;
    G.offlineReady = true;
    const f = document.querySelector('.title .foot'); if (f && !f.dataset.off) { f.dataset.off = 1; f.append(' · offline ready'); }
  });
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then((reg) => {
    const dir = new URL('./', here).href; // only this game's own folder goes in its cache: the origin is shared
    const files = [...new Set([here, new URL('manifest.webmanifest', here).href, ...performance.getEntriesByType('resource').map((r) => r.name.split('#')[0]).filter((u) => u.startsWith(dir) && !u.endsWith('/sw.js'))])];
    if (reg.active) reg.active.postMessage({ cache: files });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }).catch(() => { /* offline support is optional */ });
}
boot().catch((e) => { console.error(e); const m = document.getElementById('load-msg'); if (m) m.textContent = 'Failed to start: ' + e.message; });
export { TAU, clamp, rand, SKILLS, PASSIVES, ITEMS, QUESTS, isDone, heal, mapImage, invalidateChunks, inDialog };
