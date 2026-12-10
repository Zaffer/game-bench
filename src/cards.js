// cards.js — "Kindle", the card game of Vael (WICKBOUND).
// Self-contained ES module: card data, a pure DOM-free rules engine, a heuristic
// search AI, the match UI, the deck builder and a text API for agents.
// No dependencies, no build step. All DOM classes are prefixed `cg-` (styles: css/cards.css).
//
// Public API
//   CARDS, CARD_LIST, OPPONENTS            data
//   starterDeck(), starterCollection(), cardsForFamily(family), validateDeck(deck, collection)
//   startCardMatch({ root, playerDeck, opponentId, getArt, sfx, tutorial, onEnd })  -> match controller
//   openDeckBuilder({ root, collection, deck, getArt, sfx, onClose })               -> builder controller
//   CardAgent { active(), state(), actions(), act(indexOrAction), suggest() }       text API for agents
//   CardEngine { createMatch, legalActions, applyAction, clone, previewCombat, planTurn, aiTurn, ... }
//   setCardSpeed(mult)                     1 = normal animations, 0 = instant and fully synchronous
//
// Nothing here touches the DOM at import time, so the engine can be driven headlessly.

/* ===================================================================== *
 *  1. CONSTANTS
 * ===================================================================== */

const LANTERN_HP = 16;
const LANES = 3;
const DECK_SIZE = 15;
const HAND_MAX = 7;
const EMBER_CAP = 7;
const TURN_CAP = 30;

// First-player balance: going first is a big tempo edge (your units strike first), so the player
// going second gets an extra opening card and this many bonus Embers on their first turn.
const RULES = { secondEmber: 1 };

const BEATS = { ember: 'verdant', verdant: 'tide', tide: 'ember', lumen: 'gloam', gloam: 'lumen' };
const hasAdv = (att, def) => BEATS[att] === def;

const ELEMENT_NAMES = { ember: 'Ember', verdant: 'Verdant', tide: 'Tide', lumen: 'Lumen', gloam: 'Gloam', neutral: 'Neutral' };
const ELEMENT_COLORS = { ember: '#f0803c', verdant: '#7ec850', tide: '#4aa8d8', lumen: '#f8e08a', gloam: '#9a6ad8', neutral: '#c8c2b4' };

const KEYWORDS = {
  swift: { name: 'Swift', text: 'Strikes on the turn it is played.' },
  guard: { name: 'Guard', text: 'Takes 1 less damage from strikes.' },
  pierce: { name: 'Pierce', text: "Damage beyond the defender's HP hits the Lantern." },
  leech: { name: 'Leech', text: 'Heals your Lantern by the damage it deals.' },
  burn: { name: 'Burn', text: "A unit it strikes takes N more damage at the start of its owner's turn." },
  ranged: { name: 'Ranged', text: '+1 damage to the Lantern when the opposite lane is empty.' },
  rally: { name: 'Rally', text: 'On play: your other units gain +1 ATK.' },
  kindle: { name: 'Kindle', text: 'An effect that happens when you play it.' },
  lastlight: { name: 'Last Light', text: 'An effect that happens when it dies.' },
  flying: { name: 'Flying', text: 'Ignores the opposing unit and always strikes the Lantern.' },
};
const STATUS_TEXT = {
  snare: 'Snared: skips its next strike.',
  burning: 'Burning: takes damage at the start of its turn.',
  fresh: 'Just arrived: strikes from next turn.',
};

/* ===================================================================== *
 *  2. CARD DATA
 * ===================================================================== */

function unit(id, name, cost, atk, hp, element, rarity, family, art, keywords, text, flavor, fx) {
  return Object.assign({ id, name, type: 'unit', cost, atk, hp, element, keywords, text, rarity, art, family, flavor }, fx || {});
}
function spell(id, name, cost, element, rarity, art, target, text, flavor, fx) {
  return { id, name, type: 'spell', cost, atk: 0, hp: 0, element, keywords: [], text, rarity, art, family: null, flavor, target, fx };
}

export const CARD_LIST = [
  // ---- slime -----------------------------------------------------------
  unit('slime_meadow', 'Meadow Slime', 1, 2, 3, 'verdant', 'common', 'slime', 'slime', [],
    '', 'It is mostly dew and patience.'),
  unit('slime_ember', 'Ember Slime', 3, 5, 4, 'ember', 'uncommon', 'slime', 'slime', ['Burn 1', 'Last Light'],
    'Last Light: leaves a 2/1 Slimelet in its lane.', 'It ate a campfire once and never looked back.',
    { onDeath: [{ op: 'summon', token: 't_slimelet', where: 'same' }] }),
  // ---- gloamling -------------------------------------------------------
  unit('gloamling_imp', 'Gloamling', 1, 3, 1, 'gloam', 'common', 'gloamling', 'gloamling', [],
    '', 'Where the lamplight ends, something giggles.'),
  unit('gloamling_swarm', 'Gloamling Swarm', 3, 4, 4, 'gloam', 'uncommon', 'gloamling', 'gloamling', ['Kindle'],
    'Kindle: summon a 2/1 Shadeling in another empty lane.', 'One is a nuisance. They are never one.',
    { onPlay: [{ op: 'summon', token: 't_shadeling', where: 'near' }] }),
  // ---- wolf ------------------------------------------------------------
  unit('wolf_frost', 'Frost Wolf', 3, 3, 2, 'tide', 'common', 'wolf', 'wolf', ['Swift'],
    '', 'You hear the snow crunch only after the bite.'),
  unit('wolf_alpha', 'Pack Alpha', 4, 5, 4, 'tide', 'rare', 'wolf', 'wolf', ['Rally'],
    '', 'The pack runs on her breath.',
    { onPlay: [{ op: 'buffOthers', atk: 1, hp: 0 }] }),
  // ---- boar ------------------------------------------------------------
  unit('boar_bristle', 'Bristle Boar', 2, 4, 2, 'verdant', 'common', 'boar', 'boar', ['Pierce'],
    '', 'It has never once gone around anything.'),
  unit('boar_charger', 'Ironhide Charger', 4, 4, 3, 'ember', 'uncommon', 'boar', 'boar', ['Swift', 'Pierce'],
    '', 'The gate was a suggestion.'),
  // ---- bat -------------------------------------------------------------
  unit('bat_dusk', 'Dusk Bat', 2, 3, 2, 'gloam', 'common', 'bat', 'bat', ['Flying'],
    '', 'It only wants the flame. You are in the way.'),
  unit('bat_blood', 'Bloodwing', 4, 5, 4, 'gloam', 'uncommon', 'bat', 'bat', ['Flying', 'Leech'],
    '', 'It drinks the light and leaves the lamp.'),
  // ---- spider ----------------------------------------------------------
  unit('spider_thicket', 'Thicket Spider', 2, 3, 2, 'verdant', 'common', 'spider', 'spider', ['Kindle'],
    'Kindle: Snare the opposing unit (it skips its next strike).', 'The web was there before the path.',
    { onPlay: [{ op: 'snareOpp' }] }),
  unit('spider_brood', 'Broodmother', 4, 5, 5, 'verdant', 'rare', 'spider', 'spider', ['Kindle'],
    'Kindle: summon a 2/1 Spiderling in each of your empty lanes.', 'Count her eyes. Now count again.',
    { onPlay: [{ op: 'summon', token: 't_spiderling', where: 'all' }] }),
  // ---- shroom ----------------------------------------------------------
  unit('shroom_spore', 'Sporecap', 1, 2, 1, 'verdant', 'common', 'shroom', 'shroom', ['Burn 1'],
    '', 'Do not breathe in. Do not breathe out, either.'),
  unit('shroom_miasma', 'Miasma Cap', 3, 3, 6, 'verdant', 'uncommon', 'shroom', 'shroom', ['Burn 2'],
    '', 'The meadow goes quiet around it.'),
  // ---- crab ------------------------------------------------------------
  unit('crab_shell', 'Shellback Crab', 2, 3, 4, 'tide', 'common', 'crab', 'crab', ['Guard'],
    '', 'A rock with opinions.'),
  unit('crab_reef', 'Reef Crusher', 4, 5, 5, 'tide', 'uncommon', 'crab', 'crab', ['Guard', 'Pierce'],
    '', 'It opens fishing boats like oysters.'),
  // ---- wisp ------------------------------------------------------------
  unit('wisp_bog', 'Bog Wisp', 2, 3, 2, 'lumen', 'common', 'wisp', 'wisp', ['Ranged', 'Kindle'],
    'Kindle: deal 1 damage to the opposing unit.', 'Follow it and you will find the bottom of the marsh.',
    { onPlay: [{ op: 'dmgOpp', n: 1 }] }),
  unit('wisp_storm', 'Stormlight Wisp', 4, 5, 3, 'lumen', 'rare', 'wisp', 'wisp', ['Ranged', 'Kindle'],
    'Kindle: deal 3 damage to the opposing unit.', 'Thunder, bottled badly.',
    { onPlay: [{ op: 'dmgOpp', n: 3 }] }),
  // ---- husk ------------------------------------------------------------
  unit('husk_hollow', 'Hollow Husk', 4, 5, 6, 'gloam', 'common', 'husk', 'husk', ['Guard'],
    '', 'The armour remembers the drill. Nothing else does.'),
  unit('husk_knight', 'Husk Knight', 5, 6, 6, 'gloam', 'rare', 'husk', 'husk', ['Guard', 'Last Light'],
    'Last Light: deal 2 damage to the enemy Lantern.', 'He still carries a lantern. It has been dark for years.',
    { onDeath: [{ op: 'dmgEnemyLantern', n: 2 }] }),
  // ---- golem -----------------------------------------------------------
  unit('golem_stone', 'Stone Golem', 5, 7, 6, 'neutral', 'common', 'golem', 'golem', ['Pierce'],
    '', 'It was told to hold the pass. Nobody told it to stop.'),
  unit('golem_cinder', 'Cinderheart Golem', 6, 8, 7, 'ember', 'rare', 'golem', 'golem', ['Pierce'],
    '', 'A furnace that learned to walk.'),
  // ---- wraith ----------------------------------------------------------
  unit('wraith_pale', 'Pale Wraith', 3, 4, 4, 'gloam', 'uncommon', 'wraith', 'wraith', ['Leech'],
    '', 'Cold hands, borrowed warmth.'),
  unit('wraith_reaper', 'Gloam Reaper', 5, 6, 4, 'gloam', 'rare', 'wraith', 'wraith', ['Leech', 'Kindle'],
    'Kindle: deal 2 damage to the opposing unit.', 'It harvests the last flicker.',
    { onPlay: [{ op: 'dmgOpp', n: 2 }] }),
  // ---- tick ------------------------------------------------------------
  unit('tick_cinder', 'Cinder Tick', 1, 1, 1, 'ember', 'common', 'tick', 'tick', ['Last Light'],
    'Last Light: deal 2 damage to the opposing unit.', 'Step on it. Go on.',
    { onDeath: [{ op: 'dmgOpp', n: 2 }] }),
  unit('tick_ashburst', 'Ashburst Tick', 3, 3, 1, 'ember', 'uncommon', 'tick', 'tick', ['Swift', 'Last Light'],
    'Last Light: deal 1 damage to every enemy unit.', 'A very small volcano with legs.',
    { onDeath: [{ op: 'dmgAllEnemy', n: 1 }] }),
  // ---- treant ----------------------------------------------------------
  unit('treant_rootling', 'Rootling', 2, 3, 3, 'verdant', 'common', 'treant', 'treant', ['Kindle'],
    'Kindle: heal your Lantern 2.', 'It waters your shadow.',
    { onPlay: [{ op: 'healLantern', n: 2 }] }),
  unit('treant_elder', 'Elder Treant', 6, 6, 7, 'verdant', 'rare', 'treant', 'treant', ['Guard', 'Kindle'],
    'Kindle: heal your Lantern 3.', 'It was old when the first lantern was lit.',
    { onPlay: [{ op: 'healLantern', n: 3 }] }),
  // ---- bosses ----------------------------------------------------------
  unit('thornmother', 'The Thornmother', 6, 6, 7, 'verdant', 'legendary', 'thornmother', 'thornmother', ['Burn 1', 'Kindle'],
    'Kindle: grow a 2/2 Thornling in each of your empty lanes.', 'Every bramble in Vael is one of her fingers.',
    { onPlay: [{ op: 'summon', token: 't_thornling', where: 'all' }] }),
  unit('brinemaw', 'Brinemaw', 6, 7, 7, 'tide', 'legendary', 'brinemaw', 'brinemaw', ['Guard', 'Pierce'],
    '', 'The marsh has a mouth, and it is hungry.'),
  unit('warden', 'Hoarfrost Warden', 7, 4, 7, 'tide', 'legendary', 'warden', 'warden', ['Guard', 'Kindle'],
    'Kindle: Snare ALL enemy units.', 'Winter, standing up.',
    { onPlay: [{ op: 'snareAllEnemy' }] }),
  unit('lanternking', 'The Lantern King', 7, 8, 6, 'gloam', 'legendary', 'lanternking', 'lanternking', ['Leech', 'Kindle'],
    'Kindle: steal 3 light (enemy Lantern -3, yours +3).', 'He kept every flame he ever snuffed.',
    { onPlay: [{ op: 'drain', n: 3 }] }),
  // ---- heroes & folk ---------------------------------------------------
  unit('wickbearer', 'Wickbearer', 3, 3, 3, 'lumen', 'rare', null, 'hero', ['Swift', 'Kindle'],
    'Kindle: draw a card.', 'One small flame, carried a long way.',
    { onPlay: [{ op: 'draw', n: 1 }] }),
  unit('elder_maren', 'Elder Maren', 5, 5, 7, 'lumen', 'rare', null, 'elder', ['Kindle'],
    'Kindle: heal your Lantern 4 and draw a card.', '"Sit. Drink your tea. Then save the island."',
    { onPlay: [{ op: 'healLantern', n: 4 }, { op: 'draw', n: 1 }] }),
  unit('keeper_odo', 'Beastkeeper Odo', 4, 4, 4, 'verdant', 'rare', null, 'keeper', ['Rally', 'Kindle'],
    'Kindle: your other units also gain +1 HP.', 'He has never met a monster he could not feed.',
    { onPlay: [{ op: 'buffOthers', atk: 1, hp: 1 }] }),
  unit('smith_brann', 'Smith Brann', 3, 5, 5, 'ember', 'uncommon', null, 'smith', ['Kindle'],
    'Kindle: allies in adjacent lanes gain Guard.', 'Measures twice. Hits it nine times.',
    { onPlay: [{ op: 'guardAdjacent' }] }),
  // ---- spells ----------------------------------------------------------
  spell('spell_fire', 'Cinder Bolt', 2, 'ember', 'common', 'spell_fire', 'anyUnit',
    'Deal 3 damage to a unit.', 'Point the hot end away from you.',
    [{ op: 'dmgTarget', n: 3 }]),
  spell('spell_frost', 'Hoarfrost', 2, 'tide', 'uncommon', 'spell_frost', 'enemyUnit',
    'Deal 1 damage to an enemy unit and Snare it (it skips its next strike).', 'The cold asks nothing. It simply stays.',
    [{ op: 'dmgTarget', n: 1 }, { op: 'snareTarget' }]),
  spell('spell_spark', 'Sparkshot', 1, 'lumen', 'common', 'spell_spark', 'lane',
    'Choose a lane: deal 2 damage to the enemy unit there, or to the enemy Lantern if the lane is empty.', 'A wink of light with a grudge.',
    [{ op: 'laneShot', n: 2 }]),
  spell('spell_heal', 'Rekindle', 2, 'lumen', 'common', 'spell_heal', 'none',
    'Heal your Lantern 4 and fully heal your units.', 'Cup your hands. Breathe. There.',
    [{ op: 'healLantern', n: 4 }, { op: 'healAllies', n: 99 }]),
  spell('spell_ward', 'Brass Ward', 1, 'neutral', 'uncommon', 'spell_ward', 'allyUnit',
    'Give a friendly unit +0/+3 and Guard.', 'Brann calls it a shield. It is mostly a lid.',
    [{ op: 'buffTarget', atk: 0, hp: 3, guard: true }]),
  spell('spell_gloam', 'Snuff Out', 2, 'gloam', 'uncommon', 'spell_gloam', 'allyUnit',
    'Sacrifice a friendly unit: it deals its ATK as damage to the unit opposite it. Draw a card.', 'Some lights are worth more as smoke.',
    [{ op: 'sacBlast' }, { op: 'draw', n: 1 }]),
  spell('spell_growth', 'Overgrowth', 2, 'verdant', 'common', 'spell_growth', 'allyUnit',
    'Give a friendly unit +1/+3.', 'The forest is generous to those who hold still.',
    [{ op: 'buffTarget', atk: 1, hp: 3 }]),
  spell('spell_return', 'Recall', 3, 'tide', 'common', 'spell_return', 'anyUnit',
    "Return a unit to its owner's hand.", 'The tide gives. The tide takes it back.',
    [{ op: 'bounceTarget' }]),
];

const TOKENS = {
  t_slimelet: unit('t_slimelet', 'Slimelet', 0, 2, 1, 'ember', 'common', 'slime', 'slime', [], '', ''),
  t_shadeling: unit('t_shadeling', 'Shadeling', 0, 2, 1, 'gloam', 'common', 'gloamling', 'gloamling', [], '', ''),
  t_spiderling: unit('t_spiderling', 'Spiderling', 0, 2, 1, 'verdant', 'common', 'spider', 'spider', [], '', ''),
  t_thornling: unit('t_thornling', 'Thornling', 0, 2, 2, 'verdant', 'common', 'thornmother', 'thornmother', [], '', ''),
};

export const CARDS = {};
const DEF = { '?': { id: '?', name: 'Unknown', type: 'unknown', cost: 99, kw: {} } };

function parseKw(list) {
  const kw = {};
  for (const k of list || []) {
    const m = /^([A-Za-z ]+?)(?:\s+(\d+))?$/.exec(k.trim());
    if (!m) continue;
    kw[m[1].toLowerCase().replace(/\s+/g, '')] = m[2] ? +m[2] : 1;
  }
  return kw;
}
for (const c of CARD_LIST) { c.kw = parseKw(c.keywords); CARDS[c.id] = c; DEF[c.id] = c; }
for (const id in TOKENS) { TOKENS[id].kw = {}; TOKENS[id].token = true; DEF[id] = TOKENS[id]; }
// `kw` is an internal lookup; keep it out of enumeration so host tooling sees clean card defs.
for (const id in DEF) Object.defineProperty(DEF[id], 'kw', { enumerable: false });

export function starterDeck() {
  return ['slime_meadow', 'gloamling_imp', 'boar_bristle', 'boar_bristle', 'crab_shell', 'spider_thicket', 'spider_thicket',
    'wolf_frost', 'wolf_frost', 'husk_hollow', 'husk_hollow', 'golem_stone', 'spell_fire', 'spell_growth', 'spell_spark'];
}

export function starterCollection() {
  const c = {};
  for (const id of starterDeck()) c[id] = (c[id] || 0) + 1;
  const extras = { slime_meadow: 1, gloamling_imp: 1, crab_shell: 1, shroom_spore: 1, tick_cinder: 2, bat_dusk: 1, wisp_bog: 1, treant_rootling: 1, spell_heal: 1, spell_return: 1, wickbearer: 1 };
  for (const id in extras) c[id] = (c[id] || 0) + extras[id];
  return c;
}

export function cardsForFamily(family) {
  return CARD_LIST.filter((c) => c.family === family).map((c) => c.id);
}

export function validateDeck(deck, collection) {
  const errors = [];
  if (!Array.isArray(deck)) return { ok: false, errors: ['Deck must be a list of card ids.'] };
  if (deck.length !== DECK_SIZE) errors.push(`A deck needs exactly ${DECK_SIZE} cards (it has ${deck.length}).`);
  const counts = {};
  for (const id of deck) counts[id] = (counts[id] || 0) + 1;
  for (const id in counts) {
    const d = CARDS[id];
    if (!d) { errors.push(`Unknown card: ${id}.`); continue; }
    if (d.rarity === 'legendary' && counts[id] > 1) errors.push(`Only 1 copy of the Legendary ${d.name} is allowed.`);
    else if (counts[id] > 2) errors.push(`At most 2 copies of ${d.name}.`);
    if (collection && counts[id] > (collection[id] || 0)) errors.push(`You own ${collection[id] || 0} of ${d.name} (deck has ${counts[id]}).`);
  }
  return { ok: errors.length === 0, errors };
}

export const OPPONENTS = {
  tavern_rook: {
    id: 'tavern_rook', name: 'Rook', title: 'Tavern Regular', difficulty: 1,
    deck: ['slime_meadow', 'slime_meadow', 'shroom_spore', 'shroom_spore', 'boar_bristle', 'boar_bristle', 'crab_shell', 'crab_shell',
      'treant_rootling', 'treant_rootling', 'bat_dusk', 'wolf_frost', 'husk_hollow', 'golem_stone', 'spell_heal'],
    rewardCards: ['slime_meadow', 'shroom_spore', 'boar_bristle', 'bat_dusk', 'spell_heal'],
    blurb: 'Plays for fun and for the stew. A gentle first game.',
  },
  fisher_pim: {
    id: 'fisher_pim', name: 'Pim', title: 'Marsh Fisher', difficulty: 2,
    deck: ['crab_shell', 'crab_shell', 'crab_reef', 'crab_reef', 'wolf_frost', 'wolf_frost', 'wolf_alpha', 'spell_frost',
      'spell_frost', 'spell_return', 'treant_rootling', 'wisp_bog', 'golem_stone', 'golem_stone', 'slime_meadow'],
    rewardCards: ['crab_shell', 'crab_reef', 'spell_frost', 'spell_return', 'wolf_frost'],
    blurb: 'Patient as low tide. Shells, frost and slow pressure.',
  },
  smith_brann: {
    id: 'smith_brann', name: 'Brann', title: 'Village Smith', difficulty: 2,
    deck: ['tick_cinder', 'tick_cinder', 'tick_ashburst', 'slime_ember', 'slime_ember', 'boar_charger', 'smith_brann', 'spell_fire',
      'spell_fire', 'golem_cinder', 'boar_bristle', 'boar_bristle', 'husk_hollow', 'husk_hollow', 'spell_ward'],
    rewardCards: ['tick_cinder', 'tick_ashburst', 'slime_ember', 'smith_brann', 'spell_ward', 'spell_fire'],
    blurb: 'Hits the table like an anvil. All fire, all the time.',
  },
  keeper_odo: {
    id: 'keeper_odo', name: 'Odo', title: 'Beastkeeper', difficulty: 3,
    deck: ['wolf_frost', 'wolf_frost', 'wolf_alpha', 'boar_bristle', 'boar_bristle', 'spider_thicket', 'spider_thicket', 'spider_brood',
      'keeper_odo', 'treant_rootling', 'boar_charger', 'boar_charger', 'husk_hollow', 'spell_growth', 'spell_fire'],
    rewardCards: ['wolf_alpha', 'spider_thicket', 'spider_brood', 'keeper_odo', 'spell_growth', 'boar_charger'],
    blurb: 'Fills the board with beasts, then rallies the pack.',
  },
  merchant_sil: {
    id: 'merchant_sil', name: 'Sil', title: 'Travelling Merchant', difficulty: 3,
    deck: ['wisp_bog', 'wisp_bog', 'wisp_storm', 'bat_dusk', 'bat_dusk', 'bat_blood', 'wickbearer', 'gloamling_imp',
      'spell_spark', 'spell_spark', 'spell_fire', 'spell_frost', 'spell_return', 'boar_charger', 'tick_ashburst'],
    rewardCards: ['wisp_bog', 'wisp_storm', 'bat_blood', 'wickbearer', 'spell_spark', 'tick_ashburst'],
    blurb: 'Tricks, wings and sparks. Never plays the lane you expect.',
  },
  elder_maren: {
    id: 'elder_maren', name: 'Maren', title: 'Village Elder', difficulty: 4,
    deck: ['treant_rootling', 'treant_rootling', 'treant_elder', 'wisp_bog', 'wisp_bog', 'wisp_storm', 'wisp_storm', 'elder_maren',
      'golem_stone', 'crab_shell', 'crab_shell', 'spell_heal', 'spell_fire', 'wickbearer', 'thornmother'],
    rewardCards: ['elder_maren', 'treant_elder', 'wisp_storm', 'golem_stone', 'shroom_miasma', 'thornmother'],
    blurb: 'Outlasts everyone. Her Lantern simply refuses to go out.',
  },
  champion_vex: {
    id: 'champion_vex', name: 'Vex', title: 'Tavern Champion', difficulty: 5,
    deck: ['gloamling_imp', 'gloamling_imp', 'gloamling_swarm', 'wraith_pale', 'wraith_pale', 'wraith_reaper', 'husk_hollow', 'husk_hollow',
      'husk_knight', 'bat_blood', 'spell_fire', 'spell_fire', 'spell_frost', 'bat_dusk', 'lanternking'],
    rewardCards: ['wraith_pale', 'wraith_reaper', 'husk_knight', 'gloamling_swarm', 'spell_gloam', 'golem_cinder', 'lanternking'],
    blurb: 'Undefeated since the Gloam came. Reads two turns ahead.',
  },
};

/* ===================================================================== *
 *  3. RULES ENGINE (pure, DOM-free)
 * ===================================================================== */

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rnd) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

function cloneUnit(u) {
  return { uid: u.uid, id: u.id, atk: u.atk, hp: u.hp, maxHp: u.maxHp, el: u.el, kw: u.kw, fresh: u.fresh, snare: u.snare, burn: u.burn };
}
function clonePlayer(p) {
  const b = p.board;
  return {
    hp: p.hp, embers: p.embers, maxEmbers: p.maxEmbers, turns: p.turns, fatigue: p.fatigue,
    deck: p.deck.slice(), hand: p.hand.slice(),
    board: [b[0] ? cloneUnit(b[0]) : null, b[1] ? cloneUnit(b[1]) : null, b[2] ? cloneUnit(b[2]) : null],
  };
}
/** Quiet copy of a match state (no log / events), used for search, previews and snapshots. */
function clone(s) {
  return {
    turn: s.turn, active: s.active, first: s.first, over: s.over, winner: s.winner, reason: s.reason, uid: s.uid,
    sim: true, names: s.names, log: null, events: null, rec: null,
    players: [clonePlayer(s.players[0]), clonePlayer(s.players[1])],
  };
}

function emit(s, e, text) {
  if (text) { s.log.push(text); if (s.log.length > 200) s.log.shift(); }
  if (s.events) { e.log = text || null; e.snap = clone(s); s.events.push(e); }
}
const lanternName = (s, pi) => (s.names[pi] === 'You' ? 'your Lantern' : `${s.names[pi]}'s Lantern`);
const uname = (u) => DEF[u.id].name;

/**
 * createMatch({ decks:[deckA, deckB], first?:0|1, seed?:number, names?:[a,b], quiet?:boolean, easyStart?:0|1 })
 * Returns a match state with turn 1 already begun for the first player.
 */
function createMatch(opts = {}) {
  const seed = opts.seed != null ? opts.seed >>> 0 : (Math.random() * 0xFFFFFFFF) >>> 0;
  const rnd = mulberry(seed);
  const decks = opts.decks || [starterDeck(), starterDeck()];
  const first = opts.first === 0 || opts.first === 1 ? opts.first : (rnd() < 0.5 ? 0 : 1);
  const s = {
    turn: 0, active: first, first, over: false, winner: null, reason: null, uid: 1,
    sim: !!opts.quiet, names: opts.names || ['Player 1', 'Player 2'], log: [], events: null, rec: null, seed,
    players: [0, 1].map((i) => {
      const n = i === first ? 4 : 5;
      let deck = decks[i].filter((id) => CARDS[id]);
      // Gentle mulligan: reshuffle (up to 4 times) if the opening hand has no cheap unit to play.
      for (let tries = 0; tries < 5; tries++) {
        deck = shuffle(deck.slice(), rnd);
        const open = deck.slice(-n);
        if (open.some((id) => DEF[id].cost <= 2 && DEF[id].type === 'unit')) break;
      }
      const hand = [];
      for (let k = 0; k < n && deck.length; k++) hand.push(deck.pop());
      if (opts.easyStart === i && !hand.some((id) => DEF[id].cost === 1 && DEF[id].type === 'unit')) {
        // Tutorial nicety: make sure there is something to play on the very first turn.
        const di = deck.findIndex((id) => DEF[id].cost === 1 && DEF[id].type === 'unit');
        if (di >= 0) {
          let hi = 0;
          for (let k = 1; k < hand.length; k++) if (DEF[hand[k]].cost > DEF[hand[hi]].cost) hi = k;
          const t = hand[hi]; hand[hi] = deck[di]; deck[di] = t;
        }
      }
      return { hp: LANTERN_HP, embers: 0, maxEmbers: 0, turns: 0, fatigue: 0, deck, hand, board: [null, null, null] };
    }),
  };
  if (!s.sim) s.log.push(`${s.names[first]} ${s.names[first] === 'You' ? 'go' : 'goes'} first.`);
  startTurn(s);
  return s;
}

function finish(s, winner, reason) {
  if (s.over) return;
  s.over = true; s.winner = winner; s.reason = reason;
  if (!s.sim) {
    const t = winner === -1 ? 'The match is a draw.' : `${s.names[winner]} ${s.names[winner] === 'You' ? 'win' : 'wins'}!`;
    emit(s, { t: 'end', winner }, t);
  }
}
function checkWin(s) {
  if (s.over) return true;
  const a = s.players[0].hp <= 0, b = s.players[1].hp <= 0;
  if (a && b) finish(s, s.active, 'lantern');
  else if (a) finish(s, 1, 'lantern');
  else if (b) finish(s, 0, 'lantern');
  return s.over;
}

function hurtLantern(s, pi, n, why) {
  if (n <= 0) return 0;
  s.players[pi].hp -= n;
  if (!s.sim) emit(s, { t: 'dmg', p: pi, lantern: true, n }, why || null);
  return n;
}
function healLantern(s, pi, n) {
  const p = s.players[pi];
  const h = Math.min(n, LANTERN_HP - p.hp);
  if (h <= 0) return 0;
  p.hp += h;
  if (!s.sim) emit(s, { t: 'heal', p: pi, lantern: true, n: h }, `${lanternName(s, pi)} is healed ${h}.`);
  return h;
}
function hurtUnit(s, pi, lane, n, why) {
  const u = s.players[pi].board[lane];
  if (!u || n <= 0) return 0;
  const dealt = Math.min(n, Math.max(u.hp, 0));
  u.hp -= n;
  if (!s.sim) emit(s, { t: 'dmg', p: pi, lane, n }, why || null);
  return dealt;
}
function makeUnit(s, d) {
  return { uid: s.uid++, id: d.id, atk: d.atk, hp: d.hp, maxHp: d.hp, el: d.element, kw: d.kw, fresh: true, snare: 0, burn: 0 };
}
function snareUnit(s, pi, lane) {
  const u = s.players[pi].board[lane];
  if (!u) return;
  u.snare = 1;
  if (!s.sim) emit(s, { t: 'snare', p: pi, lane }, `${uname(u)} is Snared.`);
}

function drawCard(s, pi) {
  const p = s.players[pi];
  if (!p.deck.length) {
    p.fatigue++;
    hurtLantern(s, pi, p.fatigue, s.sim ? null : `${s.names[pi]} ${s.names[pi] === 'You' ? 'have' : 'has'} no cards left: ${lanternName(s, pi)} gutters for ${p.fatigue}.`);
    return;
  }
  const id = p.deck.pop();
  if (p.hand.length >= HAND_MAX) {
    if (!s.sim) emit(s, { t: 'draw', p: pi, burned: id }, `${s.names[pi]}'s hand is full: ${DEF[id].name} burns away.`.replace("You's", 'Your'));
    return;
  }
  p.hand.push(id);
  if (!s.sim) emit(s, { t: 'draw', p: pi }, null);
}

function runFx(s, list, pi, lane, tgt) {
  const oi = 1 - pi, me = s.players[pi], op = s.players[oi];
  for (const f of list) {
    if (s.over) return;
    switch (f.op) {
      case 'dmgOpp':
        if (op.board[lane]) hurtUnit(s, oi, lane, f.n, s.sim ? null : `${uname(op.board[lane])} takes ${f.n}.`);
        break;
      case 'dmgAllEnemy':
        for (let l = 0; l < LANES; l++) if (op.board[l]) hurtUnit(s, oi, l, f.n, s.sim ? null : `${uname(op.board[l])} takes ${f.n}.`);
        break;
      case 'dmgEnemyLantern':
        hurtLantern(s, oi, f.n, s.sim ? null : `${lanternName(s, oi)} takes ${f.n}.`);
        break;
      case 'drain':
        hurtLantern(s, oi, f.n, s.sim ? null : `${lanternName(s, oi)} loses ${f.n} light.`);
        healLantern(s, pi, f.n);
        break;
      case 'healLantern': healLantern(s, pi, f.n); break;
      case 'healAllies':
        for (let l = 0; l < LANES; l++) {
          const u = me.board[l];
          if (u && u.hp < u.maxHp) {
            const h = Math.min(f.n, u.maxHp - u.hp); u.hp += h;
            if (!s.sim) emit(s, { t: 'heal', p: pi, lane: l, n: h }, null);
          }
        }
        break;
      case 'draw': for (let i = 0; i < f.n; i++) drawCard(s, pi); break;
      case 'summon': {
        const d = DEF[f.token];
        let lanes = [];
        if (f.where === 'same') { if (!me.board[lane]) lanes = [lane]; }
        else {
          const order = [lane - 1, lane + 1, lane - 2, lane + 2].filter((l) => l >= 0 && l < LANES && !me.board[l]);
          lanes = f.where === 'all' ? order.sort((a, b) => a - b) : order.slice(0, 1);
        }
        for (const l of lanes) {
          me.board[l] = makeUnit(s, d);
          if (!s.sim) emit(s, { t: 'summon', p: pi, lane: l }, `A ${d.name} appears.`);
        }
        break;
      }
      case 'snareOpp': if (op.board[lane]) snareUnit(s, oi, lane); break;
      case 'snareAllEnemy': for (let l = 0; l < LANES; l++) if (op.board[l]) snareUnit(s, oi, l); break;
      case 'buffOthers':
        for (let l = 0; l < LANES; l++) {
          const u = me.board[l];
          if (u && l !== lane) {
            u.atk += f.atk; u.hp += f.hp; u.maxHp += f.hp;
            if (!s.sim) emit(s, { t: 'buff', p: pi, lane: l }, null);
          }
        }
        break;
      case 'guardAdjacent':
        for (const l of [lane - 1, lane + 1]) {
          const u = me.board[l];
          if (u && !u.kw.guard) {
            u.kw = Object.assign({}, u.kw, { guard: 1 });
            if (!s.sim) emit(s, { t: 'buff', p: pi, lane: l }, `${uname(u)} gains Guard.`);
          }
        }
        break;
      // ---- targeted spell effects ----
      case 'dmgTarget': {
        const u = s.players[tgt.pi].board[tgt.lane];
        if (u) hurtUnit(s, tgt.pi, tgt.lane, f.n, s.sim ? null : `${uname(u)} takes ${f.n}.`);
        break;
      }
      case 'snareTarget': if (s.players[tgt.pi].board[tgt.lane]) snareUnit(s, tgt.pi, tgt.lane); break;
      case 'laneShot':
        if (op.board[lane]) hurtUnit(s, oi, lane, f.n, s.sim ? null : `${uname(op.board[lane])} takes ${f.n}.`);
        else hurtLantern(s, oi, f.n, s.sim ? null : `${lanternName(s, oi)} takes ${f.n}.`);
        break;
      case 'buffTarget': {
        const u = s.players[tgt.pi].board[tgt.lane];
        if (!u) break;
        u.atk += f.atk; u.hp += f.hp; u.maxHp += f.hp;
        if (f.guard && !u.kw.guard) u.kw = Object.assign({}, u.kw, { guard: 1 });
        if (!s.sim) emit(s, { t: 'buff', p: tgt.pi, lane: tgt.lane }, null);
        break;
      }
      case 'sacBlast': {
        const u = s.players[tgt.pi].board[tgt.lane];
        if (!u) break;
        const n = u.atk, foe = 1 - tgt.pi, v = s.players[foe].board[tgt.lane];
        u.hp = 0;
        if (v) hurtUnit(s, foe, tgt.lane, n, s.sim ? null : `${uname(v)} takes ${n}.`);
        resolveDeaths(s);
        break;
      }
      case 'bounceTarget': {
        const P = s.players[tgt.pi], u = P.board[tgt.lane];
        if (!u) break;
        const d = DEF[u.id];
        if (!s.sim) emit(s, { t: 'bounce', p: tgt.pi, lane: tgt.lane }, null);
        P.board[tgt.lane] = null;
        if (!d.token && P.hand.length < HAND_MAX) P.hand.push(u.id);
        if (!s.sim) emit(s, { t: 'draw', p: tgt.pi, quiet: true }, d.token ? `${d.name} vanishes.` : `${d.name} returns to hand.`);
        break;
      }
      default: break;
    }
  }
}

function resolveDeaths(s) {
  for (let guard = 0; guard < 24; guard++) {
    let found = false;
    for (let k = 0; k < 2; k++) {
      const pi = k === 0 ? s.active : 1 - s.active;
      const P = s.players[pi];
      for (let l = 0; l < LANES; l++) {
        const u = P.board[l];
        if (u && u.hp <= 0) {
          found = true;
          if (!s.sim) emit(s, { t: 'death', p: pi, lane: l }, `${uname(u)} is snuffed out.`);
          P.board[l] = null;
          const d = DEF[u.id];
          if (d.onDeath) runFx(s, d.onDeath, pi, l, null);
        }
      }
    }
    if (!found) break;
  }
}

function strike(s, pi, lane) {
  const oi = 1 - pi;
  const u = s.players[pi].board[lane];
  const d = s.players[oi].board[lane];
  if (d && !u.kw.flying) {
    const adv = hasAdv(u.el, d.el);
    let dmg = u.atk + (adv ? 1 : 0) - (d.kw.guard ? 1 : 0);
    if (dmg < 0) dmg = 0;
    const hpBefore = d.hp;
    const over = u.kw.pierce && dmg > hpBefore ? dmg - hpBefore : 0;
    if (s.rec) s.rec.push({ lane, kind: 'unit', dmg, adv, kill: dmg >= hpBefore, pierce: over, guard: !!d.kw.guard });
    if (!s.sim) emit(s, { t: 'strike', p: pi, lane, target: 'unit' }, `${uname(u)} strikes ${uname(d)} for ${dmg}${adv ? ' ▲' : ''}${d.kw.guard ? ' (Guard)' : ''}`);
    let total = hurtUnit(s, oi, lane, dmg, null);
    if (over > 0) total += hurtLantern(s, oi, over, s.sim ? null : `${over} pierces through to ${lanternName(s, oi)}.`);
    if (u.kw.burn && d.hp > 0) {
      d.burn = Math.max(d.burn, u.kw.burn);
      if (!s.sim) emit(s, { t: 'burn', p: oi, lane }, null);
    }
    if (u.kw.leech && total > 0) healLantern(s, pi, total);
  } else {
    const dmg = u.atk + (u.kw.ranged && !d ? 1 : 0);
    if (s.rec) s.rec.push({ lane, kind: 'lantern', dmg, adv: false, kill: false, pierce: 0, guard: false });
    if (dmg <= 0) return;
    if (!s.sim) emit(s, { t: 'strike', p: pi, lane, target: 'lantern' }, `${uname(u)} strikes ${lanternName(s, oi)} for ${dmg}`);
    hurtLantern(s, oi, dmg, null);
    if (u.kw.leech) healLantern(s, pi, dmg);
  }
}

function combatPhase(s) {
  const pi = s.active, P = s.players[pi];
  for (let l = 0; l < LANES && !s.over; l++) {
    const u = P.board[l];
    if (!u || u.snare || (u.fresh && !u.kw.swift)) continue;
    strike(s, pi, l);
    resolveDeaths(s);
    checkWin(s);
  }
}
function endCleanup(s) {
  const P = s.players[s.active];
  for (let l = 0; l < LANES; l++) { const u = P.board[l]; if (u) { u.fresh = false; u.snare = 0; } }
}
function tickBurn(s, pi) {
  const P = s.players[pi];
  for (let l = 0; l < LANES; l++) {
    const u = P.board[l];
    if (u && u.burn) {
      const n = u.burn; u.burn = 0;
      hurtUnit(s, pi, l, n, s.sim ? null : `${uname(u)} burns for ${n}.`);
    }
  }
  resolveDeaths(s);
}
function startTurn(s) {
  const pi = s.active, P = s.players[pi];
  s.turn++; P.turns++;
  P.maxEmbers = Math.min(P.turns, EMBER_CAP) + (pi !== s.first && P.turns === 1 ? RULES.secondEmber : 0);
  P.embers = P.maxEmbers;
  if (!s.sim) emit(s, { t: 'turn', p: pi }, `Turn ${s.turn}: ${s.names[pi]}.`);
  tickBurn(s, pi);
  if (checkWin(s)) return;
  drawCard(s, pi);
  checkWin(s);
}
function endTurn(s) {
  combatPhase(s);
  if (s.over) return;
  endCleanup(s);
  if (s.turn >= TURN_CAP) {
    const a = s.players[0].hp, b = s.players[1].hp;
    finish(s, a > b ? 0 : b > a ? 1 : -1, 'cap');
    return;
  }
  s.active = 1 - s.active;
  startTurn(s);
}

/** Legal plays for the active player (no 'end'). dedupe=true collapses identical cards in hand. */
function playActions(s, dedupe) {
  const out = [];
  if (s.over) return out;
  const pi = s.active, P = s.players[pi], O = s.players[1 - pi];
  const seen = dedupe ? {} : null;
  for (let i = 0; i < P.hand.length; i++) {
    const id = P.hand[i], d = DEF[id];
    if (d.cost > P.embers) continue;
    if (seen) { if (seen[id]) continue; seen[id] = 1; }
    if (d.type === 'unit') {
      for (let l = 0; l < LANES; l++) if (!P.board[l]) out.push({ type: 'play', hand: i, lane: l });
    } else if (d.type === 'spell') {
      const t = d.target;
      if (t === 'none') out.push({ type: 'play', hand: i });
      else if (t === 'lane') { for (let l = 0; l < LANES; l++) out.push({ type: 'play', hand: i, lane: l }); }
      else {
        if (t === 'enemyUnit' || t === 'anyUnit') for (let l = 0; l < LANES; l++) if (O.board[l]) out.push({ type: 'play', hand: i, target: { side: 'enemy', lane: l } });
        if (t === 'allyUnit' || t === 'anyUnit') for (let l = 0; l < LANES; l++) if (P.board[l]) out.push({ type: 'play', hand: i, target: { side: 'ally', lane: l } });
      }
    }
  }
  return out;
}
function legalActions(s) {
  if (s.over) return [];
  const out = playActions(s, false);
  out.push({ type: 'end' });
  return out;
}
function sameAction(a, b) {
  if (!a || !b || a.type !== b.type) return false;
  if (a.type !== 'play') return true;
  if (a.hand !== b.hand) return false;
  if ((a.lane ?? null) !== (b.lane ?? null)) return false;
  const ta = a.target || null, tb = b.target || null;
  if (!ta !== !tb) return false;
  return !ta || (ta.side === tb.side && ta.lane === tb.lane);
}

function doPlay(s, a) {
  const pi = s.active, P = s.players[pi];
  const id = P.hand[a.hand], d = DEF[id];
  P.hand.splice(a.hand, 1);
  P.embers -= d.cost;
  if (d.type === 'unit') {
    P.board[a.lane] = makeUnit(s, d);
    if (!s.sim) emit(s, { t: 'play', p: pi, id, kind: 'unit', lane: a.lane }, `${s.names[pi]} ${s.names[pi] === 'You' ? 'play' : 'plays'} ${d.name}.`);
    if (d.onPlay) runFx(s, d.onPlay, pi, a.lane, null);
  } else {
    const tgt = a.target ? { pi: a.target.side === 'ally' ? pi : 1 - pi, lane: a.target.lane } : null;
    if (!s.sim) {
      const tu = tgt ? s.players[tgt.pi].board[tgt.lane] : null;
      emit(s, { t: 'play', p: pi, id, kind: 'spell', lane: a.lane ?? (tgt ? tgt.lane : null), tp: tgt ? tgt.pi : null },
        `${s.names[pi]} ${s.names[pi] === 'You' ? 'cast' : 'casts'} ${d.name}${tu ? ' on ' + uname(tu) : ''}.`);
    }
    runFx(s, d.fx, pi, a.lane ?? (tgt ? tgt.lane : 0), tgt);
  }
  resolveDeaths(s);
  checkWin(s);
}

/**
 * applyAction(state, action) — mutates and returns the state. Throws on an illegal action.
 * Actions: {type:'play',hand,lane?,target?:{side:'ally'|'enemy',lane}} | {type:'end'} | {type:'concede',player?}
 */
function applyAction(s, a) {
  if (s.over) throw new Error('Kindle: the match is over');
  if (!a || typeof a !== 'object') throw new Error('Kindle: bad action');
  if (a.type === 'end') { endTurn(s); return s; }
  if (a.type === 'concede') { finish(s, 1 - (a.player === 0 || a.player === 1 ? a.player : s.active), 'concede'); return s; }
  if (a.type === 'play') {
    const legal = playActions(s, false).find((x) => sameAction(x, a));
    if (!legal) throw new Error('Kindle: illegal play ' + JSON.stringify(a));
    doPlay(s, legal);
    return s;
  }
  throw new Error('Kindle: unknown action type ' + a.type);
}

/** What would `pi`'s units do if their combat happened now (pi = active) or on their next turn. */
function previewCombat(s, pi) {
  const lanes = [null, null, null];
  const before = [s.players[0].hp, s.players[1].hp];
  if (s.over) return { lanes, before, hp: before, lethal: false, dies: false };
  const src = s.players[pi].board;
  const c = clone(s);
  if (c.active !== pi) {
    c.active = pi;
    for (const u of c.players[pi].board) if (u) u.fresh = false;
    tickBurn(c, pi); checkWin(c);
  }
  c.rec = [];
  if (!c.over) combatPhase(c);
  for (const r of c.rec) lanes[r.lane] = r;
  for (let l = 0; l < LANES; l++) {
    const u = src[l];
    if (u && !lanes[l]) lanes[l] = { lane: l, wait: u.snare ? 'snared' : (u.fresh && !u.kw.swift && s.active === pi) ? 'fresh' : 'none' };
  }
  return { lanes, before, hp: [c.players[0].hp, c.players[1].hp], lethal: c.over && c.winner === pi, dies: c.over && c.winner === 1 - pi };
}

/* ===================================================================== *
 *  4. AI (heuristic search over the turn's play sequences)
 * ===================================================================== */

const AI_LEVELS = {
  1: { cap: 300, noise: 70, waste: 0.35, ply2: 0, cap2: 0 },
  2: { cap: 700, noise: 26, waste: 0.1, ply2: 0, cap2: 0 },
  3: { cap: 1500, noise: 0, waste: 0, ply2: 0, cap2: 0 },
  4: { cap: 1800, noise: 0, waste: 0, ply2: 3, cap2: 220 },
  5: { cap: 2200, noise: 0, waste: 0, ply2: 6, cap2: 420 },
};

function unitValue(u, opp) {
  const a = u.atk, k = u.kw;
  let v = 5 + a * 5 + u.hp * 3;
  if (k.guard) v += 2 + u.hp * 0.6;
  if (k.leech) v += a * 2;
  if (k.flying) v += a * 3;
  if (k.pierce) v += a;
  if (k.burn) v += k.burn * 3;
  if (k.ranged) v += 1.5;
  if (u.snare) v -= a * 2.5;
  if (!opp || k.flying) v += a * 3;
  else if (hasAdv(u.el, opp.el)) v += 2;
  if (u.burn) v -= Math.min(u.burn, u.hp) * 3;
  const d = DEF[u.id];
  if (d.onDeath) v += 2;
  return v;
}
function hpValue(h) { return h * 11 - (h < 7 ? (7 - h) * (7 - h) * 1.6 : 0); }
function staticEval(s, me) {
  const A = s.players[me], B = s.players[1 - me];
  let v = hpValue(A.hp) - hpValue(B.hp);
  for (let l = 0; l < LANES; l++) {
    const mu = A.board[l], ou = B.board[l];
    if (mu) v += unitValue(mu, ou);
    if (ou) v -= unitValue(ou, mu);
  }
  v += (A.hand.length - B.hand.length) * 4;
  return v;
}
function terminalScore(s, me) {
  if (s.winner === me) return 10000 - s.turn;
  if (s.winner === -1) return -2000;
  return -10000 + s.turn;
}
/** Score for `me` of a state reached after me's end-of-turn combat (opponent to act next). */
function evalAfter(e, me) {
  if (e.over) return terminalScore(e, me);
  const opp = 1 - me;
  const p = clone(e);
  p.active = opp;
  tickBurn(p, opp);
  if (!checkWin(p)) combatPhase(p);
  if (p.over) return terminalScore(p, me) * 0.9;
  let v = 0.4 * staticEval(e, me) + 0.6 * staticEval(p, me);
  // Lantern margin after their free strikes: leave room for Swift units and burn spells.
  const margin = p.players[me].hp;
  if (margin <= 3) v -= (4 - margin) * 14;
  // Threat: do my survivors have lethal on the following turn?
  let mine = 0;
  const A = p.players[me], B = p.players[opp];
  for (let l = 0; l < LANES; l++) {
    const u = A.board[l];
    if (u && (!B.board[l] || u.kw.flying)) mine += u.atk + (u.kw.ranged && !B.board[l] ? 1 : 0);
  }
  if (mine >= B.hp) v += 45;
  return v;
}
function endCombatOnly(s) { combatPhase(s); if (!s.over) endCleanup(s); }

function stateKey(s) {
  let k = s.players[0].hp + ',' + s.players[1].hp + ',' + s.players[s.active].embers + '|' + s.players[s.active].hand.slice().sort().join(',') + '|' + s.players[1 - s.active].hand.length;
  for (let p = 0; p < 2; p++) for (let l = 0; l < LANES; l++) {
    const u = s.players[p].board[l];
    k += u ? `|${u.id}.${u.atk}.${u.hp}.${u.maxHp}.${u.fresh ? 1 : 0}${u.snare ? 1 : 0}${u.burn}${u.kw.guard ? 'g' : ''}` : '|_';
  }
  return k;
}

function aiSearch(root, me, cap) {
  const out = [];
  const seen = new Set();
  let nodes = 0;
  const rec = (s, seq) => {
    nodes++;
    const e = clone(s);
    if (!e.over) endCombatOnly(e);
    out.push({ seq, score: evalAfter(e, me), end: e });
    if (s.over || nodes >= cap) return;
    const acts = playActions(s, true);
    if (acts.length > 1) acts.sort((a, b) => DEF[s.players[me].hand[b.hand]].cost - DEF[s.players[me].hand[a.hand]].cost);
    for (const a of acts) {
      if (nodes >= cap) break;
      const n = clone(s);
      doPlay(n, a);
      const key = stateKey(n);
      if (seen.has(key)) continue;
      seen.add(key);
      rec(n, seq.concat([a]));
    }
  };
  rec(root, []);
  return out;
}

/** Plan the active player's whole turn. Returns an action list ending with {type:'end'}. */
function planTurn(real, level, rnd) {
  const cfg = AI_LEVELS[Math.max(1, Math.min(5, level | 0))] || AI_LEVELS[3];
  rnd = rnd || Math.random;
  const me = real.active, opp = 1 - me;
  const root = clone(real);
  // Hidden information: the planner never sees its own draw order or the opponent's actual hand —
  // it deals the opponent a plausible hand from the cards it has not seen yet.
  root.players[me].deck = root.players[me].deck.map(() => '?');
  const O = root.players[opp];
  const pool = shuffle(O.hand.concat(O.deck), rnd);
  const hn = O.hand.length;
  O.hand = pool.slice(0, hn); O.deck = pool.slice(hn);

  let cands = aiSearch(root, me, cfg.cap);
  let best = cands[0];
  for (const c of cands) if (c.score > best.score) best = c;
  if (best.score > 5000 && !(cfg.waste && rnd() < cfg.waste * 0.5)) return best.seq.concat([{ type: 'end' }]);

  if (cfg.waste && rnd() < cfg.waste) {
    const lazy = cands.filter((c) => c.seq.length <= 1);
    if (lazy.length) cands = lazy;
  }
  if (cfg.noise) {
    best = null; let bs = -Infinity;
    for (const c of cands) { const v = c.score + (rnd() * 2 - 1) * cfg.noise; if (v > bs) { bs = v; best = c; } }
  } else if (cfg.ply2) {
    const top = cands.slice().sort((a, b) => b.score - a.score).slice(0, cfg.ply2);
    let bs = -Infinity;
    for (const c of top) {
      let v = c.score;
      if (!c.end.over && c.score > -5000) {
        const t = clone(c.end);
        t.active = opp;
        startTurn(t);
        let reply;
        if (t.over) reply = terminalScore(t, opp);
        else {
          reply = -Infinity;
          for (const r of aiSearch(t, opp, cfg.cap2)) if (r.score > reply) reply = r.score;
        }
        v = 0.35 * c.score - 0.65 * reply;
      }
      if (v > bs) { bs = v; best = c; }
    }
  }
  return best.seq.concat([{ type: 'end' }]);
}

/** Play one complete AI turn on a state (used by headless simulations). */
function aiTurn(s, level, rnd) {
  const me = s.active;
  let plan = null, guard = 0;
  while (!s.over && s.active === me && guard++ < 40) {
    if (!plan || !plan.length) plan = planTurn(s, level, rnd);
    const a = plan.shift();
    const handBefore = s.players[me].hand.length;
    applyAction(s, a);
    if (a.type === 'play' && s.players[me].hand.length > handBefore - 1) plan = null; // drew cards: re-plan
  }
  return s;
}

export const CardEngine = {
  createMatch, legalActions, applyAction, clone, previewCombat, planTurn, aiTurn, autoBuildDeck: (c) => autoBuildDeck(c),
  rules: RULES,
  constants: { LANTERN_HP, LANES, DECK_SIZE, HAND_MAX, EMBER_CAP, TURN_CAP },
};

/* ===================================================================== *
 *  5. SHARED UI HELPERS
 * ===================================================================== */

let SPEED = 1;
/** Animation speed multiplier. 1 = normal, 0 = instant & fully synchronous (for automated play). */
export function setCardSpeed(mult) {
  const m = Number(mult);
  SPEED = Number.isFinite(m) && m >= 0 ? m : 1;
  for (const k of ['match', 'builder']) if (ACTIVE[k] && ACTIVE[k].el) ACTIVE[k].el.style.setProperty('--cg-speed', String(SPEED));
}

const ACTIVE = { match: null, builder: null };

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** Escape text and wrap its numbers so CSS can set them in a crisp numeral font (pixel fonts blur 3/8, 5/S...). */
const nz = (t) => esc(t).replace(/\d+/g, '<span class="cg-n">$&</span>');

const BITS = {
  sword: ['......##', '.....###', '....###.', '#..###..', '.####...', '..##....', '.#.##...', '#...#...'],
  heart: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  lantern: ['..###..', '..#.#..', '.#####.', '.#.#.#.', '.#.#.#.', '.#####.', '..###..'],
  swift: ['...##', '..##.', '.##..', '#####', '..##.', '.##..', '##...'],
  guard: ['#######', '#######', '#######', '#######', '.#####.', '..###..', '...#...'],
  pierce: ['...####', '....###', '...####', '..###.#', '.###...', '###....', '##.....'],
  leech: ['..#..', '..#..', '.###.', '.###.', '#####', '#####', '.###.'],
  burn: ['..#...', '..##..', '.###..', '.####.', '######', '######', '.####.'],
  ranged: ['..###..', '.#...#.', '#..#..#', '#.###.#', '#..#..#', '.#...#.', '..###..'],
  flying: ['#.....#', '##...##', '###.###', '.#####.', '..#.#..'],
  lastlight: ['..#..', '.###.', '..#..', '#####', '#####', '#####', '#####'],
  kindle: ['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...'],
  rally: ['#####.', '######', '#####.', '#.....', '#.....', '#.....', '#.....'],
  snare: ['#..#..#', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '#..#..#'],
  ember: ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'],
  // element glyphs
  el_ember: ['...#....', '...##...', '..###.#.', '.####.##', '.#######', '########', '.######.', '..####..'],
  el_verdant: ['.....###', '...#####', '..######', '.######.', '.#####..', '######..', '#.###...', '#.......'],
  el_tide: ['...#....', '..###...', '..###...', '.#####..', '.#####..', '#######.', '#######.', '.#####..'],
  el_lumen: ['#..#..#', '.#####.', '.#####.', '#######', '.#####.', '.#####.', '#..#..#'],
  el_gloam: ['..####.', '.###...', '###....', '###....', '###....', '.###...', '..####.'],
  el_neutral: ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'],
  spell: ['...#...', '#..#..#', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '#..#..#', '...#...'],
};
const ICON_CACHE = {};
function icon(name, extra) {
  let svg = ICON_CACHE[name];
  if (!svg) {
    const rows = BITS[name] || BITS.ember;
    let d = '';
    for (let y = 0; y < rows.length; y++) {
      const r = rows[y];
      for (let x = 0; x < r.length; x++) {
        if (r[x] !== '#') continue;
        let x2 = x; while (x2 + 1 < r.length && r[x2 + 1] === '#') x2++;
        d += `M${x} ${y}h${x2 - x + 1}v1h-${x2 - x + 1}z`;
        x = x2;
      }
    }
    svg = ICON_CACHE[name] = `viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
  }
  return `<svg class="cg-ico cg-ico-${name}${extra ? ' ' + extra : ''}" ${svg}`;
}

function cssColor(el, name, fallback) {
  try {
    const v = getComputedStyle(el).getPropertyValue(name).trim();
    return v || fallback;
  } catch (_) { return fallback; }
}

function drawFallback(c, def, rootEl) {
  const S = 16;
  c.width = S; c.height = S;
  const g = c.getContext('2d');
  const col = cssColor(rootEl || document.documentElement, '--el-' + def.element, ELEMENT_COLORS[def.element] || '#c8c2b4');
  g.fillStyle = '#17121f'; g.fillRect(0, 0, S, S);
  g.globalAlpha = 0.16; g.fillStyle = col; g.fillRect(0, 0, S, S);
  g.globalAlpha = 0.22; g.fillRect(1, 1, S - 2, S - 2);
  g.globalAlpha = 1;
  const rows = def.type === 'spell' ? BITS.spell : BITS['el_' + def.element] || BITS.el_neutral;
  const ox = Math.floor((S - rows[0].length) / 2), oy = Math.floor((S - rows.length) / 2);
  g.fillStyle = 'rgba(0,0,0,.45)';
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) if (rows[y][x] === '#') g.fillRect(ox + x + 1, oy + y + 1, 1, 1);
  g.fillStyle = col;
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) if (rows[y][x] === '#') g.fillRect(ox + x, oy + y, 1, 1);
}

function artCanvas(def, getArt, rootEl) {
  const c = document.createElement('canvas');
  c.className = 'cg-art';
  let src = null;
  try { src = getArt ? getArt(def.art) : null; } catch (_) { src = null; }
  if (src && src.width > 0 && src.height > 0) {
    c.width = src.width; c.height = src.height;
    try { c.getContext('2d').drawImage(src, 0, 0); } catch (_) { drawFallback(c, def, rootEl); c.classList.add('cg-art-fallback'); }
  } else { drawFallback(c, def, rootEl); c.classList.add('cg-art-fallback'); }
  return c;
}

function kwChips(def, kwMap, opts) {
  // Icons for the keywords of a card / unit. opts.board => only the ones that still matter in play.
  const order = ['flying', 'swift', 'guard', 'pierce', 'leech', 'burn', 'ranged', 'rally', 'kindle', 'lastlight'];
  const kw = Object.assign({}, def.kw, kwMap || {});
  let out = '';
  for (const k of order) {
    if (!kw[k]) continue;
    if (opts && opts.board && (k === 'rally' || k === 'kindle' || (k === 'swift' && !opts.fresh))) continue;
    out += `<span class="cg-kwi cg-kwi-${k}">${icon(k)}${k === 'burn' ? `<i>${kw[k]}</i>` : ''}</span>`;
  }
  return out;
}

/** Inner HTML of a card face (hand, deck builder). The art canvas is mounted separately. */
function cardFaceHTML(def) {
  const isUnit = def.type === 'unit';
  return `<span class="cg-c-cost">${def.cost}</span>` +
    `<span class="cg-c-el">${icon('el_' + def.element)}</span>` +
    `<span class="cg-artbox"></span>` +
    `<span class="cg-c-name"><span>${esc(def.name)}</span></span>` +
    `<span class="cg-c-kw">${isUnit ? kwChips(def) : '<span class="cg-c-spell">Spell</span>'}</span>` +
    (isUnit
      ? `<span class="cg-c-stats"><span class="cg-atk">${icon('sword')}${def.atk}</span><span class="cg-hp">${icon('heart')}${def.hp}</span></span>`
      : `<span class="cg-c-stats cg-c-stats-spell"><span>${nz(shortSpell(def))}</span></span>`);
}
function shortSpell(def) {
  const m = { spell_fire: '3 dmg', spell_frost: '1 + Snare', spell_spark: '2 in lane', spell_heal: 'Heal 4', spell_ward: '+3 HP, Guard', spell_gloam: 'Sacrifice', spell_growth: '+1/+3', spell_return: 'Return' };
  return m[def.id] || '';
}
function cardLabel(def) {
  return `${def.name}, cost ${def.cost}, ${ELEMENT_NAMES[def.element]} ${def.type}` +
    (def.type === 'unit' ? `, ${def.atk} attack, ${def.hp} health` : '') +
    (def.keywords.length ? ', ' + def.keywords.join(', ') : '') + (def.text ? '. ' + def.text : '');
}

/** Detail view for the inspector panel: def + optional live unit. */
function inspectHTML(def, u, extra) {
  const kw = Object.assign({}, def.kw, u ? u.kw : null);
  let lines = '';
  for (const k of ['swift', 'guard', 'pierce', 'leech', 'burn', 'ranged', 'flying', 'rally', 'kindle', 'lastlight']) {
    if (!kw[k]) continue;
    const K = KEYWORDS[k];
    const nm = k === 'burn' ? `Burn ${kw[k]}` : K.name;
    const tx = k === 'burn' ? K.text.replace('N', kw[k]) : K.text;
    if ((k === 'kindle' || k === 'lastlight') && def.text) continue; // the card text already spells it out
    lines += `<div class="cg-i-kw">${icon(k)}<b>${nz(nm)}</b> ${nz(tx)}</div>`;
  }
  if (u) {
    if (u.snare) lines += `<div class="cg-i-kw cg-i-status">${icon('snare')}${STATUS_TEXT.snare}</div>`;
    if (u.burn) lines += `<div class="cg-i-kw cg-i-status">${icon('burn')}${nz(`Burning ${u.burn}: takes ${u.burn} at the start of its turn.`)}</div>`;
    if (u.fresh && !kw.swift) lines += `<div class="cg-i-kw cg-i-status">${STATUS_TEXT.fresh}</div>`;
  }
  const atk = u ? u.atk : def.atk, hp = u ? u.hp : def.hp;
  const atkC = u && u.atk > def.atk ? ' cg-up' : '';
  const hpC = u ? (u.hp < u.maxHp ? ' cg-down' : u.maxHp > def.hp ? ' cg-up' : '') : '';
  const beats = BEATS[def.element];
  return `<div class="cg-i-head cg-r-${def.rarity}"><span class="cg-c-cost">${def.cost}</span><span class="cg-i-name">${esc(def.name)}</span></div>` +
    `<div class="cg-i-type"><span class="cg-el-txt cg-el-${def.element}">${icon('el_' + def.element)}${ELEMENT_NAMES[def.element]}</span> ${def.token ? 'Token' : def.rarity} ${def.type}` +
    (def.type === 'unit' ? ` <span class="cg-i-stats"><span class="cg-atk${atkC}">${icon('sword')}${atk}</span> <span class="cg-hp${hpC}">${icon('heart')}${hp}${u && u.hp < u.maxHp ? '/' + u.maxHp : ''}</span></span>` : '') + `</div>` +
    (extra ? `<div class="cg-i-extra">${nz(extra)}</div>` : '') +
    (def.text ? `<div class="cg-i-text">${nz(def.text)}</div>` : '') + lines +
    (beats && def.type === 'unit' ? `<div class="cg-i-adv">▲ ${nz('+1')} damage vs ${ELEMENT_NAMES[beats]} units</div>` : '') +
    (def.flavor ? `<div class="cg-i-flavor">${esc(def.flavor)}</div>` : '');
}

const RULES_LIST = [
  ['Goal:', 'snuff the enemy Lantern (16 HP).'],
  ['Embers', 'pay for cards: turn 1 gives 1, turn 2 gives 2 ... up to 7. They refill every turn.'],
  ['Units', 'go in an empty lane on your side. Spells happen at once.'],
  ['End Turn:', 'your units strike, left to right. A unit hits the enemy unit opposite it, or the Lantern if that lane is empty. The defender does not hit back.'],
  ['', 'New units rest for a turn (unless Swift).'],
  ['Elements ▲ (+1 damage):', 'Ember ▸ Verdant ▸ Tide ▸ Ember. Lumen and Gloam hurt each other.'],
  ['', 'Draw 1 card a turn, hand limit 7. An empty deck burns your Lantern. After turn 30 the brighter Lantern wins.'],
  ['Going second:', 'you start with an extra card and 1 bonus Ember.'],
  ['Keys:', '1-7 pick a card, E ends the turn, Esc cancels.'],
];
const RULES_HTML = `<div class="cg-rules-cols"><div><h3>How to play Kindle</h3><ul>` +
  RULES_LIST.map(([h, t]) => `<li>${h ? `<b>${nz(h)}</b> ` : ''}${nz(t)}</li>`).join('') +
  `</ul></div><div><h3>Keywords</h3><ul class="cg-rules-kw">` +
  ['swift', 'guard', 'pierce', 'leech', 'burn', 'ranged', 'flying', 'rally', 'kindle', 'lastlight']
    .map((k) => `<li>${icon(k)}<b>${KEYWORDS[k].name}${k === 'burn' ? ' N' : ''}</b> ${nz(KEYWORDS[k].text)}</li>`).join('') +
  `<li>${icon('snare')}<b>Snared</b> Skips its next strike.</li></ul></div></div>`;

const TUTORIAL_HINTS = {
  start: 'Welcome to Kindle! Snuff the enemy Lantern to win. Pick a card you can afford: its cost is paid in Embers.',
  lane: 'Now pick a glowing lane. A unit guards its lane and strikes whatever stands opposite.',
  played: 'Units strike by themselves when you End Turn. New ones rest a turn. The badge on each unit shows its next strike.',
  element: 'Elements: Ember ▸ Verdant ▸ Tide ▸ Ember, and Lumen ↔ Gloam. A ▲ on a strike means +1 damage.',
  end: 'Out of plays? Press End Turn (E). Your Embers refill and grow by one each turn.',
};

function focusIsOurs(root) {
  const a = document.activeElement;
  return !a || a === document.body || root.contains(a);
}

/* ===================================================================== *
 *  6. MATCH UI
 * ===================================================================== */

/**
 * startCardMatch({ root, playerDeck, opponentId, getArt, sfx, tutorial, onEnd, seed?, first?, difficulty? })
 * Returns a controller: { el, state(), actions(), act(a), concede(), isOver(), destroy() }.
 * onEnd({win, draw, turns}) fires after the player dismisses the result screen (or act({type:'continue'})).
 */
export function startCardMatch(opts = {}) {
  const hostEl = opts.root || document.body;
  if (ACTIVE.match) ACTIVE.match.destroy();
  if (ACTIVE.builder) ACTIVE.builder.destroy();

  const opp = OPPONENTS[opts.opponentId] || OPPONENTS.tavern_rook;
  const level = Math.max(1, Math.min(5, opts.difficulty || opp.difficulty));
  let pdeck = Array.isArray(opts.playerDeck) ? opts.playerDeck.filter((id) => CARDS[id]) : [];
  if (pdeck.length < 5) pdeck = starterDeck();
  const seed = opts.seed != null ? opts.seed >>> 0 : (Math.random() * 0xFFFFFFFF) >>> 0;
  const aiRnd = mulberry(seed ^ 0x9E3779B9);
  const first = opts.first === 0 || opts.first === 1 ? opts.first : (opts.tutorial ? 0 : undefined);
  const state = createMatch({ decks: [pdeck, opp.deck], first, seed, names: ['You', opp.name], easyStart: opts.tutorial ? 0 : undefined });
  state.events = [];

  const getArt = typeof opts.getArt === 'function' ? opts.getArt : null;
  const sfx = (n) => { try { if (opts.sfx) opts.sfx(n); } catch (_) { /* host audio problems are not ours */ } };

  let view = clone(state);
  let sel = null;            // selected hand index
  let busy = false;          // animating or opponent acting
  let destroyed = false;
  let modal = null;          // { el, kind, restore }
  let aiPlan = null;
  let hint = null;
  let lastFoePlay = null;
  let concedeArmed = false;
  let ended = false;
  const hintsSeen = {};
  const timers = new Set();
  const inspMap = new WeakMap();

  // ---------- DOM ----------
  const el = document.createElement('div');
  el.className = 'cg-root cg-match';
  el.setAttribute('role', 'application');
  el.setAttribute('aria-label', 'Kindle card match against ' + opp.name);
  el.style.setProperty('--cg-speed', String(SPEED));
  el.innerHTML =
    `<div class="cg-table">` +
      `<div class="cg-panel cg-foe"><div class="cg-pbody"></div></div>` +
      `<div class="cg-board">` +
        `<div class="cg-row cg-row-foe"></div>` +
        `<div class="cg-mid"><div class="cg-logline" role="status" aria-live="polite"></div><button type="button" class="cg-btn btn cg-cast" hidden>Cast</button></div>` +
        `<div class="cg-row cg-row-me"></div>` +
      `</div>` +
      `<div class="cg-loghist" aria-hidden="true"></div>` +
      `<div class="cg-panel cg-me"><div class="cg-pbody"></div></div>` +
      `<div class="cg-info"><div class="cg-hint" hidden><span class="cg-hint-text"></span><button type="button" class="cg-btn btn cg-hint-ok">Got it</button></div><div class="cg-inspect"></div></div>` +
      `<div class="cg-bottom"><div class="cg-hand"></div><button type="button" class="cg-btn btn cg-end"><span class="cg-end-label">End Turn</span><span class="cg-end-sub"></span></button></div>` +
      `<div class="cg-menu"><button type="button" class="cg-btn btn cg-rules-btn" aria-label="Rules">?</button><button type="button" class="cg-btn btn cg-concede">Concede</button></div>` +
    `</div>`;
  const $ = (q) => el.querySelector(q);
  const tableEl = $('.cg-table');
  const panelEls = [$('.cg-me'), $('.cg-foe')];
  const rowEls = [$('.cg-row-me'), $('.cg-row-foe')];
  const handEl = $('.cg-hand');
  const endBtn = $('.cg-end');
  const castBtn = $('.cg-cast');
  const logEl = $('.cg-logline');
  const histEl = $('.cg-loghist');
  const inspEl = $('.cg-inspect');
  const hintEl = $('.cg-hint');
  const concedeBtn = $('.cg-concede');
  const rulesBtn = $('.cg-rules-btn');

  const slotEls = [[], []];
  for (const side of [1, 0]) {
    for (let l = 0; l < LANES; l++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cg-slot ' + (side === 0 ? 'cg-slot-me' : 'cg-slot-foe');
      b.dataset.side = side; b.dataset.lane = l;
      b.innerHTML = '<span class="cg-slot-body"></span>';
      b.addEventListener('click', () => onSlot(side, l));
      rowEls[side].appendChild(b);
      slotEls[side][l] = b;
    }
  }

  // ---------- helpers ----------
  const later = (fn, ms) => {
    if (SPEED === 0 || ms <= 0) { fn(); return; }
    const id = setTimeout(() => { timers.delete(id); if (!destroyed) fn(); }, ms * SPEED);
    timers.add(id);
  };
  const canAct = () => !destroyed && !busy && !modal && !state.over && state.active === 0;
  const myActions = () => (canAct() ? playActions(state, false) : []);
  function playableSet() {
    const set = {};
    if (state.active === 0 && !state.over) for (const a of playActions(state, false)) set[a.hand] = true;
    return set;
  }

  function setInspect(html, cls) {
    inspEl.className = 'cg-inspect' + (cls ? ' ' + cls : '');
    inspEl.innerHTML = html;
  }
  function defaultInspect() {
    if (sel != null && state.players[0].hand[sel]) { setInspect(inspectHTML(DEF[state.players[0].hand[sel]], null, 'Selected: choose where to play it.')); return; }
    if (lastFoePlay && state.active === 1) { setInspect(inspectHTML(DEF[lastFoePlay], null, opp.name + ' played:')); return; }
    setInspect(`<div class="cg-i-idle"><b>${esc(opp.name)}</b> · ${esc(opp.title)}<br>` +
      (state.over ? 'The match is over.' : state.active === 0 ? 'Pick a card, then a lane. Focus or hover any card to read it.' : `${esc(opp.name)} is thinking...`) + `</div>`);
  }
  function inspectFor(target) {
    const info = inspMap.get(target);
    if (!info) return false;
    setInspect(inspectHTML(info.def, info.unit, info.extra));
    return true;
  }
  el.addEventListener('focusin', (e) => { const t = e.target.closest && e.target.closest('.cg-card,.cg-slot'); if (t && !inspectFor(t)) defaultInspect(); });
  el.addEventListener('mouseover', (e) => { const t = e.target.closest && e.target.closest('.cg-card,.cg-slot'); if (t) inspectFor(t); });

  const shown = [];          // engine log lines in the order the player has seen them (animation-synced)
  function setLog(text, transient) {
    if (!text) return;
    logEl.innerHTML = nz(text);
    if (!transient) { shown.push(text); if (shown.length > 12) shown.shift(); }
  }
  function renderHist() {
    const tail = shown.slice(-5, -1);
    histEl.innerHTML = `<div class="cg-turnno cg-n">Turn ${view.turn}<span>/${TURN_CAP}</span></div>` + tail.map((t) => `<div>${nz(t)}</div>`).join('');
  }

  // ---------- rendering ----------
  function panelHTML(pi, pv) {
    const p = view.players[pi];
    let pips = '';
    for (let i = 0; i < EMBER_CAP; i++) pips += `<i class="cg-pipe${i < p.embers ? ' cg-on' : i < p.maxEmbers ? ' cg-spent' : ''}"></i>`;
    let proj = '';
    if (pv && pv.hp[pi] !== p.hp) {
      const to = Math.max(0, pv.hp[pi]);
      proj = `<span class="cg-proj ${to < p.hp ? 'cg-proj-down' : 'cg-proj-up'}${to <= 0 ? ' cg-proj-dead' : ''}">→${to}</span>`;
    }
    const tag = !view.over && view.active === pi ? `<span class="cg-turn-tag">${pi === 0 ? 'your turn' : 'their turn'}</span>` : '';
    return `<div class="cg-p-name">${esc(pi === 0 ? 'You' : opp.name)}${tag}</div>` +
      `<div class="cg-p-hp${p.hp <= 5 ? ' cg-low' : ''}">${icon('lantern')}<b>${Math.max(0, p.hp)}</b>${proj}</div>` +
      `<div class="cg-p-embers">${pips}<span class="cg-p-embnum">${p.embers}/${p.maxEmbers}</span></div>` +
      `<div class="cg-p-counts cg-n">Hand ${p.hand.length} · Deck ${p.deck.length}</div>`;
  }
  function pvHTML(r, mine) {
    if (!r) return '';
    if (r.wait) {
      if (r.wait === 'none') return '';
      return `<span class="cg-pv cg-pv-wait">${r.wait === 'snared' ? icon('snare') : 'zz'}</span>`;
    }
    if (r.kind === 'lantern') return `<span class="cg-pv cg-pv-lantern">${icon('lantern')}${r.dmg}</span>`;
    return `<span class="cg-pv cg-pv-unit${r.kill ? ' cg-pv-kill' : ''}">${icon('sword')}${r.dmg}${r.adv ? '<i class="cg-adv">▲</i>' : ''}${r.kill ? '<i class="cg-ko">KO</i>' : ''}${r.pierce ? `<i class="cg-pv-pierce">+${icon('lantern')}${r.pierce}</i>` : ''}</span>`;
  }
  function renderSlot(side, l, pv) {
    const b = slotEls[side][l];
    const body = b.firstChild;
    const u = view.players[side].board[l];
    const who = side === 0 ? 'Your' : 'Enemy';
    if (!u) {
      body.innerHTML = `<span class="cg-slot-empty">${l + 1}</span>`;
      b.classList.add('cg-empty');
      b.setAttribute('aria-label', `${who} lane ${l + 1}: empty`);
      inspMap.delete(b);
      return;
    }
    const d = DEF[u.id];
    b.classList.remove('cg-empty');
    const atkC = u.atk > d.atk ? ' cg-up' : u.atk < d.atk ? ' cg-down' : '';
    const hpC = u.hp < u.maxHp ? ' cg-down' : u.maxHp > d.hp ? ' cg-up' : '';
    let status = '';
    if (u.snare) status += `<span class="cg-st cg-st-snare">${icon('snare')}</span>`;
    if (u.burn) status += `<span class="cg-st cg-st-burn">${icon('burn')}${u.burn}</span>`;
    const r = pv ? pv.lanes[l] : null;
    body.innerHTML =
      `<span class="cg-unit cg-el-${u.el} cg-r-${d.rarity}${u.fresh && !u.kw.swift ? ' cg-fresh' : ''}${u.snare ? ' cg-snared' : ''}">` +
        `<span class="cg-u-name">${esc(d.name)}</span>` +
        `<span class="cg-u-mid"><span class="cg-artbox"></span><span class="cg-u-kws">${kwChips(d, u.kw, { board: true, fresh: u.fresh })}</span>${status ? `<span class="cg-u-status">${status}</span>` : ''}</span>` +
        `<span class="cg-u-stats"><span class="cg-atk${atkC}">${icon('sword')}${u.atk}</span><span class="cg-u-el">${icon('el_' + u.el)}</span><span class="cg-hp${hpC}">${icon('heart')}${Math.max(0, u.hp)}</span></span>` +
      `</span>` + pvHTML(r, side === 0);
    body.querySelector('.cg-artbox').appendChild(artCanvas(d, getArt, el));
    let pvText = '';
    if (r && !r.wait) pvText = r.kind === 'lantern' ? `. Will strike the Lantern for ${r.dmg}` : `. Will strike for ${r.dmg}${r.adv ? ' with advantage' : ''}${r.kill ? ', a kill' : ''}`;
    else if (r && r.wait === 'fresh') pvText = '. Resting this turn';
    else if (r && r.wait === 'snared') pvText = '. Snared';
    b.setAttribute('aria-label', `${who} lane ${l + 1}: ${d.name}, ${u.atk} attack, ${u.hp} health${pvText}`);
    inspMap.set(b, { def: d, unit: u });
  }
  function renderHand() {
    const act = document.activeElement;
    const hadFocus = act && handEl.contains(act) ? +act.dataset.hand : -1;
    const playable = playableSet();
    const P = view.players[0];
    handEl.textContent = '';
    P.hand.forEach((id, i) => {
      const d = DEF[id];
      const b = document.createElement('button');
      b.type = 'button';
      const ok = !!playable[i] && !busy;
      b.className = `cg-card cg-el-${d.element} cg-r-${d.rarity} cg-t-${d.type}` + (ok ? ' cg-playable' : ' cg-unplayable') + (sel === i ? ' cg-selected' : '') + (d.cost > P.embers ? ' cg-costly' : '');
      b.dataset.hand = i;
      b.innerHTML = cardFaceHTML(d) + `<span class="cg-c-key">${i + 1}</span>`;
      b.querySelector('.cg-artbox').appendChild(artCanvas(d, getArt, el));
      b.setAttribute('aria-label', cardLabel(d) + (ok ? '. Playable' : '. Not playable now'));
      if (!ok) b.setAttribute('aria-disabled', 'true');
      b.setAttribute('aria-pressed', sel === i ? 'true' : 'false');
      b.addEventListener('click', () => onCard(i));
      inspMap.set(b, { def: d });
      handEl.appendChild(b);
    });
    handEl.dataset.count = P.hand.length;
    if (hadFocus >= 0) {
      const t = handEl.children[Math.min(hadFocus, handEl.children.length - 1)] || endBtn;
      t.focus({ preventScroll: true });
    }
  }
  function currentTargets() {
    // Map of legal targets for the selected card: { 'side:lane': action } and/or cast action.
    const out = { slots: {}, cast: null };
    if (sel == null) return out;
    for (const a of myActions()) {
      if (a.hand !== sel) continue;
      const d = DEF[state.players[0].hand[sel]];
      if (d.type === 'unit') out.slots['0:' + a.lane] = a;
      else if (a.target) out.slots[(a.target.side === 'ally' ? 0 : 1) + ':' + a.target.lane] = a;
      else if (a.lane != null) out.slots['1:' + a.lane] = a;
      else out.cast = a;
    }
    return out;
  }
  function renderTargets() {
    const t = currentTargets();
    for (const side of [0, 1]) for (let l = 0; l < LANES; l++) {
      const on = !!t.slots[side + ':' + l];
      slotEls[side][l].classList.toggle('cg-target', on);
    }
    el.classList.toggle('cg-selecting', sel != null);
    if (t.cast) {
      castBtn.hidden = false;
      castBtn.textContent = 'Cast ' + DEF[state.players[0].hand[sel]].name;
      logEl.hidden = true;
    } else { castBtn.hidden = true; logEl.hidden = false; }
    for (const c of handEl.children) {
      const on = +c.dataset.hand === sel;
      c.classList.toggle('cg-selected', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  function renderAll(live) {
    // live = show strike previews computed from the real state (not during animations)
    const pvMe = live && !state.over ? previewCombat(state, 0) : null;
    const pvFoe = live && !state.over ? previewCombat(state, 1) : null;
    // Lantern projections: what my End Turn does (to both lanterns), and what their board threatens.
    let projMe = null, projFoe = null;
    if (pvMe && state.active === 0) { projFoe = pvMe; if (pvMe.hp[0] !== pvMe.before[0]) projMe = pvMe; }
    panelEls[0].firstChild.innerHTML = panelHTML(0, projMe);
    panelEls[1].firstChild.innerHTML = panelHTML(1, projFoe);
    panelEls[0].classList.toggle('cg-active', view.active === 0 && !view.over);
    panelEls[1].classList.toggle('cg-active', view.active === 1 && !view.over);
    const threat = pvFoe && state.active === 0 ? pvFoe.before[0] - pvFoe.hp[0] : 0;
    if (threat > 0) {
      const t = document.createElement('div');
      t.className = 'cg-p-threat' + (pvFoe.dies ? ' cg-p-threat-dead' : '');
      t.innerHTML = nz(pvFoe.dies ? `Incoming ${threat}: lethal!` : `Incoming ${threat} next turn`);
      panelEls[0].firstChild.appendChild(t);
    }
    for (let l = 0; l < LANES; l++) { renderSlot(0, l, pvMe); renderSlot(1, l, pvFoe); }
    renderHand();
    renderTargets();
    renderHist();
    const mine = state.active === 0 && !state.over;
    endBtn.classList.toggle('cg-off', !mine || busy);
    endBtn.setAttribute('aria-disabled', !mine || busy ? 'true' : 'false');
    const lethal = !!(pvMe && pvMe.lethal && mine);
    endBtn.classList.toggle('cg-lethal', lethal);
    const anyPlay = mine && !busy && Object.keys(playableSet()).length > 0;
    endBtn.classList.toggle('cg-ready', mine && !busy && !anyPlay);
    endBtn.querySelector('.cg-end-label').textContent = state.over ? 'Match over' : mine ? 'End Turn' : opp.name + "'s turn";
    const dealt = pvMe && mine ? pvMe.before[1] - pvMe.hp[1] : 0;
    endBtn.querySelector('.cg-end-sub').innerHTML = nz(lethal ? 'Winning blow!' : !mine ? '' : dealt > 0 ? `Lantern -${dealt}` : anyPlay ? '' : 'no plays left');
    el.classList.toggle('cg-busy', busy);
    el.classList.toggle('cg-myturn', mine);
  }

  function animate(node, cls) {
    if (!node || SPEED === 0) return;
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
    later(() => node.classList.remove(cls), 420);
  }
  function floatText(node, text, kind) {
    if (!node || SPEED === 0) return;
    const f = document.createElement('span');
    f.className = 'cg-float cg-float-' + kind;
    f.textContent = text;
    node.appendChild(f);
    later(() => f.remove(), 800);
  }
  const SPELL_SFX = { spell_fire: 'fire', spell_frost: 'frost', spell_spark: 'spark', spell_heal: 'heal', spell_ward: 'buff', spell_gloam: 'gloam', spell_growth: 'buff', spell_return: 'cardFlip' };

  function eventTime(e) {
    switch (e.t) {
      case 'play': return e.kind === 'unit' ? (e.p === 1 ? 520 : 260) : (e.p === 1 ? 620 : 240);
      case 'summon': return 180;
      case 'strike': return 220;
      case 'dmg': return 230;
      case 'heal': case 'buff': case 'snare': return 170;
      case 'death': return 240;
      case 'bounce': return 200;
      case 'draw': return e.p === 0 && !e.quiet ? 150 : 0;
      case 'turn': return 260;
      default: return 0;
    }
  }
  function showEvent(e) {
    view = e.snap;
    renderAll(false);
    if (e.log) setLog(e.log);
    switch (e.t) {
      case 'play': {
        const d = DEF[e.id];
        if (e.p === 1) { lastFoePlay = e.id; setInspect(inspectHTML(d, null, opp.name + ' played:')); }
        if (e.kind === 'unit') { sfx('cardPlay'); animate(slotEls[e.p][e.lane].firstChild, 'cg-a-enter'); break; }
        sfx(SPELL_SFX[d.art] || 'cardPlay');
        if (e.lane != null) animate(slotEls[e.tp != null ? e.tp : 1 - e.p][e.lane], 'cg-a-cast');
        break;
      }
      case 'summon': animate(slotEls[e.p][e.lane].firstChild, 'cg-a-enter'); break;
      case 'strike': sfx('cardHit'); animate(slotEls[e.p][e.lane].firstChild, e.p === 0 ? 'cg-a-up' : 'cg-a-down'); break;
      case 'dmg':
        if (e.lantern) { animate(panelEls[e.p], 'cg-a-hit'); floatText(panelEls[e.p], '-' + e.n, 'dmg'); }
        else { animate(slotEls[e.p][e.lane].firstChild, 'cg-a-hit'); floatText(slotEls[e.p][e.lane], '-' + e.n, 'dmg'); }
        break;
      case 'heal':
        sfx('heal');
        floatText(e.lantern ? panelEls[e.p] : slotEls[e.p][e.lane], '+' + e.n, 'heal');
        break;
      case 'buff': sfx('buff'); animate(slotEls[e.p][e.lane].firstChild, 'cg-a-buff'); break;
      case 'snare': sfx('frost'); animate(slotEls[e.p][e.lane].firstChild, 'cg-a-buff'); break;
      case 'death': animate(slotEls[e.p][e.lane].firstChild, 'cg-a-die'); break;
      case 'bounce': sfx('cardFlip'); animate(slotEls[e.p][e.lane].firstChild, 'cg-a-die'); break;
      case 'draw': if (e.p === 0 && !e.quiet) { sfx('cardDraw'); animate(handEl.lastElementChild, 'cg-a-enter'); } break;
      case 'turn': sfx('cardFlip'); animate(panelEls[e.p], 'cg-a-turn'); break;
      default: break;
    }
  }
  function playEvents(evs, done) {
    if (destroyed) return;
    if (SPEED === 0 || !evs.length) {
      for (const e of evs) if (e.t === 'play' && e.p === 1) lastFoePlay = e.id;
      view = clone(state);
      for (const e of evs) if (e.log) setLog(e.log);
      done();
      return;
    }
    // Keep one batch (a whole combat + the start of the next turn) to about 2.5 seconds.
    let total = 0;
    for (const e of evs) total += eventTime(e);
    const scale = total > 2500 ? 2500 / total : 1;
    let i = 0;
    const step = () => {
      if (destroyed) return;
      if (i >= evs.length) { view = clone(state); done(); return; }
      const e = evs[i++];
      showEvent(e);
      const d = eventTime(e) * scale;
      if (d > 0 && SPEED > 0) later(step, d); else step();
    };
    step();
  }
  function run(action, done) {
    state.events = [];
    applyAction(state, action);
    const evs = state.events;
    state.events = [];
    playEvents(evs, done);
    return evs;
  }

  // ---------- focus ----------
  function focusDefault() {
    if (destroyed || modal || !focusIsOurs(el)) return;
    const c = handEl.querySelector('.cg-playable');
    (c || endBtn).focus({ preventScroll: true });
  }

  // ---------- tutorial hints ----------
  function showHint(key, replace) {
    if (!opts.tutorial || hintsSeen[key] || destroyed) return;
    if (hint && !replace) return; // never talk over a hint that is still on screen
    hintsSeen[key] = true;
    hint = TUTORIAL_HINTS[key];
    hintEl.querySelector('.cg-hint-text').innerHTML = nz(hint);
    hintEl.hidden = false;
    el.classList.add('cg-has-hint');
  }
  function hideHint() {
    if (!hint) return;
    const had = hintEl.contains(document.activeElement);
    hint = null; hintEl.hidden = true; el.classList.remove('cg-has-hint');
    if (had) focusDefault();
  }
  $('.cg-hint-ok').addEventListener('click', () => { sfx('uiClick'); hideHint(); });
  function turnHints() {
    if (!opts.tutorial || state.over || state.active !== 0) return;
    if (!hintsSeen.start) { showHint('start'); return; }
    const any = Object.keys(playableSet()).length > 0;
    if (hintsSeen.played && !any && !hintsSeen.end) { showHint('end'); return; }
    if (hintsSeen.played && !hintsSeen.element && state.players[0].turns >= 3 && any) showHint('element');
  }

  // ---------- flow ----------
  function settle() {
    // Called when control returns to the human (or the match ended).
    if (destroyed) return;
    if (state.over) { busy = false; renderAll(false); defaultInspect(); showResult(); return; }
    if (state.active === 1) { busy = true; renderAll(false); defaultInspect(); later(aiStep, 520); return; }
    busy = false; aiPlan = null;
    renderAll(true);
    defaultInspect();
    turnHints();
    focusDefault();
  }
  function aiStep() {
    if (destroyed) return;
    if (state.over || state.active !== 1) { settle(); return; }
    if (!aiPlan || !aiPlan.length) aiPlan = planTurn(state, level, aiRnd);
    const a = aiPlan.shift();
    const before = state.players[1].hand.length;
    run(a, () => {
      if (a.type === 'play' && state.players[1].hand.length > before - 1) aiPlan = null;
      if (state.over || state.active !== 1) settle(); else later(aiStep, 260);
    });
  }
  function perform(action) {
    if (!canAct()) return false;
    const legal = action.type === 'end' || action.type === 'concede' ? action : playActions(state, false).find((x) => sameAction(x, action));
    if (!legal) return false;
    const d = legal.type === 'play' ? DEF[state.players[0].hand[legal.hand]] : null;
    sel = null; busy = true;
    if (hint && (hint === TUTORIAL_HINTS.lane || hint === TUTORIAL_HINTS.start || legal.type === 'end')) hideHint();
    run(legal, () => {
      if (d && d.type === 'unit' && !state.over && state.active === 0) showHint('played', true);
      settle();
    });
    return true;
  }
  function deny(msg) {
    sfx('uiError');
    if (msg) setLog(msg, true);
    animate(endBtn.parentNode, 'cg-a-deny');
  }
  function cancelSel(refocus) {
    if (sel == null) return;
    const i = sel;
    sel = null;
    renderTargets();
    sfx('uiClick');
    setLog('Cancelled.', true);
    if (refocus && handEl.children[i]) handEl.children[i].focus({ preventScroll: true });
    else defaultInspect();
  }
  function selectCard(i, viaKey) {
    if (destroyed || modal) return;
    const P = state.players[0];
    if (i < 0 || i >= P.hand.length) return;
    const d = DEF[P.hand[i]];
    const btn = handEl.children[i];
    if (btn) { if (viaKey) btn.focus({ preventScroll: true }); inspectFor(btn); }
    if (!canAct()) { if (state.active !== 0 && !state.over) deny('Wait for your turn.'); return; }
    if (sel === i) { cancelSel(false); return; }
    if (d.cost > P.embers) { deny(`${d.name} costs ${d.cost} Embers. You have ${P.embers}.`); return; }
    const acts = playActions(state, false).filter((a) => a.hand === i);
    if (!acts.length) { deny(d.type === 'unit' ? 'No empty lane on your side.' : 'No valid target for ' + d.name + '.'); return; }
    sel = i;
    sfx('uiClick');
    renderTargets();
    showHint('lane', hint === TUTORIAL_HINTS.start);
    setLog(d.type === 'unit' ? `${d.name}: choose a lane.` : d.target === 'none' ? `${d.name}: press Cast.` : `${d.name}: choose a target.`, true);
    // Move focus to the first legal target so one more press plays it.
    const t = currentTargets();
    if (t.cast) castBtn.focus({ preventScroll: true });
    else {
      const first = el.querySelector('.cg-slot.cg-target');
      if (first) first.focus({ preventScroll: true });
    }
  }
  function onCard(i) { selectCard(i, false); }
  function onSlot(side, l) {
    if (destroyed) return;
    const b = slotEls[side][l];
    if (sel == null) { if (!inspectFor(b)) defaultInspect(); return; }
    const a = currentTargets().slots[side + ':' + l];
    if (!a) { deny('Not a valid target. Press Escape to cancel.'); return; }
    perform(a);
  }
  castBtn.addEventListener('click', () => { const a = currentTargets().cast; if (a) perform(a); });
  function endTurnClick() {
    if (!canAct()) { deny(state.active !== 0 && !state.over ? 'Wait for your turn.' : null); return; }
    sfx('uiClick');
    perform({ type: 'end' });
  }
  endBtn.addEventListener('click', endTurnClick);

  function resetConcede() { concedeArmed = false; concedeBtn.textContent = 'Concede'; concedeBtn.classList.remove('cg-armed'); }
  concedeBtn.addEventListener('click', () => {
    if (state.over || destroyed) return;
    if (!concedeArmed) {
      concedeArmed = true; concedeBtn.textContent = 'Sure?'; concedeBtn.classList.add('cg-armed'); sfx('uiClick');
      const id = setTimeout(() => { timers.delete(id); resetConcede(); }, 3500); timers.add(id);
      return;
    }
    resetConcede();
    doConcede();
  });
  function doConcede() {
    if (state.over || destroyed) return false;
    for (const id of timers) clearTimeout(id);
    timers.clear();
    sel = null; busy = false; aiPlan = null;
    state.events = [];
    applyAction(state, { type: 'concede', player: 0 });
    state.events = [];
    view = clone(state);
    setLog('You concede the match.');
    settle();
    return true;
  }

  // ---------- modals ----------
  function openModal(kind, html, buttons) {
    closeModal(true);
    const m = document.createElement('div');
    m.className = 'cg-modal cg-modal-' + kind;
    m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    m.innerHTML = `<div class="cg-modal-box"><div class="cg-modal-body">${html}</div><div class="cg-modal-btns"></div></div>`;
    const row = m.querySelector('.cg-modal-btns');
    let firstBtn = null;
    for (const b of buttons) {
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'cg-btn btn' + (b.cls ? ' ' + b.cls : ''); x.textContent = b.label;
      x.addEventListener('click', b.fn);
      row.appendChild(x);
      if (!firstBtn) firstBtn = x;
    }
    const restore = el.contains(document.activeElement) ? document.activeElement : null;
    tableEl.inert = true;
    el.appendChild(m);
    modal = { el: m, kind, restore };
    if (firstBtn && focusIsOurs(el)) firstBtn.focus({ preventScroll: true });
    return m;
  }
  function closeModal(silent) {
    if (!modal) return;
    const m = modal;
    modal = null;
    m.el.remove();
    tableEl.inert = false;
    if (!silent) {
      if (m.restore && el.contains(m.restore)) m.restore.focus({ preventScroll: true }); else focusDefault();
    }
  }
  rulesBtn.addEventListener('click', () => {
    sfx('uiClick');
    openModal('rules', RULES_HTML, [{ label: 'Close', cls: 'cg-close', fn: () => { sfx('uiClick'); closeModal(); } }]);
  });
  function result() {
    return { win: state.winner === 0, draw: state.winner === -1, turns: state.turn };
  }
  function showResult() {
    if (ended) return;
    ended = true;
    const r = result();
    sfx(r.win ? 'win' : 'lose');
    const title = r.win ? 'Victory!' : r.draw ? 'Draw' : 'Defeat';
    const why = state.reason === 'concede' ? 'You conceded the match.' :
      state.reason === 'cap' ? (r.draw ? `Turn ${TURN_CAP} reached with the Lanterns level.` : `Turn ${TURN_CAP} reached: the brighter Lantern wins.`) :
        r.win ? `${opp.name}'s Lantern is snuffed out.` : 'Your Lantern is snuffed out.';
    openModal('result ' + (r.win ? 'cg-win' : r.draw ? 'cg-draw' : 'cg-lose'),
      `<h2 class="cg-result-title">${title}</h2><p>${nz(why)}</p>` +
      `<p class="cg-result-stats">${icon('lantern')} ${nz(`You ${Math.max(0, state.players[0].hp)} · ${opp.name} ${Math.max(0, state.players[1].hp)} · ${state.turn} turns`)}</p>`,
      [{ label: 'Continue', cls: 'cg-continue', fn: finishMatch }]);
  }
  function finishMatch() {
    if (destroyed) return;
    const r = result();
    sfx('uiClick');
    destroy();
    if (typeof opts.onEnd === 'function') opts.onEnd(r);
  }

  // ---------- keyboard ----------
  function onKey(ev) {
    if (destroyed || ev.ctrlKey || ev.metaKey || ev.altKey || ev.defaultPrevented) return;
    const k = ev.key;
    const eat = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    if (modal) { if (k === 'Escape' && modal.kind === 'rules') { eat(); closeModal(); } return; }
    if (k === 'Escape') { if (sel != null) { eat(); cancelSel(true); } return; }
    if (k === 'e' || k === 'E') { eat(); endTurnClick(); return; }
    if (k.length === 1 && k >= '1' && k <= '7') {
      const i = +k - 1;
      if (i < state.players[0].hand.length) { eat(); selectCard(i, true); }
    }
  }
  window.addEventListener('keydown', onKey, true);

  // ---------- teardown ----------
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const id of timers) clearTimeout(id);
    timers.clear();
    window.removeEventListener('keydown', onKey, true);
    el.remove();
    if (ACTIVE.match === ctl) ACTIVE.match = null;
  }

  // ---------- agent / controller API ----------
  function unitInfo(u) {
    if (!u) return null;
    const d = DEF[u.id];
    const kws = [];
    for (const k in u.kw) if (KEYWORDS[k] && k !== 'kindle' && k !== 'rally') kws.push(k === 'burn' ? 'Burn ' + u.kw[k] : KEYWORDS[k].name);
    return { id: u.id, name: d.name, atk: u.atk, hp: u.hp, maxHp: u.maxHp, element: u.el, keywords: kws, text: d.text || '', fresh: !!u.fresh, snared: !!u.snare, burn: u.burn };
  }
  function pvInfo(pv) {
    return pv.lanes.map((r) => (!r ? null : r.wait ? { strikes: false, why: r.wait } : { strikes: true, target: r.kind, dmg: r.dmg, advantage: !!r.adv, kills: !!r.kill, pierce: r.pierce || 0 }));
  }
  function agentState() {
    const P = state.players[0], O = state.players[1];
    const playable = playableSet();
    const pvMe = previewCombat(state, 0), pvFoe = previewCombat(state, 1);
    return {
      active: true, mode: 'match', over: state.over,
      result: !state.over ? null : state.winner === 0 ? 'win' : state.winner === -1 ? 'draw' : 'lose',
      busy: busy || !!(modal && modal.kind === 'rules'), yourTurn: canAct(), turn: state.turn, turnCap: TURN_CAP,
      opponent: { id: opp.id, name: opp.name, difficulty: level },
      you: {
        lantern: P.hp, embers: P.embers, maxEmbers: P.maxEmbers, deck: P.deck.length,
        hand: P.hand.map((id, i) => { const d = DEF[id]; return { index: i, id, name: d.name, type: d.type, cost: d.cost, atk: d.atk, hp: d.hp, element: d.element, keywords: d.keywords.slice(), text: d.text, target: d.type === 'spell' ? d.target : 'lane', playable: !!playable[i] && canAct() }; }),
        board: P.board.map(unitInfo),
      },
      foe: { lantern: O.hp, embers: O.embers, maxEmbers: O.maxEmbers, deck: O.deck.length, hand: O.hand.length, board: O.board.map(unitInfo) },
      preview: {
        yourStrikes: pvInfo(pvMe), foeStrikes: pvInfo(pvFoe),
        foeLanternAfterEndTurn: pvMe.hp[1], yourLanternAfterFoeStrikes: pvFoe.hp[0], lethal: pvMe.lethal,
      },
      log: state.log.slice(-8),
      hint,
    };
  }
  function agentActions() {
    if (destroyed) return [];
    if (state.over) return [{ type: 'continue' }];
    if (!canAct()) return [];
    return legalActions(state).concat([{ type: 'concede' }]);
  }
  function agentAct(a) {
    if (destroyed) return false;
    const list = agentActions();
    if (typeof a === 'number') a = list[a];
    if (!a || typeof a !== 'object') return false;
    if (a.type === 'continue') { if (!state.over) return false; if (!ended) showResult(); finishMatch(); return true; }
    if (modal && modal.kind === 'rules') closeModal(true);
    if (a.type === 'concede') return doConcede();
    if (!canAct()) return false;
    if (a.type === 'end') return perform({ type: 'end' });
    if (a.type === 'play') return perform(a);
    return false;
  }

  const ctl = {
    el, destroy,
    state: agentState, actions: agentActions, act: agentAct,
    concede: doConcede,
    isOver: () => state.over,
    suggest: () => (canAct() ? planTurn(state, 3, mulberry(state.turn * 7919 + 13)) : []),
    _engineState: state,
    _refresh: () => { view = clone(state); settle(); },
  };
  ACTIVE.match = ctl;
  hostEl.appendChild(el);
  for (const line of state.log) setLog(line);
  settle();
  return ctl;
}

/* ===================================================================== *
 *  7. DECK BUILDER
 * ===================================================================== */

// Rough card strength (win-rate points above/below average in random-deck AI tournaments).
const CARD_POWER = {
  lanternking: 5.2, warden: 4.5, boar_charger: 3.3, tick_ashburst: 2.8, spider_thicket: 2.5, wraith_reaper: 2.4,
  spell_fire: 2.3, spell_growth: 2.3, spell_return: 1.9, crab_shell: 1.8, brinemaw: 1.5, spell_spark: 1.3,
  treant_elder: 1.3, spell_frost: 1.3, golem_cinder: 1.2, wisp_storm: 1, keeper_odo: 1, spell_ward: 0.7,
  wisp_bog: 0.7, boar_bristle: 0.4, shroom_miasma: 0.4, spell_heal: 0.2, wolf_alpha: 0.1, thornmother: -0.4,
  golem_stone: -0.5, wolf_frost: -0.7, gloamling_imp: -0.9, tick_cinder: -1.1, husk_knight: -1.1, bat_blood: -1.1,
  smith_brann: -1.2, treant_rootling: -1.2, crab_reef: -1.4, slime_meadow: -1.5, gloamling_swarm: -1.8,
  slime_ember: -1.8, shroom_spore: -1.9, bat_dusk: -1.9, spider_brood: -2, elder_maren: -2.2, husk_hollow: -2.2,
  wraith_pale: -2.4, wickbearer: -2.4, spell_gloam: -4.6,
};
function cardRating(d) {
  return (CARD_POWER[d.id] || 0) + ({ common: 0, uncommon: 0.2, rare: 0.4, legendary: 1 }[d.rarity] || 0);
}
function autoBuildDeck(collection) {
  const pool = [];
  for (const id in collection) {
    const d = CARDS[id];
    if (!d) continue;
    const max = Math.min(collection[id] | 0, d.rarity === 'legendary' ? 1 : 2);
    for (let i = 0; i < max; i++) pool.push({ id, d, r: cardRating(d) - i * 0.4, used: false });
  }
  pool.sort((a, b) => b.r - a.r);
  const deck = [];
  let spells = 0;
  const take = (e) => { e.used = true; deck.push(e.id); if (e.d.type === 'spell') spells++; };
  // 1) the best few spells, 2) units along a sensible Ember curve, 3) best of the rest.
  for (const e of pool) if (e.d.type === 'spell' && spells < 4 && e.r > -1) take(e);
  const curve = { 1: 2, 2: 3, 3: 3, 4: 2, 5: 1 };
  for (const c of [2, 3, 1, 4, 5]) {
    let n = 0;
    for (const e of pool) {
      if (n >= curve[c] || deck.length >= DECK_SIZE) break;
      if (e.used || e.d.type !== 'unit' || Math.min(e.d.cost, 5) !== c) continue;
      take(e); n++;
    }
  }
  for (const pass of [0, 1]) {
    for (const e of pool) {
      if (deck.length >= DECK_SIZE) break;
      if (e.used) continue;
      if (pass === 0 && (e.d.cost > 4 || (e.d.type === 'spell' && spells >= 5))) continue;
      take(e);
    }
  }
  return deck.sort((a, b) => CARDS[a].cost - CARDS[b].cost || (CARDS[a].name < CARDS[b].name ? -1 : 1));
}

/**
 * openDeckBuilder({ root, collection, deck, getArt, sfx, onClose(newDeck) })
 * onClose receives a valid 15-card deck on Save, or the untouched original deck on Cancel.
 */
export function openDeckBuilder(opts = {}) {
  const hostEl = opts.root || document.body;
  if (ACTIVE.builder) ACTIVE.builder.destroy();
  const collection = Object.assign({}, opts.collection || {});
  const original = Array.isArray(opts.deck) ? opts.deck.slice() : [];
  let deck = original.filter((id) => CARDS[id]).slice(0, DECK_SIZE);
  const getArt = typeof opts.getArt === 'function' ? opts.getArt : null;
  const sfx = (n) => { try { if (opts.sfx) opts.sfx(n); } catch (_) { /* ignore */ } };
  let fEl = 'all', fCost = 'all';
  let destroyed = false;
  let msgOverride = null;

  const owned = CARD_LIST.filter((c) => (collection[c.id] | 0) > 0)
    .sort((a, b) => a.cost - b.cost || (a.name < b.name ? -1 : 1));

  const el = document.createElement('div');
  el.className = 'cg-root cg-builder';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Kindle deck builder');
  el.style.setProperty('--cg-speed', String(SPEED));
  const elBtns = ['all', 'ember', 'verdant', 'tide', 'lumen', 'gloam', 'neutral'].map((e) =>
    `<button type="button" class="cg-btn btn cg-f cg-f-el${e === 'all' ? ' cg-on' : ''}" data-el="${e}" aria-label="${e === 'all' ? 'All elements' : ELEMENT_NAMES[e]}" aria-pressed="${e === 'all'}">${e === 'all' ? 'All' : `<span class="cg-el-txt cg-el-${e}">${icon('el_' + e)}</span>`}</button>`).join('');
  const costBtns = ['all', '1', '2', '3', '4', '5', '6'].map((c) =>
    `<button type="button" class="cg-btn btn cg-f cg-f-cost${c === 'all' ? ' cg-on' : ''}" data-cost="${c}" aria-label="${c === 'all' ? 'Any cost' : 'Cost ' + c + (c === '6' ? ' or more' : '')}" aria-pressed="${c === 'all'}">${c === 'all' ? 'Any' : c === '6' ? '6+' : c}</button>`).join('');
  el.innerHTML =
    `<div class="cg-b-wrap">` +
      `<div class="cg-b-head"><h2 class="cg-b-title">Deck Builder</h2><span class="cg-b-count"></span><span class="cg-b-msg" role="status" aria-live="polite"></span></div>` +
      `<div class="cg-b-filters"><span class="cg-b-flabel">Element</span>${elBtns}<span class="cg-b-flabel">Cost</span>${costBtns}</div>` +
      `<div class="cg-b-grid" aria-label="Your collection"></div>` +
      `<div class="cg-b-side">` +
        `<div class="cg-inspect cg-b-inspect"></div>` +
        `<div class="cg-b-decktitle">Your deck <span class="cg-b-owned"></span></div>` +
        `<div class="cg-b-deck" aria-label="Current deck"></div>` +
        `<div class="cg-b-curve" aria-hidden="true"></div>` +
      `</div>` +
      `<div class="cg-b-actions">` +
        `<button type="button" class="cg-btn btn cg-b-auto">Auto-build</button>` +
        `<button type="button" class="cg-btn btn cg-b-clear">Clear</button>` +
        `<button type="button" class="cg-btn btn cg-b-cancel">Cancel</button>` +
        `<button type="button" class="cg-btn btn cg-b-save">Save &amp; Close</button>` +
      `</div>` +
    `</div>`;
  const $ = (q) => el.querySelector(q);
  const gridEl = $('.cg-b-grid'), deckEl = $('.cg-b-deck'), curveEl = $('.cg-b-curve'), msgEl = $('.cg-b-msg');
  const countEl = $('.cg-b-count'), inspEl = $('.cg-b-inspect'), saveBtn = $('.cg-b-save');
  const inspMap = new WeakMap();
  const tiles = {};

  const inDeck = (id) => deck.reduce((n, x) => n + (x === id ? 1 : 0), 0);
  const maxCopies = (d) => Math.min(collection[d.id] | 0, d.rarity === 'legendary' ? 1 : 2);

  function inspect(def) {
    if (!def) { inspEl.innerHTML = `<div class="cg-i-idle">${nz(`Pick cards from your collection to add them. Pick a card in your deck to remove it. A deck is ${DECK_SIZE} cards, 2 copies at most (1 for Legendaries).`)}</div>`; return; }
    inspEl.innerHTML = inspectHTML(def, null, `Owned ${collection[def.id] | 0} · In deck ${inDeck(def.id)}`);
  }
  el.addEventListener('focusin', (e) => { const t = e.target.closest && e.target.closest('.cg-card,.cg-b-entry'); if (t && inspMap.get(t)) inspect(inspMap.get(t)); });
  el.addEventListener('mouseover', (e) => { const t = e.target.closest && e.target.closest('.cg-card,.cg-b-entry'); if (t && inspMap.get(t)) inspect(inspMap.get(t)); });

  for (const d of owned) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `cg-card cg-el-${d.element} cg-r-${d.rarity} cg-t-${d.type}`;
    b.dataset.id = d.id;
    b.innerHTML = cardFaceHTML(d) + `<span class="cg-c-count"></span>`;
    b.querySelector('.cg-artbox').appendChild(artCanvas(d, getArt, el));
    b.addEventListener('click', () => add(d.id));
    inspMap.set(b, d);
    gridEl.appendChild(b);
    tiles[d.id] = b;
  }
  if (!owned.length) gridEl.innerHTML = '<div class="cg-b-none">Your collection is empty.</div>';

  function refresh() {
    const v = validateDeck(deck, collection);
    countEl.textContent = `${deck.length}/${DECK_SIZE}`;
    countEl.classList.toggle('cg-ok', v.ok);
    msgEl.innerHTML = nz(msgOverride || (v.ok ? 'Deck is ready.' : v.errors[0]));
    msgEl.classList.toggle('cg-ok', v.ok && !msgOverride);
    msgOverride = null;
    saveBtn.classList.toggle('cg-off', !v.ok);
    saveBtn.setAttribute('aria-disabled', v.ok ? 'false' : 'true');
    $('.cg-b-owned').innerHTML = nz(`(${owned.length}/${CARD_LIST.length} cards found)`);
    // collection tiles
    let shown = 0;
    for (const d of owned) {
      const b = tiles[d.id];
      const n = inDeck(d.id), mx = maxCopies(d);
      const vis = (fEl === 'all' || d.element === fEl) && (fCost === 'all' || Math.min(d.cost, 6) === +fCost);
      b.hidden = !vis;
      if (vis) shown++;
      b.querySelector('.cg-c-count').textContent = `${n}/${mx}`;
      b.classList.toggle('cg-full', n >= mx);
      b.classList.toggle('cg-in', n > 0);
      b.setAttribute('aria-label', `${cardLabel(d)}. In deck ${n} of ${mx}. Activate to add.`);
    }
    gridEl.classList.toggle('cg-b-nomatch', owned.length > 0 && shown === 0);
    // deck list
    const act = document.activeElement;
    const focusId = act && deckEl.contains(act) ? act.dataset.id : null;
    const focusIdx = focusId ? Array.prototype.indexOf.call(deckEl.children, act) : -1;
    const counts = {};
    for (const id of deck) counts[id] = (counts[id] || 0) + 1;
    const ids = Object.keys(counts).sort((a, b) => CARDS[a].cost - CARDS[b].cost || (CARDS[a].name < CARDS[b].name ? -1 : 1));
    deckEl.textContent = '';
    for (const id of ids) {
      const d = CARDS[id];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `cg-b-entry cg-el-${d.element} cg-r-${d.rarity}`;
      b.dataset.id = id;
      b.innerHTML = `<span class="cg-c-cost">${d.cost}</span><span class="cg-b-ename">${esc(d.name)}</span><span class="cg-b-ecount">x${counts[id]}</span>`;
      b.setAttribute('aria-label', `${d.name}, ${counts[id]} in deck. Activate to remove one.`);
      b.addEventListener('click', () => remove(id));
      inspMap.set(b, d);
      deckEl.appendChild(b);
    }
    if (!ids.length) deckEl.innerHTML = '<div class="cg-b-none">Empty. Add cards, or press Auto-build.</div>';
    if (focusId) {
      const again = deckEl.querySelector(`[data-id="${focusId}"]`) || deckEl.children[Math.min(focusIdx, deckEl.children.length - 1)];
      if (again && again.focus) again.focus({ preventScroll: true });
      else (tiles[focusId] && !tiles[focusId].hidden ? tiles[focusId] : $('.cg-b-auto')).focus({ preventScroll: true });
    }
    // curve
    const curve = [0, 0, 0, 0, 0, 0, 0];
    for (const id of deck) curve[Math.min(CARDS[id].cost, 7) - 1]++;
    const mx = Math.max(4, ...curve);
    curveEl.innerHTML = curve.map((n, i) => `<div class="cg-b-bar"><span class="cg-b-barn">${n || ''}</span><i style="height:${Math.round((n / mx) * 100)}%"></i><span class="cg-b-barc">${i + 1}</span></div>`).join('');
  }
  function add(id) {
    const d = CARDS[id];
    if (!d) return false;
    const n = inDeck(id);
    if (deck.length >= DECK_SIZE) { msgOverride = `The deck is full (${DECK_SIZE}). Remove a card first.`; sfx('uiError'); refresh(); return false; }
    if (n >= maxCopies(d)) {
      msgOverride = d.rarity === 'legendary' && n >= 1 ? `Only 1 copy of a Legendary.` : n >= 2 ? `At most 2 copies of ${d.name}.` : `You own only ${collection[id] | 0} of ${d.name}.`;
      sfx('uiError'); refresh(); return false;
    }
    deck.push(id);
    sfx('cardPlay');
    refresh(); inspect(d);
    return true;
  }
  function remove(id) {
    const i = deck.lastIndexOf(id);
    if (i < 0) return false;
    deck.splice(i, 1);
    sfx('cardFlip');
    refresh(); inspect(CARDS[id]);
    return true;
  }
  function auto() {
    deck = autoBuildDeck(collection);
    sfx('cardDraw');
    if (deck.length < DECK_SIZE) msgOverride = `Not enough cards for a full deck yet (${deck.length}/${DECK_SIZE}).`;
    refresh();
    return true;
  }
  function close(save) {
    if (destroyed) return false;
    let out = original;
    if (save) {
      const v = validateDeck(deck, collection);
      if (!v.ok) { msgOverride = v.errors[0]; sfx('uiError'); refresh(); return false; }
      out = deck.slice();
    }
    sfx('uiClick');
    destroy();
    if (typeof opts.onClose === 'function') opts.onClose(out);
    return true;
  }
  $('.cg-b-auto').addEventListener('click', auto);
  $('.cg-b-clear').addEventListener('click', () => { deck = []; sfx('cardFlip'); refresh(); });
  $('.cg-b-cancel').addEventListener('click', () => close(false));
  saveBtn.addEventListener('click', () => close(true));
  el.querySelectorAll('.cg-f').forEach((b) => b.addEventListener('click', () => {
    sfx('uiClick');
    if (b.dataset.el) fEl = b.dataset.el; else fCost = b.dataset.cost;
    el.querySelectorAll('.cg-f').forEach((x) => {
      const on = x.dataset.el ? x.dataset.el === fEl : x.dataset.cost === fCost;
      x.classList.toggle('cg-on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    refresh();
  }));

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    el.remove();
    if (ACTIVE.builder === ctl) ACTIVE.builder = null;
  }
  const ctl = {
    el, destroy,
    state: () => {
      const v = validateDeck(deck, collection);
      return { active: true, mode: 'deckbuilder', deck: deck.slice(), size: deck.length, valid: v.ok, errors: v.errors, collection: Object.assign({}, collection) };
    },
    actions: () => {
      const out = [];
      for (const d of owned) if (deck.length < DECK_SIZE && inDeck(d.id) < maxCopies(d)) out.push({ type: 'add', id: d.id });
      for (const id of Array.from(new Set(deck))) out.push({ type: 'remove', id });
      out.push({ type: 'auto' });
      if (validateDeck(deck, collection).ok) out.push({ type: 'save' });
      out.push({ type: 'cancel' });
      return out;
    },
    act: (a) => {
      if (typeof a === 'number') a = ctl.actions()[a];
      if (!a) return false;
      if (a.type === 'add') return add(a.id);
      if (a.type === 'remove') return remove(a.id);
      if (a.type === 'auto') return auto();
      if (a.type === 'save') return close(true);
      if (a.type === 'cancel') return close(false);
      return false;
    },
  };
  ACTIVE.builder = ctl;
  hostEl.appendChild(el);
  refresh();
  inspect(null);
  const firstTile = gridEl.querySelector('.cg-card');
  if (focusIsOurs(el)) (firstTile || $('.cg-b-auto')).focus({ preventScroll: true });
  return ctl;
}

/* ===================================================================== *
 *  8. AGENT API
 * ===================================================================== */

/**
 * Text API over whatever Kindle screen is open (a match, else the deck builder).
 *   CardAgent.active()   -> boolean
 *   CardAgent.state()    -> plain object (see agentState above); { active:false } when nothing is open
 *   CardAgent.actions()  -> every legal action right now, as plain objects
 *   CardAgent.act(x)     -> perform an action (object, or index into actions()); returns success
 * Match actions: {type:'play',hand,lane?,target?:{side:'ally'|'enemy',lane}}, {type:'end'}, {type:'concede'},
 * and {type:'continue'} once the match is over (dismisses the result screen and fires onEnd).
 */
export const CardAgent = {
  active() { return !!(ACTIVE.match || ACTIVE.builder); },
  state() { const c = ACTIVE.match || ACTIVE.builder; return c ? c.state() : { active: false }; },
  actions() { const c = ACTIVE.match || ACTIVE.builder; return c ? c.actions() : []; },
  act(a) { const c = ACTIVE.match || ACTIVE.builder; return c ? !!c.act(a) : false; },
  suggest() { return ACTIVE.match ? ACTIVE.match.suggest() : []; },
};
