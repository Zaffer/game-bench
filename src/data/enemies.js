// Bestiary, Monster Archetypes, Elite Affixes, Mini-Bosses & Final Boss (Malakor)

export const ENEMY_TYPES = {
  goblin: {
    id: 'goblin', name: 'Briar Goblin', sprite: 'goblin', family: 'beast',
    hp: 46, atk: 9, def: 2, speed: 2.35, range: 1.35, aggro: 6.5, xp: 24, gold: [6, 14],
    weak: 'fire', lore: 'Cunning raiders driven out of the eastern hollow by the Ashen mist.',
    attackStyle: 'melee', windup: 0.45,
  },
  wolf: {
    id: 'wolf', name: 'Timber Direwolf', sprite: 'wolf', family: 'beast',
    hp: 58, atk: 12, def: 3, speed: 3.1, range: 1.4, aggro: 7.5, xp: 30, gold: [7, 15],
    weak: 'fire', lore: 'Swift pack hunters. Watch their amber lunge glint for a crisp parry.',
    attackStyle: 'lunge', windup: 0.48, catchablePet: 'emberpup',
  },
  slime: {
    id: 'slime', name: 'Venom Mireling', sprite: 'slime', family: 'beast',
    hp: 72, atk: 13, def: 4, speed: 1.85, range: 1.5, aggro: 6.5, xp: 38, gold: [10, 20],
    weak: 'shock', lore: 'Bogs saturated with shattered ember sap coalesce into toxic slimes.',
    attackStyle: 'aoe', windup: 0.65, catchablePet: 'dewkit',
  },
  wraith: {
    id: 'wraith', name: 'Veil Wraith', sprite: 'wraith', family: 'spectral', spectral: true,
    hp: 80, atk: 16, def: 4, speed: 2.5, range: 4.5, aggro: 8.5, xp: 48, gold: [14, 26],
    weak: 'arcane', lore: 'Half-phased in the Spectral Veil. Ignite your Astral Lantern to deal full damage!',
    attackStyle: 'ranged', windup: 0.55, catchablePet: 'shadewisp',
  },
  bandit: {
    id: 'bandit', name: 'Ironridge Marauder', sprite: 'bandit', family: 'beast',
    hp: 96, atk: 18, def: 6, speed: 2.6, range: 1.6, aggro: 7.5, xp: 56, gold: [18, 34],
    weak: 'frost', lore: 'Opportunists plundering the quarry relics during the Vale crisis.',
    attackStyle: 'melee', windup: 0.45,
  },
  golem: {
    id: 'golem', name: 'Runestone Golem', sprite: 'golem', family: 'construct',
    hp: 145, atk: 24, def: 10, speed: 1.55, range: 1.9, aggro: 7.0, xp: 75, gold: [22, 42],
    weak: 'shock', lore: 'Ancient quarry sentinels awakened by the Ember Shards. Heavy slam can be dodged or parried.',
    attackStyle: 'slam', windup: 0.78, catchablePet: 'ironcub',
  },
  cultist: {
    id: 'cultist', name: 'Cinder Zealot', sprite: 'cultist', family: 'spectral',
    hp: 112, atk: 22, def: 5, speed: 2.25, range: 5.2, aggro: 9.0, xp: 68, gold: [20, 38],
    weak: 'frost', lore: 'Fanatics worshipping Malakor inside the Sunken Spire.',
    attackStyle: 'ranged', windup: 0.6,
  },
  // Mini-Boss 1 (Moonwell Marsh — guards Ember Shard I)
  mire_stag: {
    id: 'mire_stag', name: 'Oakhart, The Mire Stag', sprite: 'mire_stag', family: 'spectral', isBoss: true,
    hp: 420, atk: 24, def: 7, speed: 2.65, range: 2.2, aggro: 10.5, xp: 240, gold: [90, 140],
    weak: 'fire', lore: 'Once guardian of Moonwell Marsh, twisted by the First Ember Shard. Unleashes frost rings and antler charges.',
    attackStyle: 'boss_stag', windup: 0.72, shardDrop: 'shard_marsh', cardDrop: 'mire_stag',
  },
  // Mini-Boss 2 (Ironridge Quarry — guards Ember Shard II)
  varkos: {
    id: 'varkos', name: 'Varkos the Ironbound', sprite: 'varkos', family: 'construct', isBoss: true,
    hp: 540, atk: 28, def: 11, speed: 2.1, range: 2.3, aggro: 10.5, xp: 300, gold: [110, 170],
    weak: 'shock', lore: 'A colossus fused with the Second Ember Shard. Parry his seismic cleaves to shatter his posture!',
    attackStyle: 'boss_varkos', windup: 0.8, shardDrop: 'shard_quarry', cardDrop: 'varkos_titan',
  },
  // Final Chapter Boss (Sunken Spire — 2 Phases!)
  malakor: {
    id: 'malakor', name: 'Malakor, Vessel of the Ashen Crown', sprite: 'malakor', family: 'spectral', isBoss: true,
    hp: 880, atk: 34, def: 12, speed: 2.55, range: 2.5, aggro: 12.0, xp: 600, gold: [240, 360],
    weak: 'frost', lore: 'The fallen Sovereign who shattered the Crown to defy mortality. Phase 2 awakens the Ashen Tempest.',
    attackStyle: 'boss_malakor', windup: 0.7, isFinalBoss: true, cardDrop: 'malakor_crown',
  },
  // Arena PvP Shadow Champion (tests your build solo!)
  pvp_shadow: {
    id: 'pvp_shadow', name: 'Shadow Duelist', sprite: 'pvp_shadow', family: 'spectral', isBoss: true,
    hp: 460, atk: 26, def: 9, speed: 3.0, range: 2.0, aggro: 14.0, xp: 180, gold: [70, 110],
    weak: 'arcane', lore: 'An echo of legendary challengers who tested their mettle in Havenbrook Arena.',
    attackStyle: 'boss_duelist', windup: 0.55,
  },
};

export const ELITE_AFFIXES = [
  { id: 'molten', name: 'Molten', color: '#ff6a2b', desc: 'Leaves fiery blasts on attack.' },
  { id: 'vampiric', name: 'Vampiric', color: '#e84372', desc: 'Heals when dealing damage.' },
  { id: 'swift', name: 'Hasted', color: '#7ff7ff', desc: '+30% movement & attack speed.' },
  { id: 'arcane', name: 'Arcane', color: '#c46cff', desc: 'Fires seeking arcane bolts.' },
  { id: 'frostbound', name: 'Frostbound', color: '#64c2ff', desc: 'Chills nearby heroes.' },
];
