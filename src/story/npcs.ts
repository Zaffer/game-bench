// Every NPC in the bible: who they are, where they stand by day and by night, what they sell, what they say.
// Tiles come from the bible's world table (DESIGN.md section 4). Village-interior tiles are offsets from the
// village centre (131,131): the world builder's own POIs win if they differ — match on `poi`.
import type { NpcDef, Spot } from './types';

const at = (poi: string, x: number, y: number, area = 'vale'): Spot => ({ poi, area, x, y });

/** Named places the story refers to (lead hints, npc spots, move_npc hooks). */
export const PLACES: Record<string, Spot & { name: string }> = {
  tallow_road_start: { ...at('tallow_road_start', 182, 168), name: 'The Tallow Road' },
  road_waylamp: { ...at('road_waylamp', 176, 162), name: 'Roadside Waylamp' },
  oil_cart: { ...at('oil_cart', 166, 154), name: 'Overturned Oil Cart' },
  village_gate: { ...at('village_gate', 142, 142), name: 'Gloamwick Gate' },
  village: { ...at('village', 131, 131), name: 'Gloamwick' },
  inn: { ...at('inn', 131, 128), name: 'The Guttered Candle' },
  chandlery: { ...at('chandlery', 137, 133), name: "Finch's Chandlery" },
  smithy: { ...at('smithy', 125, 135), name: "Hob's Smithy" },
  well: { ...at('well', 131, 134), name: 'The Well' },
  noticeboard: { ...at('noticeboard', 133, 135), name: 'Noticeboard' },
  hearth_lamp: { ...at('hearth_lamp', 130, 132), name: 'Hearth Lamp' },
  graveyard: { ...at('graveyard', 108, 133), name: 'Graveyard' },
  pit: { ...at('pit', 106, 135), name: 'The Pit' },
  fallow_rise: { ...at('fallow_rise', 150, 112), name: 'Fallow Rise' },
  mill_pond: { ...at('mill_pond', 140, 150), name: 'Mill Pond' },
  toll_bridge: { ...at('toll_bridge', 131, 160), name: 'Old Toll Bridge' },
  marsh_edge: { ...at('marsh_edge', 122, 168), name: 'Marsh Edge' },
  saltmarsh: { ...at('saltmarsh', 86, 196), name: 'The Saltmarsh' },
  fenwick_farm: { ...at('fenwick_farm', 89, 176), name: "Fenwick's Stilt-farm" },
  drowned_chapel: { ...at('drowned_chapel', 80, 210), name: 'The Drowned Chapel' },
  chapel_crypt: { ...at('chapel_crypt', 28, 12, 'chapel'), name: 'The Crypt' },
  thornwood: { ...at('thornwood', 170, 80), name: 'The Thornwood' },
  thornwood_lamp_1: { ...at('thornwood_lamp_1', 158, 92), name: 'Thornwood Waylamp' },
  wren_grove: { ...at('wren_grove', 155, 80), name: "Wren's Grove" },
  poacher_camp: { ...at('poacher_camp', 188, 96), name: 'Poacher Camp' },
  hart_glade: { ...at('hart_glade', 188, 46), name: "Hart's Glade" },
  quarry: { ...at('quarry', 62, 118), name: 'Cinder Quarry' },
  kiln_camp: { ...at('kiln_camp', 60, 120), name: 'Kiln Camp' },
  mine_mouth: { ...at('mine_mouth', 38, 114), name: 'Mine Mouth' },
  hollow: { ...at('hollow', 38, 114), name: 'The Hollow' },
  causeway: { ...at('causeway', 120, 100), name: "Keeper's Causeway" },
  keepers_rise: { ...at('keepers_rise', 104, 64), name: "Keeper's Rise" },
  beacon_tower: { ...at('beacon_tower', 90, 30), name: 'The Beacon' },
  beacon_hearth: { ...at('beacon_hearth', 24, 10, 'beacon'), name: 'The Beacon Hearth' },
};
const P = (id: string): Spot => { const p = PLACES[id]; return { poi: p.poi, area: p.area, x: p.x, y: p.y }; };

const flag = (k: string) => ({ flag: k });

export const NPCS: NpcDef[] = [
  { id: 'pip', name: 'Pip', short: 'Pip', sprite: 'pet_pip', role: 'Mothling. Lives in the lantern.',
    home: P('tallow_road_start'), day: P('tallow_road_start'), night: P('tallow_road_start'),
    talk: 'talk_pip', portrait: 'portrait/pip', voice: 'chirp', speaks: false },

  { id: 'sabine', name: 'Elder Sabine Orrell', short: 'Sabine', sprite: 'npc_sabine', role: 'Elder. Keeps the Guttered Candle inn, and the count.',
    home: P('inn'), day: at('inn', 131, 127), night: at('inn', 130, 128), shop: 'inn',
    talk: 'talk_sabine',
    talkRules: [
      { if: { not: flag('met_sabine') }, script: 'opening_gate' },
      { if: { all: [{ flag: 'opening', lt: 3 }] }, script: 'hearth_scene' },
      { if: { all: [{ flag: 'lead_beacon', eq: 1 }, { not: { lead: 'beacon', at: 'climb' } }] }, script: 'beacon_sabine' },
    ],
    portrait: 'portrait/sabine', voice: 'talk_low', speaks: true },

  { id: 'odile', name: 'Odile Marsh', short: 'Odile', sprite: 'npc_odile', role: "The Keeper's apprentice. Locked out of the lamp room.",
    home: P('inn'), day: at('inn', 133, 128), night: at('hearth_lamp', 130, 133),
    talk: 'talk_odile',
    talkRules: [
      { if: { all: [{ lead: 'flame', at: 'marsh_edge' }, { not: { lead: 'flame', at: 'boardwalk' } }] }, script: 'flame_odile_marsh' },
      { if: { all: [{ lead: 'flame', at: 'boardwalk' }, { not: { lead: 'flame', at: 'chapel' } }] }, script: 'flame_chapel_door' },
      { if: { all: [{ flag: 'lead_flame', gte: 2 }, { not: { seen: 'odile_after' } }] }, script: 'flame_odile_after' },
    ],
    portrait: 'portrait/odile', voice: 'talk_mid', speaks: true },

  { id: 'brannoch', name: 'Brannoch Vane', short: 'Brannoch', sprite: 'npc_brannoch', role: 'Huntmaster. Keeps a ledger of the dead.',
    home: P('inn'), day: at('inn', 129, 129), night: at('village_gate', 141, 141), shop: 'hunt',
    talk: 'talk_brannoch',
    talkRules: [
      { if: { all: [{ flag: 'oil', eq: 'tallow' }, { not: { seen: 'brannoch_after' } }] }, script: 'oil_hunt_brannoch' },
    ],
    portrait: 'portrait/brannoch', voice: 'talk_low', speaks: true },

  { id: 'wren', name: 'Wren', short: 'Wren', sprite: 'npc_wren', role: 'Beast-keeper of the Thornwood. Talks to moths first.',
    home: P('wren_grove'), day: P('wren_grove'), night: at('wren_grove', 154, 79), shop: 'grove',
    talk: 'talk_wren',
    talkRules: [
      { if: { all: [{ lead: 'oil', at: 'thornwood' }, { not: { lead: 'oil', at: 'spoor' } }] }, script: 'oil_wren_plea' },
      { if: { all: [{ flag: 'lead_oil', gte: 2 }, { not: { seen: 'wren_after' } }] }, script: 'oil_wren_after' },
    ],
    portrait: 'portrait/wren', voice: 'talk_high', speaks: true },

  { id: 'marta', name: 'Marta Kettle', short: 'Marta', sprite: 'npc_marta', role: 'Quarry forewoman and glassmaker. Delighted by fire.',
    home: P('kiln_camp'), day: P('kiln_camp'), night: at('kiln_camp', 61, 121), shop: 'kiln',
    talk: 'talk_marta',
    talkRules: [
      { if: { all: [{ lead: 'glass', at: 'asked' }, { not: { lead: 'glass', at: 'mine' } }] }, script: 'glass_marta_kiln' },
      { if: { all: [{ lead: 'glass', at: 'return' }, { flag: 'lead_glass', lt: 2 }] }, script: 'glass_lens_truth' },
    ],
    portrait: 'portrait/marta', voice: 'talk_mid', speaks: true },

  { id: 'finch', name: 'Tobias Finch', short: 'Finch', sprite: 'npc_finch', role: 'Chandler. Nervous, obliging, a shark at cards.',
    home: P('chandlery'), day: P('chandlery'), night: at('inn', 132, 129), shop: 'chandlery',
    talk: 'talk_finch', portrait: 'portrait/finch', voice: 'talk_high', speaks: true },

  { id: 'hob', name: 'Hob', short: 'Hob', sprite: 'npc_hob', role: 'Smith. Enormous, gentle, knits between hammer blows.',
    home: P('smithy'), day: P('smithy'), night: at('smithy', 126, 136), shop: 'smithy',
    talk: 'talk_hob', portrait: 'portrait/hob', voice: 'talk_low', speaks: true },

  { id: 'greaves', name: 'Old Greaves', short: 'Greaves', sprite: 'npc_greaves', role: 'Gravedigger, and master of the Pit.',
    home: P('graveyard'), day: P('graveyard'), night: P('pit'),
    talk: 'talk_greaves', portrait: 'portrait/greaves', voice: 'talk_low', speaks: true },

  { id: 'maren', name: 'Keeper Maren Halloway', short: 'Maren', sprite: 'npc_maren', role: 'Keeper of the Beacon. She listened.',
    home: P('beacon_hearth'), day: P('beacon_hearth'), night: P('beacon_hearth'),
    talk: 'talk_maren',
    talkRules: [{ if: { not: flag('ending') }, script: 'beacon_maren_pre' }],
    portrait: 'portrait/maren', voice: 'talk_mid', speaks: true },

  { id: 'tam', name: 'Tam', short: 'Tam', sprite: 'npc_tam', role: 'A village child. Wants to pet the moth.',
    home: P('well'), day: at('well', 132, 135), night: at('inn', 132, 127),
    talk: 'talk_tam', portrait: 'portrait/tam', voice: 'talk_high', speaks: true },

  { id: 'fenwick', name: 'Fenwick', short: 'Fenwick', sprite: 'npc_fenwick', role: 'Stilt-farmer of the Saltmarsh. One lamp, three nights.',
    home: P('fenwick_farm'), day: P('fenwick_farm'), night: P('fenwick_farm'),
    talk: 'talk_fenwick',
    talkRules: [{ if: { not: { seen: 'fenwick_met' } }, script: 'flame_fenwick' }],
    portrait: 'portrait/fenwick', voice: 'talk_low', speaks: true },
];

export const NPC_BY_ID: Record<string, NpcDef> = Object.fromEntries(NPCS.map(n => [n.id, n]));

/** Speakers who are not hub NPCs (bosses, voices in a crowd). `who` ids not found anywhere show no name. */
export const SPEAKERS: Record<string, { name: string; portrait?: string }> = {
  choirmaster: { name: 'The Choirmaster', portrait: 'portrait/choirmaster' },
  poacher: { name: 'Poacher' },
  choir: { name: 'The Choir' },
  plaque: { name: 'Plaque' },
  pip: { name: 'Pip', portrait: 'portrait/pip' },
};

/** Where Maren is found after the finale, by `maren_fate`. 'tide' = she is not found. */
export const MAREN_AFTER: Record<string, Spot | null> = {
  descended: at('inn', 134, 127),
  keeper: P('beacon_hearth'),
  tide: null,
};
