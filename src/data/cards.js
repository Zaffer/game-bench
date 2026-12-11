// "Crown & Ember" — In-Game Tactical 3-Lane Trading Card Game (inspired by Gwent, Triple Triad & Slay the Spire)

export const TCG_CARDS = {
  hearth_knight:  { id: 'hearth_knight', name: 'Hearth Knight', lane: 'vanguard', power: 5, elem: 'fire', icon: '🛡', rarity: 'common', ability: 'guard', desc: '+2 Power if played in Vanguard.' },
  ember_archer:   { id: 'ember_archer', name: 'Ember Archer', lane: 'wild', power: 4, elem: 'fire', icon: '🏹', rarity: 'common', ability: 'snipe', desc: 'Deals 2 damage to enemy card in same lane.' },
  glade_wolf:     { id: 'glade_wolf', name: 'Timber Direwolf', lane: 'wild', power: 5, elem: 'phys', icon: '🐺', rarity: 'common', ability: 'pack', desc: '+2 Power per other card in Wild lane.' },
  moon_acolyte:   { id: 'moon_acolyte', name: 'Moon Acolyte', lane: 'arcane', power: 4, elem: 'frost', icon: '🌙', rarity: 'common', ability: 'bless', desc: 'Boosts all your Arcane cards by +1.' },
  briar_goblin:   { id: 'briar_goblin', name: 'Briar Raider', lane: 'vanguard', power: 4, elem: 'phys', icon: '🗡', rarity: 'common', ability: 'haste', desc: 'Draws 1 extra card if you trail.' },
  venom_slime:    { id: 'venom_slime', name: 'Venom Mireling', lane: 'wild', power: 5, elem: 'frost', icon: '🟢', rarity: 'common', ability: 'weaken', desc: 'Reduces strongest enemy in lane by -2.' },
  rune_spark:     { id: 'rune_spark', name: 'Arcane Conduit', lane: 'arcane', power: 5, elem: 'shock', icon: '⚡', rarity: 'magic', ability: 'chain', desc: 'Deals 1 damage to every enemy lane.' },
  iron_golem:     { id: 'iron_golem', name: 'Runestone Golem', lane: 'vanguard', power: 8, elem: 'phys', icon: '🗿', rarity: 'rare', ability: 'armor', desc: 'Immune to enemy damage abilities.' },
  glade_ranger:   { id: 'glade_ranger', name: 'Glade Strider', lane: 'wild', power: 7, elem: 'phys', icon: '🌿', rarity: 'rare', ability: 'ambush', desc: '+3 Power if opponent already played here.' },
  veil_wraith:    { id: 'veil_wraith', name: 'Veil Wraith', lane: 'arcane', power: 6, elem: 'arcane', icon: '👻', rarity: 'magic', ability: 'siphon', desc: 'Steals 2 Power from enemy Arcane lane.' },
  cinder_mage:    { id: 'cinder_mage', name: 'Cinder Pyromancer', lane: 'arcane', power: 7, elem: 'fire', icon: '🔥', rarity: 'rare', ability: 'burn', desc: 'Deals 3 damage to enemy Vanguard.' },
  golden_koi:     { id: 'golden_koi', name: 'Golden Ember Koi', lane: 'wild', power: 6, elem: 'fire', icon: '🐠', rarity: 'rare', ability: 'fortune', desc: '+2 Power to all your other lanes!' },
  astral_lantern: { id: 'astral_lantern', name: 'Astral Lantern', lane: 'arcane', power: 6, elem: 'arcane', icon: '🏮', rarity: 'legendary', ability: 'reveal', desc: '+3 Power to every ally in this lane!' },
  orin_smith:     { id: 'orin_smith', name: 'Orin, Master Smith', lane: 'vanguard', power: 7, elem: 'fire', icon: '⚒', rarity: 'rare', ability: 'forge', desc: '+2 Power to all your Vanguard cards.' },
  lyra_alchemist: { id: 'lyra_alchemist', name: 'Lyra, Herbalist', lane: 'arcane', power: 6, elem: 'frost', icon: '⚗', rarity: 'rare', ability: 'elixir', desc: '+2 Power to your weakest lane.' },
  emberpup_card:  { id: 'emberpup_card', name: 'Solaris Familiar', lane: 'wild', power: 7, elem: 'fire', icon: '🦊', rarity: 'rare', ability: 'rally', desc: '+2 Power in Wild + 2 burn to foe.' },
  mire_stag:      { id: 'mire_stag', name: 'Oakhart, Mire Stag', lane: 'wild', power: 10, elem: 'frost', icon: '🦌', rarity: 'legendary', ability: 'frost_ring', desc: 'Chills enemy Wild lane (-3 Power).' },
  varkos_titan:   { id: 'varkos_titan', name: 'Varkos the Ironbound', lane: 'vanguard', power: 11, elem: 'phys', icon: '⚔', rarity: 'legendary', ability: 'quake', desc: 'Crushes enemy Vanguard for -3 Power.' },
  malakor_crown:  { id: 'malakor_crown', name: 'Malakor, Ashen Sovereign', lane: 'arcane', power: 13, elem: 'fire', icon: '👑', rarity: 'mythic', ability: 'sovereign', desc: 'Deals 2 damage to ALL enemy lanes & +2 to yours!' },
  elder_rowan:    { id: 'elder_rowan', name: 'Elder Rowan', lane: 'arcane', power: 8, elem: 'arcane', icon: '🧙', rarity: 'legendary', ability: 'wisdom', desc: '+2 Power to all lanes & draw a card.' },
};

export const STARTER_COLLECTION = [
  'hearth_knight', 'hearth_knight', 'ember_archer', 'ember_archer',
  'glade_wolf', 'moon_acolyte', 'moon_acolyte', 'briar_goblin',
  'venom_slime', 'rune_spark', 'veil_wraith', 'orin_smith',
];

export const TCG_OPPONENTS = [
  {
    id: 'mira', name: 'Mira (Tavern Amateur)', rewardGold: 45, rewardCard: 'lyra_alchemist',
    deck: ['hearth_knight', 'ember_archer', 'glade_wolf', 'moon_acolyte', 'briar_goblin', 'venom_slime', 'rune_spark', 'orin_smith', 'hearth_knight', 'glade_wolf'],
  },
  {
    id: 'pip', name: 'Pip (Spirit Tactician)', rewardGold: 75, rewardCard: 'emberpup_card',
    deck: ['glade_wolf', 'glade_ranger', 'emberpup_card', 'golden_koi', 'moon_acolyte', 'lyra_alchemist', 'iron_golem', 'rune_spark', 'cinder_mage', 'veil_wraith'],
  },
  {
    id: 'rowan', name: 'Elder Rowan (Grandmaster)', rewardGold: 130, rewardCard: 'elder_rowan',
    deck: ['iron_golem', 'varkos_titan', 'mire_stag', 'astral_lantern', 'cinder_mage', 'elder_rowan', 'glade_ranger', 'orin_smith', 'lyra_alchemist', 'emberpup_card'],
  },
];
