// Path of Exile inspired Socketed Active Skill Runes, Support Runes, and 15-Node Constellation Passive Grid

export const ACTIVE_SKILLS = {
  cinder_wave: {
    id: 'cinder_wave', name: 'Cinder Slash', icon: '🔥', elem: 'fire',
    mana: 14, cd: 3.0, mult: 1.85, range: 4.5,
    desc: 'Unleash fiery ember arcs that ignite foes and light unlit braziers!',
  },
  frost_nova: {
    id: 'frost_nova', name: 'Frost Nova', icon: '❄', elem: 'frost',
    mana: 18, cd: 4.5, mult: 1.55, radius: 3.1,
    desc: 'Shattering ring of ice around you that chills & slows enemies.',
  },
  chain_lightning: {
    id: 'chain_lightning', name: 'Chain Lightning', icon: '⚡', elem: 'shock',
    mana: 18, cd: 4.0, mult: 1.65, range: 6.2, chains: 4,
    desc: 'Arcs lightning between up to 4 foes. Shatters Chilled enemies for +60%!',
  },
  shadow_step: {
    id: 'shadow_step', name: 'Shadow Blink', icon: '🌑', elem: 'phys',
    mana: 12, cd: 3.8, mult: 2.1, range: 4.4,
    desc: 'Teleport forward through danger, striking enemies in a lethal backstab.',
  },
  whirlwind: {
    id: 'whirlwind', name: 'Gale Whirlwind', icon: '🌀', elem: 'phys',
    mana: 16, cd: 3.5, mult: 2.0, radius: 2.6,
    desc: 'Spin with tempest blades, pulling foes and detonating Burn into Firestorm!',
  },
  sun_ward: {
    id: 'sun_ward', name: 'Sunburst Ward', icon: '☀', elem: 'arcane',
    mana: 22, cd: 7.5, mult: 1.2, radius: 3.2,
    desc: 'Grant a protective Shield (35% Max HP), heal 18% HP, and blast nearby foes.',
  },
};

export const SUPPORT_RUNES = {
  none:        { id: 'none', name: 'Empty Socket', icon: '○', desc: 'No support modifier.' },
  multistrike: { id: 'multistrike', name: 'Fork / Echo Rune', icon: '✦', manaMult: 1.2, desc: 'Adds extra projectiles / +1 Chain / +25% AoE radius.' },
  leech:       { id: 'leech', name: 'Siphon Rune', icon: '🩸', manaMult: 1.15, desc: 'Heals you for 14% of damage dealt by this skill.' },
  overload:    { id: 'overload', name: 'Overload Rune', icon: '💥', manaMult: 1.3, desc: '+35% Skill Damage and +15% Crit Chance.' },
  haste:       { id: 'haste', name: 'Quickcast Rune', icon: '⏩', manaMult: 0.85, desc: '-28% Cooldown and -15% Mana Cost.' },
};

// 15-node Constellation Passive Grid (Path of Exile flavor, clean & high-impact!)
// Coordinates (x,y in 0..100%) for constellation visual rendering
export const CONSTELLATION_NODES = [
  { id: 'core', name: 'Heart of the Seeker', icon: '★', x: 50, y: 50, req: [], stats: { hp: 20, atk: 3 }, desc: 'Origin star: +20 Max HP, +3 ATK.' },

  // North — Crimson Blade (Vanguard / Parry)
  { id: 'v1', name: 'Tempered Edge', icon: '⚔', x: 50, y: 34, req: ['core'], stats: { atk: 6, crit: 0.04 }, desc: '+6 ATK, +4% Crit.' },
  { id: 'v2', name: 'Iron Guard', icon: '🛡', x: 36, y: 22, req: ['v1'], stats: { def: 6, hp: 35 }, desc: '+6 DEF, +35 Max HP.' },
  { id: 'v3', name: 'Executioner', icon: '🩸', x: 64, y: 22, req: ['v1'], stats: { atk: 9, leech: 0.04 }, desc: '+9 ATK, +4% Life Leech.' },
  { id: 'v_key', name: 'KEYSTONE: Riposte Sovereign', icon: '👑', x: 50, y: 10, req: ['v2', 'v3'], keystone: 'parry_master', stats: { atk: 8 }, desc: 'Parry window +45%, Parries refill Stamina & deal +80% Riposte dmg!' },

  // West — Astral Tempest (Elementalist / Reactions)
  { id: 'm1', name: 'Leyline Conduit', icon: '✨', x: 34, y: 50, req: ['core'], stats: { mp: 25, cdr: 0.08 }, desc: '+25 Max MP, +8% Cooldown Reduction.' },
  { id: 'm2', name: 'Elemental Resonance', icon: '⚡', x: 20, y: 38, req: ['m1'], stats: { elemBonus: 0.25 }, desc: '+25% Elemental Reaction (Shatter / Firestorm) damage.' },
  { id: 'm3', name: 'Mana Font', icon: '💧', x: 20, y: 62, req: ['m1'], stats: { mpRegen: 5, mp: 20 }, desc: '+5 MP/sec regen, +20 Max MP.' },
  { id: 'm_key', name: 'KEYSTONE: Glass Tempest', icon: '☄', x: 8, y: 50, req: ['m2', 'm3'], keystone: 'glass_cannon', stats: { skillDmg: 0.35, crit: 0.12 }, desc: '+35% Skill Damage & +12% Crit, -15% Max HP.' },

  // East — Shadow Strider (Agility / Dodge / Loot)
  { id: 'r1', name: 'Windstep', icon: '💨', x: 66, y: 50, req: ['core'], stats: { speedBonus: 0.12, staminaRegen: 8 }, desc: '+12% Move Speed, +8 Stamina/sec.' },
  { id: 'r2', name: 'Keen Eye', icon: '🎯', x: 80, y: 38, req: ['r1'], stats: { crit: 0.12, luck: 0.2 }, desc: '+12% Crit Chance, +20% Loot Rarity.' },
  { id: 'r3', name: 'Shadow Reflex', icon: '🌑', x: 80, y: 62, req: ['r1'], stats: { dodgeCd: -0.25, def: 4 }, desc: 'Faster Dodge Roll cooldown, +4 DEF.' },
  { id: 'r_key', name: 'KEYSTONE: Phantom Tempo', icon: '⚡', x: 92, y: 50, req: ['r2', 'r3'], keystone: 'phantom_tempo', stats: { crit: 0.08 }, desc: 'Dodging resets basic attack & guarantees your next hit is a Crit!' },

  // South — Spirit Warden (Pets / Flask / Exploration)
  { id: 's1', name: 'Kindred Bond', icon: '🐾', x: 50, y: 68, req: ['core'], stats: { petPower: 0.35, hp: 25 }, desc: '+35% Pet Combat Damage & +25 Max HP.' },
  { id: 's_key', name: 'KEYSTONE: Ashen Alchemist', icon: '🧪', x: 50, y: 86, req: ['s1'], keystone: 'alchemist', stats: { flaskBonus: 1, luck: 0.25 }, desc: '+1 Max Flask Charge, Flasks grant 4s Haste, +25% Gather & Loot yields!' },
];
