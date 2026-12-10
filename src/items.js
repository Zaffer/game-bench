// Loot: item generation, naming, tooltips, drops on the ground.
import { G } from './state.js';
import { WEAPONS, ARMORS, RARITY, AFFIX, LEGENDS, ITEMS, FAM_DROPS, wpnScale, SLOT_NAMES } from './data.js';
import { rand, randInt, chance, pick, rng, dist, clamp } from './util.js';
import { floater, burst, addFx, part } from './combat.js';
import { sfx, sfxAt, stinger } from './snd.js';
import { spr, text as drawText, addGlow } from './render.js';
import { P } from './pixel.js';

let uid = 1;
export const newUid = () => 'i' + (uid++) + '_' + Math.floor(rand(1e6)).toString(36);
const armorScale = (L) => 1 + 0.25 * (L - 1);
const STAFF_ELEMS = ['fire', 'frost', 'storm', 'gloam'];

export function affixValue(key, ilvl, roll = rand(0.82, 1.15)) {
  const a = AFFIX[key];
  return Math.max(1, Math.round((a.b + a.g * (ilvl - 1)) * roll));
}
function rollAffixes(slot, n, ilvl, exclude = []) {
  const pool = Object.keys(AFFIX).filter((k) => (!AFFIX[k].slots || AFFIX[k].slots.includes(slot)) && !exclude.includes(k));
  const out = [];
  for (let i = 0; i < n && pool.length; i++) {
    const k = pool.splice(Math.floor(rand(pool.length)), 1)[0];
    out.push([k, affixValue(k, ilvl)]);
  }
  return out;
}

// o: { slot, base, ilvl, rarity, legend }
export function makeItem(o = {}) {
  const ilvl = Math.max(1, Math.round(o.ilvl || 1));
  if (o.legend) {
    const L = LEGENDS[o.legend];
    const it = { uid: newUid(), slot: L.slot, rarity: 4, ilvl, up: 0, legend: o.legend, name: L.name, power: L.power, aff: L.affixes.map((k) => [k, affixValue(k, ilvl, 1.15)]) };
    if (L.slot === 'weapon') { it.base = L.base; const w = WEAPONS[L.base]; const s = wpnScale(ilvl) * RARITY[4].mult; it.dmg = [Math.round(w.dmg[0] * s), Math.round(w.dmg[1] * s)]; if (w.magic) it.elem = L.elem || 'storm'; }
    else if (ARMORS[L.slot]) { const b = ARMORS[L.slot].filter((a) => a.armor).slice(-1)[0]; if (b) it.armor = Math.round(b.armor * armorScale(ilvl) * RARITY[4].mult); it.base = L.base; }
    it.icon = iconFor(it);
    return it;
  }
  const slot = o.slot || rng.weighted([['weapon', 30], ['helm', 14], ['armor', 16], ['boots', 14], ['ring', 14], ['charm', 12]]);
  const rarity = o.rarity ?? 0;
  const R = RARITY[rarity];
  const it = { uid: newUid(), slot, rarity, ilvl, up: 0, aff: [] };
  let baseName;
  if (slot === 'weapon') {
    const base = o.base || rng.weighted([['sword', 22], ['greatsword', 11], ['axe', 12], ['dagger', 13], ['spear', 11], ['hammer', 8], ['bow', 14], ['staff', 14]]);
    const w = WEAPONS[base];
    it.base = base; baseName = w.name;
    const s = wpnScale(ilvl) * R.mult * rand(0.95, 1.05);
    it.dmg = [Math.max(1, Math.round(w.dmg[0] * s)), Math.max(2, Math.round(w.dmg[1] * s))];
    if (w.magic) { it.elem = o.elem || pick(STAFF_ELEMS); baseName = { fire: 'Ember Staff', frost: 'Rime Staff', storm: 'Storm Staff', gloam: 'Dusk Staff' }[it.elem]; }
  } else {
    const list = ARMORS[slot].filter((a) => !a.tier || a.tier <= ilvl + 2);
    const b = o.base !== undefined && ARMORS[slot][o.base] ? ARMORS[slot][o.base] : pick(list);
    it.base = ARMORS[slot].indexOf(b); baseName = b.name;
    if (b.armor) it.armor = Math.max(1, Math.round(b.armor * armorScale(ilvl) * R.mult));
    it.innate = {};
    if (b.mp) it.innate.mp = Math.round(b.mp * (1 + 0.12 * (ilvl - 1)));
    if (b.crit) it.innate.crit = b.crit; if (b.move) it.innate.move = b.move;
  }
  it.aff = rollAffixes(slot, R.affixes, ilvl);
  // name: prefix/suffix from strongest affixes
  let name = baseName;
  if (it.aff.length) {
    const a0 = AFFIX[it.aff[0][0]];
    if (rarity >= 3) name = pick(['Dawn', 'Ember', 'Hollow', 'Wick', 'Storm', 'Grim', 'Bright', 'Ash', 'Thorn', 'Tide', 'Moon', 'Star']) + pick(['fang', 'ward', 'song', 'bane', 'call', 'mark', 'vow', 'keep', 'rest', 'spite', 'gleam', 'bloom']) + ', ' + a0.pre + ' ' + baseName;
    else if (it.aff.length >= 2) name = a0.pre + ' ' + baseName + ' ' + AFFIX[it.aff[1][0]].suf;
    else name = chance(0.5) ? a0.pre + ' ' + baseName : baseName + ' ' + a0.suf;
  }
  it.name = name;
  it.icon = iconFor(it);
  return it;
}
export function iconFor(it) {
  if (it.slot === 'weapon') return it.base === 'staff' ? 'staff_' + (it.elem || 'gloam') : it.base;
  return it.slot;
}
export const upMult = (it) => 1 + 0.1 * (it.up || 0);
export function itemDmg(it) { const m = upMult(it); return [Math.round(it.dmg[0] * m), Math.round(it.dmg[1] * m)]; }
export function itemArmor(it) { return it.armor ? Math.round(it.armor * upMult(it)) : 0; }
export function affVal(it, i) { return Math.round(it.aff[i][1] * (1 + 0.05 * (it.up || 0))); }
export function itemTitle(it) { return it.name + (it.up ? ' +' + it.up : ''); }

// tooltip lines: [{t, c}]
export function itemLines(it) {
  const L = [];
  const R = RARITY[it.rarity];
  L.push({ t: `${R.name} ${it.slot === 'weapon' ? WEAPONS[it.base].name : SLOT_NAMES[it.slot]} · Lv ${it.ilvl}`, c: 'dim' });
  if (it.dmg) { const d = itemDmg(it), w = WEAPONS[it.base]; L.push({ t: `${d[0]}–${d[1]} damage`, c: 'big' }); L.push({ t: `${w.spd.toFixed(1)} attacks/s · ${((d[0] + d[1]) / 2 * w.spd).toFixed(0)} DPS${it.elem ? ' · ' + it.elem : ''}`, c: 'dim' }); L.push({ t: w.desc, c: 'flavor' }); }
  if (it.armor) L.push({ t: `${itemArmor(it)} armor`, c: 'big' });
  if (it.innate) { if (it.innate.mp) L.push({ t: `+${it.innate.mp} Mana`, c: '' }); if (it.innate.crit) L.push({ t: `+${it.innate.crit}% Crit Chance`, c: '' }); if (it.innate.move) L.push({ t: `+${it.innate.move}% Move Speed`, c: '' }); }
  it.aff.forEach((a, i) => L.push({ t: AFFIX[a[0]].n.replace('{v}', affVal(it, i)), c: 'aff' }));
  if (it.legend) { L.push({ t: LEGENDS[it.legend].text, c: 'legend' }); L.push({ t: '“' + LEGENDS[it.legend].lore + '”', c: 'flavor' }); }
  L.push({ t: `Sell: ${sellValue(it)}g`, c: 'dim' });
  return L;
}
export function sellValue(it) { return Math.round((6 + it.ilvl * 4) * [1, 2, 4, 8, 20][it.rarity] * (1 + 0.3 * (it.up || 0))); }
// rough power score to compare items of the same slot
export function itemScore(it) {
  if (!it) return 0;
  let s = 0;
  if (it.dmg) { const d = itemDmg(it); s += ((d[0] + d[1]) / 2) * WEAPONS[it.base].spd * 2.2; }
  if (it.armor) s += itemArmor(it) * 1.6;
  if (it.innate) s += (it.innate.mp || 0) * 0.3 + (it.innate.crit || 0) * 3 + (it.innate.move || 0) * 2;
  it.aff.forEach((a, i) => { const def = AFFIX[a[0]]; s += (affVal(it, i) / (def.b + def.g * (it.ilvl - 1))) * (4 + it.ilvl * 1.4); });
  if (it.legend) s += 12 + it.ilvl * 3;
  return s;
}

// ---- rolling drops -----------------------------------------------------------------------------------------
export function rollRarity(mf = 0, bonus = 0) {
  const m = 1 + mf / 100;
  const r = rand(1);
  const leg = 0.004 * m + bonus * 0.03, epic = 0.02 * m + bonus * 0.1, rare = 0.09 * m + bonus * 0.3, magic = 0.3 * m + bonus * 0.4;
  if (r < leg) return 4; if (r < leg + epic) return 3; if (r < leg + epic + rare) return 2; if (r < leg + epic + rare + magic) return 1;
  return 0;
}
export function randomLegend(slot) {
  const keys = Object.keys(LEGENDS).filter((k) => k !== 'stariron' && (!slot || LEGENDS[k].slot === slot));
  return pick(keys);
}
export function rollItem(level, o = {}) {
  let rarity = o.rarity ?? rollRarity(o.mf || 0, o.bonus || 0);
  if (o.minRarity) rarity = Math.max(rarity, o.minRarity);
  const ilvl = clamp(level + randInt(-1, 1), 1, 60);
  if (rarity === 4) return makeItem({ legend: o.legend || randomLegend(o.slot), ilvl });
  return makeItem({ slot: o.slot, base: o.base, ilvl, rarity });
}

// ---- drops on the ground ---------------------------------------------------------------------------------------
function dropRender(ctx, sx, sy) {
  const S = G.S;
  const bob = this.z > 0 ? 0 : Math.round(Math.sin(G.time * 4 + this.seed) * 1.2);
  if (this.kind === 'gold') { const ic = S.icon.coin; spr(ic, sx, sy - 2 + bob); if (this.amount > 30) spr(ic, sx + 3, sy - 1 + bob); if (this.amount > 120) spr(ic, sx - 3, sy + bob); }
  else if (this.kind === 'heart') { spr(S.icon.heartOrb, sx, sy - 3 + bob); addGlow(this.x, this.y, 6, 0.6, '#e0524a', 0.35); }
  else if (this.kind === 'item') {
    const col = RARITY[this.item.rarity].col;
    if (this.item.rarity >= 2) { ctx.globalAlpha = 0.35 + 0.15 * Math.sin(G.time * 5 + this.seed); ctx.fillStyle = col; ctx.fillRect(sx - 1, sy - 46, 2, 44); ctx.globalAlpha = 1; addGlow(this.x, this.y, 8, 0.9, col, 0.3); }
    spr(S.icon[this.item.icon] || S.icon.bag, sx, sy - 2 + bob);
  } else if (this.kind === 'mat' || this.kind === 'card') {
    spr(S.icon[this.kind === 'card' ? 'card' : (ITEMS[this.id] || {}).icon] || S.icon.bag, sx, sy - 2 + bob);
    if (this.kind === 'card') addGlow(this.x, this.y, 6, 0.6, '#f8c96a', 0.25);
  }
}
function dropOverhead(ctx, sx, sy) {
  if (this.kind !== 'item' && this.kind !== 'card') return;
  if (this.z > 0) return;
  const p = G.player; if (!p) return;
  const d = dist(p.x, p.y, this.x, this.y);
  if (this.kind === 'item' && (this.item.rarity >= 1 || d < 4)) drawText(this.item.name.length > 26 ? this.item.name.slice(0, 25) + '.' : this.item.name, sx, sy - 14, RARITY[this.item.rarity].col);
  else if (this.kind === 'card' && d < 5) drawText('KINDLE CARD', sx, sy - 14, '#f8c96a');
}
export function spawnDrop(x, y, o) {
  const a = rand(Math.PI * 2), v = rand(1.5, 3.5);
  const d = { x, y, z: 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rand(60, 100), t: 0, seed: rand(10), noShadow: true, render: dropRender, overhead: dropOverhead, ...o };
  G.drops.push(d);
  return d;
}
export function dropGold(x, y, amount) {
  const n = amount > 60 ? 3 : amount > 20 ? 2 : 1;
  for (let i = 0; i < n; i++) spawnDrop(x, y, { kind: 'gold', amount: Math.ceil(amount / n) });
}
export function dropItem(x, y, item) {
  const d = spawnDrop(x, y, { kind: 'item', item });
  if (item.rarity >= 4) { sfxAt('lootLegend', x, y); stinger('legendary'); addFx({ kind: 'beam', x, y, col: RARITY[4].col, life: 1.2, w: 5, h: 120 }); floater(x, y, 'LEGENDARY!', RARITY[4].col, { scale: 2, life: 1.6, z: 30 }); }
  else if (item.rarity >= 2) sfxAt(item.rarity >= 3 ? 'lootRare' : 'lootMagic', x, y);
  return d;
}
// called when a monster dies
export function monsterLoot(m) {
  const p = G.player, mf = (p.stats.mf || 0) + (G.rift ? 20 + G.rift.tier * 6 : 0), gf = p.stats.gf || 0;
  const L = m.level;
  const tier = m.boss ? (m.def.mini ? 2 : 3) : m.elite ? 1 : 0;
  if (m.def.noXp) return;
  // gold
  if (tier || chance(0.45)) dropGold(m.x, m.y, Math.round((3 + L * 1.6) * rand(0.6, 1.4) * [1, 4, 12, 25][tier] * (1 + gf / 100)));
  // gear
  const n = tier === 3 ? 4 : tier === 2 ? 3 : tier === 1 ? randInt(1, 2) : chance(0.13 + (G.worldTier || 0) * 0.02) ? 1 : 0;
  for (let i = 0; i < n; i++) {
    const it = rollItem(L, { mf, bonus: tier === 3 ? (i === 0 ? 1 : 0.5) : tier === 2 ? 0.5 : tier === 1 ? 0.25 : 0, minRarity: tier === 3 && i === 0 ? 2 : tier >= 1 && i === 0 ? 1 : 0 });
    dropItem(m.x, m.y, it);
  }
  // materials by family
  for (const [id, ch] of FAM_DROPS[m.def.fam] || []) if (chance(ch * (tier ? 2 : 1))) spawnDrop(m.x, m.y, { kind: 'mat', id, amount: tier >= 2 ? 3 : 1 });
  if (tier >= 1) spawnDrop(m.x, m.y, { kind: 'mat', id: 'essence', amount: tier >= 2 ? 4 : 1 });
  // health globe
  if (tier || chance(0.07)) spawnDrop(m.x, m.y, { kind: 'heart' });
  // kindle cards: each family drops its own
  if (G.cardsForFamily) {
    const ch = tier === 3 ? 1 : tier === 2 ? 0.6 : tier === 1 ? 0.3 : 0.045;
    if (chance(ch)) { const ids = G.cardsForFamily(m.def.fam); if (ids && ids.length) spawnDrop(m.x, m.y, { kind: 'card', id: pick(ids) }); }
  }
  if (G.rift && chance(tier ? 1 : 0.12)) spawnDrop(m.x, m.y, { kind: 'mat', id: 'shard', amount: tier ? 2 + G.rift.tier : 1 });
}

export function updateDrops(dt) {
  const p = G.player;
  if (!p) return;
  for (const d of G.drops) {
    d.t += dt;
    if (d.z > 0 || d.vz > 0) { d.z += d.vz * dt; d.vz -= 400 * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (!G.map.free(d.x, d.y, 0.1)) { d.x -= d.vx * dt; d.y -= d.vy * dt; d.vx = d.vy = 0; } if (d.z <= 0) { d.z = 0; d.vz = 0; d.vx = d.vy = 0; if (!G.map.free(d.x, d.y, 0.2)) { const f = G.map.nearestFree(d.x, d.y, 3); d.x = f[0]; d.y = f[1]; } } continue; }
    if (p.dead) continue;
    const dd = dist(p.x, p.y, d.x, d.y);
    const auto = d.kind !== 'item' || G.settings.autoLoot;
    if (!auto) { continue; }
    if (d.kind === 'heart' && p.hp >= p.maxHp) continue;
    if (d.kind === 'item' && p.inv.length >= p.bagSize) { if (dd < 1 && (p.lastFullMsg || 0) < G.time - 3) { p.lastFullMsg = G.time; floater(p.x, p.y, 'BAG FULL', '#e0524a'); } continue; }
    const range = d.kind === 'item' ? 1.3 : 2.6 + (p.stats.pickup || 0);
    if (dd < range && d.t > 0.35) { // magnet
      const sp = Math.max(6, 14 - dd * 3) * dt;
      d.x += ((p.x - d.x) / (dd || 1)) * sp; d.y += ((p.y - d.y) / (dd || 1)) * sp;
      if (dd < 0.45) { collect(d); d.dead = true; }
    }
  }
  if (G.drops.some((d) => d.dead)) G.drops = G.drops.filter((d) => !d.dead);
  if (G.drops.length > 140) G.drops.splice(0, G.drops.length - 140);
}
export function collect(d) {
  const p = G.player;
  if (d.kind === 'gold') { p.gold += d.amount; p.goldEarned = (p.goldEarned || 0) + d.amount; floater(p.x, p.y, '+' + d.amount + 'G', '#f2c14e', { z: 30, life: 0.6 }); sfx('gold', { vol: 0.6 }); }
  else if (d.kind === 'heart') { const h = Math.round(p.maxHp * 0.18); p.hp = Math.min(p.maxHp, p.hp + h); floater(p.x, p.y, '+' + h, '#6cc56a', { z: 28 }); sfx('heal', { vol: 0.5 }); burst(p.x, p.y, 10, '#e0524a', 6, 2); }
  else if (d.kind === 'mat') { addMat(d.id, d.amount || 1); }
  else if (d.kind === 'card') { if (G.addCard) G.addCard(d.id, true); }
  else if (d.kind === 'item') { giveItem(d.item); }
}
export function addMat(id, n = 1, quiet) {
  const p = G.player;
  p.mats[id] = (p.mats[id] || 0) + n;
  if (!quiet) { G.toast && G.toast(`+${n} ${ITEMS[id].name}`, 'loot', ITEMS[id].icon); sfx('pickup', { vol: 0.6 }); }
  if (G.onCollect) G.onCollect(id, n);
}
export function hasMats(needs) { const p = G.player; for (const k in needs) if ((p.mats[k] || 0) < needs[k]) return false; return true; }
export function takeMats(needs) { const p = G.player; for (const k in needs) p.mats[k] -= needs[k]; }
export function giveItem(it, quiet) {
  const p = G.player;
  if (p.inv.length >= p.bagSize) { dropItem(p.x, p.y, it); return false; }
  it.isNew = true;
  p.inv.push(it);
  if (!quiet) { G.toast && G.toast(it.name, 'r' + it.rarity, it.icon); sfx(it.rarity >= 2 ? 'lootRare' : 'pickup', { vol: 0.7 }); }
  // pick-up-and-play: auto-equip into empty slots
  if (!p.eq[it.slot]) { p.equip(it); G.toast && G.toast('Equipped ' + it.name, 'info'); }
  if (G.onItem) G.onItem(it);
  return true;
}
