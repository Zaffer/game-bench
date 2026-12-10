// Gloam Rifts: the roguelike endgame. Procedural floors, run-only boons, scaling tiers, a guardian at the bottom.
import { G } from './state.js';
import { el, RNG, rand, randInt, chance, pick, rng, dist } from './util.js';
import { genDungeon, roomFreeSpot, WORLD_C } from './world.js';
import { SPAWNS, MON } from './data.js';
import { panel, toast, banner, ic, closeAll, focusFirst } from './ui.js';
import { sfx, stinger, music } from './snd.js';
import { mkInter, removeInter } from './content.js';
import { questEvent } from './quests.js';
import { rollItem, dropItem, dropGold, spawnDrop, makeItem, randomLegend } from './items.js';
import { burst, addFx, shake, floater } from './combat.js';

export const BOONS = {
  emberheart: { name: 'Ember Heart', desc: '+30% damage.', fx: { dmgMult: 1.3 } },
  stoneblood: { name: 'Stoneblood', desc: '+35% maximum life.', fx: { hpMult: 1.35 } },
  quickwick: { name: 'Quickwick', desc: 'Skills recharge 30% faster.', fx: { cdMult: 0.7 } },
  siphon: { name: 'Siphon', desc: 'Kills heal 4% of your life.', fx: { healOnKill: 0.04 } },
  stormtouched: { name: 'Stormtouched', desc: 'Your hits can arc lightning to nearby foes.', fx: { sparkOnHit: 1 } },
  cinderbrand: { name: 'Cinderbrand', desc: 'Your hits set enemies ablaze.', fx: { burnOnHit: 1 } },
  deathbloom: { name: 'Deathbloom', desc: 'Slain enemies burst, harming others.', fx: { explodeOnKill: 0.9 } },
  vampire: { name: 'Vampire\'s Vow', desc: 'Heal for 4% of damage dealt.', fx: { leech: 0.04 } },
  featherstep: { name: 'Featherstep', desc: '+20% move speed, +40 stamina.', fx: { move: 20, stam: 40 } },
  keenedge: { name: 'Keen Edge', desc: '+15% crit chance, +50% crit damage.', fx: { crit: 15, critDmg: 50 } },
  deepflask: { name: 'Deep Flask', desc: '+2 flask charges, refilled now.', fx: { flask: 2 } },
  thrift: { name: 'Thrift', desc: 'Skills cost 45% less mana.', fx: { costMult: 0.55 } },
  glass: { name: 'Glass Lantern', desc: '+65% damage, but you take 30% more.', fx: { dmgMult: 1.65, dmgTaken: 1.3 } },
  secondwind: { name: 'Second Wind', desc: 'Once this run, rise from death at half life.', fx: { revive: 1 } },
  packleader: { name: 'Pack Leader', desc: 'Your companion deals +80% damage.', fx: { pet: 80 } },
  scholar: { name: 'Scholar\'s Flame', desc: '+40% skill power.', fx: { skill: 40 } },
};
const CURSES = {
  swift: { name: 'Frenzied', desc: 'Monsters move 25% faster.', mods: { spd: 1.25 } },
  brutal: { name: 'Brutal', desc: 'Monsters deal 30% more damage.', mods: { dmg: 1.3 } },
  hardy: { name: 'Hardy', desc: 'Monsters have 40% more life.', mods: { hp: 1.4 } },
  dim: { name: 'Dim', desc: 'Your lantern barely holds the dark.', mods: { light: 0.6 } },
  elite: { name: 'Champions', desc: 'Far more elite monsters.', mods: { elite: 3 } },
};
const GUARDIANS = ['thornmother', 'brinemaw', 'warden', 'lanternking'];

function buildFloor() {
  const rf = G.rift, p = G.player;
  const last = rf.floor >= rf.floors;
  const m = genDungeon('rift', { theme: 'rift', seed: (Math.random() * 1e9) | 0, rooms: last ? 4 : 6, size: last ? 46 : 50, boss: last, bossRoom: 15, name: `Gloam Rift · Tier ${rf.tier}` });
  m.fixedLevel = rf.level; m.dangerLevel = rf.level; m.dark = Math.min(0.9, 0.7 + (rf.mods.light ? 0.1 : 0));
  const r = new RNG((Math.random() * 1e9) | 0);
  const th = '#c8a8ff';
  for (const room of m.rooms) m.lights.push({ x: room.cx + 0.5, y: room.cy + 0.5, r: room.tag === 'boss' ? 9 : 4.5, c: th, i: room.tag === 'boss' ? 0.5 : 0.35 });
  let group = 1, count = 0;
  const rooms = m.rooms.filter((x) => x.tag === 'room');
  for (const room of rooms) {
    const packs = room.w * room.h > 70 ? 2 : 1;
    for (let k = 0; k < packs; k++) {
      const [mid, , lo, hi] = r.weighted(SPAWNS.rift.map((e) => [e, e[1]]));
      const n = r.int(lo, hi);
      const elite = r.chance(0.18 * (rf.mods.elite || 1)) && k === 0;
      for (let i = 0; i < n; i++) { const f = roomFreeSpot(m, room, r); m.spawns.push({ x: f[0], y: f[1], mon: mid, group, elite: elite && i === 0, respawn: 1e9 }); count++; }
      group++;
    }
  }
  rf.need = Math.max(4, Math.round(count * 0.75)); rf.kills = 0; rf.progress = 0; rf.exitOpen = false; rf.bossUp = false;
  if (last) {
    const id = pick(GUARDIANS);
    const br = m.bossRoom;
    if (id === 'lanternking') for (const [dx, dy] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) mkInter(m, { kind: 'brazier', king: true, x: br.cx + 0.5 + dx, y: br.cy + 0.5 + dy, solid: 1, lit: true, light: 4, label: 'BRAZIER', lh: 26, prompt: function () { return this.lit ? '' : 'Relight the brazier'; }, use: (it) => { if (!it.lit) { it.lit = true; it.light = 4; sfx('campfire'); } } });
    m.spawns.push({ x: br.cx + 0.5, y: br.cy + 0.5, mon: id, level: rf.level, once: true, boss: true, tag: 'riftboss', onSpawn: (e) => { e.name = 'Riftbound ' + e.name.replace(/^(The|Old) /, ''); e.maxHp = Math.round(e.maxHp * 0.55); e.hp = e.maxHp; } });
  }
  m.refreshAllSolid();
  G.maps.rift = m;
  G.enterMap(m, m.pois.start[0] + 0.5, m.pois.start[1] + 0.5);
  p.lightR = 5.2 * (rf.mods.light || 1);
  banner(`GLOAM RIFT · TIER ${rf.tier}`, last ? 'The Guardian\'s Hollow' : `Floor ${rf.floor} of ${rf.floors}`, 'warn', rf.curses.length ? rf.curses.map((c) => CURSES[c].name).join(' · ') : 'Purge the Gloam to open the way');
}
function openExit() {
  const rf = G.rift, m = G.map, p = G.player;
  if (rf.exitOpen) return;
  rf.exitOpen = true;
  const f = m.nearestFree(p.x + 1.5, p.y + 1.5, 4);
  mkInter(m, { kind: 'entrance', look: 'portal', x: f[0], y: f[1], reach: 1.8, light: 4, lightCol: '#8a52c4', label: 'DEEPER', lh: 40, prompt: 'Descend', use: () => nextFloor(), mapIcon: 'dungeon', seen: true });
  sfx('portal'); stinger('discover');
  banner('THE WAY OPENS', 'A portal tears open beside you', 'camp');
}
function nextFloor() {
  const rf = G.rift;
  offerBoon(() => { rf.floor++; buildFloor(); });
}
function offerBoon(then) {
  const rf = G.rift, p = G.player;
  const pool = Object.keys(BOONS).filter((k) => !rf.taken.includes(k) && !(k === 'packleader' && !p.pets.length));
  const picks = rng.shuffle(pool).slice(0, 3);
  panel({ title: 'The Rift Offers a Boon', cls: 'mid', locked: true, noClose: true, build: (b, api) => {
    const row = el('div', { class: 'boons' });
    picks.forEach((k, i) => row.append(el('button', { class: 'btn boon', 'data-k': 'boon' + i, 'data-autofocus': i === 0, onclick: () => { takeBoon(k); api.modal.locked = false; api.close(); then(); } }, el('b', {}, BOONS[k].name), el('small', {}, BOONS[k].desc))));
    b.append(el('p', { class: 'dim', style: { textAlign: 'center', margin: '0 0 0.8rem' } }, 'Choose one. It lasts until you leave the Rift.'), row, rf.taken.length ? el('p', { class: 'dim', style: { textAlign: 'center', fontSize: '0.82rem' } }, 'Held: ' + rf.taken.map((k) => BOONS[k].name).join(', ')) : null);
  } });
}
function takeBoon(k) {
  const rf = G.rift, p = G.player;
  rf.taken.push(k);
  const fx = BOONS[k].fx;
  for (const key in fx) { if (key === 'dmgMult' || key === 'hpMult' || key === 'cdMult' || key === 'costMult' || key === 'dmgTaken') rf.boons[key] = (rf.boons[key] || 1) * fx[key]; else rf.boons[key] = (rf.boons[key] || 0) + fx[key]; }
  const hpFrac = p.hp / p.maxHp;
  p.recalc(); p.hp = Math.max(p.hp, Math.round(p.maxHp * hpFrac));
  if (k === 'deepflask') p.flask = p.flaskMax;
  sfx('buff'); toast('Boon: ' + BOONS[k].name, 'quest');
}
function victory(boss) {
  const rf = G.rift, p = G.player, m = G.map;
  rf.won = true;
  const shards = 4 + rf.tier * 3;
  stinger('victory'); banner('RIFT SEALED', `Tier ${rf.tier} conquered`, 'beacon', rf.tier >= (G.riftBest || 0) + 1 ? `Tier ${rf.tier + 1} unlocked` : '');
  spawnDrop(boss.x, boss.y, { kind: 'mat', id: 'shard', amount: shards });
  dropGold(boss.x, boss.y, Math.round((60 + rf.level * 14) * (1 + rf.tier * 0.3)));
  const n = 2 + Math.floor(rf.tier / 3);
  for (let i = 0; i < n; i++) dropItem(boss.x, boss.y, rollItem(rf.level + 1, { mf: p.stats.mf + rf.tier * 15, bonus: 0.6 + rf.tier * 0.08, minRarity: 2 }));
  if (chance(Math.min(0.9, 0.12 + rf.tier * 0.06))) dropItem(boss.x, boss.y, makeItem({ legend: randomLegend(), ilvl: rf.level + 1 }));
  G.riftBest = Math.max(G.riftBest || 0, rf.tier);
  G.riftsWon = (G.riftsWon || 0) + 1;
  questEvent('rift', {});
  const br = m.bossRoom;
  mkInter(m, { kind: 'exit', x: br.cx + 0.5, y: br.cy + 4.5, use: () => G.endRift(true), prompt: 'Return to Emberrest', light: 3, lightCol: '#f29a4a', mapIcon: 'exit', seen: true });
}
export function updateRift() {
  const rf = G.rift; if (!rf) return;
  if (!rf.exitOpen && rf.floor < rf.floors && rf.progress >= 1) openExit();
}

export function initRift() {
  G.riftKill = (t) => {
    const rf = G.rift; if (!rf) return;
    if (t.tag === 'riftboss') { victory(t); return; }
    if (t.summoned) return;
    rf.kills++; rf.progress = Math.min(1, rf.kills / rf.need);
  };
  G.startRift = (tier) => {
    const p = G.player;
    closeAll();
    const curses = [];
    const pool = Object.keys(CURSES);
    const nC = tier >= 6 ? 2 : tier >= 2 ? 1 : 0;
    for (let i = 0; i < nC; i++) curses.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    const mods = { hp: 1 + 0.14 * (tier - 1), dmg: 1 + 0.09 * (tier - 1) };
    for (const c of curses) for (const k in CURSES[c].mods) mods[k] = (mods[k] || 1) * CURSES[c].mods[k];
    G.rift = { tier, floor: 1, floors: 3, boons: {}, taken: [], curses, mods, level: Math.min(60, p.level + Math.floor((tier - 1) / 2)), progress: 0, kills: 0, need: 1, startHp: p.hp };
    G.returnPt = { x: p.x, y: p.y };
    p.cheatDeath = () => { const b = G.rift && G.rift.boons; if (b && b.revive > 0) { b.revive--; p.hp = Math.round(p.maxHp * 0.5); p.iframes = 2; floater(p.x, p.y, 'SECOND WIND', '#f8c96a', { scale: 2, life: 1.5 }); burst(p.x, p.y, 12, ['#f8c96a', '#ffffff'], 30, 5); sfx('heal'); return true; } return false; };
    sfx('portal'); music('rift');
    buildFloor();
  };
  G.endRift = (won) => {
    const p = G.player;
    G.rift = null; delete G.maps.rift; p.cheatDeath = null; p.lightR = 5.2;
    p.recalc(); p.hp = Math.min(p.hp, p.maxHp); if (p.hp <= 0) p.hp = p.maxHp;
    const w = G.maps.world, it = w.inter.find((i) => i.id === 'riftstone');
    G.enterMap(w, it.x + 1.5, it.y + 1.2, { keepSpawns: true });
    if (!won) toast('The Rift closes behind you. Its boons fade.', 'info');
    G.save();
  };
  G.openRift = () => {
    const p = G.player;
    const unlocked = (G.flags.beacons || 0) >= 1 || G.flags.ending;
    if (!unlocked) { G.talk({ who: 'The Dormant Stone', lines: ['A tall stone, cold and veined with violet. It hums very faintly, like something asleep.', '(Perhaps it will wake when a Beacon burns.)'] }); return; }
    const maxTier = G.flags.ending ? Math.min(30, (G.riftBest || 0) + 1) : 1;
    let tier = maxTier;
    panel({ title: 'The Riftstone', cls: 'mid', icon: 'shard', build: (b, api) => {
      const info = el('div', { class: 'box' });
      const draw = () => { info.textContent = ''; info.append(el('h3', {}, `Tier ${tier}`), el('div', {}, `Monster level ${Math.min(60, p.level + Math.floor((tier - 1) / 2))} · +${Math.round(14 * (tier - 1))}% life, +${Math.round(9 * (tier - 1))}% damage`), el('div', { class: 'dim', style: { fontSize: '0.85rem' } }, tier >= 6 ? 'Two random curses.' : tier >= 2 ? 'One random curse.' : 'No curses.'), el('div', { class: 'gold', style: { fontSize: '0.9rem', marginTop: '0.3rem' } }, `Reward: ${4 + tier * 3} Rift Shards, rare+ gear, ${Math.round(Math.min(90, 12 + tier * 6))}% legendary chance`)); };
      draw();
      const sel = el('div', { class: 'row' }, el('button', { class: 'btn', 'data-k': 'tdn', onclick: () => { tier = Math.max(1, tier - 1); draw(); } }, '◂'), el('b', { class: 'gold grow', style: { textAlign: 'center', fontSize: '1.2rem' } }, 'Choose depth'), el('button', { class: 'btn', 'data-k': 'tup', onclick: () => { tier = Math.min(maxTier, tier + 1); draw(); } }, '▸'));
      b.append(el('div', { class: 'cols' }, el('div', { class: 'col' }, el('p', { style: { margin: 0 } }, 'Step through, and the Rift will shape itself around you: three floors, never the same twice. Purge each floor to descend, choose a boon between them, and slay the Guardian at the bottom.'), el('p', { class: 'dim', style: { margin: 0, fontSize: '0.85rem' } }, 'Fall, and the run ends — but everything you picked up is yours.' + (G.flags.ending ? '' : ' Deeper tiers open after the chapter\'s end.')), sel, info, el('button', { class: 'btn gold', 'data-k': 'enter', 'data-autofocus': true, style: { minHeight: '3rem', fontSize: '1.15rem' }, onclick: () => { api.close(); G.startRift(tier); } }, 'Enter the Rift')),
        el('div', { class: 'col fix' }, el('div', { class: 'box', style: { fontSize: '0.85rem' } }, el('h3', {}, 'Record'), el('div', {}, `Deepest tier sealed: ${G.riftBest || 0}`), el('div', {}, `Rifts sealed: ${G.riftsWon || 0}`), el('div', {}, `Rift Shards: ${p.mats.shard || 0}`), el('div', { class: 'dim', style: { marginTop: '0.3rem' } }, 'Trade shards with Sil for legendary caches.')))));
    } });
  };
}
export { removeInter, randInt, dist, MON, WORLD_C, addFx, shake, ic, focusFirst };
