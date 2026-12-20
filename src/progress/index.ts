// Items + progression: the shared stash, per-player equipment and lantern loadout, kindling (level-up), loot and shops.
// API on G.progress (alias G.inv — the story runner calls G.inv.give/take). Screens live in ./screens.ts.
//
// ECONOMY BUDGET (story path, one Wick; wax from kills + chests + boss purses + selling materials):
//   road + village  ~150   | chapel ~450 + Choirmaster 150 | forest ~400 + Glimmerhart/Brannoch 180
//   quarry siege ~450 + Hollow Maw 200 | marsh/causeway ~350 | beacon ~500 + Maren 260      => ~3100 wax by the finale
//   Kindling cost(n) = round(60 * 1.32^n): 8 bought kindlings = 60+79+105+138+182+240+317+419 = 1540 wax
//   + ~6 free kindlings (first kindle of each waylamp) => level ~14 at the finale.
//   The other ~1500 buys 2-3 upgrades (whetstone 150 rising, dew vial 220 rising) and a weapon/lens from Finch (130-320).
import { G } from '../core/game';
import type { Entity } from '../core/types';
import { ITEMS, ITEM_LIST, itemOrStub, updateItemFx, clearItemFx, hooks, NO_MODS, type ItemDef, type Mods } from '../content/items';
import { artDef, weaponDef } from '../sim/defs';
import { equipWeapon, setArt, addFlame } from '../sim/player';
import { spawnPickup, spawnWax } from '../sim/party';
import type { Ent } from '../sim/types';
import { registerScreens } from './screens';

export type Stat = 'vigor' | 'breath' | 'edge' | 'glow';
export const STATS: Stat[] = ['vigor', 'breath', 'edge', 'glow'];
export interface Loadout {
  weapon: string; garb: string; charms: [string, string]; wick: string; lenses: [string, string, string]; quick: string;
  stats: Record<Stat, number>;
  /** unspent free kindlings / kindlings paid for with wax (drives the cost curve) */
  free: number; bought: number;
}
interface State {
  v: number;
  /** shared party stash: item id -> count */
  items: Record<string, number>;
  p: Loadout[];
  kills: Record<string, number>;
  /** chest tags already rolled, reward-queue cursors, dry-roll pity counters */
  opened: Record<string, 1>; rareIdx: number; fineIdx: number; pityFine: number; pityDrop: number;
  bossPaid: Record<string, 1>;
  /** shop id -> item id -> bought since the last dawn */
  sold: Record<string, Record<string, number>>;
  waxCarry: number[];
}
export interface ShopEntry { item: string; stock: number; price?: number }
export interface ShopDef { id: string; name: string; keeper: string; greet: string; stock: ShopEntry[]; buys: boolean }

const START_ITEMS: Record<string, number> = { lamp_glaive: 1, oilskin_coat: 1, wick_steady: 1, lens_flare: 1, lens_bolt: 1, bandage: 2 };
function newLoadout(): Loadout {
  return { weapon: 'lamp_glaive', garb: 'oilskin_coat', charms: ['', ''], wick: 'wick_steady', lenses: ['lens_flare', 'lens_bolt', ''], quick: 'bandage', stats: { vigor: 0, breath: 0, edge: 0, glow: 0 }, free: 0, bought: 0 };
}
function newState(): State {
  return { v: 1, items: { ...START_ITEMS }, p: [newLoadout(), newLoadout(), newLoadout(), newLoadout()], kills: {}, opened: {}, rareIdx: 0, fineIdx: 0, pityFine: 0, pityDrop: 0, bossPaid: {}, sold: {}, waxCarry: [0, 0, 0, 0] };
}
let st: State = newState();
const synced: (Entity | null)[] = [null, null, null, null];
let dirty = true;

// ------------------------------------------------------------------ helpers
type Who = Entity | number | null | undefined;
function slotOf(who: Who): number { return typeof who === 'number' ? who & 3 : who && who.player ? who.player.slot & 3 : 0; }
function entOf(who: Who): Ent | null {
  if (who && typeof who === 'object') return who as Ent;
  const s = slotOf(who);
  for (const e of G.players || []) if (e.player && e.player.slot === s) return e as Ent;
  return null;
}
const lo = (who: Who): Loadout => st.p[slotOf(who)];
const count = (id: string): number => st.items[id] || 0;
const has = (id: string, n = 1): boolean => count(id) >= n;
const RAR_KIND = ['info', 'info', 'good', 'lore'] as const;

function equippedIds(l: Loadout): string[] { return [l.weapon, l.garb, l.charms[0], l.charms[1], l.wick].filter(Boolean); }
function mods(who: Who): Mods {
  const m: Mods = { ...NO_MODS };
  for (const id of equippedIds(lo(who))) { const d = ITEMS[id]; if (d && d.mods) for (const k in d.mods) m[k as keyof Mods] += d.mods[k as keyof Mods] as number; }
  return m;
}
export function kindleCost(bought: number): number { return Math.round(60 * Math.pow(1.32, bought)); }
/** Price of the next copy of a permanent keepsake: each one owned makes the next dearer. */
function priceOf(d: ItemDef, e?: ShopEntry): number {
  const base = e && e.price !== undefined ? e.price : d.price;
  return d.kind === 'upgrade' ? Math.round(base * (1 + 0.6 * count(d.id))) : base;
}
const UP_CAP: Record<string, number> = { dew_vial: 3, whetstone: 5 };

/** Derived numbers for a loadout (also used by the kindle screen for before -> after). */
export function derive(who: Who, l: Loadout = lo(who)): { maxHp: number; maxStamina: number; atk: number; def: number; light: number; maxFlame: number; maxFlask: number; art: number; level: number } {
  const save = st.p[slotOf(who)]; st.p[slotOf(who)] = l;
  const m = mods(who); st.p[slotOf(who)] = save;
  const s = l.stats;
  return {
    maxHp: Math.max(40, 100 + 12 * s.vigor + m.hp),
    maxStamina: Math.max(50, 100 + 10 * s.breath + m.stamina),
    atk: (1 + 0.06 * s.edge + 0.05 * Math.min(5, count('whetstone'))) * (1 + m.atk),
    def: Math.max(0.4, (1 - m.def) * (s.breath >= 3 ? 0.94 : 1)),
    light: Math.max(2.5, 5.6 + 0.3 * s.glow + m.light),
    maxFlame: 5 + Math.floor(s.glow / 3) + m.flame,
    maxFlask: 3 + Math.min(3, count('dew_vial')) + m.flask + (s.vigor >= 3 ? 1 : 0),
    art: (1 + 0.08 * s.glow) * (1 + m.art),
    level: s.vigor + s.breath + s.edge + s.glow,
  };
}

/** Push a loadout's numbers onto the sim's player (the single place stats are applied). */
function recalc(who: Who): void {
  const e = entOf(who); if (!e || !e.player || !e.ctl) return;
  const p = e.player, c = e.ctl, d = derive(e);
  const grow = d.maxHp - e.maxHp;
  e.maxHp = d.maxHp; e.hp = Math.max(1, Math.min(d.maxHp, e.hp + (grow > 0 ? grow : 0)));
  p.maxStamina = d.maxStamina; p.stamina = Math.min(p.stamina, p.maxStamina);
  c.atkMul = d.atk; if (c.defMul !== 0) c.defMul = d.def;
  c.lantern.radius = d.light;
  p.maxFlame = d.maxFlame; p.flame = Math.min(p.flame, p.maxFlame);
  const fg = d.maxFlask - p.maxFlask; p.maxFlask = d.maxFlask; p.flask = Math.max(0, Math.min(p.maxFlask, p.flask + (fg > 0 ? fg : 0)));
  p.kindled = d.level;
}
/** Make the sim's weapon/arts match the loadout, then recalc. */
function sync(who: Who): void {
  const e = entOf(who); if (!e || !e.player) return;
  const l = lo(e), p = e.player;
  if (!weaponDef(l.weapon)) l.weapon = 'lamp_glaive';
  if (p.weapon !== l.weapon) equipWeapon(e, l.weapon);
  for (let i = 0; i < 3; i++) {
    const art = l.lenses[i] && ITEMS[l.lenses[i]] ? ITEMS[l.lenses[i]].art || null : null;
    if ((p.arts[i] ? p.arts[i]!.id : null) !== (art && artDef(art) ? art : null)) setArt(e, i, art);
  }
  recalc(e); refreshQuick(e);
}
function refreshQuick(who: Who): void {
  const e = entOf(who); if (!e || !e.player) return;
  const l = lo(e);
  if (!l.quick || !count(l.quick)) { l.quick = ''; for (const d of ITEM_LIST) if (d.use && count(d.id)) { l.quick = d.id; break; } }
  const d = l.quick ? ITEMS[l.quick] : null;
  e.player.quick = d ? { id: d.id, name: d.name, icon: d.icon, count: count(d.id) } : null;
}
function changed(): void { for (const e of G.players || []) refreshQuick(e); if (G.save) G.save.save(); }

// ------------------------------------------------------------------ inventory
function give(who: Who, id: string, n = 1, opts?: { quiet?: boolean; nosfx?: boolean }): void {
  if (n <= 0 || !id) return;
  const e = entOf(who) || (G.players && (G.players[0] as Ent)) || null;
  if (id === 'wax') { for (const q of G.players || []) if (q.player) q.player.wax += n; return; }
  const d = itemOrStub(id);
  const first = !count(id);
  st.items[id] = count(id) + n;
  if (!opts || !opts.quiet) {
    const rare = d.rarity >= 2;
    if (G.ui) G.ui.toast((rare ? ['', '', 'Rare find: ', 'Relic: '][d.rarity] : '') + d.name + (n > 1 ? ' x' + n : ''), { icon: d.icon, kind: RAR_KIND[d.rarity] || 'info', ms: rare ? 4200 : 2400 });
    if (G.audio && (rare || !opts || !opts.nosfx)) G.audio.play(rare ? 'pickup_rare' : 'pickup', e ? { x: e.x, y: e.y } : undefined);
    if (rare && e && G.fx) { G.fx.burst('star', e.x, e.y, 1.4, 10, { speed: 1.6, up: 2.4 }); G.fx.floatText(d.name, e.x, e.y, e.height + 0.5, d.rarity >= 3 ? 0xffd27a : 0x9fd0ff, { big: true, life: 1.8 }); }
  }
  // a first lens or charm slots itself in if there is room — nobody should have to find a menu to feel the reward
  if (first) for (const q of G.players || []) {
    const l = lo(q);
    if (d.kind === 'lens') { const i = l.lenses.indexOf(''); if (i >= 0 && l.lenses.indexOf(id) < 0) l.lenses[i] = id; }
    else if (d.kind === 'charm') { if (!l.charms[0]) l.charms[0] = id; else if (!l.charms[1] && l.charms[0] !== id) l.charms[1] = id; }
  }
  if (d.kind === 'lens' || d.kind === 'charm' || d.kind === 'upgrade') for (const q of G.players || []) sync(q);
  changed();
}
function take(_who: Who, id: string, n = 1): boolean {
  if (id === 'wax') { let owe = n; for (const q of G.players || []) { const w = q.player; if (!w) continue; const t = Math.min(w.wax, owe); w.wax -= t; owe -= t; } return owe <= 0; }
  if (count(id) < n) return false;
  st.items[id] = count(id) - n;
  if (st.items[id] <= 0) {
    delete st.items[id];
    for (let s = 0; s < 4; s++) {
      const l = st.p[s];
      if (l.weapon === id) l.weapon = 'lamp_glaive';
      if (l.garb === id) l.garb = '';
      if (l.wick === id) l.wick = '';
      for (let i = 0; i < 2; i++) if (l.charms[i] === id) l.charms[i] = '';
      for (let i = 0; i < 3; i++) if (l.lenses[i] === id) l.lenses[i] = '';
    }
    for (const q of G.players || []) sync(q);
  }
  changed();
  return true;
}
/** Equip a weapon / garb / charm / wick, or toggle a charm off. Returns false if not owned or not gear. */
function equip(who: Who, id: string): boolean {
  const d = ITEMS[id], l = lo(who);
  if (!d || !has(id)) return false;
  if (d.kind === 'weapon') { if (!weaponDef(id)) return false; l.weapon = id; }
  else if (d.kind === 'garb') l.garb = id;
  else if (d.kind === 'wick') l.wick = id;
  else if (d.kind === 'charm') {
    const i = l.charms.indexOf(id);
    if (i >= 0) l.charms[i] = '';
    else if (!l.charms[0]) l.charms[0] = id; else if (!l.charms[1]) l.charms[1] = id; else { l.charms[0] = l.charms[1]; l.charms[1] = id; }
  } else if (d.kind === 'lens') {
    if (l.lenses.indexOf(id) >= 0) return true;
    const i = l.lenses.indexOf(''); l.lenses[i >= 0 ? i : 2] = id;
  } else return false;
  if (G.audio) G.audio.play('equip');
  sync(who); changed();
  return true;
}
function setLens(who: Who, slot: number, id: string): void {
  const l = lo(who); if (slot < 0 || slot > 2) return;
  if (id && (!has(id) || !ITEMS[id] || ITEMS[id].kind !== 'lens')) return;
  if (id) for (let i = 0; i < 3; i++) if (l.lenses[i] === id) l.lenses[i] = l.lenses[slot];   // swap instead of duplicating
  l.lenses[slot] = id;
  sync(who); changed();
}
function setQuick(who: Who, id: string): void { const d = ITEMS[id]; if (d && d.use && has(id)) { lo(who).quick = id; refreshQuick(who); } }
function cycleQuick(who: Who, dir = 1): void {
  const l = lo(who), usable = ITEM_LIST.filter(d => d.use && count(d.id));
  if (!usable.length) return;
  const i = usable.findIndex(d => d.id === l.quick);
  l.quick = usable[(i + dir + usable.length) % usable.length].id; refreshQuick(who);
}
function useItem(who: Who, id?: string): boolean {
  const e = entOf(who); if (!e || !e.player || e.player.downed) return false;
  const l = lo(e), iid = id || l.quick, d = ITEMS[iid];
  if (!d || !d.use || !has(iid)) { if (G.audio) G.audio.play('ui_error'); return false; }
  if (!d.use(e)) { if (G.ui) G.ui.toast('No need for ' + d.name + ' just now.', { icon: d.icon, ms: 1400 }); return false; }
  st.items[iid] = count(iid) - 1; if (st.items[iid] <= 0) delete st.items[iid];
  changed();
  return true;
}

// ------------------------------------------------------------------ kindling
function kindle(who: Who, stat: Stat): boolean {
  const e = entOf(who), l = lo(who);
  if (!e || !e.player || STATS.indexOf(stat) < 0) return false;
  if (l.free > 0) l.free--;
  else { const c = kindleCost(l.bought); if (e.player.wax < c) return false; e.player.wax -= c; l.bought++; }
  l.stats[stat]++;
  recalc(e);
  if (G.audio) G.audio.play('levelup');
  if (G.fx) { G.fx.burst('light', e.x, e.y, 1, 24, { speed: 2.6 }); G.fx.burst('ember', e.x, e.y, 1, 14, { speed: 1.4, up: 2.6 }); }
  changed();
  return true;
}
function grantKindling(n = 1, who?: Who): void {
  if (who !== undefined) lo(who).free += n; else for (let s = 0; s < 4; s++) st.p[s].free += n;
  changed();
}

// ------------------------------------------------------------------ loot
// Rare chests pay out from a fixed queue (hand-ordered so power arrives at a steady pace, never a duplicate);
// plain chests carry provisions, with a "fine" find guaranteed at least every 4th chest (pity).
const RARE_QUEUE = ['dew_vial', 'wick_blade', 'charm_tooth', 'whetstone', 'wick_twin', 'moth_knives', 'kiln_apron', 'dew_vial', 'quarry_maul', 'wick_cold', 'wardens_mail', 'lens_wickstep', 'whetstone', 'moth_needles', 'lamplighters_best'];
const FINE_QUEUE = ['charm_moth', 'ring_brass', 'whetstone', 'charm_salt', 'reed_bow', 'charm_bell', 'poachers_hides', 'whetstone'];
const PROVISIONS: [string, number][] = [['bandage', 2], ['oilpot', 2], ['lamp_oil', 1], ['saltbomb', 1], ['tonic', 1], ['signal_flare', 2], ['stew', 1]];
const MOB_MATS: Record<string, string> = { thornwolf: 'hide', tusker: 'tusk', poacher_blade: 'fang', poacher_bow: 'feather', husk: 'ore', mourner: 'cloth', pallbearer: 'cloth', wailer: 'bone', lurker: 'bone', snuffer: 'bone', dimling: 'bone' };
const BOSS_LOOT: Record<string, { wax: number; items: string[] }> = {
  choirmaster: { wax: 150, items: ['choir_blade'] }, glimmerhart: { wax: 180, items: ['dew_vial'] }, brannoch: { wax: 180, items: ['poachers_hides'] },
  hollow_maw: { wax: 200, items: ['slagbreaker', 'gloamheart'] }, maren: { wax: 260, items: ['keepers_staff'] }, undertow: { wax: 400, items: ['gloamheart'] },
};
/** What a chest holds (advances the queues + pity). */
function rollChest(rare: boolean): { item: string; n: number }[] {
  const out: { item: string; n: number }[] = [];
  if (rare) {
    if (st.rareIdx < RARE_QUEUE.length) out.push({ item: RARE_QUEUE[st.rareIdx++], n: 1 });
    else out.push({ item: 'gloamheart', n: 1 }, { item: 'tonic', n: 2 });
    return out;
  }
  const pv = PROVISIONS[G.rng.int(0, PROVISIONS.length - 1)];
  out.push({ item: pv[0], n: pv[1] });
  st.pityFine++;
  if (st.fineIdx < FINE_QUEUE.length && (st.pityFine >= 4 || G.rng.chance(0.2))) { st.pityFine = 0; out.push({ item: FINE_QUEUE[st.fineIdx++], n: 1 }); }
  return out;
}
/** Modest mob drops: ~1 in 8 kills, guaranteed by the 12th dry kill; elites always drop. */
function rollDrops(defId: string, elite = false): { item: string; n: number }[] {
  st.pityDrop++;
  if (!elite && st.pityDrop < 12 && !G.rng.chance(0.125)) return [];
  st.pityDrop = 0;
  if (elite) return [{ item: 'gloamheart', n: 1 }];
  return [G.rng.chance(0.6) && MOB_MATS[defId] ? { item: MOB_MATS[defId], n: 1 } : { item: G.rng.chance(0.5) ? 'bandage' : 'lamp_oil', n: 1 }];
}

// ------------------------------------------------------------------ shops
export const SHOPS: Record<string, ShopDef> = {};
function shop(d: ShopDef): void { SHOPS[d.id] = d; }
shop({ id: 'chandlery', name: "Finch's Chandlery", keeper: 'Finch', greet: 'Wax in, light out. That is the whole trade.', buys: true, stock: [
  { item: 'lamp_oil', stock: 4 }, { item: 'bandage', stock: 5 }, { item: 'oilpot', stock: 4 }, { item: 'saltbomb', stock: 3 }, { item: 'signal_flare', stock: 3 }, { item: 'tonic', stock: 2 },
  { item: 'dew_vial', stock: 1 }, { item: 'whetstone', stock: 1 }, { item: 'lens_wickstep', stock: 1 }, { item: 'wick_twin', stock: 1 }, { item: 'wick_hungry', stock: 1 }, { item: 'charm_bell', stock: 1 },
] });
shop({ id: 'inn', name: 'The Guttering Candle', keeper: 'Sabine', greet: 'Sit. Eat. The dark keeps.', buys: false, stock: [{ item: 'bread', stock: 6 }, { item: 'stew', stock: 3 }, { item: 'tonic', stock: 2 }, { item: 'bandage', stock: 4 }] });
shop({ id: 'hunt', name: "Brannoch's Rack", keeper: 'Brannoch', greet: 'Buy it, or stop breathing on it.', buys: true, stock: [{ item: 'reed_bow', stock: 1 }, { item: 'moth_knives', stock: 1 }, { item: 'poachers_hides', stock: 1 }, { item: 'charm_tooth', stock: 1 }, { item: 'bandage', stock: 4 }] });
shop({ id: 'grove', name: "Wren's Grove", keeper: 'Wren', greet: 'Gently. Everything here is alive or would like to be.', buys: false, stock: [{ item: 'honeythistle', stock: 5 }, { item: 'charm_moth', stock: 1 }, { item: 'bread', stock: 3 }] });
shop({ id: 'kiln', name: "Marta's Kiln", keeper: 'Marta', greet: 'Flasks and fire. Mind the sparks.', buys: true, stock: [{ item: 'oilpot', stock: 6 }, { item: 'saltbomb', stock: 4 }, { item: 'kiln_apron', stock: 1 }, { item: 'quarry_maul', stock: 1 }, { item: 'dew_vial', stock: 1, price: 260 }] });
function stockLeft(shopId: string, e: ShopEntry): number {
  const d = ITEMS[e.item]; if (!d) return 0;
  const unique = d.kind !== 'use' && d.kind !== 'throw' && d.kind !== 'mat' && d.kind !== 'upgrade';
  if (unique && has(e.item)) return 0;                                   // gear, wicks and lenses are bought once
  if (d.kind === 'upgrade' && count(e.item) >= (UP_CAP[e.item] || 9)) return 0;
  return Math.max(0, e.stock - ((st.sold[shopId] || {})[e.item] || 0));
}
function buy(who: Who, shopId: string, itemId: string): boolean {
  const s = SHOPS[shopId], e = entOf(who); if (!s || !e || !e.player) return false;
  const en = s.stock.find(x => x.item === itemId), d = ITEMS[itemId];
  if (!en || !d || stockLeft(shopId, en) <= 0) return false;
  const price = priceOf(d, en);
  if (e.player.wax < price) return false;
  e.player.wax -= price;
  (st.sold[shopId] = st.sold[shopId] || {})[itemId] = ((st.sold[shopId] || {})[itemId] || 0) + 1;
  if (G.audio) G.audio.play('coin');
  give(e, itemId, 1, { quiet: true });
  return true;
}
function sellPrice(id: string): number { const d = ITEMS[id]; return d && d.price > 0 && d.kind !== 'key' && d.kind !== 'upgrade' ? Math.max(1, Math.round(d.price * 0.4)) : 0; }
/** How many of an item could be sold without stripping anyone's equipment. */
function spare(id: string): number {
  let used = 0;
  for (const q of G.players || []) { const l = lo(q); if (equippedIds(l).indexOf(id) >= 0 || l.lenses.indexOf(id) >= 0) used = 1; }
  return Math.max(0, count(id) - used);
}
function sell(who: Who, id: string): boolean {
  const e = entOf(who), v = sellPrice(id); if (!e || !e.player || !v || spare(id) <= 0) return false;
  take(e, id, 1); e.player.wax += v;
  if (G.audio) G.audio.play('coin');
  return true;
}

// ------------------------------------------------------------------ API
const api = {
  give, take, count, has, equip, setLens, setQuick, cycleQuick, use: useItem, recalc, sync,
  kindle, grantKindling, cost: (who: Who) => (lo(who).free > 0 ? 0 : kindleCost(lo(who).bought)), kindleCost,
  loadout: lo, derive, mods,
  items: (): Record<string, number> => st.items,
  owned: (): ItemDef[] => ITEM_LIST.filter(d => count(d.id) > 0).concat(Object.keys(st.items).filter(id => !ITEMS[id] && st.items[id] > 0).map(itemOrStub)),
  bestiary: (): Record<string, { kills: number; weakKnown: boolean }> => { const o: Record<string, { kills: number; weakKnown: boolean }> = {}; for (const k in st.kills) o[k] = { kills: st.kills[k], weakKnown: st.kills[k] >= 3 }; return o; },
  rollChest, rollDrops,
  shops: SHOPS, stockLeft, priceOf, sellPrice, spare, buy, sell,
  openShop: (shopId: string, who?: Who) => G.ui.openScreen('shop', { shop: shopId, slot: slotOf(who) }),
  openPack: (who?: Who) => G.ui.openScreen('pack', { slot: slotOf(who) }),
  openLantern: (who?: Who) => G.ui.openScreen('lantern', { slot: slotOf(who) }),
  openKindle: (who?: Who) => G.ui.openScreen('kindle', { slot: slotOf(who) }),
  /** advance timed effects + keep sim players in step with their loadouts (rAF-driven in the browser; call by hand in headless tests) */
  tick,
  _state: (): State => st,
};
export type ProgressApi = typeof api;
declare module '../core/types' {
  interface Game { progress: ProgressApi; inv: ProgressApi }
}

let lastNow = -1;
function tick(): void {
  const ps = G.players || [];
  for (let i = 0; i < ps.length; i++) {
    const e = ps[i], s = e.player ? e.player.slot & 3 : 0;
    if (synced[s] !== e || dirty) {
      if (synced[s] !== e && s > 0 && !dirty) {
        // a friend joined: they arrive as kindled as the leader, with those points free to spend as they like
        const l = st.p[s], lead = derive(0).level, mine = derive(s).level + l.free;
        if (mine < lead) l.free += lead - mine;
      }
      synced[s] = e; sync(e);
    }
  }
  dirty = false;
  const now = G.time ? G.time.now : 0;
  const dt = lastNow < 0 || now < lastNow ? 0 : Math.min(0.25, now - lastNow);
  lastNow = now;
  if (dt > 0) updateItemFx(dt);
}

export function initProgress(): void {
  G.progress = api; G.inv = api;
  hooks.artPow = (e) => derive(e).art;
  const reset = (): void => { st = newState(); dirty = true; clearItemFx(); for (let i = 0; i < 4; i++) synced[i] = null; };
  G.save.register('progress', {
    serialize: () => st,
    deserialize: (data) => {
      const d = data as Partial<State> | null, n = newState();
      if (d && typeof d === 'object') {
        Object.assign(n, d);
        n.p = [0, 1, 2, 3].map(i => { const b = newLoadout(), s = (d.p && d.p[i]) || {}; return { ...b, ...s, stats: { ...b.stats, ...((s as Loadout).stats || {}) } } as Loadout; });
      }
      st = n; dirty = true; clearItemFx(); for (let i = 0; i < 4; i++) synced[i] = null;
    },
    reset,
  });
  const ev = G.events as unknown as { on(type: string, fn: (p: any) => void): void };
  ev.on('newGame', reset);
  ev.on('areaChange', () => clearItemFx());
  // things picked up off the ground go into the stash (the sim already played the sound)
  ev.on('pickup', (p: { player: Entity; item: string; count: number }) => {
    if (p.item !== 'wax') { give(p.player, p.item, p.count, { nosfx: true }); return; }
    for (const q of G.players || []) {                                    // wax-find charms: each Wick's own bonus
      const s = slotOf(q), f = mods(q).wax; if (f <= 0 || !q.player) continue;
      st.waxCarry[s] = (st.waxCarry[s] || 0) + p.count * f;
      const whole = Math.floor(st.waxCarry[s]); if (whole > 0) { st.waxCarry[s] -= whole; q.player.wax += whole; }
    }
  });
  ev.on('useItem', (p: { player: Entity }) => { useItem(p.player); });
  ev.on('kindle', () => { grantKindling(1); if (G.ui) G.ui.toast('A free kindling. Rest at the lamp to spend it.', { icon: 'icon/flame_pip', kind: 'good', ms: 4200 }); });
  // resting at a lit waylamp offers the kindle screen when there is something to spend (unless another module already opened a menu)
  ev.on('rest', (p: { player: Entity }) => {
    setTimeout(() => {
      const l = lo(p.player), w = p.player && p.player.player ? p.player.player.wax : 0;
      if (G.ui && !G.ui.currentScreen() && (l.free > 0 || w >= kindleCost(l.bought))) G.ui.openScreen('kindle', { slot: slotOf(p.player) });
    }, 0);
  });
  ev.on('kill', (p: { target: Entity; by: Entity | null }) => {
    const t = p.target as Ent, m = t.mob; if (!m) return;
    const fl = m.def.flags || {};
    if (fl.dummy) return;
    st.kills[m.def.id] = (st.kills[m.def.id] || 0) + 1;
    if (p.by && p.by.player && lo(p.by).wick === 'wick_hungry') addFlame(p.by as Ent, 1);
    if (fl.boss) return;
    for (const d of rollDrops(m.def.id, !!fl.elite)) spawnPickup(d.item, d.n, t.x, t.y);
  });
  ev.on('parry', (p: { player: Entity }) => { if (lo(p.player).wick === 'wick_choir') addFlame(p.player as Ent, 1); });
  ev.on('bossDead', (p: { bossId?: string; def?: string }) => {
    const id = p.bossId || String(p.def || '').replace(/^boss_/, ''), b = BOSS_LOOT[id];
    if (!b || st.bossPaid[id]) return;
    st.bossPaid[id] = 1;
    give(null, 'wax', b.wax);
    if (G.ui) G.ui.toast('+' + b.wax + ' gloamwax', { icon: 'icon/wax', kind: 'good', ms: 3600 });
    for (const it of b.items) give(G.players[0], it, 1);
  });
  // chests without a hand-placed item are filled from the loot queues the first time they are opened
  ev.on('interact', (p: { player: Entity; target: Entity }) => {
    const t = p.target as Ent, ic = t.interact;
    if (!ic || ic.kind !== 'chest' || (typeof ic.data.item === 'string' && ic.data.item)) return;
    const tag = (G.area ? G.area.id : '') + '|' + (t.tag || t.id);
    if (st.opened[tag]) return;
    st.opened[tag] = 1;
    const rare = t.def === 'chest_rare';
    for (const d of rollChest(rare)) spawnPickup(d.item, d.n, t.x, t.y);
    if (rare) spawnWax(t.x, t.y, 20);
  });
  ev.on('timeOfDay', (p: { phase: string }) => { if (p.phase === 'dawn') st.sold = {}; });
  ev.on('playerJoin', () => { /* picked up by tick() */ });
  registerScreens();
  if (typeof requestAnimationFrame !== 'undefined') { const loop = (): void => { try { tick(); } catch (e) { console.error('[gloamwick] progress tick', e); } requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  // journal tabs + the story's shop hook, once every module has had its init
  setTimeout(() => {
    const j = (G as unknown as { journal?: { registerTab?: (t: { id: string; title: string; screen: string }) => void } }).journal;
    if (j && j.registerTab) { try { j.registerTab({ id: 'pack', title: 'Pack', screen: 'pack' }); j.registerTab({ id: 'lantern', title: 'Lantern', screen: 'lantern' }); } catch { /* journal not ready */ } }
  }, 0);
  if (G.dev && typeof window !== 'undefined') (window as unknown as Record<string, unknown>).__progress = api;
}
