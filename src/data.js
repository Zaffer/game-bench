// Game content tables: elements, monsters, weapons, gear, affixes, skills, pets, food, fish.
import { P } from './pixel.js';

export const ELEMENTS = {
  phys: { name: 'Physical', col: '#f6f9fd' },
  fire: { name: 'Fire', col: '#f29a4a', status: 'burn' },
  frost: { name: 'Frost', col: '#86c9ea', status: 'chill' },
  storm: { name: 'Storm', col: '#f8e08a', status: 'shock' },
  gloam: { name: 'Gloam', col: '#b783e6', status: 'wither' },
  verdant: { name: 'Verdant', col: '#94c55c', status: 'poison' },
  lumen: { name: 'Lumen', col: '#fdeeb0' },
};

export const hpStd = (L) => 30 * Math.pow(1.17, L - 1) + 8 * (L - 1);
export const dmgStd = (L) => 7 * Math.pow(1.12, L - 1) + 1.7 * (L - 1);
export const xpStd = (L) => Math.round(10 * Math.pow(1.14, L - 1));
export const xpToNext = (L) => Math.round(80 * Math.pow(1.32, Math.min(L, 15) - 1) * Math.pow(1.22, Math.max(0, L - 15)));
export const wpnScale = (L) => Math.pow(1.13, L - 1);
export const MAX_LEVEL = 30;

// ---- monsters ----------------------------------------------------------------------------------
// hp/dmg are multipliers of the level standard. ai: behaviour archetype (see monsters.js).
export const MON = {
  slime: { name: 'Meadow Slime', fam: 'slime', spr: 'slime', ai: 'leaper', hp: 0.9, dmg: 0.9, spd: 2.0, r: 0.34, elem: 'verdant', weak: ['fire'], tame: 'brookling' },
  slimeBog: { name: 'Bog Slime', fam: 'slime', spr: 'slimeBog', ai: 'leaper', hp: 1.2, dmg: 1.0, spd: 2.0, r: 0.34, elem: 'verdant', weak: ['fire', 'storm'], onHit: ['poison', 3], split: 'slime' },
  slimeEmber: { name: 'Cinder Slime', fam: 'slime', spr: 'slimeEmber', ai: 'leaper', hp: 1.1, dmg: 1.15, spd: 2.3, r: 0.34, elem: 'fire', weak: ['frost'], resist: ['fire'], onHit: ['burn', 3], light: 1.6, lightCol: '#f29a4a' },
  slimeFrost: { name: 'Rime Slime', fam: 'slime', spr: 'slimeFrost', ai: 'leaper', hp: 1.1, dmg: 1.0, spd: 1.9, r: 0.34, elem: 'frost', weak: ['fire'], resist: ['frost'], onHit: ['chill', 2.5] },
  slimeGloam: { name: 'Gloam Ooze', fam: 'slime', spr: 'slimeGloam', ai: 'leaper', hp: 1.3, dmg: 1.15, spd: 2.2, r: 0.34, elem: 'gloam', weak: ['storm'], resist: ['gloam'], onHit: ['wither', 4] },
  gloamling: { name: 'Gloamling', fam: 'gloamling', spr: 'gloamling', ai: 'melee', hp: 0.8, dmg: 1.0, spd: 3.3, r: 0.28, elem: 'gloam', weak: ['fire'], range: 1.1, wind: 0.38, cd: 1.1 },
  gloamDart: { name: 'Gloamling Darter', fam: 'gloamling', spr: 'gloamDart', ai: 'ranged', hp: 0.65, dmg: 0.9, spd: 3.0, r: 0.28, elem: 'gloam', weak: ['fire'], range: 6.5, keep: 4.5, wind: 0.5, cd: 1.9, proj: 'dart' },
  gloamShaman: { name: 'Gloamling Shaman', fam: 'gloamling', spr: 'gloamShaman', ai: 'shaman', hp: 1.0, dmg: 1.0, spd: 2.6, r: 0.28, elem: 'gloam', weak: ['fire'], range: 7, keep: 5.5, wind: 0.8, cd: 3.2, proj: 'gloamorb' },
  gloamBrute: { name: 'Gloamling Brute', fam: 'gloamling', spr: 'gloamBrute', ai: 'melee', hp: 1.9, dmg: 1.5, spd: 2.5, r: 0.32, elem: 'gloam', weak: ['fire'], range: 1.3, wind: 0.6, cd: 1.6, arc: 2.2, heavy: true },
  wolf: { name: 'Whisper Wolf', fam: 'wolf', spr: 'wolf', ai: 'melee', hp: 0.95, dmg: 1.1, spd: 4.1, r: 0.34, elem: 'phys', range: 1.15, wind: 0.32, cd: 1.0, flank: true, tame: 'wolf' },
  wolfFrost: { name: 'Hoarfang', fam: 'wolf', spr: 'wolfFrost', ai: 'melee', hp: 1.1, dmg: 1.1, spd: 4.2, r: 0.34, elem: 'frost', weak: ['fire'], resist: ['frost'], range: 1.15, wind: 0.32, cd: 1.0, flank: true, onHit: ['chill', 2.5], tame: 'wolfFrost' },
  hound: { name: 'Ash Hound', fam: 'wolf', spr: 'hound', ai: 'charger', hp: 1.2, dmg: 1.25, spd: 3.8, r: 0.36, elem: 'fire', weak: ['frost'], resist: ['fire'], onHit: ['burn', 3], trail: 'fire', light: 1.4, lightCol: '#f29a4a' },
  boar: { name: 'Tuskboar', fam: 'boar', spr: 'boar', ai: 'charger', hp: 1.4, dmg: 1.3, spd: 2.6, r: 0.4, elem: 'phys', tame: 'boar' },
  boarDire: { name: 'Dire Tusker', fam: 'boar', spr: 'boarDire', ai: 'charger', hp: 1.9, dmg: 1.45, spd: 2.8, r: 0.42, elem: 'phys' },
  bat: { name: 'Duskwing', fam: 'bat', spr: 'bat', ai: 'swoop', hp: 0.55, dmg: 0.9, spd: 4.4, r: 0.26, elem: 'phys', weak: ['storm'], fly: true, tame: 'bat' },
  batFrost: { name: 'Rimewing', fam: 'bat', spr: 'batFrost', ai: 'swoop', hp: 0.65, dmg: 0.95, spd: 4.6, r: 0.26, elem: 'frost', weak: ['fire', 'storm'], fly: true, onHit: ['chill', 2] },
  batAsh: { name: 'Cinderwing', fam: 'bat', spr: 'batAsh', ai: 'swoop', hp: 0.7, dmg: 1.05, spd: 4.8, r: 0.26, elem: 'fire', weak: ['frost', 'storm'], fly: true, onHit: ['burn', 2.5] },
  spider: { name: 'Silkstalker', fam: 'spider', spr: 'spider', ai: 'webber', hp: 0.9, dmg: 1.05, spd: 3.4, r: 0.36, elem: 'verdant', weak: ['fire'], range: 1.2, wind: 0.35, cd: 1.2, tame: 'spider' },
  spiderVenom: { name: 'Venomweaver', fam: 'spider', spr: 'spiderVenom', ai: 'webber', hp: 1.1, dmg: 1.05, spd: 3.5, r: 0.36, elem: 'verdant', weak: ['fire'], range: 1.2, wind: 0.35, cd: 1.2, onHit: ['poison', 4] },
  spiderCrypt: { name: 'Crypt Lurker', fam: 'spider', spr: 'spiderCrypt', ai: 'webber', hp: 1.15, dmg: 1.15, spd: 3.6, r: 0.36, elem: 'gloam', weak: ['fire'], range: 1.2, wind: 0.35, cd: 1.1, onHit: ['wither', 3] },
  shroom: { name: 'Sporecap', fam: 'shroom', spr: 'shroom', ai: 'spore', hp: 1.25, dmg: 0.8, spd: 1.5, r: 0.34, elem: 'verdant', weak: ['fire'], resist: ['verdant'], tame: 'mossprout' },
  shroomGloam: { name: 'Gloomcap', fam: 'shroom', spr: 'shroomGloam', ai: 'spore', hp: 1.5, dmg: 0.9, spd: 1.6, r: 0.34, elem: 'gloam', weak: ['fire'], resist: ['gloam', 'verdant'] },
  crab: { name: 'Strand Crab', fam: 'crab', spr: 'crab', ai: 'shield', hp: 1.3, dmg: 1.0, spd: 2.5, r: 0.4, elem: 'phys', weak: ['storm'], range: 1.2, wind: 0.45, cd: 1.3, tame: 'crab' },
  crabMire: { name: 'Mire Crab', fam: 'crab', spr: 'crabMire', ai: 'shield', hp: 1.6, dmg: 1.1, spd: 2.5, r: 0.4, elem: 'phys', weak: ['storm'], range: 1.2, wind: 0.45, cd: 1.3 },
  crabIce: { name: 'Glacier Crab', fam: 'crab', spr: 'crabIce', ai: 'shield', hp: 1.7, dmg: 1.1, spd: 2.4, r: 0.4, elem: 'frost', weak: ['fire', 'storm'], range: 1.2, wind: 0.45, cd: 1.3, onHit: ['chill', 2] },
  wisp: { name: 'Bog Wisp', fam: 'wisp', spr: 'wisp', ai: 'caster', hp: 0.7, dmg: 1.1, spd: 2.6, r: 0.26, elem: 'storm', weak: ['gloam'], resist: ['storm'], fly: true, light: 2.2, lightCol: '#52b3a0', tame: 'wisp' },
  wispEmber: { name: 'Ember Wisp', fam: 'wisp', spr: 'wispEmber', ai: 'caster', hp: 0.75, dmg: 1.2, spd: 2.7, r: 0.26, elem: 'fire', weak: ['frost'], resist: ['fire'], fly: true, light: 2.2, lightCol: '#f29a4a' },
  wispGloam: { name: 'Gloam Wisp', fam: 'wisp', spr: 'wispGloam', ai: 'caster', hp: 0.8, dmg: 1.2, spd: 2.7, r: 0.26, elem: 'gloam', weak: ['storm'], resist: ['gloam'], fly: true, light: 2.0, lightCol: '#8a52c4' },
  wispFrost: { name: 'Frost Wisp', fam: 'wisp', spr: 'wispFrost', ai: 'caster', hp: 0.75, dmg: 1.1, spd: 2.6, r: 0.26, elem: 'frost', weak: ['fire'], resist: ['frost'], fly: true, light: 2.2, lightCol: '#86c9ea' },
  husk: { name: 'Hollow Husk', fam: 'husk', spr: 'husk', human: true, weapon: 'sword', ai: 'melee', hp: 1.3, dmg: 1.2, spd: 2.9, r: 0.3, elem: 'gloam', weak: ['fire'], range: 1.4, wind: 0.5, cd: 1.4, arc: 2.0 },
  huskArcher: { name: 'Husk Bowman', fam: 'husk', spr: 'huskArcher', human: true, weapon: 'bow', ai: 'ranged', hp: 0.95, dmg: 1.15, spd: 2.8, r: 0.3, elem: 'gloam', weak: ['fire'], range: 8, keep: 5.5, wind: 0.7, cd: 2.2, proj: 'arrow' },
  huskKnight: { name: 'Hollow Knight-Captain', fam: 'husk', spr: 'huskKnight', human: true, weapon: 'greatsword', ai: 'shield', hp: 2.3, dmg: 1.6, spd: 2.5, r: 0.34, elem: 'gloam', weak: ['storm'], range: 1.7, wind: 0.7, cd: 1.9, arc: 2.6, heavy: true },
  huskMage: { name: 'Husk Candle-Mage', fam: 'husk', spr: 'huskMage', human: true, weapon: 'staff', ai: 'caster', hp: 1.0, dmg: 1.3, spd: 2.4, r: 0.3, elem: 'gloam', weak: ['fire'], light: 1.6, lightCol: '#8a52c4' },
  golem: { name: 'Mossback Golem', fam: 'golem', spr: 'golem', ai: 'slam', hp: 3.0, dmg: 1.7, spd: 1.6, r: 0.55, elem: 'phys', weak: ['storm'], resist: ['phys'], big: true },
  golemIce: { name: 'Rime Golem', fam: 'golem', spr: 'golemIce', ai: 'slam', hp: 3.2, dmg: 1.7, spd: 1.6, r: 0.55, elem: 'frost', weak: ['fire'], resist: ['frost'], big: true, onHit: ['chill', 3] },
  golemAsh: { name: 'Slag Golem', fam: 'golem', spr: 'golemAsh', ai: 'slam', hp: 3.4, dmg: 1.8, spd: 1.6, r: 0.55, elem: 'fire', weak: ['frost'], resist: ['fire'], big: true, onHit: ['burn', 3], light: 1.6, lightCol: '#f29a4a' },
  golemRift: { name: 'Gloamshard Golem', fam: 'golem', spr: 'golemRift', ai: 'slam', hp: 3.4, dmg: 1.8, spd: 1.7, r: 0.55, elem: 'gloam', weak: ['storm'], resist: ['gloam'], big: true },
  wraith: { name: 'Marsh Wraith', fam: 'wraith', spr: 'wraith', ai: 'phaser', hp: 1.1, dmg: 1.3, spd: 2.8, r: 0.32, elem: 'gloam', weak: ['fire', 'storm'], resist: ['phys'], fly: true },
  wraithGloam: { name: 'Gloam Wraith', fam: 'wraith', spr: 'wraithGloam', ai: 'phaser', hp: 1.3, dmg: 1.4, spd: 3.0, r: 0.32, elem: 'gloam', weak: ['fire'], resist: ['phys', 'gloam'], fly: true, onHit: ['wither', 4] },
  wraithFrost: { name: 'Pale Mourner', fam: 'wraith', spr: 'wraithFrost', ai: 'phaser', hp: 1.2, dmg: 1.3, spd: 2.9, r: 0.32, elem: 'frost', weak: ['fire'], resist: ['phys', 'frost'], fly: true, onHit: ['chill', 3] },
  tick: { name: 'Cinder Tick', fam: 'tick', spr: 'tick', ai: 'bomber', hp: 0.45, dmg: 1.9, spd: 4.3, r: 0.24, elem: 'fire', weak: ['frost'], light: 1.2, lightCol: '#f29a4a', tame: 'tick' },
  tickGloam: { name: 'Gloam Tick', fam: 'tick', spr: 'tickGloam', ai: 'bomber', hp: 0.5, dmg: 1.9, spd: 4.4, r: 0.24, elem: 'gloam', weak: ['storm'], light: 1.2, lightCol: '#8a52c4' },
  treant: { name: 'Elderbark', fam: 'treant', spr: 'treant', ai: 'slam', hp: 3.3, dmg: 1.6, spd: 1.5, r: 0.55, elem: 'verdant', weak: ['fire'], resist: ['verdant', 'storm'], big: true, roots: true },
  treantBlight: { name: 'Blightbark', fam: 'treant', spr: 'treantBlight', ai: 'slam', hp: 3.6, dmg: 1.7, spd: 1.6, r: 0.55, elem: 'gloam', weak: ['fire'], resist: ['gloam', 'verdant'], big: true, roots: true },
  // bosses
  thornmother: { name: 'Thornmother', title: 'Heart of the Rootwarren', fam: 'thornmother', spr: 'thornmother', ai: 'boss_thorn', hp: 56, dmg: 1.5, spd: 0, r: 1.1, elem: 'verdant', weak: ['fire'], resist: ['verdant'], boss: true, music: 'boss' },
  brinemaw: { name: 'Old Brinemaw', title: 'Tyrant of the Drowned Chapel', fam: 'brinemaw', spr: 'brinemaw', ai: 'boss_brine', hp: 64, dmg: 1.6, spd: 2.6, r: 1.25, elem: 'phys', weak: ['storm'], resist: ['frost'], boss: true, music: 'boss' },
  warden: { name: 'The Hoarfrost Warden', title: 'Keeper of the Frozen Beacon', fam: 'warden', spr: 'warden', ai: 'boss_warden', hp: 70, dmg: 1.7, spd: 2.0, r: 1.2, elem: 'frost', weak: ['fire'], resist: ['frost'], boss: true, music: 'boss' },
  lanternking: { name: 'Aurel, the Lantern King', title: 'First of the Wickbearers', fam: 'lanternking', spr: 'lanternking', ai: 'boss_king', hp: 90, dmg: 1.8, spd: 3.0, r: 0.9, elem: 'gloam', weak: [], resist: ['gloam'], boss: true, music: 'finalboss', light: 3.5, lightCol: '#f29a4a' },
  // world bosses (night hunts) reuse families
  oldtusk: { name: 'Old Tusk', title: 'The Field-Breaker', fam: 'boar', spr: 'boarDire', ai: 'charger', hp: 26, dmg: 1.8, spd: 3.0, r: 0.6, elem: 'phys', boss: true, mini: true, scale: 1 },
  mothersilk: { name: 'Mother Silk', title: 'Weaver of Whisperwood', fam: 'spider', spr: 'spiderVenom', ai: 'webber', hp: 26, dmg: 1.6, spd: 3.6, r: 0.55, elem: 'verdant', weak: ['fire'], boss: true, mini: true, range: 1.4, wind: 0.35, cd: 1.0, onHit: ['poison', 4], summons: 'spider' },
  palewolf: { name: 'The Pale Wolf', title: 'Howl of Frostpeak', fam: 'wolf', spr: 'wolfFrost', ai: 'melee', hp: 26, dmg: 1.7, spd: 4.6, r: 0.5, elem: 'frost', weak: ['fire'], boss: true, mini: true, range: 1.3, wind: 0.3, cd: 0.8, flank: true, onHit: ['chill', 3], summons: 'wolfFrost' },
  // summoned helpers
  vine: { name: 'Thornvine', fam: 'thornmother', spr: 'thornvine', ai: 'turret', hp: 0.7, dmg: 1.0, spd: 0, r: 0.3, elem: 'verdant', weak: ['fire'], obj: true, noXp: true },
};
for (const k in MON) { MON[k].id = k; MON[k].weak = MON[k].weak || []; MON[k].resist = MON[k].resist || []; }

// spawn tables per biome: [monsterId, weight, packMin, packMax]
export const SPAWNS = {
  meadow: [['slime', 5, 2, 4], ['boar', 3, 1, 2], ['gloamling', 3, 2, 3], ['bat', 1, 2, 3]],
  beach: [['crab', 5, 2, 3], ['slime', 2, 2, 3], ['gloamDart', 2, 1, 2]],
  fields: [['boar', 4, 1, 3], ['slime', 3, 2, 4], ['gloamling', 3, 2, 4], ['gloamDart', 2, 1, 2], ['bat', 1, 2, 3]],
  forest: [['wolf', 5, 2, 4], ['spider', 4, 2, 3], ['shroom', 3, 1, 3], ['gloamling', 3, 3, 4], ['gloamShaman', 1, 1, 1], ['treant', 1, 1, 1], ['boarDire', 1, 1, 2]],
  marsh: [['crabMire', 4, 2, 3], ['wisp', 4, 2, 3], ['slimeBog', 4, 2, 4], ['husk', 3, 2, 3], ['wraith', 2, 1, 2], ['shroomGloam', 2, 1, 2], ['spiderVenom', 2, 2, 3]],
  peaks: [['wolfFrost', 5, 2, 4], ['golemIce', 2, 1, 1], ['wraithFrost', 3, 1, 2], ['huskArcher', 3, 2, 3], ['batFrost', 2, 2, 4], ['slimeFrost', 3, 2, 4], ['crabIce', 2, 1, 2]],
  ash: [['tick', 4, 3, 5], ['hound', 4, 2, 3], ['huskKnight', 2, 1, 1], ['husk', 3, 2, 3], ['huskMage', 2, 1, 2], ['golemAsh', 2, 1, 1], ['wraithGloam', 3, 1, 2], ['wispEmber', 3, 2, 3], ['slimeEmber', 2, 2, 4]],
  night: [['gloamling', 4, 3, 5], ['gloamBrute', 2, 1, 2], ['gloamShaman', 1, 1, 1], ['bat', 3, 2, 4], ['wraith', 1, 1, 1]],
  // dungeons
  warren: [['spider', 4, 2, 3], ['shroom', 3, 1, 2], ['gloamling', 4, 2, 4], ['gloamShaman', 1, 1, 1], ['wolf', 2, 2, 3], ['bat', 2, 2, 3]],
  chapel: [['husk', 5, 2, 3], ['crabMire', 3, 1, 2], ['wisp', 3, 2, 2], ['slimeBog', 3, 2, 3], ['spiderCrypt', 3, 2, 3], ['wraith', 2, 1, 1]],
  hollow: [['wolfFrost', 4, 2, 3], ['huskArcher', 3, 1, 2], ['wraithFrost', 3, 1, 2], ['slimeFrost', 3, 2, 3], ['golemIce', 1, 1, 1], ['batFrost', 2, 2, 3], ['wispFrost', 2, 1, 2]],
  spire: [['husk', 4, 2, 3], ['huskArcher', 3, 1, 2], ['huskKnight', 2, 1, 1], ['huskMage', 3, 1, 2], ['wraithGloam', 3, 1, 2], ['tickGloam', 3, 3, 4], ['wispGloam', 2, 2, 2]],
  cave: [['bat', 4, 2, 4], ['spider', 3, 2, 3], ['slime', 3, 2, 3], ['gloamling', 3, 2, 3]],
  rift: [['gloamling', 3, 3, 5], ['gloamBrute', 2, 1, 2], ['gloamShaman', 1, 1, 1], ['slimeGloam', 3, 2, 4], ['wraithGloam', 2, 1, 2], ['tickGloam', 3, 3, 5], ['golemRift', 1, 1, 1], ['wispGloam', 2, 2, 3], ['huskKnight', 1, 1, 1], ['huskMage', 2, 1, 2], ['hound', 2, 2, 3], ['spiderCrypt', 2, 2, 3], ['treantBlight', 1, 1, 1]],
};

export const ELITE_AFFIX = {
  swift: { name: 'Swift', col: '#f8e08a', desc: 'Moves and attacks faster.' },
  molten: { name: 'Molten', col: '#f29a4a', desc: 'Leaves burning ground; explodes on death.' },
  frostbound: { name: 'Frostbound', col: '#86c9ea', desc: 'Chills those nearby.' },
  vampiric: { name: 'Vampiric', col: '#e0524a', desc: 'Heals when it hits you.' },
  warded: { name: 'Warded', col: '#fdeeb0', desc: 'Periodically immune to harm.' },
  splitting: { name: 'Splitting', col: '#94c55c', desc: 'Bursts into smaller foes.' },
  thorned: { name: 'Thorned', col: '#c4423a', desc: 'Reflects a part of melee damage.' },
  gloamtouched: { name: 'Gloamtouched', col: '#b783e6', desc: 'Its blows wither your strength.' },
};

// ---- weapons & gear ----------------------------------------------------------------------------
export const WEAPONS = {
  sword: { name: 'Sword', spr: 'sword', icon: 'sword', style: 'slash', dmg: [7, 11], spd: 2.3, range: 1.6, arc: 2.1, kb: 3, desc: 'Fast, sweeping cuts. Every third strike is a wide finisher.' },
  greatsword: { name: 'Greatsword', spr: 'greatsword', icon: 'greatsword', style: 'heavy', dmg: [14, 21], spd: 1.25, range: 1.95, arc: 2.8, kb: 6, desc: 'Slow, crushing arcs that stagger and hurl enemies back.' },
  axe: { name: 'War Axe', spr: 'axe', icon: 'axe', style: 'heavy', dmg: [11, 17], spd: 1.5, range: 1.75, arc: 2.5, kb: 5, bleed: true, desc: 'Heavy cleaves that open bleeding wounds.' },
  dagger: { name: 'Daggers', spr: 'dagger', icon: 'dagger', style: 'stab', dmg: [4, 7], spd: 3.5, range: 1.3, arc: 1.4, kb: 1, crit: 12, desc: 'Lightning-quick stabs with a high chance to crit.' },
  spear: { name: 'Spear', spr: 'spear', icon: 'spear', style: 'thrust', dmg: [9, 13], spd: 1.9, range: 2.6, arc: 0.55, kb: 4, desc: 'Long thrusts that skewer everything in a line.' },
  hammer: { name: 'Maul', spr: 'hammer', icon: 'hammer', style: 'heavy', dmg: [15, 22], spd: 1.1, range: 1.7, arc: 2.2, kb: 7, stun: 0.25, desc: 'Ponderous blows that can stun.' },
  bow: { name: 'Bow', spr: 'bow', icon: 'bow', style: 'shoot', dmg: [7, 11], spd: 1.9, range: 9.5, proj: 'arrow', projSpd: 18, desc: 'Arrows from afar. Every third shot pierces.' },
  staff: { name: 'Staff', spr: 'staff', icon: 'staff', style: 'cast', dmg: [6, 9], spd: 1.75, range: 8.5, proj: 'bolt', projSpd: 12.5, magic: true, desc: 'Seeking bolts of raw element that restore mana on hit.' },
};
export const ARMORS = {
  helm: [{ name: 'Leather Cap', armor: 4 }, { name: 'Iron Helm', armor: 6, tier: 5 }, { name: 'Warden Helm', armor: 8, tier: 11 }, { name: 'Circlet', armor: 3, mp: 12 }, { name: 'Hunter Hood', armor: 4, crit: 2 }],
  armor: [{ name: 'Padded Tunic', armor: 7 }, { name: 'Ring Mail', armor: 10, tier: 5 }, { name: 'Plate Harness', armor: 14, tier: 11 }, { name: 'Acolyte Robe', armor: 5, mp: 20 }, { name: 'Stalker Leathers', armor: 7, move: 3 }],
  boots: [{ name: 'Worn Boots', armor: 3 }, { name: 'Greaves', armor: 5, tier: 6 }, { name: 'Windstep Boots', armor: 3, move: 5 }, { name: 'Sabatons', armor: 7, tier: 12 }],
  ring: [{ name: 'Band' }, { name: 'Signet' }, { name: 'Loop' }],
  charm: [{ name: 'Charm' }, { name: 'Talisman' }, { name: 'Wick-Amulet' }],
};
export const SLOTS = ['weapon', 'helm', 'armor', 'boots', 'ring', 'charm'];
export const SLOT_NAMES = { weapon: 'Weapon', helm: 'Head', armor: 'Body', boots: 'Feet', ring: 'Ring', charm: 'Charm' };
export const RARITY = [
  { name: 'Common', col: '#c8c2b4', affixes: 0, mult: 1.0 },
  { name: 'Magic', col: '#6cc56a', affixes: 1, mult: 1.06 },
  { name: 'Rare', col: '#5aa9e6', affixes: 2, mult: 1.12 },
  { name: 'Epic', col: '#b783e6', affixes: 3, mult: 1.18 },
  { name: 'Legendary', col: '#f2a43c', affixes: 3, mult: 1.25 },
];
// affix: key, label fn, base value at ilvl 1, growth per ilvl, allowed slots (null = all), prefix/suffix names
export const AFFIX = {
  might: { n: '+{v} Might', b: 2, g: 0.45, pre: 'Brutal', suf: 'of the Bear' },
  grace: { n: '+{v} Grace', b: 2, g: 0.45, pre: 'Deft', suf: 'of the Fox' },
  wit: { n: '+{v} Wit', b: 2, g: 0.45, pre: 'Sage', suf: 'of the Owl' },
  vigor: { n: '+{v} Vigor', b: 2, g: 0.45, pre: 'Stout', suf: 'of the Ox' },
  dmgPct: { n: '+{v}% Damage', b: 6, g: 0.5, slots: ['weapon', 'ring', 'charm'], pre: 'Keen', suf: 'of Slaying' },
  crit: { n: '+{v}% Crit Chance', b: 3, g: 0.2, slots: ['weapon', 'ring', 'charm', 'helm'], pre: 'Precise', suf: 'of the Hawk' },
  critDmg: { n: '+{v}% Crit Damage', b: 12, g: 1.1, slots: ['weapon', 'ring', 'charm'], pre: 'Cruel', suf: 'of Ruin' },
  atkSpd: { n: '+{v}% Attack Speed', b: 5, g: 0.3, slots: ['weapon', 'ring', 'boots'], pre: 'Quick', suf: 'of Haste' },
  hp: { n: '+{v} Life', b: 14, g: 5, pre: 'Hale', suf: 'of Life' },
  mp: { n: '+{v} Mana', b: 8, g: 2, slots: ['helm', 'armor', 'ring', 'charm', 'weapon'], pre: 'Lucid', suf: 'of the Mind' },
  armor: { n: '+{v} Armor', b: 4, g: 1.3, slots: ['helm', 'armor', 'boots', 'ring'], pre: 'Sturdy', suf: 'of Warding' },
  move: { n: '+{v}% Move Speed', b: 4, g: 0.15, slots: ['boots', 'charm'], pre: 'Fleet', suf: 'of the Wind' },
  loh: { n: '+{v} Life on Hit', b: 1, g: 0.35, slots: ['weapon', 'ring'], pre: 'Leeching', suf: 'of the Leech' },
  mok: { n: '+{v} Mana on Kill', b: 3, g: 0.3, slots: ['weapon', 'helm', 'ring', 'charm'], pre: 'Siphoning', suf: 'of Insight' },
  fire: { n: '+{v} Fire Damage', b: 2, g: 0.9, slots: ['weapon', 'ring'], pre: 'Smoldering', suf: 'of Embers', elem: 'fire' },
  frost: { n: '+{v} Frost Damage', b: 2, g: 0.9, slots: ['weapon', 'ring'], pre: 'Frigid', suf: 'of Rime', elem: 'frost' },
  storm: { n: '+{v} Storm Damage', b: 2, g: 0.9, slots: ['weapon', 'ring'], pre: 'Crackling', suf: 'of Thunder', elem: 'storm' },
  gloam: { n: '+{v} Gloam Damage', b: 2, g: 0.9, slots: ['weapon', 'ring'], pre: 'Duskforged', suf: 'of Dusk', elem: 'gloam' },
  verdant: { n: '+{v} Verdant Damage', b: 2, g: 0.9, slots: ['weapon', 'ring'], pre: 'Thorned', suf: 'of Briars', elem: 'verdant' },
  cdr: { n: '+{v}% Cooldown Recovery', b: 4, g: 0.25, slots: ['helm', 'charm', 'ring', 'weapon'], pre: 'Tempered', suf: 'of Focus' },
  skill: { n: '+{v}% Skill Power', b: 6, g: 0.5, slots: ['weapon', 'helm', 'charm', 'ring'], pre: 'Arcane', suf: 'of Sorcery' },
  gf: { n: '+{v}% Gold Find', b: 10, g: 1, slots: ['boots', 'charm', 'ring', 'helm'], pre: 'Gilded', suf: 'of Fortune' },
  mf: { n: '+{v}% Magic Find', b: 6, g: 0.6, slots: ['charm', 'ring', 'helm'], pre: 'Lucky', suf: 'of Luck' },
  thorns: { n: '{v} Thorns', b: 3, g: 1.1, slots: ['armor', 'helm'], pre: 'Spiked', suf: 'of Thorns' },
  regen: { n: '+{v} Life Regen/s', b: 1, g: 0.3, slots: ['armor', 'charm', 'ring', 'boots'], pre: 'Mending', suf: 'of Renewal' },
  res: { n: '+{v}% Elemental Resist', b: 5, g: 0.3, slots: ['armor', 'helm', 'boots', 'charm'], pre: 'Insulated', suf: 'of the Hearth' },
  flask: { n: '+{v}% Flask Potency', b: 10, g: 0.6, slots: ['charm', 'armor'], pre: 'Brewer\'s', suf: 'of the Flask' },
  stam: { n: '+{v} Stamina', b: 8, g: 0.8, slots: ['boots', 'armor', 'charm'], pre: 'Tireless', suf: 'of Endurance' },
  pet: { n: '+{v}% Pet Power', b: 10, g: 1, slots: ['charm', 'helm', 'ring'], pre: 'Kindred', suf: 'of the Pack' },
};
// legendary items: fixed identity + a unique power (hooks implemented in combat/player/skills)
export const LEGENDS = {
  emberbrand: { name: 'Emberbrand', base: 'sword', slot: 'weapon', affixes: ['fire', 'atkSpd', 'crit'], power: 'emberbrand', text: 'Every third strike unleashes a wave of flame.', lore: 'Quenched in the first Beacon\'s coals.' },
  winterstooth: { name: 'Winter\'s Tooth', base: 'dagger', slot: 'weapon', affixes: ['frost', 'critDmg', 'grace'], power: 'winterstooth', text: 'Critical strikes freeze enemies solid.', lore: 'It never thaws. Neither do its victims.' },
  stormcaller: { name: 'Stormcaller', base: 'staff', slot: 'weapon', elem: 'storm', affixes: ['storm', 'skill', 'cdr'], power: 'stormcaller', text: 'Staff bolts chain to two nearby enemies.', lore: 'The sky owes it a favour.' },
  brinepincer: { name: 'Brinemaw\'s Pincer', base: 'axe', slot: 'weapon', affixes: ['might', 'dmgPct', 'loh'], power: 'brinepincer', text: 'Strikes drag enemies toward you and bleed twice as hard.', lore: 'Still snaps when no one is looking.' },
  gloamreaver: { name: 'Gloamreaver', base: 'greatsword', slot: 'weapon', affixes: ['gloam', 'dmgPct', 'critDmg'], power: 'gloamreaver', text: 'Steals 5% of damage dealt as life, but you have 15% less maximum life.', lore: 'It drinks. You are merely the cup.' },
  moonpetal: { name: 'Moonpetal Bow', base: 'bow', slot: 'weapon', affixes: ['grace', 'crit', 'atkSpd'], power: 'moonpetal', text: 'All arrows pierce. Every fourth shot fans into three.', lore: 'Strung with a strand of dawn.' },
  kingsmaul: { name: 'The Bellringer', base: 'hammer', slot: 'weapon', affixes: ['might', 'vigor', 'dmgPct'], power: 'bellringer', text: 'Blows send a shockwave that stuns everything nearby.', lore: 'It tolled once for the old world.' },
  thornheart: { name: 'Thornmother\'s Heart', base: 'charm', slot: 'charm', affixes: ['verdant', 'hp', 'regen'], power: 'thornheart', text: 'When struck, release a poison nova (4s cooldown).', lore: 'It still beats, slowly, like roots growing.' },
  wardenplate: { name: 'Wardenplate', base: 'armor', slot: 'armor', affixes: ['armor', 'hp', 'res'], power: 'wardenplate', text: 'Every 8s gain a frost shield that absorbs one hit and chills the attacker.', lore: 'Cold enough to remember winter.' },
  galeboots: { name: 'Boots of the Gale', base: 'boots', slot: 'boots', affixes: ['move', 'stam', 'grace'], power: 'galeboots', text: 'Dodging leaves a crackling trail that shocks enemies. Dodge costs 30% less.', lore: 'The wind keeps the receipt.' },
  kingscrown: { name: 'Crown of the Lantern King', base: 'helm', slot: 'helm', affixes: ['skill', 'cdr', 'mp'], power: 'kingscrown', text: '+1 rank to all learned skills.', lore: 'Heavy, for something made of light.' },
  wickring: { name: 'Wickbinder\'s Ring', base: 'ring', slot: 'ring', affixes: ['flask', 'hp', 'dmgPct'], power: 'wickring', text: 'Drinking your flask also restores mana and grants +30% damage for 5s.', lore: 'A promise, worn smooth.' },
  cinderheart: { name: 'Cinderheart', base: 'ring', slot: 'ring', affixes: ['fire', 'crit', 'skill'], power: 'cinderheart', text: 'Burning enemies explode when they die.', lore: 'Warm to the touch. Always.' },
  hollowlantern: { name: 'The Hollow Lantern', base: 'charm', slot: 'charm', affixes: ['pet', 'mf', 'wit'], power: 'hollowlantern', text: 'Your companion deals double damage. Kills have a chance to call a friendly wisp.', lore: 'Empty, and yet it lights the way.' },
  sageleaf: { name: 'Sageleaf Circlet', base: 'helm', slot: 'helm', affixes: ['wit', 'mp', 'cdr'], power: 'sageleaf', text: 'Skills cost 30% less mana.', lore: 'Smells faintly of rain.' },
  stariron: { name: 'Star-iron Blade', base: 'sword', slot: 'weapon', affixes: ['dmgPct', 'crit', 'storm'], power: 'stariron', text: 'Critical strikes call down a bolt of starlight.', lore: 'Brann swears the ore sang as he worked it.' },
};

// ---- skills ------------------------------------------------------------------------------------
// tree: blade | ember | hunt.  Implementation in skills.js keyed by id.
export const SKILLS = {
  whirl: { name: 'Whirl', tree: 'blade', icon: 'sk_whirl', cd: 5, mp: 14, desc: 'Spin, striking every enemy around you for {160+20r}% weapon damage.', r3: 'Drags enemies inward before the strike.', r5: 'Spins a second time.' },
  lunge: { name: 'Lunge', tree: 'blade', icon: 'sk_lunge', cd: 6, mp: 12, desc: 'Dash through enemies, untouchable, dealing {170+20r}% weapon damage.', r3: 'A kill refunds half the cooldown.', r5: 'Leaves a trail of fire.' },
  warcry: { name: 'War Cry', tree: 'blade', icon: 'sk_warcry', cd: 18, mp: 18, desc: 'Stun nearby enemies for 1.2s and gain +{24+4r}% damage and haste for 7s.', r3: 'Also heals 15% of your life.', r5: 'Your companion shares the fury; duration 10s.' },
  earthsplit: { name: 'Earthsplitter', tree: 'blade', icon: 'sk_earth', cd: 9, mp: 24, desc: 'Send a fissure forward for {240+30r}% weapon damage, staggering all it hits.', r3: 'Three fissures fan out.', r5: 'Fissures leave burning ground.' },
  firebolt: { name: 'Firebolt', tree: 'ember', icon: 'sk_fire', cd: 2.5, mp: 11, desc: 'Hurl a bolt that explodes for {150+18r}% skill damage and burns.', r3: 'Larger explosion.', r5: 'Launches three bolts.' },
  frostnova: { name: 'Frost Nova', tree: 'ember', icon: 'sk_frost', cd: 10, mp: 22, desc: 'A ring of ice deals {110+15r}% skill damage and freezes for 1.6s.', r3: 'Frozen enemies take +40% damage.', r5: 'Leaves a chilling field.' },
  chainspark: { name: 'Chain Spark', tree: 'ember', icon: 'sk_spark', cd: 5, mp: 17, desc: 'Lightning leaps between {3+r>>1} enemies for {105+15r}% skill damage, shocking them.', r3: 'Two more jumps.', r5: 'Each jump can fork.' },
  meteor: { name: 'Meteor', tree: 'ember', icon: 'sk_meteor', cd: 14, mp: 34, desc: 'Call down a meteor for {400+50r}% skill damage in a wide blast.', r3: 'Leaves burning ground.', r5: 'Three aftershocks follow.' },
  volley: { name: 'Volley', tree: 'hunt', icon: 'sk_volley', cd: 4, mp: 13, desc: 'Loose a fan of {5} piercing arrows for {80+10r}% weapon damage each.', r3: 'Seven arrows.', r5: 'Arrows are envenomed.' },
  shadowstep: { name: 'Shadowstep', tree: 'hunt', icon: 'sk_step', cd: 7, mp: 12, desc: 'Vanish and reappear behind your foe. Your next strike within 3s crits for +{40+10r}% damage.', r3: 'Leave a decoy that draws enemies.', r5: 'A kill resets the cooldown.' },
  snare: { name: 'Snare Trap', tree: 'hunt', icon: 'sk_trap', cd: 8, mp: 15, desc: 'Set a trap that roots enemies for 2.5s and deals {150+25r}% weapon damage.', r3: 'The trap explodes.', r5: 'Throw three traps.' },
  bond: { name: 'Beast Bond', tree: 'hunt', icon: 'sk_bond', cd: 20, mp: 22, desc: 'Enrage your companion for 8s (+{50+10r}% damage) and call a spirit wolf to fight beside you.', r3: 'Heals your companion fully.', r5: 'Two spirit wolves.' },
};
export const PASSIVES = {
  ironskin: { name: 'Iron Skin', tree: 'blade', icon: 'ps_iron', max: 3, desc: 'Take {6r}% less damage.' },
  bloodlust: { name: 'Bloodlust', tree: 'blade', icon: 'ps_blood', max: 3, desc: 'Kills heal {1.5r}% of your life.' },
  heavyhands: { name: 'Heavy Hands', tree: 'blade', icon: 'ps_heavy', max: 3, desc: 'Basic attacks deal +{8r}% damage and stagger harder.' },
  kindled: { name: 'Kindled Mind', tree: 'ember', icon: 'ps_mind', max: 3, desc: '+{10r} mana and +{12r}% mana regeneration.' },
  elementalist: { name: 'Elementalist', tree: 'ember', icon: 'ps_elem', max: 3, desc: '+{8r}% elemental damage; afflictions last longer.' },
  afterglow: { name: 'Afterglow', tree: 'ember', icon: 'ps_glow', max: 3, desc: 'Casting a skill grants +{6r}% damage for 4s.' },
  fleet: { name: 'Fleet', tree: 'hunt', icon: 'ps_fleet', max: 3, desc: '+{4r}% move speed; dodging costs {8r}% less stamina.' },
  keeneye: { name: 'Keen Eye', tree: 'hunt', icon: 'ps_eye', max: 3, desc: '+{4r}% crit chance and +{12r}% crit damage.' },
  beastmaster: { name: 'Beastmaster', tree: 'hunt', icon: 'ps_beast', max: 3, desc: 'Your companion has +{15r}% damage and life.' },
};
export const TREES = { blade: { name: 'Blade', col: '#e0524a', blurb: 'Steel and nerve. Get close, hit hard, endure.' }, ember: { name: 'Ember', col: '#b783e6', blurb: 'The lantern\'s fire made a weapon. Burn, freeze, shock.' }, hunt: { name: 'Hunt', col: '#6cc56a', blurb: 'Patience, tricks, and a loyal beast.' } };
export const ORIGINS = {
  blade: { name: 'Blade-Warden', spr: 'player_blade', weapon: 'sword', skill: 'whirl', attr: { might: 3, vigor: 2 }, desc: 'A soldier of the old watch. Starts with a sword and Whirl.' },
  ember: { name: 'Ember-Scribe', spr: 'player_ember', weapon: 'staff', skill: 'firebolt', attr: { wit: 4, vigor: 1 }, desc: 'A keeper of the lantern-lore. Starts with a staff and Firebolt.' },
  hunt: { name: 'Wildwalker', spr: 'player_hunt', weapon: 'bow', skill: 'volley', attr: { grace: 4, might: 1 }, desc: 'A hunter of the marches. Starts with a bow and Volley.' },
};

// ---- pets ---------------------------------------------------------------------------------------
// elements: ember > verdant > tide > ember; storm & gloam hit each other hard
export const PET_ELEM = { ember: { beats: 'verdant', col: '#f0803c' }, verdant: { beats: 'tide', col: '#7ec850' }, tide: { beats: 'ember', col: '#4aa8d8' }, storm: { beats: 'gloam', col: '#f8e08a' }, gloam: { beats: 'storm', col: '#9a6ad8' }, beast: { beats: null, col: '#c8c2b4' } };
export const PETS = {
  cindercub: { name: 'Cindercub', spr: 'cindercub', elem: 'ember', hp: 60, atk: 10, spd: 9, mode: 'melee', ability: 'firebreath', evo: 'cindercubEvo', evoAt: 8, starter: true, desc: 'A fox kit with a coal for a heart. Breathes fire.' },
  cindercubEvo: { name: 'Pyrefox', spr: 'cindercubEvo', elem: 'ember', hp: 95, atk: 16, spd: 12, mode: 'melee', ability: 'firebreath', desc: 'Its tail could light a Beacon.' },
  mossprout: { name: 'Mossprout', spr: 'mossprout', elem: 'verdant', hp: 80, atk: 7, spd: 6, mode: 'ranged', ability: 'mend', evo: 'mossproutEvo', evoAt: 8, starter: true, desc: 'A shy mushroom that mends wounds with its spores.' },
  mossproutEvo: { name: 'Elderbloom', spr: 'mossproutEvo', elem: 'verdant', hp: 125, atk: 11, spd: 8, mode: 'ranged', ability: 'mend', desc: 'Whole glades grow where it naps.' },
  brookling: { name: 'Brookling', spr: 'brookling', elem: 'tide', hp: 70, atk: 8, spd: 8, mode: 'ranged', ability: 'bubble', evo: 'brooklingEvo', evoAt: 8, starter: true, desc: 'A drop of the first spring. Shields you in a bubble.' },
  brooklingEvo: { name: 'Tidewarden', spr: 'brooklingEvo', elem: 'tide', hp: 110, atk: 13, spd: 10, mode: 'ranged', ability: 'bubble', desc: 'The river remembers its name.' },
  wolf: { name: 'Whisper Wolf', spr: 'wolf', elem: 'beast', hp: 70, atk: 12, spd: 12, mode: 'melee', ability: 'howl', desc: 'Loyal once won. Its howl emboldens the pack.' },
  wolfFrost: { name: 'Hoarfang', spr: 'wolfFrost', elem: 'tide', hp: 75, atk: 13, spd: 12, mode: 'melee', ability: 'chillbite', desc: 'Its bite brings winter.' },
  boar: { name: 'Tuskboar', spr: 'boar', elem: 'beast', hp: 100, atk: 11, spd: 6, mode: 'melee', ability: 'charge', desc: 'Stubborn, sturdy, surprisingly affectionate.' },
  bat: { name: 'Duskwing', spr: 'bat', elem: 'gloam', hp: 45, atk: 9, spd: 14, mode: 'melee', ability: 'leech', fly: true, desc: 'Sips a little life with every bite and shares it.' },
  spider: { name: 'Silkstalker', spr: 'spider', elem: 'verdant', hp: 60, atk: 10, spd: 10, mode: 'ranged', ability: 'web', desc: 'Webs your enemies in place.' },
  crab: { name: 'Strand Crab', spr: 'crab', elem: 'tide', hp: 110, atk: 8, spd: 5, mode: 'melee', ability: 'taunt', desc: 'A walking shield. Draws attention.' },
  wisp: { name: 'Bog Wisp', spr: 'wisp', elem: 'storm', hp: 45, atk: 13, spd: 11, mode: 'ranged', ability: 'zap', fly: true, desc: 'A spark with opinions.' },
  tick: { name: 'Cinder Tick', spr: 'tick', elem: 'ember', hp: 40, atk: 15, spd: 13, mode: 'melee', ability: 'pop', desc: 'Explodes. Recovers. Explodes again.' },
  slimeking: { name: 'Royal Jelly', spr: 'slimeBig', elem: 'verdant', hp: 150, atk: 12, spd: 5, mode: 'melee', ability: 'taunt', desc: 'Champion\'s prize of the Emberrest Arena.' },
};
export const PET_ABILITY = {
  firebreath: { name: 'Fire Breath', cd: 7, desc: 'Breathes a cone of fire that burns.' },
  mend: { name: 'Mending Spores', cd: 10, desc: 'Heals you for 12% of your life.' },
  bubble: { name: 'Bubble Ward', cd: 12, desc: 'Shields you from the next hit.' },
  howl: { name: 'Pack Howl', cd: 14, desc: 'You both gain +20% damage for 6s.' },
  chillbite: { name: 'Chill Bite', cd: 6, desc: 'Bites for double damage and chills.' },
  charge: { name: 'Charge', cd: 7, desc: 'Charges, knocking enemies down.' },
  leech: { name: 'Leech', cd: 5, desc: 'Drains life and gives it to you.' },
  web: { name: 'Web Shot', cd: 8, desc: 'Roots an enemy for 2.5s.' },
  taunt: { name: 'Taunt', cd: 10, desc: 'Forces nearby enemies to attack it; takes less damage.' },
  zap: { name: 'Zap', cd: 5, desc: 'Lightning that chains to 3 enemies.' },
  pop: { name: 'Pop', cd: 9, desc: 'Explodes for heavy damage, then reforms.' },
};

// ---- consumables / materials ----------------------------------------------------------------------
export const ITEMS = {
  herb: { name: 'Glowleaf', icon: 'herb', kind: 'mat', desc: 'A herb that drinks lantern-light. Used in cooking.', price: 6 },
  ore: { name: 'Iron Ore', icon: 'ore', kind: 'mat', desc: 'Brann can work this into your gear.', price: 10 },
  hide: { name: 'Beast Hide', icon: 'hide', kind: 'mat', desc: 'Tough hide. Cooking and crafting.', price: 7 },
  meat: { name: 'Raw Meat', icon: 'meat', kind: 'mat', desc: 'Cook it, or feed it to a companion (+attack).', price: 6, treat: 'atk' },
  essence: { name: 'Gloam Essence', icon: 'essence', kind: 'mat', desc: 'Distilled shadow. Used to upgrade gear.', price: 14 },
  shard: { name: 'Rift Shard', icon: 'shard', kind: 'mat', desc: 'A splinter of a closed Rift. Sil trades wonders for these.', price: 0 },
  stariron: { name: 'Star-iron', icon: 'stariron', kind: 'mat', desc: 'Metal that fell from the sky over Frostpeak.', price: 60 },
  silk: { name: 'Stalker Silk', icon: 'silk', kind: 'mat', desc: 'Strong as rope, light as breath.', price: 9 },
  shell: { name: 'Crab Shell', icon: 'shell', kind: 'mat', desc: 'Hard chitin.', price: 9 },
  spore: { name: 'Sporecap', icon: 'spore', kind: 'mat', desc: 'Earthy and faintly glowing.', price: 7, treat: 'spd' },
  fish_minnow: { name: 'Silver Minnow', icon: 'fish1', kind: 'fish', desc: 'Common, quick, tasty.', price: 8, treat: 'hp' },
  fish_perch: { name: 'Hearth Perch', icon: 'fish2', kind: 'fish', desc: 'Warm-bellied river fish.', price: 16, treat: 'hp' },
  fish_eel: { name: 'Marsh Eel', icon: 'fish3', kind: 'fish', desc: 'Slippery and a little shocking.', price: 28, treat: 'spd' },
  fish_ice: { name: 'Glasstrout', icon: 'fish4', kind: 'fish', desc: 'Nearly invisible under the ice.', price: 40, treat: 'atk' },
  fish_gold: { name: 'Lanternfish', icon: 'fish5', kind: 'fish', desc: 'It glows. Pim has chased one for thirty years.', price: 150 },
  charm: { name: 'Kinship Charm', icon: 'charm', kind: 'use', desc: 'Use on a weakened beast (below 35% life) to befriend it.', price: 45 },
  packCard: { name: 'Kindle Booster', icon: 'pack', kind: 'use', desc: 'Three random Kindle cards.', price: 60 },
  stew: { name: 'Hearth Stew', icon: 'stew', kind: 'food', desc: '+25% life regeneration and +40 life for 5 minutes.', price: 30, buff: { id: 'food', name: 'Well Fed: Hearth Stew', dur: 300, hp: 40, regen: 3 } },
  skewer: { name: 'Charred Skewer', icon: 'skewer', kind: 'food', desc: '+12% damage for 5 minutes.', price: 30, buff: { id: 'food', name: 'Well Fed: Charred Skewer', dur: 300, dmgPct: 12 } },
  tea: { name: 'Glowleaf Tea', icon: 'tea', kind: 'food', desc: '+40% mana regeneration and +10% skill power for 5 minutes.', price: 30, buff: { id: 'food', name: 'Refreshed: Glowleaf Tea', dur: 300, mpRegen: 40, skill: 10 } },
  pie: { name: 'Fisher\'s Pie', icon: 'pie', kind: 'food', desc: '+15% experience and +10% move speed for 5 minutes.', price: 40, buff: { id: 'food', name: 'Well Fed: Fisher\'s Pie', dur: 300, xp: 15, move: 10 } },
  broth: { name: 'Eel Broth', icon: 'broth', kind: 'food', desc: '+8% crit chance and +20 stamina for 5 minutes.', price: 45, buff: { id: 'food', name: 'Invigorated: Eel Broth', dur: 300, crit: 8, stam: 20 } },
  feast: { name: 'Beacon Feast', icon: 'feast', kind: 'food', desc: '+10% damage, +60 life, +20% magic find for 8 minutes.', price: 90, buff: { id: 'food', name: 'Feasted: Beacon Feast', dur: 480, dmgPct: 10, hp: 60, mf: 20 } },
  treat: { name: 'Companion Treat', icon: 'treat', kind: 'use', desc: 'Feed to your companion: +1 to a random stat (up to its level).', price: 35 },
  tablet: { name: 'Lore Tablet', icon: 'tablet', kind: 'key', desc: 'A rubbing of a Wickbearer stone.' },
  // the Hearthstead: building materials, seeds, crops and what they cook into (see stead.js)
  wood: { name: 'Timber', icon: 'wood', kind: 'mat', desc: 'Strike a tree to gather it. Used to build at your Hearthstead.', price: 3 },
  stone: { name: 'Fieldstone', icon: 'stone', kind: 'mat', desc: 'Strike a rock or boulder to gather it. Used to build at your Hearthstead.', price: 3 },
  seed_sunroot: { name: 'Sunroot Seeds', icon: 'seed_sunroot', kind: 'seed', crop: 'sunroot', desc: 'Quick and hardy. Plant in tilled soil at your Hearthstead.', price: 4 },
  seed_wheat: { name: 'Emberwheat Seeds', icon: 'seed_wheat', kind: 'seed', crop: 'wheat', desc: 'Grain that ripens the colour of coals.', price: 6 },
  seed_glow: { name: 'Glowleaf Cuttings', icon: 'seed_glow', kind: 'seed', crop: 'glow', desc: 'Glowleaf takes root wherever a hearth burns.', price: 6 },
  seed_spore: { name: 'Sporecap Spawn', icon: 'seed_spore', kind: 'seed', crop: 'spore', desc: 'Grows a bed of sporecaps. Likes the dark.', price: 8 },
  seed_melon: { name: 'Moonmelon Seeds', icon: 'seed_melon', kind: 'seed', crop: 'melon', desc: 'Slow to swell, and worth the wait.', price: 14 },
  seed_star: { name: 'Starbloom Seed', icon: 'seed_star', kind: 'seed', crop: 'star', desc: 'A seed that hums. It only wakes in soil a Wickbearer tends.', price: 0 },
  sunroot: { name: 'Sunroot', icon: 'sunroot', kind: 'mat', desc: 'Sweet and filling. Cook it, sell it, or feed it to a companion (+life).', price: 9, treat: 'hp' },
  wheat: { name: 'Emberwheat', icon: 'wheat', kind: 'mat', desc: 'Warm to the touch. Bakes into Hearthbread.', price: 11 },
  melon: { name: 'Moonmelon', icon: 'melon', kind: 'mat', desc: 'Pale, heavy and cold as well-water. Feed it to a companion (+speed).', price: 42, treat: 'spd' },
  starbloom: { name: 'Starbloom', icon: 'starbloom', kind: 'mat', desc: 'It opened at midnight and has not stopped glowing since.', price: 90 },
  honey: { name: 'Lantern Honey', icon: 'honey', kind: 'mat', desc: 'From the hive at your Hearthstead. Golden, and faintly luminous.', price: 18 },
  bread: { name: 'Hearthbread', icon: 'bread', kind: 'food', desc: '+50 life and +30 armour for 8 minutes.', price: 34, buff: { id: 'food', name: 'Well Fed: Hearthbread', dur: 480, hp: 50, armor: 30 } },
  roast: { name: 'Roast Sunroot', icon: 'roast', kind: 'food', desc: '+10% attack speed and +15% cooldown recovery for 5 minutes.', price: 30, buff: { id: 'food', name: 'Well Fed: Roast Sunroot', dur: 300, atkSpd: 10, cdr: 15 } },
  tart: { name: 'Moonmelon Tart', icon: 'tart', kind: 'food', desc: '+40% gold, +30% magic find and +10% experience for 10 minutes.', price: 80, buff: { id: 'food', name: 'Lucky: Moonmelon Tart', dur: 600, gf: 40, mf: 30, xp: 10 } },
  elixir: { name: 'Starbloom Elixir', icon: 'elixir', kind: 'food', desc: '+15% damage, +15% skill power, +6% crit and +60 life for 10 minutes.', price: 160, buff: { id: 'food', name: 'Starlit: Starbloom Elixir', dur: 600, dmgPct: 15, skill: 15, crit: 6, hp: 60 } },
};
// crops: grow = seconds of play to ripen, yield = [min, max], seedBack = chance of a spare seed on harvest
export const CROPS = {
  sunroot: { name: 'Sunroot', seed: 'seed_sunroot', gives: 'sunroot', grow: 150, yield: [2, 3], seedBack: 0.5 },
  glow: { name: 'Glowleaf', seed: 'seed_glow', gives: 'herb', grow: 180, yield: [2, 3], seedBack: 0.5 },
  wheat: { name: 'Emberwheat', seed: 'seed_wheat', gives: 'wheat', grow: 220, yield: [2, 4], seedBack: 0.5 },
  spore: { name: 'Sporecap', seed: 'seed_spore', gives: 'spore', grow: 240, yield: [2, 3], seedBack: 0.4 },
  melon: { name: 'Moonmelon', seed: 'seed_melon', gives: 'melon', grow: 420, yield: [1, 2], seedBack: 0.35 },
  star: { name: 'Starbloom', seed: 'seed_star', gives: 'starbloom', grow: 600, yield: [1, 1], seedBack: 0.25 },
};
export const RECIPES = [
  { id: 'stew', needs: { meat: 1, herb: 1 } },
  { id: 'skewer', needs: { meat: 2 } },
  { id: 'tea', needs: { herb: 2 } },
  { id: 'pie', needs: { fish_minnow: 1, herb: 1 } },
  { id: 'broth', needs: { fish_eel: 1, spore: 1 } },
  { id: 'feast', needs: { fish_perch: 1, meat: 1, herb: 1, spore: 1 } },
  { id: 'treat', needs: { meat: 1, spore: 1 } },
  { id: 'roast', needs: { sunroot: 2 } },
  { id: 'bread', needs: { wheat: 2 } },
  { id: 'tart', needs: { melon: 1, wheat: 1, honey: 1 } },
  { id: 'elixir', needs: { starbloom: 1, honey: 1, herb: 1 } },
];
export const FISH_TABLE = {
  meadow: [['fish_minnow', 60], ['fish_perch', 35], ['fish_gold', 1.5]],
  fields: [['fish_minnow', 50], ['fish_perch', 45], ['fish_gold', 2]],
  beach: [['fish_minnow', 45], ['fish_perch', 40], ['fish_eel', 12], ['fish_gold', 2]],
  forest: [['fish_perch', 60], ['fish_minnow', 30], ['fish_eel', 8], ['fish_gold', 2]],
  marsh: [['fish_eel', 55], ['fish_perch', 35], ['fish_gold', 3]],
  peaks: [['fish_ice', 60], ['fish_perch', 30], ['fish_gold', 4]],
  village: [['fish_minnow', 55], ['fish_perch', 40], ['fish_gold', 2]],
};
// family -> material drops
export const FAM_DROPS = {
  slime: [['herb', 0.18]], gloamling: [['essence', 0.1]], wolf: [['hide', 0.3], ['meat', 0.3]], boar: [['hide', 0.3], ['meat', 0.5]], bat: [['hide', 0.12]],
  spider: [['silk', 0.35]], shroom: [['spore', 0.5]], crab: [['shell', 0.35], ['meat', 0.25]], wisp: [['essence', 0.2]], husk: [['ore', 0.2], ['essence', 0.12]],
  golem: [['ore', 0.9], ['essence', 0.3]], wraith: [['essence', 0.35]], tick: [['essence', 0.08]], treant: [['herb', 0.9], ['spore', 0.5]],
};
export { P };
