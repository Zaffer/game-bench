// Loot generation: bases, affixes, rarities, legendaries. Items are compact JSON for saving.
import { R, rng, clamp, uid } from './util.js';

export const SLOTS = ['weapon', 'helm', 'armor', 'charm'];
export const SLOT_NAME = { weapon: 'Weapon', helm: 'Helm', armor: 'Armor', charm: 'Charm' };
export const RARITY = [
  { n: 'Common', col: '#d8d0c0', aff: [0, 0] },
  { n: 'Magic', col: '#6aa8ff', aff: [1, 2] },
  { n: 'Rare', col: '#ffd84a', aff: [3, 4] },
  { n: 'Legendary', col: '#ff8a2a', aff: [2, 3] },
];
const WEAPON_BASE = {
  vanguard: ['Shortsword', 'Broadsword', 'Warblade', 'Runeblade', 'Ember Saber'],
  ranger: ['Shortbow', 'Hunting Bow', 'Longbow', 'Recurve', 'Wardbow'],
  arcanist: ['Wand-staff', 'Oak Staff', 'Crystal Staff', 'Rune Staff', 'Starwood Staff'],
};
const HELM_BASE = ['Leather Cap', 'Iron Helm', 'Warden Hood', 'Crested Helm', 'Lanternhelm'];
const ARMOR_BASE = ['Padded Vest', 'Ring Mail', 'Scale Coat', 'Warden Plate', 'Emberweave'];
const CHARM_BASE = ['Bone Charm', 'Copper Amulet', 'Moonstone', 'Ember Locket', 'Star Sigil'];

// affix: id, label fn, roll(ilvl)->value, slots allowed, weight
export const AFFIX = {
  hp: { t: (v) => `+${v} Max Life`, roll: (l) => Math.round((8 + l * 4) * (0.7 + R() * 0.6)), w: 10 },
  dmg: { t: (v) => `+${v}% Damage`, roll: (l) => Math.round((4 + l * 0.5) * (0.7 + R() * 0.6)), w: 10, slots: ['weapon', 'charm', 'helm'] },
  crit: { t: (v) => `+${v}% Critical Chance`, roll: (l) => Math.round((2 + l * 0.15) * (0.7 + R() * 0.6) * 10) / 10, w: 7, slots: ['weapon', 'helm', 'charm'] },
  critm: { t: (v) => `+${v}% Critical Damage`, roll: (l) => Math.round((10 + l * 1.2) * (0.7 + R() * 0.6)), w: 6, slots: ['weapon', 'charm'] },
  aspd: { t: (v) => `+${v}% Attack Speed`, roll: (l) => Math.round((4 + l * 0.3) * (0.7 + R() * 0.6)), w: 7, slots: ['weapon', 'charm', 'armor'] },
  move: { t: (v) => `+${v}% Movement Speed`, roll: (l) => Math.round((3 + l * 0.2) * (0.7 + R() * 0.6)), w: 5, slots: ['armor', 'charm'] },
  cdr: { t: (v) => `-${v}% Skill Cooldowns`, roll: (l) => Math.round((3 + l * 0.3) * (0.7 + R() * 0.6)), w: 6, slots: ['helm', 'charm'] },
  fire: { t: (v) => `+${v}% Fire Damage`, roll: (l) => Math.round((6 + l * 0.8) * (0.7 + R() * 0.6)), w: 6 },
  frost: { t: (v) => `+${v}% Frost Damage`, roll: (l) => Math.round((6 + l * 0.8) * (0.7 + R() * 0.6)), w: 6 },
  storm: { t: (v) => `+${v}% Storm Damage`, roll: (l) => Math.round((6 + l * 0.8) * (0.7 + R() * 0.6)), w: 6 },
  armor: { t: (v) => `+${v} Armor`, roll: (l) => Math.round((6 + l * 3) * (0.7 + R() * 0.6)), w: 8, slots: ['helm', 'armor', 'charm'] },
  res: { t: (v) => `+${v}% All Resistances`, roll: (l) => Math.round((4 + l * 0.6) * (0.7 + R() * 0.6)), w: 6, slots: ['helm', 'armor', 'charm'] },
  loh: { t: (v) => `+${v} Life per Hit`, roll: (l) => Math.round((1 + l * 0.5) * (0.7 + R() * 0.6)), w: 5, slots: ['weapon', 'charm'] },
  freg: { t: (v) => `+${v} Focus per Second`, roll: (l) => Math.round((1 + l * 0.08) * (0.7 + R() * 0.6) * 10) / 10, w: 5, slots: ['helm', 'charm', 'weapon'] },
  poise: { t: (v) => `+${v}% Stagger Power`, roll: (l) => Math.round((8 + l * 0.8) * (0.7 + R() * 0.6)), w: 5, slots: ['weapon', 'helm'] },
  flask: { t: (v) => `+${v}% Flask Healing`, roll: (l) => Math.round((10 + l * 0.8) * (0.7 + R() * 0.6)), w: 4, slots: ['armor', 'charm'] },
  pet: { t: (v) => `+${v}% Companion Damage`, roll: (l) => Math.round((10 + l * 1.5) * (0.7 + R() * 0.6)), w: 4, slots: ['charm', 'helm'] },
  gold: { t: (v) => `+${v}% Gold Found`, roll: (l) => Math.round((10 + l) * (0.7 + R() * 0.6)), w: 3, slots: ['helm', 'charm'] },
  regen: { t: (v) => `+${v} Life per Second`, roll: (l) => Math.round((1 + l * 0.35) * (0.7 + R() * 0.6) * 10) / 10, w: 5, slots: ['armor', 'helm'] },
};

export const LEGENDARY = [
  { id: 'cinderblade', slot: 'weapon', calling: 'vanguard', name: 'Cinderheart Blade', p: 'Your combo finisher scorches the ground, leaving burning embers.' },
  { id: 'hollowfang', slot: 'weapon', calling: 'vanguard', name: 'Hollowfang', p: 'Kills reset the cooldown of Rending Dash.' },
  { id: 'galeweaver', slot: 'weapon', calling: 'ranger', name: 'Galeweaver', p: 'Volley fires a second wave after a short delay.' },
  { id: 'rimestring', slot: 'weapon', calling: 'ranger', name: 'Rimestring', p: 'Basic arrows deal frost damage and chill.' },
  { id: 'ninthsun', slot: 'weapon', calling: 'arcanist', name: 'Staff of the Ninth Sun', p: 'Fireball is 50% larger and leaves burning ground.' },
  { id: 'stormglass', slot: 'weapon', calling: 'arcanist', name: 'Stormglass Rod', p: 'Basic bolts deal storm damage and pierce once.' },
  { id: 'thunderhead', slot: 'helm', name: 'Thunderhead', p: 'Every 6th hit calls down lightning on the target.' },
  { id: 'bramblecrown', slot: 'helm', name: 'Bramblecrown', p: 'Enemies that strike you in melee take 60% of your weapon damage.' },
  { id: 'ashscale', slot: 'helm', name: 'Ashwing Scale', p: 'You cannot be burned. Burning enemies near you take 25% more damage.' },
  { id: 'aegisdawn', slot: 'armor', name: 'Aegis of Dawn', p: 'A perfect dodge releases a nova of light that reveals and blinds.' },
  { id: 'echomantle', slot: 'armor', name: 'Mantle of Echoes', p: 'Skills have a 25% chance to not go on cooldown.' },
  { id: 'grulmoghide', slot: 'armor', name: 'Hide of Grulmog', p: 'While Wet you deal 30% more damage and regenerate 2% life per second.' },
  { id: 'lostlantern', slot: 'charm', name: 'Lantern of the Lost', p: 'Lantern Flare cooldown is halved and it deals triple damage.' },
  { id: 'glacialheart', slot: 'charm', name: 'Glacial Heart', p: 'Frozen enemies explode in a frost nova when they die.' },
  { id: 'gloamshard', slot: 'charm', name: 'Gloamshard', p: '+35% damage. -20% maximum life. The dark whispers.' },
  { id: 'beastbond', slot: 'charm', name: 'Beastbond Torc', p: 'Companion damage +60%. Companion hits heal you for 1% life.' },
];
export const LEG = Object.fromEntries(LEGENDARY.map((l) => [l.id, l]));

export function weaponDmg(ilvl) { return 8 * Math.pow(1.105, ilvl - 1); }
export function armorVal(ilvl) { return 4 + ilvl * 2.2; }

function tier(ilvl) { return clamp(Math.floor((ilvl - 1) / 4), 0, 4); }

// generate an item. opts: {slot, rarity, calling, legendary}
export function makeItem(ilvl, calling, opts = {}) {
  ilvl = clamp(Math.round(ilvl), 1, 60);
  let slot = opts.slot || SLOTS[Math.floor(R() * SLOTS.length)];
  let rarity = opts.rarity;
  if (rarity === undefined) {
    const r = R();
    const lb = opts.luck || 0;
    rarity = r < 0.012 + lb * 0.02 ? 3 : r < 0.16 + lb * 0.1 ? 2 : r < 0.6 ? 1 : 0;
  }
  let leg = null;
  if (rarity === 3) {
    const pool = LEGENDARY.filter((l) => (opts.legendary ? l.id === opts.legendary : (!l.calling || l.calling === calling) && (!opts.slot || l.slot === opts.slot)));
    leg = pool[Math.floor(R() * pool.length)] || LEGENDARY[12];
    slot = leg.slot;
  }
  const it = { id: uid(), s: slot, r: rarity, l: ilvl, c: slot === 'weapon' ? calling : undefined, a: {} };
  const t = tier(ilvl);
  if (slot === 'weapon') { it.n = WEAPON_BASE[calling][t]; it.d = Math.round(weaponDmg(ilvl) * (0.92 + R() * 0.16) * (rarity === 3 ? 1.1 : 1) * 10) / 10; }
  else if (slot === 'helm') { it.n = HELM_BASE[t]; it.ar = Math.round(armorVal(ilvl) * (0.9 + R() * 0.2)); }
  else if (slot === 'armor') { it.n = ARMOR_BASE[t]; it.ar = Math.round(armorVal(ilvl) * 1.6 * (0.9 + R() * 0.2)); it.a.hp = Math.round(6 + ilvl * 3); }
  else { it.n = CHARM_BASE[t]; }
  if (leg) { it.lg = leg.id; it.n = leg.name; }
  const [a0, a1] = RARITY[rarity].aff;
  const n = a0 + Math.floor(R() * (a1 - a0 + 1));
  const pool = Object.keys(AFFIX).filter((k) => (!AFFIX[k].slots || AFFIX[k].slots.includes(slot)) && !(k in it.a));
  for (let i = 0; i < n && pool.length; i++) {
    let tot = 0; for (const k of pool) tot += AFFIX[k].w;
    let x = R() * tot, pick = pool[0];
    for (const k of pool) { x -= AFFIX[k].w; if (x <= 0) { pick = k; break; } }
    pool.splice(pool.indexOf(pick), 1);
    it.a[pick] = (it.a[pick] || 0) + AFFIX[pick].roll(ilvl) * (rarity === 3 ? 1.15 : 1);
    if (typeof it.a[pick] === 'number') it.a[pick] = Math.round(it.a[pick] * 10) / 10;
  }
  if (rarity >= 1 && !leg) it.n = prefixName(it, rarity) ;
  return it;
}

const PREFIX = { hp: 'Hale', dmg: 'Cruel', crit: 'Keen', critm: 'Vicious', aspd: 'Swift', move: 'Fleet', cdr: 'Sage’s', fire: 'Burning', frost: 'Frozen', storm: 'Crackling', armor: 'Sturdy', res: 'Warded', loh: 'Leeching', freg: 'Focused', poise: 'Crushing', flask: 'Brewer’s', pet: 'Beastly', gold: 'Lucky', regen: 'Vital' };
const SUFFIX = { hp: 'of the Bear', dmg: 'of Slaughter', crit: 'of Precision', critm: 'of Ruin', aspd: 'of Haste', move: 'of the Fox', cdr: 'of Insight', fire: 'of Embers', frost: 'of Winter', storm: 'of Thunder', armor: 'of the Wall', res: 'of Warding', loh: 'of the Leech', freg: 'of Clarity', poise: 'of Breaking', flask: 'of Plenty', pet: 'of the Pack', gold: 'of Fortune', regen: 'of Mending' };
const RARE_NAMES = ['Dusk', 'Grave', 'Storm', 'Ember', 'Hollow', 'Bright', 'Wyrm', 'Thorn', 'Gloom', 'Star', 'Ash', 'Frost', 'Blood', 'Sun', 'Moon', 'Rune'];
const RARE_TAILS = { weapon: ['bane', 'fang', 'song', 'bite', 'call'], helm: ['crown', 'visage', 'mask', 'brow', 'gaze'], armor: ['shell', 'coat', 'hide', 'ward', 'mantle'], charm: ['heart', 'tear', 'eye', 'knot', 'sigil'] };
function prefixName(it, rarity) {
  const ks = Object.keys(it.a).filter((k) => !(it.s === 'armor' && k === 'hp' && Object.keys(it.a).length > 1));
  if (rarity === 2) {
    const r2 = rng(parseInt(it.id, 36) || 1);
    return RARE_NAMES[Math.floor(r2() * RARE_NAMES.length)] + RARE_TAILS[it.s][Math.floor(r2() * 5)] + ' ' + it.n;
  }
  const p = ks[0] ? PREFIX[ks[0]] + ' ' : '';
  const s = ks[1] ? ' ' + SUFFIX[ks[1]] : '';
  return p + it.n + s;
}

// numeric "power" score for comparisons (rough DPS/EHP blend)
export function itemScore(it) {
  if (!it) return 0;
  let s = (it.d || 0) * 6 + (it.ar || 0) * 0.6;
  const a = it.a || {};
  s += (a.hp || 0) * 0.35 + (a.dmg || 0) * 1.6 + (a.crit || 0) * 2.2 + (a.critm || 0) * 0.6 + (a.aspd || 0) * 1.6 + (a.move || 0) * 1.2 + (a.cdr || 0) * 1.4;
  s += ((a.fire || 0) + (a.frost || 0) + (a.storm || 0)) * 0.7 + (a.armor || 0) * 0.5 + (a.res || 0) * 0.8 + (a.loh || 0) * 1.5 + (a.freg || 0) * 4 + (a.poise || 0) * 0.6 + (a.flask || 0) * 0.4 + (a.pet || 0) * 0.4 + (a.regen || 0) * 2;
  if (it.lg) s += 25;
  return Math.round(s * (1 + (it.up || 0) * 0.1));
}

export function itemLines(it) {
  const lines = [];
  const k = 1 + (it.up || 0) * 0.1;
  if (it.d) lines.push({ t: `${(it.d * k).toFixed(1)} Weapon Damage`, base: 1 });
  if (it.ar) lines.push({ t: `${Math.round(it.ar * k)} Armor`, base: 1 });
  for (const key in it.a) {
    const v = typeof it.a[key] === 'number' ? Math.round(it.a[key] * k * 10) / 10 : it.a[key];
    lines.push({ t: AFFIX[key] ? AFFIX[key].t(v) : key });
  }
  if (it.lg) lines.push({ t: LEG[it.lg].p, leg: 1 });
  return lines;
}
export function salvageValue(it) { return Math.max(1, Math.round((1 + it.r * 2 + (it.r === 3 ? 10 : 0)) * (1 + it.l * 0.15))); }
export function sellValue(it) { return Math.round((4 + it.l * 2) * (1 + it.r * 1.5 + (it.r === 3 ? 6 : 0))); }
