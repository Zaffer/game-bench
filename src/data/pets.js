// Pokemon & Monster Rancher inspired Spirit Familiars: capture, train, evolve, overworld companion, and Pet Arena battles

export const PET_SPECIES = {
  emberpup: {
    id: 'emberpup', name: 'Emberpup', evolvedName: 'Solaris Hound', sprite: 'emberpup', elem: 'fire',
    baseHp: 56, baseAtk: 14, baseDef: 7, baseSpd: 11,
    companionSkill: 'Flame Pounce (ignites nearby foes)',
    moves: [
      { id: 'bite', name: 'Cinder Fang', power: 14, elem: 'fire', desc: 'Fiery bite that may burn.' },
      { id: 'howl', name: 'Hearth Howl', power: 0, buff: 'atk', desc: '+30% Attack for this duel.' },
      { id: 'flare', name: 'Solar Burst', power: 22, elem: 'fire', cd: 2, desc: 'Blazing high-power flare.' },
    ],
  },
  dewkit: {
    id: 'dewkit', name: 'Dewkit', evolvedName: 'Glacier Lynx', sprite: 'dewkit', elem: 'frost',
    baseHp: 62, baseAtk: 12, baseDef: 9, baseSpd: 10,
    companionSkill: 'Mist Mend (heals hero 12% HP & chills foes)',
    moves: [
      { id: 'splash', name: 'Frost Claw', power: 13, elem: 'frost', desc: 'Chilling strike.' },
      { id: 'mend', name: 'Dewdrop Heal', power: 0, heal: 22, desc: 'Restores 22 HP.' },
      { id: 'surge', name: 'Tidal Freeze', power: 20, elem: 'frost', cd: 2, desc: 'Shattering wave of ice.' },
    ],
  },
  voltowl: {
    id: 'voltowl', name: 'Voltowl', evolvedName: 'Tempest Roc', sprite: 'voltowl', elem: 'shock',
    baseHp: 50, baseAtk: 16, baseDef: 6, baseSpd: 15,
    companionSkill: 'Spark Dive (chain shocks enemies)',
    moves: [
      { id: 'peck', name: 'Spark Talon', power: 15, elem: 'shock', desc: 'Swift electric strike.' },
      { id: 'focus', name: 'Gale Focus', power: 0, buff: 'atk', desc: 'Sharpens lightning power.' },
      { id: 'bolt', name: 'Thunder Dive', power: 24, elem: 'shock', cd: 2, desc: 'Massive shock assault.' },
    ],
  },
  mossling: {
    id: 'mossling', name: 'Mossling', evolvedName: 'Elder Treant', sprite: 'mossling', elem: 'phys',
    baseHp: 74, baseAtk: 11, baseDef: 12, baseSpd: 7,
    companionSkill: 'Briar Shield (grants hero Ward & thorns)',
    moves: [
      { id: 'slam', name: 'Root Slam', power: 13, elem: 'phys', desc: 'Sturdy slam.' },
      { id: 'bloom', name: 'Vital Bloom', power: 0, heal: 26, desc: 'Deep herbal regeneration.' },
      { id: 'thorn', name: 'Briar Barrage', power: 19, elem: 'phys', cd: 2, desc: 'Piercing thorns.' },
    ],
  },
  shadewisp: {
    id: 'shadewisp', name: 'Shadewisp', evolvedName: 'Astral Seraph', sprite: 'shadewisp', elem: 'arcane',
    baseHp: 54, baseAtk: 16, baseDef: 7, baseSpd: 13,
    companionSkill: 'Astral Pulse (pierces Spectral Veils)',
    moves: [
      { id: 'hex', name: 'Veil Bolt', power: 15, elem: 'arcane', desc: 'Spectral beam.' },
      { id: 'drain', name: 'Soul Sip', power: 13, elem: 'arcane', drain: true, desc: 'Deals damage and heals 50%.' },
      { id: 'nova', name: 'Eclipse Nova', power: 23, elem: 'arcane', cd: 2, desc: 'Arcane detonation.' },
    ],
  },
  ironcub: {
    id: 'ironcub', name: 'Ironcub', evolvedName: 'Aegis Colossus', sprite: 'ironcub', elem: 'phys',
    baseHp: 70, baseAtk: 14, baseDef: 14, baseSpd: 8,
    companionSkill: 'Quake Stomp (staggers nearby enemies)',
    moves: [
      { id: 'bash', name: 'Iron Bash', power: 15, elem: 'phys', desc: 'Heavy armored slam.' },
      { id: 'fortify', name: 'Stone Guard', power: 0, buff: 'def', desc: 'Boosts Defense & heals 10.' },
      { id: 'quake', name: 'Seismic Smash', power: 22, elem: 'phys', cd: 2, desc: 'Earth-shaking impact.' },
    ],
  },
};

export const ELEM_ADVANTAGE = {
  fire: 'frost',
  frost: 'shock',
  shock: 'arcane',
  arcane: 'phys',
  phys: 'fire',
};

export function createPetInstance(speciesId, level = 1) {
  const sp = PET_SPECIES[speciesId] || PET_SPECIES.emberpup;
  return {
    id: `pet_${speciesId}_${Math.random().toString(36).slice(2, 7)}`,
    speciesId: sp.id,
    name: sp.name,
    sprite: sp.sprite,
    elem: sp.elem,
    level,
    xp: 0,
    bond: 10,
    evolved: false,
    bonusAtk: 0,
    bonusHp: 0,
    bonusDef: 0,
    energy: 100,
  };
}

export function getPetCombatStats(pet) {
  const sp = PET_SPECIES[pet.speciesId] || PET_SPECIES.emberpup;
  const evoMult = pet.evolved ? 1.35 : 1.0;
  const lvlScale = 1 + (pet.level - 1) * 0.16;
  const bondBonus = 1 + Math.min(100, pet.bond || 0) * 0.0025;
  return {
    maxHp: Math.round((sp.baseHp * lvlScale + (pet.bonusHp || 0)) * evoMult * bondBonus),
    atk: Math.round((sp.baseAtk * lvlScale + (pet.bonusAtk || 0)) * evoMult * bondBonus),
    def: Math.round((sp.baseDef * lvlScale + (pet.bonusDef || 0)) * evoMult),
    spd: Math.round(sp.baseSpd * (pet.evolved ? 1.15 : 1)),
    moves: sp.moves,
    skillDesc: sp.companionSkill,
    displayName: pet.evolved ? sp.evolvedName : pet.name,
  };
}
