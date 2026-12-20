// Lore stones, rest tips, bestiary flavour and barks. All data.
import type { BarkLine, BestiaryEntry, Cond, LoreEntry } from './types';

const is = (flag: string, eq: string | boolean): Cond => ({ flag, eq });
const done = (l: string): Cond => ({ flag: 'lead_' + l, gte: 2 });

/** Twelve stones, plaques and notes. `truth` names what each one hints at (never shown). */
export const LORE: LoreEntry[] = [
  { id: 'chapel_plaque_founders', title: 'Pew Plaque, Front Row', truth: 'the choir is the valley dead',
    text: 'RESERVED FOR THE FOUNDING FAMILIES. Orrell, Vane, Kettle, Marsh. "They sit where they sat."' },
  { id: 'chapel_plaque_odile', title: 'Pew Plaque, Second Row', truth: "Odile's mother sings in the choir",
    text: 'ALTO. Elspeth Marsh. "She kept the beat with her foot."' },
  { id: 'chapel_plaque_flame', title: 'Crypt Lintel', truth: 'the First Flame burns memory',
    text: 'WHAT IS BURNED HERE IS REMEMBERED NOWHERE ELSE. Kindle sparingly. Name them as you do.' },
  { id: 'toll_bridge_stone', title: 'Toll Stone', truth: 'the valley has always paid for its light',
    text: 'TOLL: one candle, or the name of one you have lost. The keeper accepts either. Both spend.' },
  { id: 'causeway_marker', title: 'Causeway Marker', truth: 'the Beacon draws the fog to it',
    text: 'Keepers note: the fog climbs TOWARDS the lit Beacon, never away. Do not write this in the log.' },
  { id: 'quarry_tally', title: 'Quarry Tally Board', truth: 'the Hollow is a plague grave',
    text: 'Carts to the Hollow, plague year: 31. Carts returned: 31. Names taken: none. Forgive the hurry.' },
  { id: 'lens_patent', title: "Glassmaker's Note", truth: 'the lens was a burning-glass',
    text: 'Old pattern: grind concave to the valley. I asked why inward. I was paid not to ask twice.' },
  { id: 'thornwood_stone', title: 'Standing Stone', truth: 'the hart is the wood\'s own light',
    text: 'Seven stones, scratched with antlers. Under the oldest: WE DID NOT LIGHT THIS. LEAVE IT LIT.' },
  { id: 'huntmaster_page', title: 'Loose Ledger Page', truth: 'Brannoch is not wrong',
    text: 'Name. Date. Place. Could it have been stopped? The last column says YES, fourteen times over.' },
  { id: 'fenwick_almanac', title: "Fenwick's Almanac", truth: 'what a dark week costs',
    text: 'Night 1: goats gone. Night 2: reeds standing closer. Night 3: oil to the mark. Good tea still.' },
  { id: 'keeper_log', title: "Keeper's Log, Last Entry", truth: 'Maren put the Beacon out',
    text: 'Edrin spoke at second bell. I know his voice. Lamp out at third bell, by my own hand. M.H.' },
  { id: 'guild_letter', title: 'Guild Letter of Posting', truth: 'the Guild sent what it could spare',
    text: 'One Wick assigned, with lantern. No relief is planned. Kindle what is dead; report what is not.' },
];
export const LORE_BY_ID: Record<string, LoreEntry> = Object.fromEntries(LORE.map(l => [l.id, l]));

/** Loading / rest tips, in the Wick's voice. */
export const TIPS: string[] = [
  'A kindled waylamp is a promise: fall anywhere, and wake there.',
  'Dimlings hate lantern light. Stand in my own glow and make them come to me.',
  'A Mourner in strong light turns to salt-stone. Salt-stone answers to a heavy blow.',
  'Shutter the lantern and the fog loses me. So does everyone I am travelling with.',
  'Still water that ripples for no reason has a reason.',
  'A Snuffer does not want me. It wants whatever I lit last.',
  'Oil burns, and so does anything standing in it. This is true of me as well.',
  'Dropped wax waits where I fell, as a small flame. It does not wait for ever.',
  'Crops only grow inside lamplight. So, it turns out, do villages.',
  'Stand idle and Pip drifts the way the pinned lead lies. Pip is rarely wrong, and never modest.',
];

/** Only creatures that ship. `weakness` unlocks after three kills. */
export const BESTIARY: BestiaryEntry[] = [
  { id: 'dimling', name: 'Dimling', question: 'Can you hold your ground in the light?',
    lines: ['Scraps of Gloam with just enough spite to stand up.', 'They wait at the edge of the lantern and take turns being brave.'],
    weakness: 'They come from behind, one at a time. Kindle any lamp and the whole pack scatters.' },
  { id: 'mourner', name: 'Mourner', question: 'Did you bring light?',
    lines: ['The drowned, walking slowly so as not to spill.', 'It hits like a door closing on a hand.'],
    weakness: 'Brazier light or a Flare turns it to salt-stone. A heavy blow shatters salt-stone.' },
  { id: 'snuffer', name: 'Snuffer', question: 'What are you protecting?',
    lines: ['A thin thing with a long reach and no interest in me whatever.', 'It runs at the nearest flame like a child at a puddle.'],
    weakness: 'It flees when chased. Stand between it and the lamp and it has no second idea.' },
  { id: 'wailer', name: 'Wailer', question: 'Who do you kill first?',
    lines: ['It floats at the back and grieves loudly on behalf of the others.', 'While it wails, its friends take blows without minding.'],
    weakness: 'Interrupt the wail and the shield drops. Leave it be and it calls more to the wake.' },
  { id: 'pallbearer', name: 'Pallbearer', question: 'Can you get behind me?',
    lines: ['It carries a coffin lid as a shield, and has not said whose.', 'Strike the lid and it thanks you with the slam.'],
    weakness: 'Open after its slam, or from the flank. A held heavy stroke breaks the guard.' },
  { id: 'lurker', name: 'Lurker', question: 'Did you read the water?',
    lines: ['Under the shallows, patient as a debt.', 'It takes an ankle first and discusses the rest below.'],
    weakness: 'Ripples give it away. Shine a light on the water and it is only a wet, embarrassed thing.' },
  { id: 'thornwolf', name: 'Thornwolf', question: 'Are you watching your back?',
    lines: ['Bramble grown through fur, or fur grown through bramble.', 'The one in front of me is the one I am meant to look at.'],
    weakness: 'They fear fire. Hurt the alpha and the pack falls back to howl about it.' },
  { id: 'tusker', name: 'Tusker', question: 'Where will you be standing?',
    lines: ['A boar the size of a handcart with the temper of two.', 'It decides on a line and trusts the world to move.'],
    weakness: 'The charge runs straight. Put a tree or a rock behind me, and step aside late.' },
  { id: 'poacher_blade', name: 'Poacher (Shield)', question: 'Can you break the line?',
    lines: ["Brannoch's hires. Decent people at a bad wage.", 'The shield is there so the bow behind it can take its time.'],
    weakness: 'Break the shield with a heavy stroke. They rout the moment their leader drops.' },
  { id: 'poacher_bow', name: 'Poacher (Bow)', question: 'Can you break the line?',
    lines: ['Stands behind a friend and a tree, in that order.', 'Throws oil when cornered, which is a mistake near a lantern.'],
    weakness: 'Close the distance and it has nothing. Its spilled oil burns whoever stands in it.' },
  { id: 'husk', name: 'Husk', question: 'Which lamp is real?',
    lines: ['A miner the Gloam kept, still carrying a lamp that gives no light.', 'Moths go to it anyway. Pip has been warned, repeatedly.'],
    weakness: 'The false lamp casts no shadow. Dodge the thrown pick; it has only the one.' },
  { id: 'choirmaster', name: 'The Choirmaster', question: 'Can you keep time?',
    lines: ['He conducts the drowned through vespers and corrects them gently.', 'His bell decides which ground is safe, and changes its mind.'],
    weakness: 'Read the rings: lit ring on one toll, dark ring on the next. His Mourners still fear a brazier.' },
  { id: 'glimmerhart', name: 'The Glimmerhart', question: 'What is it worth?',
    lines: ['The last light in the Thornwood that nobody had to kindle.', 'It charges through its own afterimage and expects me to pick wrong.'],
    weakness: 'Look away from the antler-flare. The true hart is the one that leaves hoofprints.' },
  { id: 'brannoch', name: 'Brannoch Vane', question: 'Can you wait?',
    lines: ['Huntmaster. He fights the way he does sums: no wasted figures.', 'He parries greed and whistles for Bramble and Soot.'],
    weakness: 'He punishes the third swing. Strike twice, step out, and deal with the hounds first.' },
  { id: 'hollow_maw', name: 'The Hollow Maw', question: 'What will you set alight?',
    lines: ['The first grave in the valley, grown a mouth.', 'It goes under, comes up where I was, and spits slag between.'],
    weakness: 'Its slag pools like oil. Lure it up through a pool and put a flame to it.' },
  { id: 'maren', name: 'Keeper Maren', question: 'Can you beat your own training?',
    lines: ['Pole, lantern, roll. Every move I have, nineteen years better.', 'She apologises before the heavy stroke. It lands regardless.'],
    weakness: 'She was taught the same openings I was. Bait the roll, then answer it.' },
  { id: 'undertow', name: 'The Undertow', question: 'Can you keep four lights lit?',
    lines: ['Everything the Beacon burned, come back with a shape and a question.', 'It floods the room from the rim inward and snuffs what it can reach.'],
    weakness: 'It can only be hurt while two rim braziers burn. Kindle them, then guard them.' },
];
export const BESTIARY_BY_ID: Record<string, BestiaryEntry> = Object.fromEntries(BESTIARY.map(b => [b.id, b]));

export interface BarkSet {
  idle: BarkLine[];
  night: BarkLine[];
  /** keys: lamp_kindled, player_guttered, boss_dead:<id>, ending:<id> */
  events: Record<string, BarkLine[]>;
}

export const BARKS: Record<string, BarkSet> = {
  sabine: {
    idle: [
      'Forty-one. I keep saying it so it stays true.',
      'That candle is down a finger since noon. Somebody has been reading.',
      'Wipe your feet. The fog comes in on boots.',
      'I have buried three mayors and a cat. The cat was missed.',
      'If you are standing, you can carry something.',
      { text: 'Fenwick sent eggs again. I have run out of people to give them to.', if: is('fenwick_saved', true) },
    ],
    night: ['Dusk count. Hold still and be counted.', 'Bar the door behind you. Twice.'],
    events: {
      lamp_kindled: ['Another lamp. I shall add it to the list of things that are ours.'],
      player_guttered: ['You went out, and came back. I am not altering the count for that.'],
      'boss_dead:choirmaster': ['The marsh has lost its metronome, I hear.'],
      'boss_dead:undertow': ['The wind has dropped. I had forgotten what the valley sounds like under it.'],
      'ending:long_burn': ['Forty-one at dusk. Forty-one at dawn.'],
      'ending:quiet_tide': ['Pack what you can carry uphill. Leave the dresser.'],
      'ending:vigil': ['Rota is on the board. Read it; I shall not chase you.'],
    },
  },
  odile: {
    idle: [
      'I can trim a wick blind. It is the only trick I was taught.',
      'Do not ask how I am. Ask me something with an answer.',
      'The lamp-room key is still on my belt. It opens nothing now.',
      'Guild boots. You can hear them coming, which I suppose is the point.',
      'I count stairs when I cannot sleep. Two hundred and twelve.',
      { text: 'I caught myself humming the alto line. Dreadful habit.', if: is('flame', 'ember') },
    ],
    night: ['Listen. No, never mind. It was only wind.', 'She used to light the Beacon at this hour.'],
    events: {
      lamp_kindled: ['Clean flame. Somebody taught you properly.'],
      player_guttered: ['You look like a snuffed candle. Sit down before you smoke.'],
      'boss_dead:choirmaster': ['So they sing unconducted now. Mother always did come in early.'],
      'boss_dead:maren': ['She fought you? She never even raised her voice at me.'],
      'ending:vigil': ['First watch is mine. Do not argue.'],
    },
  },
  brannoch: {
    idle: [
      'Eat something. I have never trusted a thin Wick.',
      'Tracks say boar, east fence, before dawn. Tracks are honest.',
      'Bramble! Leave the moth be.',
      'Fourteen. I check the page as if it might have changed.',
      'A sharp blade is a kindness. Ask any deer.',
      { text: 'Quiet wood tonight. I made it quiet. I know.', if: is('oil', 'tallow') },
    ],
    night: ['Gate watch is mine. Go and sleep like someone with a roof.', 'Wolves are singing. Count the voices, then add two.'],
    events: {
      lamp_kindled: ['One more lit. That is a name I do not have to write.'],
      player_guttered: ['You got up again. Most in my book did not have the knack.'],
      'boss_dead:glimmerhart': ['It is done, then. Do not let anyone tell you it was nothing.'],
      'boss_dead:hollow_maw': ['Marta says you burned a grave. Hard valley, this.'],
      'ending:quiet_tide': ['Uphill, all of you, before dusk. I shall walk last.'],
    },
  },
  wren: {
    idle: [
      'Shh. That one is moulting. It is very private about it.',
      'Glimmercap wants singing to. I do not make the rules.',
      'You walk like a village. Heel first. The wood hears.',
      'Pip has a seed stuck to it. No, leave it; that is how seeds travel.',
      'The moths say rain. The moths always say rain.',
      { text: 'The hart came by at dawn. It asked after you, in its way.', if: is('oil', 'glimmercap') },
    ],
    night: ['Eyes soft. The wood shows you more if you do not stare.', 'Something is hunting. Not you. Probably not you.'],
    events: {
      lamp_kindled: ['Oh! The moths like that one. It has a kind colour.'],
      player_guttered: ['You smell of burnt wick. Pip, has it been careless again?'],
      'boss_dead:glimmerhart': ['The moss went out. All of it, at once, like a held breath.'],
      'boss_dead:brannoch': ['He will limp for a month and call it weather.'],
    },
  },
  marta: {
    idle: [
      'Slag and cinders, who moved my tongs?',
      'Glass is only sand that has been properly frightened.',
      'Stand upwind. No, the other upwind.',
      'Gertrude needs oiling. Gertrude always needs oiling.',
      'Lovely colour in the kiln today. That, or my eyebrows are alight.',
      { text: 'I tap that lens every morning. Not a crack. Not ONE.', if: done('glass') },
    ],
    night: ['Keep her fed! A kiln sulks if she cools.', 'Hear the shaft? That is not wind. Wind does not shuffle.'],
    events: {
      lamp_kindled: ['Good clean burn! You could cast by that.'],
      player_guttered: ['You went out like a wet match! Come and stand by something hot.'],
      'boss_dead:hollow_maw': ['You set a grave on fire! I mean that as praise!'],
      'ending:vigil': ['She HOLDS! I said she might! I did say might!'],
    },
  },
  finch: {
    idle: [
      'Candles! Tallow, beeswax, and one I would, ah, not light indoors.',
      'No refunds on wicks. That is not a threat. It is a little bit a threat.',
      'I do not suppose you play cards? No reason. No reason at all.',
      'Do mind the display. It took a morning, and my nerves.',
      'Prices are up. So is everything that eats people.',
    ],
    night: ['We close at dusk. We, ah, close very firmly at dusk.', 'Is the door barred? I shall check again. It costs nothing.'],
    events: {
      lamp_kindled: ['Oh, well kindled! I sell the wax for that, you know. At cost. Nearly.'],
      player_guttered: ['You look dreadful. I have a tonic. It is mostly candle.'],
      'ending:long_burn': ['Late opening tonight! I have always wanted to say that.'],
    },
  },
  hob: {
    idle: ['Mm.', 'Purl two. Then the hinge.', 'Hot. Mind.', 'Bent it? Bring it.', 'Sock for the anvil. It gets cold.'],
    night: ['Forge stays lit. Sit by it.', 'Quiet. Good for counting stitches.'],
    events: {
      lamp_kindled: ['Good lamp.'],
      player_guttered: ['Dented. You, I mean. Sit.'],
      'boss_dead:undertow': ['Heard the bell. Made you a scarf.'],
    },
  },
  greaves: {
    idle: [
      'Six feet is tradition. Four does the job. Do not tell Sabine.',
      'Lovely soil in the east corner. Wasted on the present tenants.',
      'I never forget a face. I do most of them twice.',
      'Mind the yew roots. They trip the living as well.',
      'Bout tonight, if you fancy. I hold the coats and the opinions.',
    ],
    night: ['Evening. They are restless below; it is the damp.', 'Down the steps, if you want your nose altered.'],
    events: {
      lamp_kindled: ['A lamp by the graves. They do appreciate being able to read.'],
      player_guttered: ['Back already? I had not even measured you.'],
      'ending:quiet_tide': ['Benches by the fog-line. Visiting hours are dusk to whenever.'],
    },
  },
  tam: {
    idle: [
      'Is Pip asleep? Is Pip pretending?',
      'I can hold my breath to the well and back. Nearly.',
      'Hob is knitting a secret. It has wing holes.',
      'Mum says not past the gate. The gate is a long way past me.',
      'Do moths have names for us?',
    ],
    night: ['I am not scared. Pip is, though. I will stay near for Pip.', 'Mum says bed. I say five minutes. Mum says bed.'],
    events: {
      lamp_kindled: ['Do it again! Do another one!'],
      player_guttered: ['You went OUT. Like a candle! Did it hurt? Was it brilliant?'],
      'ending:vigil': ['I am on the rota when I am ten. That is ages.'],
    },
  },
  fenwick: {
    idle: [
      'Third plank. I keep saying. I shall fix it come spring.',
      'Saltwort is up. The goats are still down, wherever down is.',
      'Tea? It is mostly marsh.',
      'They stand in the reeds of an evening, like folk at a fence.',
      'One lamp is a living, if you are not greedy.',
    ],
    night: ['Lamp is trimmed. That is the whole of my evening.', 'Hear them? Vespers. You could set a clock.'],
    events: {
      lamp_kindled: ['Two lamps on one marsh! We are practically a town.'],
      player_guttered: ['You look how my goats went. Sit; I shall boil something.'],
      'boss_dead:choirmaster': ['They sing ragged now. I find I prefer it.'],
    },
  },
  maren: {
    idle: [
      'I trimmed this wick nineteen years. My hands still reach for it.',
      'Do you hear the tide? No. Good.',
      'Edrin mended nets. Badly. I have kept one.',
      'Two hundred and twelve stairs. Odile counts them too.',
      'A keeper listens for the lamp. I listened too well.',
    ],
    night: ['Second bell. He spoke at second bell.', 'Dark is not empty. I ought to have been taught that first.'],
    events: {
      lamp_kindled: ['Steady hands. The Guild still teaches that, then.'],
      'ending:vigil': ['Sit. Listen. Do not flinch. There, that is the whole craft.'],
    },
  },
};
