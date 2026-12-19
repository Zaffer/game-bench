// Items, characters, stats, weapons, knacks, skills. Pure data + helpers.
import { RNG } from './util';

export type Slot = 'weapon' | 'coat' | 'hat' | 'charm';
export type WClass = 'gaff' | 'cutlass' | 'maul' | 'gun' | 'hatchet';
export interface Affix { k: string; v: number }
export interface Item { id: number; slot: Slot; base: string; name: string; rar: number; tier: number; ups: number; aff: Affix[]; uniq?: string; wc?: WClass; isNew?: boolean }

export interface Pet { type: string; name: string; lvl: number; xp: number; hp: number; fed: number; trick: number }
export interface Char {
  name: string; look: number; level: number; xp: number; knacks: string[];
  gear: { weapon: Item; coat: Item | null; hat: Item | null; charm1: Item | null; charm2: Item | null };
  bag: Item[]; skills: string[]; slots: (string | null)[]; mats: Record<string, number>; brass: number;
  haul: number[]; pet: Pet | null; cards: string[]; meal: string; mealT: number;
  kills: number; deaths: number; pendingKnacks: number; offer: string[] | null; seen: Record<string, number>;
  cardWins: number; fish: number; duel: number;
}

export interface Stats {
  maxHp: number; dmg: number; dmgMul: number; aspd: number; crit: number; critMul: number; speed: number;
  stamMax: number; stamRegen: number; armor: number; poiseMul: number; cdr: number; lok: number;
  burn: number; shock: number; wet: number; back: number; thorns: number; flaskMax: number; flaskHeal: number;
  haulMax: number; brass: number; pet: number; turret: number; light: number; range: number; rollCost: number; iframes: number; parry: number;
  flags: Record<string, number>;
}

// ------------------------------------------------------------------ weapons
export interface Move {
  anim: string; wind: number; act: number; rec: number; dmg: number; poise: number;
  shape: 'arc' | 'line' | 'circle' | 'shot' | 'throw'; range: number; width: number; lunge: number; stam: number; kb: number;
  hitstop: number; sfx: string; shake: number; cancel: number; pull?: number; flip?: boolean; pierce?: number;
}
export interface WeaponDef { id: WClass; name: string; model: string; base: number; light: Move[]; heavy: Move; chargeT: number; chargeMul: number; desc: string; clip?: number; reload?: number }

const mv = (o: Partial<Move> & { anim: string }): Move => ({ wind: 0.09, act: 0.08, rec: 0.2, dmg: 1, poise: 10, shape: 'arc', range: 1.7, width: 1.0, lunge: 0.5, stam: 5, kb: 2.5, hitstop: 0.05, sfx: 'swing_light', shake: 0.15, cancel: 0.65, ...o });

export const WEAPONS: Record<WClass, WeaponDef> = {
  gaff: {
    id: 'gaff', name: 'Gaff', model: 'pl_gaff', base: 1.0, chargeT: 0.42, chargeMul: 1.6,
    desc: 'Long reach. Heavy hooks foes toward you and flips shells.',
    light: [
      mv({ anim: 'a1', shape: 'line', range: 2.5, width: 0.5, wind: 0.1, rec: 0.2, dmg: 0.95, lunge: 0.45 }),
      mv({ anim: 'a2', shape: 'line', range: 2.5, width: 0.5, wind: 0.09, rec: 0.2, dmg: 1.0, lunge: 0.45 }),
      mv({ anim: 'a3', shape: 'arc', range: 2.4, width: 1.5, wind: 0.14, act: 0.1, rec: 0.3, dmg: 1.45, poise: 18, kb: 4.5, hitstop: 0.07, shake: 0.3, stam: 10, lunge: 0.3 }),
    ],
    heavy: mv({ anim: 'hv', shape: 'line', range: 3.2, width: 0.6, wind: 0.16, act: 0.1, rec: 0.34, dmg: 1.5, poise: 30, kb: -1, pull: 2.4, flip: true, hitstop: 0.09, sfx: 'swing_heavy', shake: 0.4, stam: 18, lunge: 0.2 }),
  },
  cutlass: {
    id: 'cutlass', name: 'Cutlass', model: 'pl_cutlass', base: 0.9, chargeT: 0.4, chargeMul: 1.7,
    desc: 'Fast and nimble. Third cut lunges. Heavy cleaves deep.',
    light: [
      mv({ anim: 'a1', range: 1.85, width: 1.15, wind: 0.07, rec: 0.2, dmg: 0.9, lunge: 0.6, stam: 4 }),
      mv({ anim: 'a2', range: 1.85, width: 1.15, wind: 0.07, rec: 0.2, dmg: 0.95, lunge: 0.6, stam: 4 }),
      mv({ anim: 'a3', shape: 'line', range: 2.5, width: 0.6, wind: 0.1, act: 0.1, rec: 0.26, dmg: 1.5, poise: 16, lunge: 1.7, kb: 4, hitstop: 0.07, shake: 0.3, stam: 9 }),
    ],
    heavy: mv({ anim: 'hv', range: 2.1, width: 0.95, wind: 0.14, act: 0.1, rec: 0.32, dmg: 1.75, poise: 28, kb: 5, hitstop: 0.1, sfx: 'swing_heavy', shake: 0.45, stam: 16, lunge: 0.9 }),
  },
  maul: {
    id: 'maul', name: 'Anchor', model: 'pl_maul', base: 1.5, chargeT: 0.6, chargeMul: 1.8,
    desc: 'Slow, crushing. Staggers anything. Heavy slams the ground.',
    light: [
      mv({ anim: 'a1', range: 2.1, width: 1.4, wind: 0.2, act: 0.1, rec: 0.3, dmg: 1.0, poise: 26, kb: 5, hitstop: 0.08, sfx: 'swing_heavy', shake: 0.35, stam: 11, lunge: 0.4, cancel: 0.85 }),
      mv({ anim: 'a2', range: 2.1, width: 1.4, wind: 0.18, act: 0.1, rec: 0.3, dmg: 1.05, poise: 26, kb: 5, hitstop: 0.08, sfx: 'swing_heavy', shake: 0.35, stam: 11, lunge: 0.4, cancel: 0.85 }),
      mv({ anim: 'a3', shape: 'circle', range: 1.3, width: 1.6, wind: 0.26, act: 0.1, rec: 0.4, dmg: 1.6, poise: 40, kb: 6, hitstop: 0.11, sfx: 'swing_heavy', shake: 0.6, stam: 14, lunge: 0.5 }),
    ],
    heavy: mv({ anim: 'hv', shape: 'circle', range: 1.3, width: 2.3, wind: 0.24, act: 0.1, rec: 0.45, dmg: 1.65, poise: 60, kb: 7, hitstop: 0.13, sfx: 'swing_heavy', shake: 0.8, stam: 20, lunge: 0.6 }),
  },
  hatchet: {
    id: 'hatchet', name: 'Boarding Axes', model: 'pl_hatchet', base: 0.78, chargeT: 0.3, chargeMul: 1.5,
    desc: 'A pair. The fastest hands on the coast. Heavy throws one.',
    light: [
      mv({ anim: 'a1', range: 1.7, width: 1.25, wind: 0.055, rec: 0.13, dmg: 0.9, lunge: 0.5, stam: 2, poise: 5, cancel: 0.7 }),
      mv({ anim: 'a2', range: 1.7, width: 1.25, wind: 0.055, rec: 0.13, dmg: 0.9, lunge: 0.5, stam: 2, poise: 5, cancel: 0.7 }),
      mv({ anim: 'a1', range: 1.7, width: 1.25, wind: 0.055, rec: 0.13, dmg: 0.95, lunge: 0.5, stam: 2, poise: 5, cancel: 0.7 }),
      mv({ anim: 'a2', shape: 'arc', range: 1.9, width: 1.7, wind: 0.09, act: 0.1, rec: 0.24, dmg: 1.5, poise: 18, kb: 4, hitstop: 0.07, shake: 0.3, stam: 6, lunge: 0.9 }),
    ],
    heavy: mv({ anim: 'hv', shape: 'throw', range: 8.5, width: 0.5, wind: 0.1, act: 0.06, rec: 0.26, dmg: 1.3, poise: 30, kb: 4, hitstop: 0.08, sfx: 'swing_heavy', shake: 0.35, stam: 12, lunge: -0.2, pierce: 1 }),
  },
  gun: {
    id: 'gun', name: 'Harpoon Gun', model: 'pl_gun', base: 0.85, chargeT: 0.6, chargeMul: 2.2, clip: 4, reload: 1.25,
    desc: 'Aimed bolts. Four shots (a heavy spends two), then a slow reload. Point-blank, the blast throws them back.',
    light: [mv({ anim: 'a1', shape: 'shot', range: 15, width: 0.3, wind: 0.06, act: 0.05, rec: 0.24, dmg: 1.0, poise: 12, kb: 3, lunge: -0.25, stam: 0, sfx: 'gun_shot', shake: 0.25, cancel: 0.6 })],
    heavy: mv({ anim: 'hv', shape: 'shot', range: 18, width: 0.4, wind: 0.08, act: 0.05, rec: 0.4, dmg: 1.5, poise: 30, kb: 6, lunge: -0.8, stam: 0, sfx: 'gun_shot', shake: 0.6, pierce: 6 }),
  },
};

// ------------------------------------------------------------------ affixes
interface AffixDef { k: string; lo: number; hi: number; text: string; slots: Slot[]; int?: boolean; rare?: boolean }
export const AFFIXES: AffixDef[] = [
  { k: 'dmg', lo: 8, hi: 22, text: '+{v}% damage', slots: ['weapon', 'charm'] },
  { k: 'aspd', lo: 5, hi: 14, text: '+{v}% attack speed', slots: ['weapon', 'charm'] },
  { k: 'crit', lo: 4, hi: 12, text: '+{v}% critical chance', slots: ['weapon', 'hat', 'charm'] },
  { k: 'critm', lo: 20, hi: 50, text: '+{v}% critical damage', slots: ['weapon', 'charm'] },
  { k: 'hp', lo: 12, hi: 40, text: '+{v} health', slots: ['coat', 'hat', 'charm'] },
  { k: 'stam', lo: 10, hi: 30, text: '+{v} stamina', slots: ['coat', 'charm'] },
  { k: 'regen', lo: 15, hi: 40, text: '+{v}% stamina recovery', slots: ['coat', 'hat', 'charm'] },
  { k: 'speed', lo: 3, hi: 8, text: '+{v}% movement speed', slots: ['coat', 'charm'] },
  { k: 'armor', lo: 4, hi: 10, text: '{v}% less damage taken', slots: ['coat', 'hat'] },
  { k: 'cdr', lo: 6, hi: 15, text: '{v}% faster skill recovery', slots: ['hat', 'charm'] },
  { k: 'lok', lo: 3, hi: 8, text: '+{v} health on kill', slots: ['weapon', 'charm'], int: true },
  { k: 'burn', lo: 10, hi: 25, text: '{v}% chance to ignite', slots: ['weapon', 'charm'] },
  { k: 'shock', lo: 10, hi: 25, text: '{v}% chance to shock', slots: ['weapon', 'charm'] },
  { k: 'wet', lo: 15, hi: 40, text: '+{v}% damage to wet foes', slots: ['weapon', 'charm'] },
  { k: 'back', lo: 20, hi: 50, text: '+{v}% damage from behind', slots: ['weapon', 'charm'] },
  { k: 'poise', lo: 15, hi: 40, text: '+{v}% stagger power', slots: ['weapon', 'charm'] },
  { k: 'thorns', lo: 4, hi: 12, text: '{v} damage to attackers', slots: ['coat'], int: true },
  { k: 'brass', lo: 15, hi: 40, text: '+{v}% brass found', slots: ['hat', 'charm'] },
  { k: 'pet', lo: 15, hi: 40, text: '+{v}% companion damage', slots: ['hat', 'charm'] },
  { k: 'turret', lo: 15, hi: 40, text: '+{v}% contraption damage', slots: ['hat', 'charm'] },
  { k: 'flask', lo: 1, hi: 1, text: '+{v} flask charge', slots: ['coat', 'charm'], int: true, rare: true },
  { k: 'haul', lo: 1, hi: 1, text: '+{v} salvage capacity', slots: ['coat'], int: true, rare: true },
];
export const AFFIX: Record<string, AffixDef> = {}; AFFIXES.forEach((a) => (AFFIX[a.k] = a));

export const RARITY = ['Common', 'Fine', 'Rare', 'Relic'];
export const RARITY_COL = ['#c9c2b0', '#6fd3c7', '#f2c14e', '#ff7a5c'];

export interface UniqueDef { id: string; name: string; slot: Slot; wc?: WClass; text: string; aff: Affix[]; lore: string }
export const UNIQUES: UniqueDef[] = [
  { id: 'captain', name: "Captain's Cutlass", slot: 'weapon', wc: 'cutlass', text: 'Third cut throws a spectral slash.', aff: [{ k: 'dmg', v: 18 }, { k: 'crit', v: 10 }], lore: 'Her grip is still on it.' },
  { id: 'widow', name: "Widow's Hook", slot: 'weapon', wc: 'gaff', text: 'Hooked foes are snared and take +40% damage.', aff: [{ k: 'poise', v: 30 }, { k: 'back', v: 30 }], lore: 'It has landed bigger things than fish.' },
  { id: 'bellfounder', name: 'Bellfounder', slot: 'weapon', wc: 'maul', text: 'Kills toll: +10% damage, stacks five times.', aff: [{ k: 'dmg', v: 14 }, { k: 'poise', v: 30 }], lore: 'An anchor that rings when it lands.' },
  { id: 'mutineer', name: "Mutineers' Pair", slot: 'weapon', wc: 'hatchet', text: 'A thrown axe leaps on to two more foes.', aff: [{ k: 'aspd', v: 10 }, { k: 'crit', v: 12 }], lore: 'Two hands. Two captains. One night.' },
  { id: 'sealawyer', name: 'Sea-Lawyer', slot: 'weapon', wc: 'gun', text: 'Bolts leap to two more foes.', aff: [{ k: 'aspd', v: 12 }, { k: 'shock', v: 20 }], lore: 'Argues every point twice.' },
  { id: 'stormglass', name: 'Stormglass', slot: 'charm', text: 'Rolling through a foe shocks it.', aff: [{ k: 'wet', v: 30 }, { k: 'speed', v: 5 }], lore: 'The needle swings toward weather that is not there.' },
  { id: 'lens', name: "Keeper's Lens", slot: 'charm', text: 'Your flares and fire burn twice as long.', aff: [{ k: 'burn', v: 20 }, { k: 'cdr', v: 10 }], lore: 'Ground for a truer light.' },
  { id: 'bell', name: "Marigold's Bell", slot: 'charm', text: 'A parry rings out, staggering all nearby.', aff: [{ k: 'stam', v: 20 }, { k: 'armor', v: 6 }], lore: 'Eight bells. All is not well.' },
  { id: 'drowned', name: 'Oilskin of the Drowned', slot: 'coat', text: 'Water never slows you. Wet: +15% speed.', aff: [{ k: 'hp', v: 36 }, { k: 'armor', v: 8 }], lore: 'It was never dry again.' },
  { id: 'lamplighter', name: "Lamplighter's Cap", slot: 'hat', text: 'Foes in your lantern light take +15% damage.', aff: [{ k: 'crit', v: 8 }, { k: 'regen', v: 25 }], lore: 'Someone has to.' },
  { id: 'brineheart', name: 'Brine Heart', slot: 'charm', text: 'Below a third health: +40% damage, kills heal.', aff: [{ k: 'hp', v: 24 }, { k: 'lok', v: 6 }], lore: 'Still beating. Not yours.' },
  { id: 'gullfeather', name: 'Gullfeather', slot: 'charm', text: 'Rolls cost half and travel further.', aff: [{ k: 'speed', v: 6 }, { k: 'regen', v: 25 }], lore: 'Light as theft.' },
  { id: 'eye', name: "Undertow's Eye", slot: 'charm', text: 'Kills have a 25% chance to refresh a skill.', aff: [{ k: 'cdr', v: 15 }, { k: 'critm', v: 40 }], lore: 'It still turns toward the light.' },
];
export const UNIQUE: Record<string, UniqueDef> = {}; UNIQUES.forEach((u) => (UNIQUE[u.id] = u));

const BASE_NAMES: Record<string, string[]> = {
  gaff: ['Boat-hook', 'Gaff', 'Flensing Pole', 'Whaler\'s Lance'], cutlass: ['Rusty Cutlass', 'Cutlass', 'Hanger', 'Officer\'s Sabre'],
  maul: ['Kedge', 'Anchor', 'Grapnel', 'Best Bower'], hatchet: ['Hand Axes', 'Boarding Axes', 'Wreckers\' Pair', 'Mutiny Irons'], gun: ['Bolt-thrower', 'Harpoon Gun', 'Swivel Gun', 'Greener Gun'],
  coat: ['Oilskin', 'Pea Coat', 'Sealskin Coat', 'Diver\'s Canvas'], hat: ['Sou\'wester', 'Watch Cap', 'Brass Brim', 'Storm Hood'], charm: ['Knotted Charm', 'Scrimshaw', 'Sea-glass Fob', 'Black-pearl Fob'],
};
const PREFIX: Record<string, string> = { dmg: 'Keen', aspd: 'Quick', crit: 'Lucky', critm: 'Cruel', hp: 'Stout', stam: 'Tireless', regen: 'Fresh', speed: 'Fleet', armor: 'Tarred', cdr: 'Clever', lok: 'Thirsty', burn: 'Smouldering', shock: 'Crackling', wet: 'Tidal', back: 'Sly', poise: 'Heavy', thorns: 'Barnacled', brass: 'Greedy', pet: 'Kindly', turret: 'Rigged', flask: 'Brimming', haul: 'Roomy' };

let uid = 1;
export function setUid(n: number) { uid = Math.max(uid, n); }
export function nextUid() { return uid++; }

export function makeWeapon(wc: WClass, tier: number, rar = 0): Item {
  return { id: uid++, slot: 'weapon', base: wc, wc, name: BASE_NAMES[wc][Math.min(3, Math.floor((tier - 1) / 3))], rar, tier, ups: 0, aff: [] };
}
export function makeUnique(id: string, tier: number): Item {
  const u = UNIQUE[id];
  return { id: uid++, slot: u.slot, base: u.wc ?? u.slot, wc: u.wc, name: u.name, rar: 3, tier, ups: 0, aff: u.aff.map((a) => ({ ...a })), uniq: id, isNew: true };
}
export function rollItem(rng: RNG, tier: number, opts: { slot?: Slot; wc?: WClass; minRar?: number; luck?: number } = {}): Item {
  const slot: Slot = opts.slot ?? rng.weighted(['weapon', 'coat', 'hat', 'charm'] as Slot[], (s) => (s === 'weapon' ? 3.4 : s === 'charm' ? 1.6 : 2.2));
  const wc: WClass | undefined = slot === 'weapon' ? opts.wc ?? rng.pick(['gaff', 'cutlass', 'maul', 'gun', 'hatchet'] as WClass[]) : undefined;
  let rar = 0; const r = rng.next() - (opts.luck ?? 0);
  if (r < 0.1) rar = 2; else if (r < 0.48) rar = 1;
  rar = Math.max(rar, opts.minRar ?? 0);
  const base = wc ?? slot;
  const it: Item = { id: uid++, slot, base, wc, name: BASE_NAMES[base][Math.min(3, Math.floor((tier - 1) / 3))], rar, tier, ups: 0, aff: [], isNew: true };
  const n = rar === 0 ? 0 : rar === 1 ? 1 : 2 + (rng.chance(0.4) ? 1 : 0);
  const pool = AFFIXES.filter((a) => a.slots.includes(slot) && (!a.rare || rar >= 2));
  for (let i = 0; i < n && pool.length; i++) {
    const a = rng.pick(pool); pool.splice(pool.indexOf(a), 1);
    const q = Math.min(1, 0.25 + tier * 0.06 + rng.next() * 0.5);
    let v = a.lo + (a.hi - a.lo) * q; v = Math.round(v);
    it.aff.push({ k: a.k, v });
  }
  if (it.aff.length) it.name = PREFIX[it.aff[0].k] + ' ' + it.name;
  return it;
}
export function affText(a: Affix) { return AFFIX[a.k].text.replace('{v}', String(a.v)); }
export function weaponDmg(it: Item) { return (8 + it.tier * 3.2) * WEAPONS[it.wc!].base * (1 + it.ups * 0.1) * (1 + it.rar * 0.05); }
export function itemPower(it: Item) { return it.tier * 10 + it.rar * 8 + it.ups * 5 + it.aff.reduce((s, a) => s + (a.v - AFFIX[a.k].lo) / Math.max(1, AFFIX[a.k].hi - AFFIX[a.k].lo) * 4 + 3, 0); }
export function sellValue(it: Item) { return Math.round((6 + it.tier * 4) * (1 + it.rar * 0.8) * (1 + it.ups * 0.3)); }
export function upgradeCost(it: Item): { brass: number; mats: Record<string, number> } {
  const n = it.ups + 1;
  return { brass: 30 * n * n + 20, mats: n <= 2 ? { chitin: 2 * n } : n <= 4 ? { chitin: 3, pearl: n - 2 } : { pearl: 3, glim: n - 3 } };
}

// ------------------------------------------------------------------ knacks
export interface KnackDef { id: string; name: string; text: string; tag: 'reaction' | 'planning' | 'grit' | 'crew' }
export const KNACKS: KnackDef[] = [
  { id: 'sealegs', name: 'Sea Legs', text: '+10% speed. Rolls cost 30% less.', tag: 'reaction' },
  { id: 'hide', name: 'Barnacle Hide', text: '+30 health. Whatever strikes you in melee is cut for 10.', tag: 'grit' },
  { id: 'wind', name: 'Second Wind', text: 'Roll through a blow: 40 stamina back at once. +15% stamina recovery.', tag: 'reaction' },
  { id: 'riptide', name: 'Riptide', text: 'Combo finishers deal +45% and drag nearby foes in.', tag: 'reaction' },
  { id: 'counter', name: 'Counter-current', text: 'Wider parry window. Parries heal 8.', tag: 'reaction' },
  { id: 'deadeye', name: 'Deadeye', text: '+12% crit. Crits speed skill recovery.', tag: 'reaction' },
  { id: 'backbiter', name: 'Backbiter', text: '+50% damage from behind.', tag: 'planning' },
  { id: 'storm', name: 'Storm-touched', text: 'Hitting wet foes shocks them.', tag: 'planning' },
  { id: 'oilwater', name: 'Oil & Water', text: 'Your fires last 50% longer and hit harder.', tag: 'planning' },
  { id: 'greed', name: "Wrecker's Greed", text: '+35% brass. Carry one more crate.', tag: 'grit' },
  { id: 'hearty', name: 'Hale & Hearty', text: '+1 flask charge.', tag: 'grit' },
  { id: 'draught', name: 'Deep Draught', text: 'Flask heals 40% more and cleanses.', tag: 'grit' },
  { id: 'breaker', name: 'Breaker', text: '+40% stagger power. Broken foes take +25%.', tag: 'planning' },
  { id: 'shantyman', name: 'Shanty-man', text: 'Shanty heals and lasts longer.', tag: 'crew' },
  { id: 'close', name: 'Close Quarters', text: '+12% damage per foe within reach (max 3).', tag: 'reaction' },
  { id: 'salt', name: 'Salt in the Wound', text: 'Burning, poisoned or shocked foes take +20%.', tag: 'planning' },
  { id: 'lampwise', name: 'Lamp-wise', text: 'Lures last longer. Lured foes take +25%.', tag: 'planning' },
  { id: 'tinker', name: 'Tinker', text: 'Contraptions hit 50% harder and last longer.', tag: 'planning' },
  { id: 'kennel', name: 'Kennel-master', text: 'Companion +50% damage and health.', tag: 'crew' },
  { id: 'slip', name: 'Slipstream', text: 'After a roll, your next hit deals +50%.', tag: 'reaction' },
  { id: 'unbowed', name: 'Unbowed', text: 'Heavy attacks cannot be interrupted.', tag: 'grit' },
  { id: 'reach', name: 'Slick Heels', text: 'Your roll leaves a slick of lamp-oil: it slows foes and takes fire.', tag: 'planning' },
  { id: 'hands', name: 'Quick Hands', text: '+10% attack speed. Faster reload.', tag: 'reaction' },
  { id: 'lifeline', name: 'Lifeline', text: 'Revive twice as fast. Once per rest, get back up alone.', tag: 'crew' },
  { id: 'scav', name: 'Turn the Bolt', text: 'A parry sends bolts and spit straight back. Foes drop more parts.', tag: 'reaction' },
  { id: 'tidereader', name: 'Tide-reader', text: 'Wading never slows you. +20% damage in water.', tag: 'planning' },
  { id: 'brine', name: 'Bloodbrine', text: 'Kills heal 6 and stoke you: +20% damage for 4 s.', tag: 'grit' },
  { id: 'momentum', name: 'Momentum', text: 'Kill streaks build speed and damage.', tag: 'reaction' },
  { id: 'hitter', name: 'Thunderclap', text: 'Charge faster. A full heavy bursts outward and staggers what stands close.', tag: 'grit' },
  { id: 'ghost', name: 'Ghost Step', text: 'Longer roll i-frames. Rolls shed a decoy.', tag: 'reaction' },
];
export const KNACK: Record<string, KnackDef> = {}; KNACKS.forEach((k) => (KNACK[k.id] = k));

// ------------------------------------------------------------------ skills
export interface SkillDef { id: string; name: string; cd: number; text: string; cast: number; aim: boolean; from: string }
export const SKILLS: SkillDef[] = [
  { id: 'flaskfire', name: 'Oil Flask', cd: 9, cast: 0.18, aim: true, text: 'Lob lamp-oil: a burning pool.', from: 'Tally' },
  { id: 'shanty', name: 'Shanty', cd: 22, cast: 0.25, aim: false, text: 'Heave! Crew gains speed and damage.', from: 'The tavern' },
  { id: 'net', name: 'Cast Net', cd: 12, cast: 0.2, aim: true, text: 'Snare everything in a cone.', from: 'Pip' },
  { id: 'flare', name: 'Flare', cd: 14, cast: 0.2, aim: true, text: 'The Bloom chases the light. Dazzles on landing.', from: 'The Candle' },
  { id: 'ward', name: 'Glim Lantern', cd: 18, cast: 0.3, aim: false, text: 'Set a lantern: foes near it are slowed and drawn.', from: 'The Tangle' },
  { id: 'coil', name: 'Eel Coil', cd: 10, cast: 0.15, aim: true, text: 'Chain lightning. Leaps further through the wet.', from: 'The Matron' },
  { id: 'whirl', name: 'Whirl', cd: 8, cast: 0.1, aim: false, text: 'Spin, striking all around twice.', from: 'The Captain' },
  { id: 'charge', name: 'Shoulder', cd: 9, cast: 0.05, aim: true, text: 'Barge through foes, staggering them.', from: 'Brannock' },
  { id: 'grapple', name: 'Grapple', cd: 7, cast: 0.1, aim: true, text: 'Fire a line and haul yourself along it.', from: 'A whale\'s ribs' },
  { id: 'ballista', name: 'Ballista', cd: 25, cast: 0.4, aim: false, text: 'Set up a harpoon ballista.', from: 'The first surge' },
  { id: 'ink', name: 'Ink Bomb', cd: 16, cast: 0.15, aim: true, text: 'Foes lose you. Strike from the dark.', from: 'The Teeth' },
  { id: 'barnacle', name: 'Barnacle Skin', cd: 20, cast: 0.1, aim: false, text: 'Brief armour. Cannot be staggered.', from: 'A Hullback' },
  { id: 'conch', name: 'Riptide Conch', cd: 11, cast: 0.2, aim: true, text: 'A wave hurls foes back and soaks them.', from: 'Four beacons' },
];
export const SKILL: Record<string, SkillDef> = {}; SKILLS.forEach((s) => (SKILL[s.id] = s));

export const MATS: Record<string, string> = { chitin: 'Chitin', feather: 'Gull feather', pearl: 'Pearl', glim: 'Glim', timber: 'Timber', iron: 'Iron scrap', oil: 'Lamp oil', fish: 'Fish', kale: 'Sea-kale', spud: 'Marsh potato', berry: 'Lantern-berry', gland: 'Eel gland' };

export const MEALS: Record<string, { name: string; text: string; need: Record<string, number> }> = {
  chowder: { name: 'Chowder', text: '+30 health.', need: { fish: 2, spud: 1 } },
  kalepie: { name: 'Kale Pie', text: '+25% stamina recovery.', need: { kale: 2, fish: 1 } },
  glimjam: { name: 'Glim Jam', text: '+10% damage and a wider lantern.', need: { berry: 2 } },
  grill: { name: 'Grilled Catch', text: '+12 health.', need: { fish: 1 } },
  eelstew: { name: 'Eel Stew', text: 'Your blows on wet foes shock them. Rain is your friend.', need: { gland: 1, spud: 1, fish: 1 } },
  pearlbroth: { name: 'Pearl Broth', text: 'One more flask charge, and each heals a quarter more.', need: { pearl: 1, kale: 1, fish: 1 } },
};

// ------------------------------------------------------------------ characters
export const NAMES = ['Wren', 'Corrie', 'Tam', 'Isla'];
export function xpFor(level: number) { return Math.round(70 + 55 * (level - 1) + 9 * (level - 1) * (level - 1)); }
export const MAX_LEVEL = 30;

export function newChar(slot: number): Char {
  const w = makeWeapon('gaff', 1); w.name = 'Broken Oar';
  return {
    name: NAMES[slot % 4], look: slot % 4, level: 1, xp: 0, knacks: [],
    gear: { weapon: w, coat: null, hat: null, charm1: null, charm2: null },
    bag: [], skills: [], slots: [null, null, null], mats: {}, brass: 0, haul: [], pet: null, cards: [], meal: '', mealT: 0,
    kills: 0, deaths: 0, pendingKnacks: 0, offer: null, seen: {}, cardWins: 0, fish: 0, duel: 0,
  };
}

export function computeStats(c: Char): Stats {
  const s: Stats = {
    maxHp: 100 + (c.level - 1) * 9, dmg: weaponDmg(c.gear.weapon), dmgMul: 1 + (c.level - 1) * 0.035, aspd: 1, crit: 0.05, critMul: 1.6, speed: 1,
    stamMax: 100, stamRegen: 1, armor: 0, poiseMul: 1, cdr: 0, lok: 0, burn: 0, shock: 0, wet: 0, back: 0.3, thorns: 0, flaskMax: 3, flaskHeal: 45 + c.level * 3,
    haulMax: 3, brass: 1, pet: 1, turret: 1, light: 0, range: 1, rollCost: 1, iframes: 1, parry: 1, flags: {},
  };
  const gear = [c.gear.weapon, c.gear.coat, c.gear.hat, c.gear.charm1, c.gear.charm2];
  for (const it of gear) {
    if (!it) continue;
    if (it.slot === 'coat') { s.maxHp += 8 + it.tier * 4 + it.ups * 6; s.armor += 0.02 + it.rar * 0.01; }
    if (it.slot === 'hat') { s.maxHp += 4 + it.tier * 2 + it.ups * 3; }
    if (it.uniq) s.flags[it.uniq] = 1;
    for (const a of it.aff) {
      switch (a.k) {
        case 'dmg': s.dmgMul += a.v / 100; break; case 'aspd': s.aspd += a.v / 100; break; case 'crit': s.crit += a.v / 100; break; case 'critm': s.critMul += a.v / 100; break;
        case 'hp': s.maxHp += a.v; break; case 'stam': s.stamMax += a.v; break; case 'regen': s.stamRegen += a.v / 100; break; case 'speed': s.speed += a.v / 100; break;
        case 'armor': s.armor += a.v / 100; break; case 'cdr': s.cdr += a.v / 100; break; case 'lok': s.lok += a.v; break; case 'burn': s.burn += a.v / 100; break;
        case 'shock': s.shock += a.v / 100; break; case 'wet': s.wet += a.v / 100; break; case 'back': s.back += a.v / 100; break; case 'poise': s.poiseMul += a.v / 100; break;
        case 'thorns': s.thorns += a.v; break; case 'brass': s.brass += a.v / 100; break; case 'pet': s.pet += a.v / 100; break; case 'turret': s.turret += a.v / 100; break;
        case 'flask': s.flaskMax += a.v; break; case 'haul': s.haulMax += a.v; break;
      }
    }
  }
  for (const k of c.knacks) {
    s.flags[k] = 1;
    switch (k) {
      case 'sealegs': s.speed += 0.1; s.rollCost *= 0.7; break; case 'hide': s.maxHp += 30; s.thorns += 10; break; case 'wind': s.stamRegen += 0.15; break;
      case 'counter': s.parry *= 1.6; break; case 'deadeye': s.crit += 0.12; break; case 'backbiter': s.back += 0.5; break;
      case 'greed': s.brass += 0.35; s.haulMax += 1; break; case 'hearty': s.flaskMax += 1; break; case 'draught': s.flaskHeal *= 1.4; break;
      case 'breaker': s.poiseMul += 0.4; break; case 'tinker': s.turret += 0.5; break; case 'kennel': s.pet += 0.5; break; case 'reach': break;
      case 'hands': s.aspd += 0.1; break; case 'ghost': s.iframes *= 1.35; break;
    }
  }
  if (s.flags.gullfeather) s.rollCost *= 0.5;
  if (c.meal === 'eelstew') { s.flags.storm = 1; s.wet += 0.1; } if (c.meal === 'pearlbroth') { s.flaskMax += 1; s.flaskHeal *= 1.25; } if (c.meal === 'chowder') s.maxHp += 30; if (c.meal === 'grill') s.maxHp += 12; if (c.meal === 'kalepie') s.stamRegen += 0.25; if (c.meal === 'glimjam') { s.dmgMul += 0.1; s.light += 2; }
  s.armor = Math.min(0.7, s.armor); s.cdr = Math.min(0.5, s.cdr); s.crit = Math.min(0.75, s.crit);
  s.maxHp = Math.round(s.maxHp);
  return s;
}

export function draftKnacks(rng: RNG, c: Char): string[] {
  const pool = KNACKS.filter((k) => !c.knacks.includes(k.id)).map((k) => k.id);
  rng.shuffle(pool); return pool.slice(0, 3);
}
