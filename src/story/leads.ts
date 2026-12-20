// Journal leads. Every lead opens with a QUESTION; every stage keeps the NPC's directions VERBATIM
// (the same string constants are spoken in the dialogue files, so the two can never drift apart).
// Directions are landmark + direction + count-of-lamps. No coordinates, ever.
import type { LeadDef, LeadQuote } from './types';

/** Spoken directions. Imported by the dialogue files and quoted by the journal. */
export const DIR = {
  // --- Lead A: the Flame (Odile)
  flame_road: "South-west on the Tallow Road, over the Old Toll Bridge. I'll wait where the boardwalk starts.",
  flame_walk: "Follow the boardwalk west. Two waylamps: the second stands at Fenwick's stilt-farm.",
  flame_braziers: "Fog pools here even at noon. Kindle the braziers and the path holds open behind you.",
  flame_tower: "From Fenwick's, the bell tower shows south-west. The chapel door is under it, half drowned.",
  flame_crypt: "The crypt is below the nave. Every door down there answers to light, so carry plenty.",
  // --- Lead B: the Oil (Brannoch, Wren)
  oil_wood: "East gate, past Fallow Rise, till the trees close in. The spoor starts at the first lamp.",
  oil_shine: "It glows, Wick. Follow the shine east past the standing stones and you'll find the glade.",
  oil_grove: "Wren's grove is north of the first Thornwood lamp. Look for moths; she's under them.",
  oil_glade: "The glade is due east of my grove, past the second lamp. Seven standing stones ring it.",
  oil_calm: "Shutter your lantern and hold out honeythistle. Let it come to you, or not at all.",
  // --- Lead C: the Glass (Marta)
  glass_road: "North-west up the river road, where the Tallow runs black. My kiln's the only thing smoking.",
  glass_mine: "Mine mouth's west of the kiln, three terraces up. Follow the cart rails; they know the way.",
  glass_hollow: "The Hollow's the pit before the mouth, where the rails just stop. Nobody sensible goes near.",
  // --- Finale: the Dark Beacon (Sabine)
  beacon_causeway: "The causeway starts north of the village, past the last lamp post. Then it only goes up.",
  beacon_lamps: "There are waylamps on the moor, all dark. Kindle them as you climb, in case you fall.",
  beacon_night: "Maren fog-locked the tower door. It opens only with the Gloam up, so climb at night.",
  // --- side leads
  fallow: "Out the east gate and up the first rise. The ruined lamphouse and the scarecrow are yours.",
  fallow_bell: "There's a dusk bell on the gatepost. Ring it and the fog takes it as an invitation.",
  pit: "West gate, through the graveyard, down the steps past the yews. Bring your own bandages.",
  cards: "There's a table by the inn hearth. Anyone carrying a card will give you a game.",
  shrines: "Six moth shrines in the valley, each by old stone. Pip will fuss when one is near.",
  bounties: "The noticeboard by the well lists what's been eating people. The valley pays in wax.",
} as const;

const q = (who: string, ...lines: string[]): LeadQuote => ({ who, lines });

export const LEADS: LeadDef[] = [
  {
    id: 'flame', title: 'The Flame', question: 'Where did the First Flame go?', main: true,
    stages: [
      { id: 'asked', objective: 'Ask Odile about the First Flame', hint: { poi: 'inn' },
        entry: "The Beacon was lit from the First Flame, and the chapel that kept it drowned. Odile thinks the flame never left. She is at the Guttered Candle, not quite looking at me." },
      { id: 'marsh_edge', objective: 'Meet Odile at the marsh edge', hint: { poi: 'marsh_edge' },
        entry: "Odile went for the flame herself and turned back at the chapel door. She heard singing, and knew a voice. She will show me the way, as far as her nerve goes.",
        quote: q('odile', DIR.flame_road) },
      { id: 'boardwalk', objective: 'Cross the Saltmarsh to the Drowned Chapel', hint: { poi: 'fenwick_farm' },
        entry: "The marsh is the lowest ground in the valley; the Gloam sleeps here by day. I am to mind still water that ripples for no reason.",
        quote: q('odile', DIR.flame_walk, DIR.flame_braziers, DIR.flame_tower) },
      { id: 'chapel', objective: 'Find the crypt beneath the Drowned Chapel', hint: { poi: 'drowned_chapel' },
        entry: "The chapel door. Odile stopped on the step, as promised. Inside, shades sit in the pews singing vespers. None of them has looked up.",
        quote: q('odile', DIR.flame_crypt) },
      { id: 'crypt', objective: 'Reach the First Flame', hint: { poi: 'chapel_crypt' },
        entry: "The pews carry plaques. The choir is the valley's dead, by name; Elspeth Marsh sings alto in the second row. Something conducts them from the crypt stair." },
      { id: 'done_taken', objective: 'The First Flame is in your lantern', hint: { poi: 'inn' }, done: true,
        entry: "I took the First Flame. It burns the dead: every lamp lit from it eats a little of their remembering. The choir stopped mid-verse as I lifted it. The marsh is not quiet now; it is angry." },
      { id: 'done_ember', objective: 'An ember of the First Flame rides in your lantern', hint: { poi: 'inn' }, done: true,
        entry: "I took one ember and left the First Flame in its cup. It burns the dead: every lamp lit from it eats a little of their remembering. The choir sang me out. An ember is a small thing to carry up a tower." },
    ],
  },
  {
    id: 'oil', title: 'The Oil', question: "What is the Beacon's oil made of?", main: true,
    stages: [
      { id: 'asked', objective: 'Ask Brannoch what the oil is made of', hint: { poi: 'inn' },
        entry: "Brannoch says flame is no use dry, and that he alone knows what the Beacon burned. He keeps a ledger. He would like me to ask about it." },
      { id: 'thornwood', objective: 'Follow the glowing spoor into the Thornwood', hint: { poi: 'thornwood_lamp_1' },
        entry: "Lamp oil is rendered glimmer-fat, and only the Glimmerhart still carries enough. Brannoch's ledger has fourteen names since the Beacon failed. The last was six years old.",
        quote: q('brannoch', DIR.oil_wood, DIR.oil_shine, DIR.oil_grove) },
      { id: 'spoor', objective: 'Track the Glimmerhart to its glade', hint: { poi: 'hart_glade' },
        entry: "Wren begs me not to. The hart is why the wood has light of its own. She can press glimmercap oil instead: slower, smaller, in need of tending. She gave me honeythistle, over Pip's objections.",
        quote: q('wren', DIR.oil_glade, DIR.oil_calm) },
      { id: 'glade', objective: 'Decide what the hart is worth', hint: { poi: 'hart_glade' },
        entry: "Seven standing stones, and the Glimmerhart between them, bright as a lamp nobody lit. Steel starts the hunt. A shuttered lantern and an open hand might start something else." },
      { id: 'stood', objective: "Hold the glade against Brannoch's poachers", hint: { poi: 'hart_glade' },
        entry: "The hart ate from my hand. Then lanterns came through the trees, and dogs. Brannoch's people; and behind them, in no hurry, Brannoch." },
      { id: 'done_tallow', objective: 'The Beacon has its oil', hint: { poi: 'inn' }, done: true,
        entry: "I hunted the Glimmerhart. The light went out of it, then the moss, then the trees. There is oil for a full Beacon and the Thornwood is pitch dark at night. Brannoch is not wrong about the fourteen." },
      { id: 'done_glimmercap', objective: "Wren's glimmercap oil will come, slowly", hint: { poi: 'fallow_rise' }, done: true,
        entry: "I stood with the hart and put Brannoch on his back to do it. Wren's glimmercap will give a little oil, slowly, and her beds will grow at Fallow Rise. The valley's safety has always been paid for by something else's life. Brannoch is not wrong about the fourteen." },
    ],
  },
  {
    id: 'glass', title: 'The Glass', question: 'Why did the lens crack?', main: true,
    stages: [
      { id: 'asked', objective: 'Find Marta at the quarry kiln', hint: { poi: 'kiln_camp' },
        entry: "Marta Kettle can cast a new lens. She is more interested in why the old one cracked: good glass does not crack from cold.",
        quote: q('marta', DIR.glass_road) },
      { id: 'siege', objective: 'Keep the kiln burning until dawn', hint: { poi: 'kiln_camp' },
        entry: "The kiln must burn from dusk to dawn, and things come up the old shaft after dark. Lamps, barricades, and a bolt-thrower named Gertrude. Three waves, by Marta's guess." },
      { id: 'mine', objective: 'Follow the rails up to the Hollow', hint: { poi: 'mine_mouth' },
        entry: "Dawn. The cast has a pale seam through its heart: the sunstone was spent. The last live seam shows at the Hollow, before the mine mouth, where the pickers came from.",
        quote: q('marta', DIR.glass_mine, DIR.glass_hollow) },
      { id: 'return', objective: 'Take the sunstone and the shards to Marta', hint: { poi: 'kiln_camp' },
        entry: "The Hollow is the valley's first grave, where the plague carts were tipped. Nobody carved a name. I have sunstone, warm as a held hand, and shards of the old lens ground the wrong way round." },
      { id: 'done_burning', objective: 'A true Beacon lens is cast', hint: { poi: 'inn' }, done: true,
        entry: "The old lens was a burning-glass, ground to draw the Gloam IN. The Beacon never kept the fog out; it burned it. I asked Marta for the old grind all the same. It will work. It always did." },
      { id: 'done_hearth', objective: "Marta's hearth lens is cast", hint: { poi: 'inn' }, done: true,
        entry: "The old lens was a burning-glass, ground to draw the Gloam IN. The Beacon never kept the fog out; it burned it. I asked Marta for her own grind: it gathers without burning. She is not sure it will hold." },
    ],
  },
  {
    id: 'beacon', title: 'The Dark Beacon', question: 'Who put the Beacon out?', main: true,
    stages: [
      { id: 'unlocked', objective: 'Tell Sabine you have two answers', hint: { poi: 'inn' },
        entry: "Two answers of three. That is enough to climb with. Sabine will want to count them before I go." },
      { id: 'climb', objective: "Climb Keeper's Rise at night", hint: { poi: 'causeway' },
        entry: "Sabine gave me the way up, in three breaths. Whoever means to come will meet me on the causeway.",
        quote: q('sabine', DIR.beacon_causeway, DIR.beacon_lamps, DIR.beacon_night) },
      { id: 'tower', objective: 'Climb the Beacon tower to the lamp room', hint: { poi: 'beacon_tower' },
        entry: "The moor is all wind and Pallbearers. The tower door stands open on fog. Every stair is a lamp bracket and every bracket is cold." },
      { id: 'hearth', objective: 'Decide at the Beacon hearth', hint: { poi: 'beacon_hearth' },
        entry: "Maren Halloway is alive. She heard her husband in the flame and put the Beacon out herself. She was not mad; she listened. The hearth is mine to answer for now." },
      { id: 'done_long_burn', objective: 'The Beacon burns', hint: { poi: 'inn' }, done: true,
        entry: "I relit the Beacon. The valley is safe. The dead burn. I knew, and I lit it." },
      { id: 'done_quiet_tide', objective: 'The Beacon stays dark', hint: { poi: 'inn' }, done: true,
        entry: "I left the Beacon dark. The living will move uphill and learn their dead by name. Some of them will not get the chance." },
      { id: 'done_vigil', objective: 'The Beacon is a hearth', hint: { poi: 'inn' }, done: true,
        entry: "We lit the Beacon as a hearth: a light that calls rather than burns. Someone must sit with it every night, for as long as there is a valley." },
    ],
  },
  // ------------------------------------------------------------------ side leads
  {
    id: 'fallow_rise', title: 'Fallow Rise', question: 'What grows in lamplight?', main: false,
    stages: [
      { id: 'deed', objective: 'Visit your plot at Fallow Rise', hint: { poi: 'fallow_rise' },
        entry: "Sabine had no rooms, so she gave me a deed. A ruined lamphouse and whatever I can keep lit.",
        quote: q('sabine', DIR.fallow) },
      { id: 'arrived', objective: 'Kindle the lamphouse and plant something', hint: { poi: 'fallow_rise' },
        entry: "Fallow Rise: a roofless lamphouse, a scarecrow with opinions, and soil that only wakes inside lamplight. It is mine. I have never had a mine before.",
        quote: q('sabine', DIR.fallow_bell) },
      { id: 'done', objective: 'Fallow Rise is lit', hint: { poi: 'fallow_rise' }, done: true,
        entry: "First harvest. It tastes of lamp oil and stubbornness. I will ring the dusk bell when I want company of the wrong sort." },
    ],
  },
  {
    id: 'the_pit', title: 'The Pit', question: 'Who walks out of the Pit?', main: false,
    stages: [
      { id: 'invited', objective: 'Take the steps down to the Pit', hint: { poi: 'pit' },
        entry: "Old Greaves keeps the graveyard, and under it an emptied plague pit where the valley settles its arguments. He holds the coats.",
        quote: q('greaves', DIR.pit) },
      { id: 'done', objective: 'You have walked out of the Pit', hint: { poi: 'pit' }, done: true,
        entry: "I won a bout in the Pit and walked out. Greaves seemed pleased, in a professional way. There is a ladder of names, and mine is at the bottom of it." },
    ],
  },
  {
    id: 'vigil_cards', title: 'A Hand of Vigil', question: 'Who holds the Keeper card?', main: false,
    stages: [
      { id: 'table', objective: 'Play Vigil at the inn hearth', hint: { poi: 'inn' },
        entry: "Vigil: lamps beat shades, shades beat folk, folk tend lamps. Finch says it is simple. Finch says it the way a pike says the water is lovely.",
        quote: q('finch', DIR.cards) },
      { id: 'done', objective: 'You have beaten Finch at Vigil', hint: { poi: 'chandlery' }, done: true,
        entry: "I beat Tobias Finch at Vigil. He stopped stammering for the whole last round, and started again as he paid." },
    ],
  },
  {
    id: 'moth_shrines', title: 'Moth Shrines', question: 'What do the moths remember?', main: false,
    stages: [
      { id: 'told', objective: 'Find a moth shrine', hint: { poi: 'wren_grove' },
        entry: "Wren says the old folk left shrines for mothlings, and that moths remember what people set down.",
        quote: q('wren', DIR.shrines) },
      { id: 'first', objective: 'Find the other moth shrines', hint: {},
        entry: "A shrine: a stone bowl, old honey, wing-dust. Pip sat in it a long moment and came out knowing a new trick. I did not ask how." },
      { id: 'done', objective: 'All six shrines found', hint: {}, done: true,
        entry: "Six shrines. Pip has learned everything stone could teach it, and has started teaching me the look that means 'honey'." },
    ],
  },
  {
    id: 'undertow', title: 'The Undertow', question: 'How far down does the dark go?', main: false,
    stages: [
      { id: 'open', objective: 'Find the stair that has opened in the Hollow', hint: { poi: 'hollow' },
        entry: "What I fought in the lamp room was only what came upstairs. The rest of it is under the Hollow, past the kiln camp, where the rails stop. There is a stair there now." },
      { id: 'descended', objective: 'Go deeper into the Undertow', hint: { poi: 'hollow' },
        entry: "I went down. Each floor pays in wax, and none of it is mine until I have climbed out with it. A rope hangs by every landing. The trick is knowing which landing." },
      { id: 'warden', objective: 'Go deeper into the Undertow', hint: { poi: 'hollow' },
        entry: "Every fourth floor something keeps. It wore a face I had already put down once. It left a stair behind it, and the stair remembers me." },
    ],
  },
  {
    id: 'bounties', title: 'Bounties', question: 'What has been eating the valley?', main: false,
    stages: [
      { id: 'board', objective: 'Take a bounty from the noticeboard', hint: { poi: 'noticeboard' },
        entry: "Sabine pins up what the valley has lost, and to what. Each notice has a name, a place and a price.",
        quote: q('sabine', DIR.bounties) },
      { id: 'done', objective: 'A bounty is settled', hint: { poi: 'noticeboard' }, done: true,
        entry: "One notice taken down. Sabine crossed it through twice. There are always more notices than pins." },
    ],
  },
];

export const LEAD_BY_ID: Record<string, LeadDef> = Object.fromEntries(LEADS.map(l => [l.id, l]));
export const MAIN_LEADS = ['flame', 'oil', 'glass'] as const;
