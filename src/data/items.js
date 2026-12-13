// Diablo / Path of Exile inspired loot, affix generator, materials, Witcher-style oils & alchemy consumables
import { pick, randInt, uid } from '../core/math.js';

export const MATERIALS = {
  iron_ore:    { id: 'iron_ore', name: 'Iron Ore', icon: '⛏', desc: 'Smelted at Havenbrook Forge to craft or temper gear.' },
  mythril_ore: { id: 'mythril_ore', name: 'Mythril Ore', icon: '💎', desc: 'Radiant ore prized for rare & legendary reforging.' },
  moonpetal:   { id: 'moonpetal', name: 'Moonpetal', icon: '🌸', desc: 'Alchemical blossom used for Spectral Oil & Mana Tonics.' },
  emberroot:   { id: 'emberroot', name: 'Emberroot', icon: '🌿', desc: 'Fiery root used for Beast Oil & Flask upgrades.' },
  ember_dust:  { id: 'ember_dust', name: 'Ember Dust', icon: '✨', desc: 'Salvaged magic essence used to reroll affixes & upgrade.' },
  spirit_bell: { id: 'spirit_bell', name: 'Spirit Bell', icon: '🔔', desc: 'Use on weakened wild beasts to bond them as a Spirit Familiar.' },
  fish_silver: { id: 'fish_silver', name: 'Silverfin Trout', icon: '🐟', desc: 'Nutritious fish! Cook for buffs or feed to Pets (+XP & Bond).' },
  fish_ember:  { id: 'fish_ember', name: 'Ember Koi', icon: '🐠', desc: 'Rare glowing fish! Greatly boosts Pet stats & evolution.' },
  fish_abyss:  { id: 'fish_abyss', name: 'Abyssal Eel', icon: '🐍', desc: 'Legendary catch! Grants massive Pet Bond or sells for 120g.' },
  timber:      { id: 'timber', name: 'Ironwood Timber', icon: '🪵', desc: 'Used to build & upgrade Havenbrook Homestead barricades and turrets.' },
  sunwheat:    { id: 'sunwheat', name: 'Sunwheat', icon: '🌾', desc: 'Farm-grown grain for cooking hearty Homestead Feasts & feeding Pets.' },
  starbloom:   { id: 'starbloom', name: 'Starbloom', icon: '🌟', desc: 'Rare farm flower! Grants massive Pet Bond or brews Starlight Elixir.' },
};

export const CONSUMABLES = {
  oil_beast: {
    id: 'oil_beast', name: 'Beastbane Oil', icon: '🧪', category: 'oil', family: 'beast',
    duration: 90, bonusPct: 35, desc: '+35% damage vs Beasts & Goblins for 90s.',
    recipe: { emberroot: 2 },
  },
  oil_spectral: {
    id: 'oil_spectral', name: 'Spectral Oil', icon: '🔮', category: 'oil', family: 'spectral',
    duration: 90, bonusPct: 40, desc: '+40% damage vs Wraiths, Cultists & Bosses for 90s.',
    recipe: { moonpetal: 2 },
  },
  elixir_fury: {
    id: 'elixir_fury', name: 'Elixir of Fury', icon: '🍷', category: 'buff',
    duration: 60, atkBonus: 14, critBonus: 0.15, desc: '+14 ATK and +15% Crit Chance for 60s.',
    recipe: { emberroot: 1, moonpetal: 1 },
  },
  stew_fish: {
    id: 'stew_fish', name: 'Hearty Fish Stew', icon: '🍲', category: 'heal',
    healPct: 1.0, staminaPct: 1.0, desc: 'Fully restores HP, Mana & Stamina, plus +25 Max HP for 120s.',
    recipe: { fish_silver: 1, emberroot: 1 },
  },
  feast_farm: {
    id: 'feast_farm', name: 'Homestead Harvest Feast', icon: '🍞', category: 'heal',
    healPct: 1.0, staminaPct: 1.0, desc: 'Full restore + +25 Max HP & Fury buff for 90s! Made from farm crops.',
    recipe: { sunwheat: 2, emberroot: 1 },
  },
};

export const BASE_ITEMS = {
  weapon: [
    { baseId: 'iron_blade', name: 'Ashen Broadsword', icon: '⚔', atk: 12, speed: 1.0, range: 1.9, elem: 'phys' },
    { baseId: 'ember_greatsword', name: 'Ember Cleaver', icon: '🔥', atk: 17, speed: 0.88, range: 2.2, elem: 'fire' },
    { baseId: 'frost_spear', name: 'Glacier Halberd', icon: '❄', atk: 15, speed: 1.05, range: 2.35, elem: 'frost' },
    { baseId: 'storm_daggers', name: 'Stormfang Twinblades', icon: '⚡', atk: 13, speed: 1.25, range: 1.75, elem: 'shock' },
    { baseId: 'arcane_staff', name: 'Runed Archstaff', icon: '🪄', atk: 14, speed: 1.0, range: 2.5, elem: 'arcane' },
  ],
  armor: [
    { baseId: 'leather_jerkin', name: 'Ranger Brigandine', icon: '🛡', def: 6, hp: 25, speedBonus: 0.08 },
    { baseId: 'iron_cuirass', name: 'Vanguard Cuirass', icon: '🦺', def: 11, hp: 45, speedBonus: 0 },
    { baseId: 'mystic_robe', name: 'Astral Mantle', icon: '🧥', def: 7, hp: 25, mp: 30, cdr: 0.08 },
  ],
  relic: [
    { baseId: 'ember_ring', name: 'Signet of Embers', icon: '💍', crit: 0.08, atk: 5 },
    { baseId: 'ward_amulet', name: 'Moonwell Talisman', icon: '📿', def: 5, mp: 20, hp: 25 },
    { baseId: 'hunter_charm', name: 'Wayfarer Compass', icon: '🧭', speedBonus: 0.1, crit: 0.06, luck: 0.18 },
  ],
};

const PREFIXES = [
  { name: 'Blazing', stat: 'atk', val: [4, 9], elem: 'fire' },
  { name: 'Glacial', stat: 'atk', val: [4, 8], elem: 'frost' },
  { name: 'Voltaic', stat: 'crit', val: [0.05, 0.11], elem: 'shock' },
  { name: 'Stalwart', stat: 'hp', val: [20, 48] },
  { name: 'Vampiric', stat: 'leech', val: [0.04, 0.09] },
  { name: 'Swift', stat: 'speedBonus', val: [0.06, 0.13] },
  { name: 'Arcane', stat: 'mp', val: [16, 36] },
];

const SUFFIXES = [
  { name: 'of Precision', stat: 'crit', val: [0.05, 0.12] },
  { name: 'of the Titan', stat: 'hp', val: [22, 55] },
  { name: 'of Alacrity', stat: 'cdr', val: [0.06, 0.14] },
  { name: 'of Fortitude', stat: 'def', val: [4, 10] },
  { name: 'of Fortune', stat: 'luck', val: [0.12, 0.28] },
  { name: 'of Ruin', stat: 'atk', val: [5, 11] },
];

export const LEGENDARY_UNIQUES = [
  {
    name: 'Dawnbreaker, Blade of the First Hearth',
    slot: 'weapon', rarity: 'legendary', icon: '☀',
    atk: 34, def: 4, crit: 0.16, leech: 0.07, elem: 'fire', speed: 1.12, range: 2.35,
    uniquePower: 'Basic attacks release a wave of searing solar embers.',
    powerId: 'solar_wave', level: 5,
  },
  {
    name: 'Aegis of the Sunken Stag',
    slot: 'armor', rarity: 'legendary', icon: '🦌',
    def: 20, hp: 95, mp: 25, cdr: 0.12,
    uniquePower: 'Parrying restores 18% HP and blasts nearby foes with Frost.',
    powerId: 'frost_parry', level: 4,
  },
  {
    name: 'Shard of the Ashen Crown',
    slot: 'relic', rarity: 'mythic', icon: '👑',
    atk: 16, def: 10, hp: 60, mp: 40, crit: 0.15, cdr: 0.15, luck: 0.35,
    uniquePower: '+25% Elemental Reaction damage & +1 Max Flask charge.',
    powerId: 'ashen_sovereign', level: 7,
  },
];

export function generateEquipment(level = 1, forceRarity = null, forceSlot = null, rng = Math.random) {
  const roll = rng();
  const rarity = forceRarity || (roll < 0.06 ? 'legendary' : roll < 0.25 ? 'rare' : roll < 0.6 ? 'magic' : 'common');
  const slot = forceSlot || pick(['weapon', 'armor', 'relic'], rng);

  if (rarity === 'legendary' && rng() < 0.45) {
    const candidates = LEGENDARY_UNIQUES.filter((u) => !forceSlot || u.slot === forceSlot);
    if (candidates.length) {
      const u = pick(candidates, rng);
      const scale = 1 + Math.max(0, level - u.level) * 0.14;
      return {
        ...u,
        id: uid('item'),
        level: Math.max(level, u.level),
        upgrade: 0,
        atk: Math.round((u.atk || 0) * scale),
        def: Math.round((u.def || 0) * scale),
        hp: Math.round((u.hp || 0) * scale),
        value: Math.round(140 * scale),
      };
    }
  }

  const base = pick(BASE_ITEMS[slot], rng);
  const scale = 1 + (level - 1) * 0.22;
  const rarMult = rarity === 'mythic' ? 1.65 : rarity === 'legendary' ? 1.45 : rarity === 'rare' ? 1.22 : rarity === 'magic' ? 1.1 : 1.0;

  const item = {
    id: uid('item'),
    slot,
    rarity,
    level,
    upgrade: 0,
    icon: base.icon,
    name: base.name,
    elem: base.elem || 'phys',
    speed: base.speed || 1,
    range: base.range || 1.9,
    atk: Math.round((base.atk || 0) * scale * rarMult),
    def: Math.round((base.def || 0) * scale * rarMult),
    hp: Math.round((base.hp || 0) * scale * rarMult),
    mp: Math.round((base.mp || 0) * scale * rarMult),
    crit: base.crit || 0,
    cdr: base.cdr || 0,
    leech: 0,
    speedBonus: base.speedBonus || 0,
    luck: base.luck || 0,
    affixes: [],
  };

  const applyAffix = (aff) => {
    const raw = aff.val[0] + rng() * (aff.val[1] - aff.val[0]);
    const isPct = aff.val[1] <= 1;
    const v = isPct ? Number(raw.toFixed(2)) : Math.round(raw * (1 + (level - 1) * 0.16));
    item[aff.stat] = (item[aff.stat] || 0) + v;
    if (aff.elem && slot === 'weapon') item.elem = aff.elem;
    item.affixes.push(isPct ? `+${Math.round(v * 100)}% ${aff.stat.toUpperCase()}` : `+${v} ${aff.stat.toUpperCase()}`);
  };

  if (rarity === 'magic' || rarity === 'rare' || rarity === 'legendary' || rarity === 'mythic') {
    const p = pick(PREFIXES, rng);
    applyAffix(p);
    item.name = `${p.name} ${item.name}`;
  }
  if (rarity === 'rare' || rarity === 'legendary' || rarity === 'mythic') {
    const s = pick(SUFFIXES, rng);
    applyAffix(s);
    item.name = `${item.name} ${s.name}`;
  }
  if (rarity === 'legendary' || rarity === 'mythic') {
    const extra = pick(PREFIXES, rng);
    applyAffix(extra);
    item.uniquePower = 'Empowered by Ancient Embers (+15% Skill Power).';
    item.powerId = 'ember_surge';
  }

  item.value = Math.round((18 + level * 12) * rarMult * (rarity === 'legendary' ? 2.2 : 1));
  return item;
}

export function getStarterGear() {
  return {
    weapon: {
      id: 'starter_sword', slot: 'weapon', rarity: 'magic', level: 1, upgrade: 0,
      icon: '⚔', name: 'Hearthguard Blade', elem: 'fire', speed: 1.05, range: 2.0,
      atk: 15, def: 0, hp: 0, mp: 0, crit: 0.06, cdr: 0, leech: 0, speedBonus: 0, luck: 0,
      affixes: ['+6% CRIT'], value: 25,
    },
    armor: {
      id: 'starter_armor', slot: 'armor', rarity: 'common', level: 1, upgrade: 0,
      icon: '🛡', name: 'Seeker Coat', elem: 'phys',
      atk: 0, def: 7, hp: 30, mp: 10, crit: 0, cdr: 0, leech: 0, speedBonus: 0.05, luck: 0,
      affixes: [], value: 20,
    },
    relic: {
      id: 'starter_relic', slot: 'relic', rarity: 'magic', level: 1, upgrade: 0,
      icon: '🧭', name: 'Astral Lantern Charm', elem: 'arcane',
      atk: 3, def: 2, hp: 15, mp: 15, crit: 0.04, cdr: 0.05, leech: 0, speedBonus: 0, luck: 0.1,
      affixes: ['+5% CDR'], value: 30,
    },
  };
}

export function forgeRecipes() {
  return [
    { id: 'craft_weapon', name: 'Forge Rare Weapon', icon: '⚔', desc: 'Craft a level-scaled Rare (or Legendary!) weapon.', cost: { iron_ore: 3, ember_dust: 1 }, gold: 35, slot: 'weapon', rarity: 'rare' },
    { id: 'craft_armor', name: 'Forge Rare Armor', icon: '🛡', desc: 'Craft a level-scaled Rare (or Legendary!) armor.', cost: { iron_ore: 3, ember_dust: 1 }, gold: 35, slot: 'armor', rarity: 'rare' },
    { id: 'craft_mythic', name: 'Mythril Masterwork', icon: '👑', desc: 'Guarantees a Legendary weapon, armor, or relic!', cost: { mythril_ore: 2, ember_dust: 3 }, gold: 100, slot: null, rarity: 'legendary' },
    { id: 'craft_bell', name: 'Craft Spirit Bell (x2)', icon: '🔔', desc: 'Bond with wild Spirit Beasts in the open world.', cost: { iron_ore: 1, moonpetal: 1 }, gold: 15, materialOut: { id: 'spirit_bell', qty: 2 } },
  ];
}
