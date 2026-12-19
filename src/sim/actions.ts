// Player-initiated economy / menu actions. Pure sim mutations so they can be forwarded over the network.
import type { World } from './world';
import { DAY_LEN } from './world';
import { Ent, K, PS, AS } from './ent';
import { RNG } from './util';
import { type Item, rollItem, sellValue, upgradeCost, MEALS, WEAPONS, type Slot, makeWeapon, type WClass } from './items';
import { spawnPet, spawnTurret, spawnObj } from './objs';

export function equip(w: World, p: Ent, id: number, charm = 0): boolean {
  const c = p.pl!.char; const i = c.bag.findIndex((x) => x.id === id); if (i < 0) return false;
  const it = c.bag[i]; it.isNew = false;
  const key = (it.slot === 'charm' ? (charm === 1 || (charm === 0 && c.gear.charm1 && !c.gear.charm2) ? 'charm2' : 'charm1') : it.slot) as keyof typeof c.gear;
  const old = c.gear[key] as Item | null; (c.gear as any)[key] = it; c.bag.splice(i, 1); if (old) c.bag.push(old);
  w.recalc(p); w.sfx('equip', p.x, p.y); if (it.slot === 'weapon') { p.pl!.combo = 0; if (p.pl!.reloadT > 0 || p.pl!.ammo < 4) { p.pl!.ammo = 0; p.pl!.reloadT = Math.max(p.pl!.reloadT, 1.25); } } // a half-spent gun comes back out of the bag unloaded
  return true;
}
export function unequip(w: World, p: Ent, key: 'coat' | 'hat' | 'charm1' | 'charm2'): boolean {
  const c = p.pl!.char; const it = c.gear[key]; if (!it || c.bag.length >= 30) return false; c.gear[key] = null; c.bag.push(it); w.recalc(p); return true;
}
export function sell(w: World, p: Ent, id: number): number {
  const c = p.pl!.char; const i = c.bag.findIndex((x) => x.id === id); if (i < 0) return 0; const v = sellValue(c.bag[i]); c.bag.splice(i, 1); c.brass += v; w.sfx('coin', p.x, p.y); return v;
}
/** First real weapon: Tally's rack after the surge. */
export function pickRack(w: World, p: Ent, wc: WClass): boolean {
  const c = p.pl!.char; if (c.seen.rack) return false; c.seen.rack = 1;
  const tier = Math.max(2, ...w.players.filter((q) => q !== p).map((q) => q.pl!.char.gear.weapon.tier)); // a late pick matches what the crew already carries
  const it = rollItem(w.rng, tier, { slot: 'weapon', wc, minRar: 1 }); it.rar = 1; it.name = "Tally's " + WEAPONS[wc].name; c.bag.push(it); equip(w, p, it.id); w.emit({ t: 'loot', x: p.x, y: p.y, s: it.name, a: 1, slot: p.pl!.slot, o: it }); return true;
}
export function sellJunk(w: World, p: Ent): number { const c = p.pl!.char; let v = 0; for (const it of c.bag.filter((x) => x.rar === 0)) v += sell(w, p, it.id); return v; }
export function openCrates(w: World, p: Ent): { items: Item[]; brass: number; mats: [string, number][] } {
  const c = p.pl!.char; const out = { items: [] as Item[], brass: 0, mats: [] as [string, number][] };
  for (const tier of c.haul) {
    const lt = w.story.lootTier(tier + 1);
    const n = 1 + (w.rng.chance(0.35) ? 1 : 0);
    for (let i = 0; i < n && c.bag.length < 30; i++) { const it = rollItem(w.rng, lt, { luck: 0.12 + tier * 0.08 }); c.bag.push(it); out.items.push(it); }
    const b = Math.round(w.rng.range(18, 40) * (1 + tier * 0.5) * p.pl!.stats.brass); c.brass += b; out.brass += b;
    const m = w.rng.pick(['timber', 'iron', 'oil', 'pearl', 'timber', 'iron']); const mn = w.rng.int(1, 2); c.mats[m] = (c.mats[m] ?? 0) + mn; out.mats.push([m, mn]);
    w.giveXp(15 + tier * 10);
  }
  c.haul = []; if (out.items.length) w.sfx('crate_open', p.x, p.y);
  return out;
}
export function shopStock(w: World): { item: Item; price: number }[] {
  const r = new RNG(w.day * 4099 + 71); const tier = w.story.lootTier(1); const out: { item: Item; price: number }[] = [];
  const slots: Slot[] = ['weapon', 'weapon', 'coat', 'hat', 'charm', 'charm'];
  const wcs: WClass[] = ['cutlass', 'maul', 'gun', 'gaff', 'hatchet'];
  slots.forEach((s, i) => { const it = s === 'weapon' && i < 2 && tier <= 3 ? makeWeapon(wcs[(w.day + i * 2) % 5], tier, 0) : rollItem(r, tier, { slot: s, minRar: i % 2 ? 1 : 0, wc: s === 'weapon' ? wcs[(w.day + i * 2) % 5] : undefined }); it.id = 900000 + w.day * 10 + i; it.isNew = false; out.push({ item: it, price: Math.round(sellValue(it) * 3.2) }); });
  return out.filter((o) => !w.flags['bought' + o.item.id]);
}
export function buy(w: World, p: Ent, id: number): boolean {
  const c = p.pl!.char; const s = shopStock(w).find((o) => o.item.id === id); if (!s || c.brass < s.price || c.bag.length >= 30) return false;
  c.brass -= s.price; w.flags['bought' + id] = 1; const it = { ...s.item, id: 0 }; it.id = (w.rng.int(1, 1e9)); it.isNew = true; c.bag.push(it); w.sfx('coin', p.x, p.y); return true;
}
export function canAfford(c: Ent['pl'] extends infer P ? any : never, cost: { brass: number; mats: Record<string, number> }) { if (c.brass < cost.brass) return false; for (const k of Object.keys(cost.mats)) if ((c.mats[k] ?? 0) < cost.mats[k]) return false; return true; }
function pay(c: any, cost: { brass: number; mats: Record<string, number> }) { c.brass -= cost.brass; for (const k of Object.keys(cost.mats)) c.mats[k] -= cost.mats[k]; }
export function upgrade(w: World, p: Ent, it: Item): boolean {
  const c = p.pl!.char; if (it.ups >= 5) return false; const cost = upgradeCost(it); if (!canAfford(c, cost)) return false; pay(c, cost); it.ups++; w.recalc(p); w.sfx('build', p.x, p.y);
  if (!c.skills.includes('charge')) w.story.learn(p, 'charge');
  return true;
}
export function cook(w: World, p: Ent, id: string): boolean {
  const c = p.pl!.char; const m = MEALS[id]; if (!m) return false; for (const k of Object.keys(m.need)) if ((c.mats[k] ?? 0) < m.need[k]) return false;
  for (const k of Object.keys(m.need)) c.mats[k] -= m.need[k]; c.meal = id; ((c as any).cooked ??= {})[id] = 1; c.mealT = w.flags.odd_buried ? 1800 : 900; w.recalc(p); p.hp = p.maxHp; w.sfx('eat', p.x, p.y); return true;
}
export const PETS: Record<string, { name: string; text: string }> = { otter: { name: 'Biscuit', text: 'Sea otter. Fast biter. Fetches loot for you. Whistle: Snatch — trips a foe flat.' }, puffin: { name: 'Admiral', text: 'Puffin. Hunts gulls, spitters and harpooners first. Whistle: Dive — staggers a foe.' }, crablet: { name: 'Pinch', text: 'Baby crab. Tough. Whistle: Shell up — every foe nearby turns on it, and it shrugs them off.' } };
export function pickPet(w: World, p: Ent, type: string): boolean { const c = p.pl!.char; if (!PETS[type]) return false; const old = c.pet; c.pet = { type, name: PETS[type].name, lvl: old ? old.lvl : 1, xp: old ? old.xp : 0, hp: 1, fed: old ? old.fed : 0, trick: 0 }; spawnPet(w, p); w.sfx('pet_happy', p.x, p.y); return true; }
export function feedPet(w: World, p: Ent, mat: string): boolean {
  const c = p.pl!.char; if (!c.pet || (c.mats[mat] ?? 0) < 1 || c.pet.lvl >= 10) return false; c.mats[mat]--; c.pet.xp += mat === 'berry' ? 30 : 18; c.pet.fed++;
  if (c.pet.xp >= 30 + c.pet.lvl * 25) { c.pet.xp = 0; c.pet.lvl++; spawnPet(w, p); }
  w.sfx('pet_happy', p.x, p.y); return true;
}
export const BUILD: Record<string, { name: string; text: string; cost: { brass: number; mats: Record<string, number> } }> = {
  ballista: { name: 'Wall ballista', text: 'Shoots anything that comes up the jetty.', cost: { brass: 60, mats: { timber: 3, iron: 2 } } },
  barricade: { name: 'Stake barricade', text: 'Slows and cuts what pushes past.', cost: { brass: 25, mats: { timber: 3 } } },
  oil: { name: 'Oil trough', text: 'Trips when crowded. Burns the lot.', cost: { brass: 40, mats: { oil: 2, iron: 1 } } },
  lure: { name: 'Lure lamp', text: 'Pulses. The Bloom gathers under it.', cost: { brass: 50, mats: { glim: 3, iron: 1 } } },
};
export function build(w: World, p: Ent, i: number, kind: string): boolean {
  const c = p.pl!.char; const b = BUILD[kind]; if (!b || w.flags['sock' + i] || !canAfford(c, b.cost)) return false; pay(c, b.cost); w.flags['sock' + i] = 1; w.flags['sockk' + i] = kind;
  const o = w.ents.find((e) => e.k === K.Obj && e.s === 'sock' + i); if (o) o.remove = true;
  const mk = w.zone.markers['socket' + i];
  if (kind === 'ballista') { const t = spawnTurret(w, mk.x, mk.y, null, 1e9, 20 + w.story.enemyLevel() * 3); t.s = 'sock' + i; t.maxHp = t.hp = 9999; }
  else if (kind === 'barricade') spawnObj(w, 'barricade', mk.x, mk.y, { model: 'barricade', r: 0.7, solid: true, tag: 'sock' + i });
  else if (kind === 'oil') spawnObj(w, 'oiltrap', mk.x, mk.y, { model: 'oil_trap', r: 0.8, tag: 'sock' + i });
  else spawnObj(w, 'lurepost', mk.x, mk.y, { model: 'lure_lamp', r: 0.3, solid: true, tag: 'sock' + i });
  w.sfx('build', p.x, p.y); w.emit({ t: 'burst', x: mk.x, y: mk.y, s: 'sand' }); return true;
}
export const CROPS: Record<string, { name: string; mat: string; model: string }> = { a: { name: 'Sea-kale', mat: 'kale', model: 'crop_a' }, b: { name: 'Marsh potato', mat: 'spud', model: 'crop_b' }, c: { name: 'Lantern-berry', mat: 'berry', model: 'crop_c' } };
export function plotState(w: World, i: number): { crop: string; stage: number } | null { const v = w.flags['plot' + i]; if (!v) return null; return { crop: v.c, stage: Math.min(3, 1 + (w.day - v.d)) }; }
export function plotAct(w: World, p: Ent, i: number, crop?: string): boolean {
  const c = p.pl!.char; const st = plotState(w, i);
  if (!st) { if (!crop || !CROPS[crop]) return false; w.flags['plot' + i] = { c: crop, d: w.day }; w.sfx('plant', p.x, p.y); return true; }
  if (st.stage < 3) return false; const m = CROPS[st.crop].mat; const n = 2 + (w.rng.chance(0.5) ? 1 : 0); c.mats[m] = (c.mats[m] ?? 0) + n; w.flags['plot' + i] = 0; w.flags.harvests = (w.flags.harvests ?? 0) + 1; w.sfx('harvest', p.x, p.y); w.emit({ t: 'toast', s: `+${n} ${CROPS[st.crop].name}`, slot: p.pl!.slot }); return true;
}
export function ferryTo(w: World, p: Ent, key: string): boolean {
  if (!w.story.beacons[key] || w.zone.id !== 'overworld' || w.flags.surge) return false; const mk = w.zone.markers[key]; if (!mk) return false;
  for (const q of w.players) { q.x = mk.x + (q.pl!.slot % 2) * 0.8; q.y = mk.y + (q.pl!.slot >> 1) * 0.8; q.px = q.x; q.py = q.y; q.vx = q.vy = 0; }
  for (const o of w.ents) if (o.k === K.Pet) { const ow = w.get(o.owner); if (ow) { o.x = ow.x + 0.6; o.y = ow.y + 0.6; } }
  w.emit({ t: 'fade', a: 0.5 }); w.sfx('splash', p.x, p.y); w.story.respawnAt = key; return true;
}
export function setSkillSlot(w: World, p: Ent, slot: number, id: string | null) { const c = p.pl!.char; if (id && !c.skills.includes(id)) return; for (let i = 0; i < 3; i++) if (c.slots[i] === id) c.slots[i] = c.slots[slot]; c.slots[slot] = id; void w; }
export function discard(w: World, p: Ent, id: number) { const c = p.pl!.char; const i = c.bag.findIndex((x) => x.id === id); if (i >= 0) c.bag.splice(i, 1); void w; }

// ---- what swims off Lowmark. w = how likely (given the hour, the weather and the water), lb = weight range.
export const FISH: { id: string; name: string; mat: string; n: number; lb: [number, number]; when: string; w: (o: { night: boolean; rain: number; fog: number; deep: boolean }) => number }[] = [
  { id: 'flounder', name: 'Flounder', mat: 'fish', n: 1, lb: [1, 4], when: 'any tide', w: () => 30 },
  { id: 'herring', name: 'Silver herring', mat: 'fish', n: 2, lb: [0.5, 1.5], when: 'by day', w: (o) => (o.night ? 4 : 26) },
  { id: 'bass', name: 'Night bass', mat: 'fish', n: 1, lb: [3, 9], when: 'after dark', w: (o) => (o.night ? 26 : 0) },
  { id: 'mackerel', name: 'Rain-runner', mat: 'fish', n: 2, lb: [2, 6], when: 'in the rain', w: (o) => (o.rain > 0.4 ? 34 : 0) },
  { id: 'cod', name: 'Ghost cod', mat: 'fish', n: 3, lb: [6, 16], when: 'in fog', w: (o) => (o.fog > 0.4 ? 30 : 0) },
  { id: 'glimeel', name: 'Glim-eel', mat: 'glim', n: 1, lb: [1, 3], when: 'after dark, deep water', w: (o) => (o.night ? 9 : 3) + (o.deep ? 5 : 0) },
  { id: 'oyster', name: 'Pearl oyster', mat: 'pearl', n: 1, lb: [0.5, 1], when: 'rarely', w: () => 5 },
  { id: 'boot', name: 'Old boot', mat: 'iron', n: 1, lb: [2, 3], when: 'too often', w: () => 6 },
  { id: 'oldman', name: 'The Old Man of the Channel', mat: 'fish', n: 6, lb: [31, 52], when: 'a wet night, if ever', w: (o) => (o.night && o.rain > 0.4 ? 5 : o.night || o.rain > 0.4 ? 1.4 : 0.5) },
];
// ---- fishing: cast → wait → bite window → catch
export function fishStart(w: World, p: Ent) { const pl = p.pl!; pl.ps = PS.Fish; pl.psT = 0; pl.fish = { st: 'wait', t: w.rng.range(1.4, 4.2), got: '' }; w.sfx('fish_cast', p.x, p.y); }
export function fishTick(w: World, p: Ent, dt: number, press: boolean, held = false): string {
  const pl = p.pl!, f = pl.fish; if (!f) return '';
  f.t -= dt;
  if (f.st === 'wait') { if (press) { f.st = 'miss'; f.t = 0.8; return 'early'; } if (f.t <= 0) { f.st = 'bite'; f.t = 0.75; w.sfx('fish_bite', p.x, p.y); w.emit({ t: 'burst', x: p.x + Math.cos(p.face) * 1.9, y: p.y + Math.sin(p.face) * 1.9, s: 'water' }); return 'bite'; } }
  else if (f.st === 'bite') {
    if (press) { // hooked: now bring it in
      const o = { night: w.isNight(), rain: w.rain, fog: w.fog, deep: w.depthAt(p.x + Math.cos(p.face) * 1.9, p.y + Math.sin(p.face) * 1.9) > 0.5 };
      const sp = w.rng.weighted(FISH, (s) => s.w(o)); const lb = Math.round((sp.lb[0] + (sp.lb[1] - sp.lb[0]) * Math.pow(w.rng.next(), 1.7)) * 10) / 10;
      f.st = 'reel'; f.sp = sp.id; f.lb = lb; f.prog = 0.25; f.tens = 0.2; f.run = 0; f.t = w.rng.range(0.6, 1.2); f.grace = 0.45; w.sfx('fish_catch', p.x, p.y, 0.5); return 'hook';
    }
    if (f.t <= 0) { f.st = 'miss'; f.t = 0.8; return 'late'; }
  } else if (f.st === 'reel') {
    // hold to reel; ease off while it runs or the line parts. Heavier fish run longer and come in slower.
    const heavy = Math.min(1, f.lb / 30);
    if (f.t <= 0) { f.run = f.run ? 0 : 1; f.t = f.run ? w.rng.range(0.55, 0.95) + heavy * 0.9 : w.rng.range(0.8, 1.5) - heavy * 0.4; if (f.run) { w.emit({ t: 'burst', x: p.x + Math.cos(p.face) * 1.9, y: p.y + Math.sin(p.face) * 1.9, s: 'water' }); w.sfx('splash', p.x, p.y, 0.5); return 'run'; } return 'rest'; }
    if (f.grace > 0) f.grace -= dt;
    if (held) { f.prog += dt * (0.38 - heavy * 0.18) * (f.run ? 0.35 : 1); f.tens += dt * (f.run ? 1.15 + heavy * 0.4 : 0.16); }
    else { f.tens -= dt * 0.95; f.prog -= dt * (f.run ? 0.16 + heavy * 0.1 : 0.05); }
    f.tens = Math.max(0, f.tens); f.t += 0; 
    if (f.tens >= 1 && f.grace <= 0) { f.st = 'miss'; f.t = 1.1; f.got = 'The line parted.'; w.sfx('swing_light', p.x, p.y); return 'snap'; }
    if (f.prog <= 0) { f.st = 'miss'; f.t = 1.0; f.got = 'It threw the hook.'; return 'late'; }
    if (f.prog >= 1) {
      const c = pl.char; c.fish++; const sp = FISH.find((s) => s.id === f.sp)!; const lb = f.lb;
      const log = ((c as any).catches ??= {}) as Record<string, number>; const best = !log[sp.id] || lb > log[sp.id]; const first = !log[sp.id]; if (best) log[sp.id] = lb;
      c.mats[sp.mat] = (c.mats[sp.mat] ?? 0) + sp.n; f.st = 'got'; f.t = sp.id === 'oldman' ? 3 : 1.6; f.got = `${sp.name}, ${lb} lb` + (first ? ' — a first!' : best ? ' — your best' : ''); w.sfx('fish_catch', p.x, p.y); w.giveXp(first ? 20 : 6);
      if (sp.id === 'oldman') { w.emit({ t: 'banner', s: 'THE OLD MAN OF THE CHANNEL', s2: `${lb} lb. Nobody in Lowmark will believe it.` }); w.sfx('levelup', p.x, p.y); w.story.note('q_oldman', 'The Old Man of the Channel', `${c.name} landed him: ${lb} lb. He fed the whole tavern.`, true); }
      return 'got';
    }
  } else if (f.t <= 0) { f.st = 'wait'; f.got = ''; f.t = w.rng.range(1.4, 4.2) * (w.rain > 0.4 ? 0.6 : 1); w.sfx('fish_cast', p.x, p.y); return 'recast'; }
  return '';
}
export function fishStop(p: Ent) { const pl = p.pl!; (pl as any).fishHold = false; if (pl.ps === PS.Fish) { pl.ps = PS.Free; pl.psT = 0; } pl.fish = null; }

// ---- the Ring: duel an AI duelist, or each other
export function startDuel(w: World, rank: number) {
  const m = w.zone.markers.ring; if (!m || w.flags.surge || w.ents.some((o) => o.def === 'duelist' && o.alive)) return; const e = w.spawnEnemy('duelist', m.x + 2.5, m.y, { lvl: 2 + rank * 2, tag: 'duel' }); e.model = ['pl_gaff', 'pl_maul', 'pl_cutlass', 'pl_gaff', 'pl_cutlass'][Math.min(4, rank)]; e.pal = [7, 8, 2, 3, 1][Math.min(4, rank)]; e.data.woke = true; e.ai!.alert = 1; e.ai!.st = AS.Chase; e.ai!.stT = -1.5; e.ai!.homeX = m.x; e.ai!.homeY = m.y; e.data.rank = rank; e.data.title = ['MAB THE GAFFER', 'OLD TAR', 'QUICK SAL', 'THE REEVE', 'HALE\'S CHAMPION'][Math.min(4, rank)];
  for (const p of w.players) { p.x = m.x - 2.5 + (p.pl!.slot >> 1) * 0.8; p.y = m.y + (p.pl!.slot % 2) * 0.8; p.px = p.x; p.py = p.y; }
  w.emit({ t: 'banner', s: 'THE RING', s2: ['Mab the Gaffer', 'Old Tar', 'Quick Sal', 'The Reeve', 'Hale\'s Champion'][Math.min(4, rank)] });
}
export function stormBell(w: World, _p: Ent, level: number) { if (!w.story.complete || w.flags.surge || w.zone.id !== 'overworld') return false; w.story.startSurge(level, false); return true; }
void DAY_LEN;

// ---- wrappers with JSON-only arguments (so every menu action can travel over the network)
import { chooseKnack as _chooseKnack } from './player';
export function chooseKnack(w: World, p: Ent, i: number) { return _chooseKnack(w, p, i); }
export function upgradeId(w: World, p: Ent, id: number) { const c = p.pl!.char; const it = [c.gear.weapon, c.gear.coat, c.gear.hat, ...c.bag].find((x) => x && x.id === id); return it ? upgrade(w, p, it) : false; }
export function startDuelP(w: World, _p: Ent, rank: number) { startDuel(w, rank); }
export function setDuel(w: World, _p: Ent, on: number) { w.flags.duel = on ? 1 : 0; }
export function setRank(w: World, _p: Ent, r: number) { if (!w.story.complete) return; w.flags.rank = Math.max(0, Math.min(6, r)); w.story.onDawn(); }
export function fishStopP(_w: World, p: Ent) { fishStop(p); }
export function fishPress(_w: World, p: Ent) { (p.pl as any).fishPress = true; }
export function fishHold(_w: World, p: Ent, on: number) { (p.pl as any).fishHold = !!on; }
// ---- Pip's scrap ring: your pet against one of her strays
export const STRAYS: { name: string; model: string; pal: number; hp: number; dmg: number; speed: number; line: string }[] = [
  { name: 'Mops', model: 'crablet', pal: 13, hp: 540, dmg: 2.7, speed: 3.8, line: 'Mops only knows one trick. It is a good trick.' },
  { name: 'The Duchess', model: 'otter', pal: 13, hp: 1050, dmg: 4.3, speed: 5.4, line: 'The Duchess bites. Sorry. She does.' },
  { name: 'Old Barnacle', model: 'puffin', pal: 13, hp: 1700, dmg: 5.9, speed: 5.0, line: 'Old Barnacle lost an eye to a gull. The gull lost more.' },
  { name: 'Admiral of the Pier', model: 'otter', pal: 14, hp: 2000, dmg: 7.0, speed: 5.8, line: 'Nobody has ever beaten him. I stopped keeping count.' },
];
export function petSpar(w: World, p: Ent): boolean {
  const c = p.pl!.char; const m = w.zone.markers.pip; if (!c.pet || !m || w.zone.id !== 'overworld' || w.flags.surge || w.ents.some((o) => o.data?.spar)) return false;
  const pet = spawnPet(w, p); if (!pet) return false; const tier = Math.min(STRAYS.length - 1, (c as any).spar ?? 0); const s = STRAYS[tier];
  // clear a patch of open ground next to the owner for the two animals
  let cx = p.x, cy = p.y + 1.8, ok = false; const z = w.zone;
  for (let k = 0; k < 24 && !ok; k++) { const an = k * 0.785, r = 1.8 + Math.floor(k / 8) * 1.2; cx = p.x + Math.cos(an + 1.57) * r; cy = p.y + Math.sin(an + 1.57) * r; ok = z.free(cx - 1.4, cy, 0.5) && z.free(cx + 1.4, cy, 0.5) && z.free(cx, cy, 0.9) && w.los(p.x, p.y, cx, cy, false); }
  pet.x = pet.px = cx - 1.3; pet.y = pet.py = cy; pet.hp = pet.maxHp; p.pl!.petCd = 2;
  const e = w.spawnEnemy('stray', cx + 1.3, cy, { lvl: 1, tag: 'spar' }); e.model = s.model; e.pal = s.pal; e.maxHp = e.hp = s.hp; e.data.spar = pet.id; e.data.tier = tier; e.data.dmg = s.dmg; e.data.speed = s.speed; e.data.title = s.name.toUpperCase(); e.data.owner = p.id; e.ai!.alert = 1; e.ai!.st = AS.Chase; w.bossId = e.id;
  w.emit({ t: 'boss', s: s.name.toUpperCase(), s2: 'one of Pip\'s strays', id: e.id }); w.sfx('pet_happy', e.x, e.y);
  w.emit({ t: 'toast', s: 'When it <span class="red">rears up</span>, whistle — your pet\'s trick will floor it. When it <span class="gold">curls up</span>, strike — your pet goes in and bowls it over.', slot: p.pl!.slot });
  return true;
}
// ---- Brannock and the Marigold's bell: your charm, or the town's
export function hasBell(p: Ent): boolean { const c = p.pl!.char; return c.gear.charm1?.uniq === 'bell' || c.gear.charm2?.uniq === 'bell' || c.bag.some((x) => x.uniq === 'bell'); }
export function giveBell(w: World, p: Ent): boolean {
  const c = p.pl!.char; if (w.flags.chapel_bell || !hasBell(p)) return false;
  if (c.gear.charm1?.uniq === 'bell') c.gear.charm1 = null; else if (c.gear.charm2?.uniq === 'bell') c.gear.charm2 = null; else c.bag.splice(c.bag.findIndex((x) => x.uniq === 'bell'), 1);
  w.recalc(p); w.flags.chapel_bell = 1; w.sfx('bell', p.x, p.y); w.sfx('story_sting');
  w.story.say('bell', [['brannock', 'Eight bells off a dead ship. My father cast the storm bell. I only ever made hooks.'], ['brannock', 'I will hang her in the chapel. When the sea comes over the wall, she will ring for whoever is standing on it.'], ['you', 'Let her ring for the living, then.']]);
  w.story.note('q_bell', "The Marigold's bell", 'Brannock hung our ship\'s bell in the chapel. When a surge breaks on the wall it rings, and everyone on it stands a little straighter.', true);
  w.giveXp(120, p.x, p.y); w.emit({ t: 'save' }); return true;
}
// ---- deeds: the things Lowmark will remember you for. Posted on the notice board; each pays once.
type DeedCtx = { w: World; cs: any[] };
const anyC = (x: DeedCtx, f: (c: any) => boolean) => x.cs.some(f);
export const DEEDS: { id: string; text: string; brass: number; relic?: boolean; ok: (x: DeedCtx) => boolean }[] = [
  { id: 'odd', text: 'Lay the Marigold\'s cook to rest', brass: 30, ok: (x) => !!x.w.flags.odd_buried },
  { id: 'beacons', text: 'Light every beacon on the flats', brass: 60, ok: (x) => Object.values(x.w.story.beacons).filter(Boolean).length >= 6 },
  { id: 'harvest', text: 'Bring in a harvest', brass: 30, ok: (x) => (x.w.flags.harvests ?? 0) >= 1 },
  { id: 'feast', text: 'Cook four different meals', brass: 60, ok: (x) => anyC(x, (c) => Object.keys(c.cooked ?? {}).length >= 4) },
  { id: 'names', text: 'Read eight nameboards off the flats', brass: 100, ok: (x) => (x.w.flags.boards ?? 0) >= 8 },
  { id: 'letters', text: 'Find every letter the sea kept', brass: 120, relic: true, ok: (x) => (x.w.flags.letters ?? 0) >= 8 },
  { id: 'nets', text: 'Cut five creatures out of the nets', brass: 60, ok: (x) => (x.w.flags.freed ?? 0) >= 5 },
  { id: 'sail', text: 'Turn a ship from the Teeth', brass: 120, ok: (x) => x.w.flags.sail === 2 },
  { id: 'mender', text: 'Walk the Net-Mender home', brass: 60, ok: (x) => !!x.w.flags.mender_done },
  { id: 'cargo', text: 'Read what the Marigold carried', brass: 50, ok: (x) => !!x.w.flags.read_manifest },
  { id: 'bells', text: 'Find where the bells went', brass: 80, ok: (x) => !!x.w.flags.bells },
  { id: 'bell', text: 'Hang a bell in the chapel', brass: 60, ok: (x) => !!x.w.flags.chapel_bell },
  { id: 'catch', text: 'Land six kinds of catch', brass: 60, ok: (x) => anyC(x, (c) => Object.keys(c.catches ?? {}).length >= 6) },
  { id: 'oldman', text: 'Land the Old Man of the Channel', brass: 150, relic: true, ok: (x) => anyC(x, (c) => !!c.catches?.oldman) },
  { id: 'scrap', text: 'Beat every stray in Pip\'s pen', brass: 100, ok: (x) => anyC(x, (c) => (c.spar ?? 0) >= STRAYS.length) },
  { id: 'cards', text: 'Take a hand off the Reeve at Tidelines', brass: 120, ok: (x) => anyC(x, (c) => !!c.tl?.beat?.reeve) },
  { id: 'bestiary', text: 'Sketch all fifteen that come up with the tide', brass: 100, ok: (x) => anyC(x, (c) => (c.cards?.length ?? 0) >= 15) },
  { id: 'ending', text: 'See the chapter through', brass: 100, ok: (x) => x.w.story.complete },
  { id: 'bounty', text: 'Take three bounties', brass: 80, ok: (x) => (x.w.flags.bounties ?? 0) >= 3 },
  { id: 'ring', text: 'Win five bouts in the Ring', brass: 150, relic: true, ok: (x) => anyC(x, (c) => (c.duel ?? 0) >= 5) },
  { id: 'surge', text: 'Break storm surge 3', brass: 150, relic: true, ok: (x) => (x.w.flags.surgeBest ?? 0) >= 3 },
  { id: 'deeps', text: 'Reach the fifth fathom of the Deeps', brass: 150, relic: true, ok: (x) => (x.w.flags.deepsBest ?? 0) >= 5 },
];
export function deedState(w: World): { id: string; text: string; brass: number; relic: boolean; done: boolean; paid: boolean }[] { const x = { w, cs: w.players.map((p) => p.pl!.char) }; const f = w.flags; const mx = (g: (c: any) => number) => Math.max(0, ...x.cs.map(g)); const P: Record<string, [number, number]> = { beacons: [Object.values(w.story.beacons).filter(Boolean).length, 6], feast: [mx((c) => Object.keys(c.cooked ?? {}).length), 4], names: [f.boards ?? 0, 8], letters: [f.letters ?? 0, 8], nets: [f.freed ?? 0, 5], catch: [mx((c) => Object.keys(c.catches ?? {}).length), 6], scrap: [mx((c) => c.spar ?? 0), STRAYS.length], bestiary: [mx((c) => c.cards?.length ?? 0), 15], bounty: [f.bounties ?? 0, 3], ring: [mx((c) => c.duel ?? 0), 5], surge: [f.surgeBest ?? 0, 3], deeps: [f.deepsBest ?? 0, 5] };
  return DEEDS.map((d) => { const done = d.ok(x); const pr = P[d.id]; return { id: d.id, text: d.text + (pr && !done ? ` (${Math.min(pr[0], pr[1])}/${pr[1]})` : ''), brass: d.brass, relic: !!d.relic, done, paid: !!w.flags['deed_' + d.id] }; }); }
export function claimDeed(w: World, p: Ent, id: string): boolean {
  const d = deedState(w).find((q) => q.id === id); if (!d || !d.done || d.paid) return false; w.flags['deed_' + id] = 1;
  for (const q of w.players) { q.pl!.char.brass += d.brass; w.emit({ t: 'toast', s: `Deed: ${d.text} <span class="gold">+${d.brass}◈</span>`, slot: q.pl!.slot }); }
  if (d.relic) w.story.giveRelic(1); w.giveXp(40 + d.brass, p.x, p.y); w.sfx('quest', p.x, p.y); w.emit({ t: 'save' }); return true;
}
export function sceneDone(w: World, _p: Ent, id: string) { w.story.sceneDone(String(id)); }
export function cardResult(_w: World, p: Ent, wins: number, brass: number, tl: any, cards: string[]) { const c = p.pl!.char; c.cardWins = wins; c.brass = Math.max(0, brass); (c as any).tl = tl; if (Array.isArray(cards)) c.cards = cards; }
