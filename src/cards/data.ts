// VIGIL — card and opponent data. Numbers were tuned by self-play (tests/scratch/cards/sim.ts).
export type Kind = 'light' | 'shade';
export type Keyword = 'kindle' | 'snuff' | 'lure' | 'guard' | 'flank' | 'pack' | 'wane' | 'wax' | 'vesper';
export type Rarity = 'common' | 'fine' | 'rare';
export interface CardArt { frame: string; alt?: string[] }
export interface CardDef {
  id: string; name: string; power: number; kind: Kind; kw: Keyword | null; rarity: Rarity; flavour: string; art: CardArt;
}

export const KEYWORDS: Record<Keyword, { name: string; glyph: string; text: string }> = {
  kindle: { name: 'Kindle', glyph: 'K', text: 'On reveal: +2 to your card beside it in this lane.' },
  snuff:  { name: 'Snuff',  glyph: 'S', text: 'On reveal: -2 to the strongest enemy card in this lane.' },
  lure:   { name: 'Lure',   glyph: 'L', text: 'On reveal: drags the weakest enemy card from a neighbouring lane into this one.' },
  guard:  { name: 'Guard',  glyph: 'G', text: 'Cannot be reduced or moved.' },
  flank:  { name: 'Flank',  glyph: 'F', text: '+2 while you have fewer cards in this lane than your opponent.' },
  pack:   { name: 'Pack',   glyph: 'P', text: '+1 for each other Pack card you have in play (up to +2).' },
  wane:   { name: 'Wane',   glyph: 'N', text: 'Loses 1 at the start of each new round.' },
  wax:    { name: 'Wax',    glyph: 'X', text: 'Gains 1 at the start of each new round.' },
  vesper: { name: 'Vesper', glyph: 'V', text: '+3 if played in the final round.' },
};

/** The rules as shown in the in-game help. */
export const RULES_TEXT: string[] = [
  'VIGIL is played over three lanes: Road, Marsh and Rise. A match is five rounds.',
  'Each round you and your opponent each lay ONE card face down in a lane, then both turn over. The lighter card acts first.',
  'A lane holds three cards a side. After round five the higher total takes the lane. Take two lanes to win; level on lanes, the higher total power wins.',
  'LANE STATE: lead a lane by 3 or more when a round ends and it tips your way: Lit if your cards there are mostly Light, Gloamed if mostly Shade. It stays tipped until somebody tips it back.',
  'Every Light card in a Lit lane has +1. Every Shade card in a Gloamed lane has +1. Yours and theirs alike.',
  'You draw four cards, then one more each round. A deck is ten cards: no more than two of a kind, no more than two rares.',
];

function ch(set: string, id: string, anim = 'idle'): CardArt {
  return { frame: `${set}/${anim}/1/0`, alt: [`${set}/${anim}/0/0`, `${set}/idle/0/0`, `${set}/walk/1/0`, `icon/card_${id}`, `icon/${id}`, `portrait/${id}`] };
}
function pr(frame: string, id: string, ...more: string[]): CardArt {
  return { frame, alt: [...more, `icon/card_${id}`, `icon/${id}`, `prop/${id}`] };
}
function c(id: string, name: string, power: number, kind: Kind, kw: Keyword | null, rarity: Rarity, art: CardArt, flavour: string): CardDef {
  return { id, name, power, kind, kw, rarity, flavour, art };
}

const LIST: CardDef[] = [
  // ---------------- Light: the lamp-lit valley ----------------
  c('wick', 'The Wick', 4, 'light', 'kindle', 'fine', { frame: 'wick/idle/1/0', alt: ['player/idle/1/0', 'player/idle/0/0', 'wick/idle/0/0', 'icon/card_wick', 'icon/lantern'] }, 'A journeyman, a hooked pole and a very long night.'),
  c('pip', 'Pip', 2, 'light', 'wax', 'fine', { frame: 'pip/fly/1/0', alt: ['pip/fly/0/0', 'pip/idle/1/0', 'pip/idle/0/0', 'icon/card_pip', 'icon/pip'] }, 'Greedy for honey, afraid of water, brave about everything else.'),
  c('waylamp', 'Waylamp', 4, 'light', 'guard', 'common', pr('prop/waylamp_lit', 'waylamp', 'prop/waylamp'), 'Where it burns, the Gloam cannot settle.'),
  c('brazier', 'Brazier', 3, 'light', 'kindle', 'common', pr('prop/brazier_lit', 'brazier', 'prop/brazier'), 'Holds a path open. Asks only to be fed.'),
  c('glimmercap', 'Glimmercap', 1, 'light', 'wax', 'common', pr('icon/glimmercap', 'glimmercap', 'prop/glimmercap'), 'Slower. Smaller. Needs tending. Worth it.'),
  c('dusk_bell', 'Dusk Bell', 3, 'light', 'vesper', 'common', pr('prop/dusk_bell', 'dusk_bell', 'prop/bell', 'icon/bell'), 'Ring it when you want trouble, not before.'),
  c('honeythistle', 'Honeythistle', 3, 'light', 'lure', 'common', pr('icon/honeythistle', 'honeythistle', 'prop/honeythistle'), 'Nothing in the wood can walk past it.'),
  c('hound', 'Kennel Hound', 2, 'light', 'pack', 'common', ch('hound', 'hound'), 'One hound is a pet. Three is an argument.'),
  c('shrine_moth', 'Shrine Moth', 4, 'light', 'flank', 'common', { frame: 'moth/fly/1/0', alt: ['mothling/fly/1/0', 'prop/shrine_moth', 'icon/card_shrine_moth', 'icon/moth'] }, 'Wren greets these first. You come second.'),
  c('fenwick', 'Fenwick', 5, 'light', null, 'common', ch('fenwick', 'fenwick'), 'A stilt-farmer. Knows what a dark week costs.'),
  c('tam', 'Tam', 3, 'light', 'flank', 'common', ch('tam', 'tam'), 'Small enough to be overlooked. Once.'),
  c('finch', 'Tobias Finch', 5, 'light', 'flank', 'fine', ch('finch', 'finch'), '"After you. No, truly. After you."'),
  c('wren', 'Wren', 4, 'light', 'lure', 'fine', ch('wren', 'wren'), 'Talks to moths first and people second.'),
  c('marta', 'Marta Kettle', 3, 'light', 'wax', 'fine', ch('marta', 'marta'), '"Give a fire time, love. Slag and cinders!"'),
  c('hob', 'Hob', 5, 'light', 'guard', 'fine', ch('hob', 'hob'), 'Enormous. Gentle. Knits between hammer blows.'),
  c('sabine', 'Elder Sabine', 4, 'light', 'snuff', 'fine', ch('sabine', 'sabine'), '"You are late. And young. Sit."'),
  c('odile', 'Odile Marsh', 4, 'light', 'vesper', 'fine', ch('odile', 'odile'), 'Lost her nerve at the door. Found it since.'),
  c('brannoch', 'Brannoch Vane', 4, 'light', 'pack', 'fine', ch('brannoch', 'brannoch'), 'Warm, practical, and he keeps a ledger.'),
  c('maren', 'Keeper Maren', 5, 'light', 'snuff', 'rare', ch('maren', 'maren'), 'She is not mad. She listened.'),
  c('glimmerhart', 'The Glimmerhart', 7, 'light', 'wane', 'rare', ch('glimmerhart', 'glimmerhart'), 'The reason the wood still has light of its own.'),
  // ---------------- Shade: the fog and what walks in it ----------------
  c('dimling', 'Dimling', 4, 'shade', 'flank', 'common', ch('dimling', 'dimling'), 'Waits at the edge of the light for your back.'),
  c('mourner', 'Mourner', 5, 'shade', null, 'common', ch('mourner', 'mourner'), 'Slow, drowned, and asking if you brought a light.'),
  c('snuffer', 'Snuffer', 3, 'shade', 'snuff', 'common', ch('snuffer', 'snuffer'), 'It is not after you. It is after your lamp.'),
  c('wailer', 'Wailer', 3, 'shade', 'kindle', 'common', ch('wailer', 'wailer'), 'Sings the others brave from somewhere behind them.'),
  c('pallbearer', 'Pallbearer', 4, 'shade', 'guard', 'common', ch('pallbearer', 'pallbearer'), 'The shield goes first. Everything else follows.'),
  c('lurker', 'Lurker', 3, 'shade', 'lure', 'common', ch('lurker', 'lurker'), 'Did you read the water? It read you.'),
  c('thornwolf', 'Thornwolf', 3, 'shade', 'pack', 'common', ch('thornwolf', 'thornwolf'), 'The one in front is not the one to watch.'),
  c('tusker', 'Tusker', 6, 'shade', 'wane', 'common', ch('tusker', 'tusker'), 'A straight line with a temper.'),
  c('poacher', 'Poacher', 2, 'shade', 'pack', 'common', { frame: 'poacher_blade/idle/1/0', alt: ['poacher_bow/idle/1/0', 'poacher/idle/1/0', 'poacher_blade/idle/0/0', 'icon/card_poacher'] }, 'Works for the ledger. Never alone.'),
  c('low_fog', 'Low Fog', 2, 'shade', 'wax', 'common', pr('icon/low_fog', 'low_fog', 'fx/fog/0/0', 'icon/gloam'), 'It rises from the low ground first. It remembers.'),
  c('choir_shade', 'Choir Shade', 3, 'shade', 'vesper', 'common', { frame: 'choir/idle/1/0', alt: ['choir_shade/idle/1/0', 'shade/idle/1/0', 'icon/card_choir_shade', 'wailer/idle/0/0'] }, 'Sings vespers. Does not like to be interrupted.'),
  c('grubmaw', 'Grubmaw', 5, 'shade', 'flank', 'fine', { frame: 'grubmaw/idle/1/0', alt: ['lurker/idle/0/0'] }, 'Comes up where you were standing.'),
  c('slagcrawler', 'Slag-crawler', 4, 'shade', 'snuff', 'fine', { frame: 'slagcrawler/idle/1/0', alt: ['husk/idle/0/0'] }, 'A short fuse on six legs.'),
  c('husk', 'Husk', 4, 'shade', 'lure', 'fine', ch('husk', 'husk'), 'Its lamp is a lie. The moths never learn.'),
  c('greaves', 'Old Greaves', 4, 'shade', 'vesper', 'fine', ch('greaves', 'greaves'), '"Everyone comes to me in the end. Some walk."'),
  c('choirmaster', 'The Choirmaster', 5, 'shade', 'kindle', 'rare', ch('choirmaster', 'choirmaster'), 'When the bell rings, mind where you stand.'),
  c('hollow_maw', 'The Hollow Maw', 6, 'shade', 'lure', 'rare', { frame: 'hollow_maw/idle/1/0', alt: ['hollowmaw/idle/1/0', 'hollow_maw/idle/0/0', 'maw/idle/1/0', 'icon/card_hollow_maw'] }, 'The valley\'s first grave, and still hungry.'),
  c('undertow', 'The Undertow', 4, 'shade', 'wax', 'rare', ch('undertow', 'undertow'), 'The tide has a shape now, and it is rising.'),
];

// Featureless stand-ins the AI uses to imagine an unseen reply. Never shown, never owned.
for (const k of ['light', 'shade'] as Kind[]) for (const p of [2, 3, 4, 5, 6, 7, 8]) {
  LIST.push({ id: `_${k[0]}${p}`, name: '?', power: p, kind: k, kw: null, rarity: 'common', flavour: '', art: { frame: '' } });
}

export const CARDS: Record<string, CardDef> = {};
for (const d of LIST) CARDS[d.id] = d;
/** Every real card, in collection order. */
export const CARD_LIST: CardDef[] = LIST.filter(d => d.id[0] !== '_');

export const STARTER_DECK: string[] = ['wick', 'brazier', 'brazier', 'waylamp', 'fenwick', 'glimmercap', 'dusk_bell', 'shrine_moth', 'honeythistle', 'mourner'];
/** 12 cards: the starter deck plus two spares to make the deck builder worth opening. */
export const STARTER_COLLECTION: Record<string, number> = {
  wick: 1, brazier: 2, waylamp: 1, fenwick: 1, glimmercap: 1, dusk_bell: 1, shrine_moth: 1, honeythistle: 1, mourner: 1, dimling: 1, snuffer: 1,
};

export type Skill = 'veasy' | 'easy' | 'medium' | 'hard';
export const MISTAKE_RATE: Record<Skill, number> = { veasy: 0.45, easy: 0.25, medium: 0.10, hard: 0 };
export interface Personality {
  /** >0 plays into lanes you already hold cards in; <0 prefers empty ground */
  aggression: number;
  /** liking for Road / Marsh / Rise */
  laneFocus: [number, number, number];
  /** 0..1 noise: how often a near-equal "wrong" lane gets the card */
  bluff: number;
  kw: Partial<Record<Keyword, number>>;
}
export interface OpponentTier {
  skill: Skill; deck: string[]; ante: string; wax: number;
  taunts: [string, string, string]; win: string; lose: string;
}
export interface OpponentDef extends OpponentTier {
  id: string; name: string; title: string; portrait: CardArt;
  personality: Personality;
  /** story gate: only at the table once G.flags[flag] >= min */
  requires?: { flag: string; min: number; hint: string };
  /** a sharper self that takes the seat once you have beaten the first one `afterWins` times */
  rematch?: OpponentTier & { afterWins: number };
}

export const OPPONENTS: OpponentDef[] = [
  {
    id: 'tam', name: 'Tam', title: 'village child', portrait: ch('tam', 'tam'), skill: 'veasy', wax: 4,
    deck: ['tam', 'pip', 'glimmercap', 'glimmercap', 'shrine_moth', 'honeythistle', 'hound', 'brazier', 'low_fog', 'dimling'],
    ante: 'pip',
    taunts: ['If I win, can I pet the moth? If I lose, can I anyway?', 'This one is my best one. Do not tell.', 'Is three a lot? It feels like a lot.'],
    win: 'I WON! I am telling everybody. Pip saw!', lose: 'Aw. Here. It has got Pip on it. Be nice to it.',
    personality: { aggression: -0.4, laneFocus: [0.6, 0, 0], bluff: 0.9, kw: { wax: 0.5 } },
  },
  {
    id: 'wren', name: 'Wren', title: 'beast-keeper', portrait: ch('wren', 'wren'), skill: 'easy', wax: 8,
    deck: ['wren', 'shrine_moth', 'shrine_moth', 'hound', 'hound', 'thornwolf', 'honeythistle', 'glimmercap', 'tusker', 'brannoch'],
    ante: 'wren',
    taunts: ['The moths say you are nervous. I say hello.', 'Careful. That one bites. No, the other one.', 'Shh. The hound is thinking.'],
    win: 'Oh! We won. Tell them they were very good.', lose: 'They liked losing to you. Mostly. Here.',
    personality: { aggression: 0.2, laneFocus: [0, 0.2, 0.5], bluff: 0.5, kw: { pack: 0.5, flank: 0.3, lure: 0.3 } },
  },
  {
    id: 'finch', name: 'Tobias Finch', title: 'chandler', portrait: ch('finch', 'finch'), skill: 'easy', wax: 10,
    deck: ['finch', 'shrine_moth', 'dimling', 'snuffer', 'dusk_bell', 'waylamp', 'fenwick', 'honeythistle', 'brazier', 'maren'],
    ante: 'maren',
    taunts: ['Oh, after you, please. I insist. I always insist.', 'A small wager only. Small to me, I mean.', 'Forgive me. Was that your best lane? Oh dear.'],
    win: 'Terribly sorry. Truly. Same time tomorrow?', lose: 'Well played! Well. Played. I shall be fine. Take her.',
    personality: { aggression: 0.5, laneFocus: [0.2, 0.2, 0], bluff: 0.6, kw: { flank: 0.6, snuff: 0.4 } },
    rematch: {
      afterWins: 2, skill: 'medium', wax: 25, ante: 'finch',
      deck: ['finch', 'shrine_moth', 'dimling', 'snuffer', 'sabine', 'dusk_bell', 'waylamp', 'fenwick', 'wick', 'maren'],
      taunts: ['I have been practising. Only every night since.', 'You will forgive me if I stop letting you win.', 'I counted your deck while you blinked. Sorry.'],
      win: 'There. I do feel better. Do you? No? Oh dear.', lose: 'Twice might be luck. This is a habit. Take me, then.',
    },
  },
  {
    id: 'sabine', name: 'Elder Sabine', title: 'keeps the Guttered Candle', portrait: ch('sabine', 'sabine'), skill: 'medium', wax: 14,
    deck: ['sabine', 'waylamp', 'waylamp', 'hob', 'brazier', 'brazier', 'wick', 'fenwick', 'dusk_bell', 'glimmercap'],
    ante: 'sabine',
    taunts: ['You are late. And young. Sit. Deal.', 'Five rounds. I have counted them. So should you.', 'That lane cost you three. I keep a tally.'],
    win: 'More to me than to you. Again, when you have grown.', lose: 'Hm. One card fewer for me to count. Take it.',
    personality: { aggression: -0.2, laneFocus: [0.3, 0.3, 0], bluff: 0.15, kw: { guard: 0.5, kindle: 0.4 } },
  },
  {
    id: 'brannoch', name: 'Brannoch Vane', title: 'huntmaster', portrait: ch('brannoch', 'brannoch'), skill: 'medium', wax: 14,
    deck: ['brannoch', 'hound', 'hound', 'thornwolf', 'thornwolf', 'poacher', 'poacher', 'tusker', 'lurker', 'mourner'],
    ante: 'brannoch',
    taunts: ['Sit, lamplighter. Wolves win by numbers. So do I.', 'One hound is a pet. Three is an argument.', 'I keep a ledger. Tonight you are in the red.'],
    win: 'Nothing personal. The sums never are.', lose: 'A fair kill, cleanly done. The card is yours.',
    personality: { aggression: 0.6, laneFocus: [0, 0.1, 0.3], bluff: 0.2, kw: { pack: 0.8 } },
  },
  {
    id: 'marta', name: 'Marta Kettle', title: 'quarry forewoman', portrait: ch('marta', 'marta'), skill: 'medium', wax: 14,
    deck: ['marta', 'glimmercap', 'glimmercap', 'pip', 'brazier', 'brazier', 'wick', 'low_fog', 'hob', 'dusk_bell'],
    ante: 'marta',
    taunts: ['Slag and cinders, a challenger! Mind the sparks.', 'Give a fire time, love. It only gets hotter.', 'Ha! Watch that one. She is barely warm yet.'],
    win: 'Slag and cinders, that was a proper burn!', lose: 'Cinders! You put me out. Take it, you earned it.',
    personality: { aggression: 0.1, laneFocus: [0, 0.4, 0.2], bluff: 0.25, kw: { wax: 0.8, kindle: 0.5 } },
  },
  {
    id: 'greaves', name: 'Old Greaves', title: 'gravedigger, master of the Pit', portrait: ch('greaves', 'greaves'), skill: 'hard', wax: 22,
    deck: ['greaves', 'choir_shade', 'pallbearer', 'pallbearer', 'mourner', 'mourner', 'snuffer', 'wailer', 'low_fog', 'choirmaster'],
    ante: 'greaves',
    taunts: ['Everyone comes to my table in the end. Some walk.', 'Lovely hand. Shame about where it is headed.', 'I have buried better lanes than that one.'],
    win: 'There now. Painless. I shall mark the spot.', lose: 'Ha! Not dead yet, then. Take it, it was getting cold.',
    personality: { aggression: 0.3, laneFocus: [0, 0.5, 0], bluff: 0.1, kw: { vesper: 0.4, guard: 0.3 } },
  },
  {
    id: 'odile', name: 'Odile Marsh', title: 'the Keeper\'s apprentice', portrait: ch('odile', 'odile'), skill: 'hard', wax: 22,
    deck: ['odile', 'wick', 'brazier', 'waylamp', 'hob', 'sabine', 'honeythistle', 'fenwick', 'pip', 'glimmerhart'],
    ante: 'odile',
    taunts: ['Sit down, Guild. Losing takes my mind off things.', 'The choir plays slower than you. Sings better, too.', 'Bold. Wrong, but bold.'],
    win: 'Do not sulk, Guild. I have had more practice at dusk.', lose: 'Huh. Well lit, Guild. Take it. I am sick of my own face.',
    personality: { aggression: 0.4, laneFocus: [0, 0.2, 0.4], bluff: 0.3, kw: { vesper: 0.5, snuff: 0.3 } },
    requires: { flag: 'lead_flame', min: 2, hint: 'Odile has no heart for cards until the Flame is settled.' },
  },
];
/** Who sits at the inn table, gentlest first. */
export const TABLE: string[] = ['tam', 'wren', 'finch', 'sabine'];
export const OPPONENT: Record<string, OpponentDef> = {};
for (const o of OPPONENTS) OPPONENT[o.id] = o;

/** Bosses hand over their own card the first time they fall (mob def -> card id). */
export const BOSS_CARDS: Record<string, string> = {
  choirmaster: 'choirmaster', glimmerhart: 'glimmerhart', hollow_maw: 'hollow_maw', hollowmaw: 'hollow_maw', undertow: 'undertow', maren: 'maren',
};
