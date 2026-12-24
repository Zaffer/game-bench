// BAD PENNY — the home-ship hub. The menu IS the ship: a cutaway deck plan whose rooms are the screens.
import { el, ui, key, clear, esc } from './ui.js';
import { S, save, addScrap, canAfford, startJob, jobDone, jobRemaining, jobProgress, removeJob, jobsOf, fmtTime, buffActive, setBuff, itemDef, owns } from '../core/save.js';
import { computeStats, FRAMES } from '../game/data.js';
import { audio } from '../core/audio.js';
import { input } from '../core/input.js';
import { portrait } from './portraits.js';
import { CAST, TALK, LOGS, MISSION_BRIEFS, ROOM_FLAVOR } from '../story/script.js';
import { playDialogue } from './dialogue.js';
import { openHangar } from './hangar.js';
import * as dice from './dice.js';
const openDice = dice.openDice;

// ── static data ──────────────────────────────────────────────────────────────
const ROOMS = [
  { id: 'sim', name: 'Sim Pod', code: 'D5 · AFT', sub: 'Duels · Online link', crew: ['pip'] },
  { id: 'archive', name: 'Archive', code: 'D3 · CORE', sub: 'Black box decryption', crew: ['log'] },
  { id: 'mess', name: 'Mess', code: 'D2 · MID', sub: 'Scram · Bar · The Admiral', crew: ['laz', 'biscuit'] },
  { id: 'hangar', name: 'Hangar', code: 'D4 · KEEL', sub: 'Fitting · Fabricator', crew: ['tam'] },
  { id: 'bridge', name: 'Bridge', code: 'D1 · FWD', sub: 'Jobs · Contracts · Probes', crew: ['oda', 'kettle'] },
];
const ROOM = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
const JOB_KIND = { bridge: 'probe', hangar: 'fab', archive: 'decrypt' };

const PROBES = [
  { id: 'shallow', name: 'Shallow sweep', secs: 180, min: 40, max: 70, desc: 'Once round the near debris. Back before the tea goes cold.' },
  { id: 'trench', name: 'Debris trench', secs: 480, min: 110, max: 170, desc: 'Where the big hulls settled. Sharper edges, better pickings.' },
  { id: 'deep', name: 'Deep Hollow', secs: 1200, min: 260, max: 380, bonus: 0.35, desc: 'Past the last beacon. Things wash up there that were never lost here.' },
];
const PROBE_SLOTS = 2;
const BONUS_DICE = ['d_cool', 'd_hot', 'd_lucky', 'd_twin', 'd_heavy', 'd_echo'];
const DIE_NAME = { d_cool: 'Coolant die', d_hot: 'Hot die', d_lucky: 'Lucky die', d_twin: 'Twin die', d_heavy: 'Heavy die', d_echo: 'Echo die' };
const HAUL_LINES = [
  'Pip reports the haul was "easy". Pip is missing an antenna. I have chosen not to ask.',
  'I have itemised the salvage. Forty percent of it is technically still on fire.',
  'Pip beeped for six straight minutes. Summary: it found things, and it would like praise.',
  'Please note one of these crates is ticking. I am sure that is fine. I am boiling slightly.',
  'Pip says a Gleaner followed it home. Pip says many things. I have locked the airlock regardless.',
  'All salvage accounted for. One item was a boot. There was a foot in it. It has been logged as "misc".',
  'The probe returned with more dents than it left with. It regrets nothing. I regret the paperwork.',
  'Pip would like it known that it "fought a rock". The rock is in bay two. It appears to have lost.',
];
const DECRYPT_SECS = { log1: 30, log2: 45, log3: 60, log4: 75, log5: 60, log6: 5 };
const OPPONENTS = [
  { id: 'laz', stage: 1, line: 'House rules. His house.' },
  { id: 'tam', stage: 2, line: 'Counts cards. Out loud.' },
  { id: 'kettle', stage: 3, line: 'Has run the numbers. Twice.' },
  { id: 'oda', stage: 4, line: 'Never blinks first.' },
  { id: 'voss', stage: 99, line: 'Per my last roll.' },
];
const DRINKS = [
  { id: 'fury', name: 'Paint Stripper', cost: 40, fx: '+12% weapon damage', desc: 'Technically a solvent. You will be angry at a specific bulkhead for an hour.' },
  { id: 'cool', name: 'Coolant Spritz', cost: 40, fx: '+18% cooling', desc: 'Half gin, half actual coolant. Laz swears it is the safe half.' },
  { id: 'iron', name: 'The Bulkhead', cost: 40, fx: '+25 hull', desc: 'Stout so thick the spoon stands up. So will you, eventually.' },
];
const FALLBACK_CAST = { rook: { name: 'Rook', role: 'Pilot' }, log: { name: 'Black Box', role: 'Flight recorder' }, pip: { name: 'Pip', role: 'Salvage drone' }, biscuit: { name: 'Admiral Biscuit', role: "Ship's cat" } };

const PROPS = {
  bridge: `<svg viewBox="0 0 120 80"><path class="ln" d="M6 72h108"/><path class="ln" d="M14 72V52h44v20"/><circle class="blink b1" cx="24" cy="62" r="2.6"/><circle class="blink b2" cx="36" cy="62" r="2.6"/><circle class="blink b3" cx="48" cy="62" r="2.6"/><ellipse class="ring" cx="86" cy="71" rx="11" ry="2.2"/><g class="kettle"><path class="ln" d="M76 72V54q0-9 10-9t10 9v18z"/><path class="ln" d="M96 56l9-7"/><path class="ln" d="M76 54q-8 0-8 7t8 7"/><path class="ln" d="M82 45h8"/><path class="steam s1" d="M107 44q-5-6 0-11t0-11"/><path class="steam s2" d="M100 40q-5-6 0-11t0-11"/><path class="steam s3" d="M112 38q-4-5 0-9t0-9"/><path class="steam s4" d="M104 36q5-6 0-11t0-11"/></g><!--cat--></svg>`,
  mess: `<svg viewBox="0 0 120 80"><path class="ln" d="M6 72h108"/><path class="ln" d="M12 72V56h40v16M12 56h-4M52 56h4"/><path class="ln" d="M24 56V40h6v16M25 40v-6h4v6"/><rect class="ln" x="38" y="48" width="8" height="8"/><circle class="dot" cx="42" cy="52" r="1.2"/><path class="ln" d="M60 72l2-5h11l2 5"/><!--cat--></svg>`,
  hangar: `<svg viewBox="0 0 160 80"><path class="ln" d="M4 8h152M20 8v6M140 8v6"/><g class="arm"><path class="ln" d="M80 8v22l22 14"/><circle class="dot" cx="80" cy="30" r="2.4"/><path class="spark" d="M102 44l5 2m-5-2l2 5m-2-5l5-3"/></g><path class="ln" d="M40 66l18-10h44l22 10-22 8H58z"/><path class="ln" d="M70 56l6-6h16l6 6"/><path class="ln" d="M4 76h152"/><path class="cone" d="M135 14l-13 60h36l-13-60z"/><path class="ln" d="M134 14h12l-3-5h-6z"/><!--cat--></svg>`,
  archive: `<svg viewBox="0 0 120 80"><rect class="ln" x="14" y="22" width="92" height="46"/><path class="ln" d="M14 34h92"/><circle class="reel" cx="40" cy="52" r="10"/><circle class="reel" cx="80" cy="52" r="10"/><circle class="dot" cx="40" cy="52" r="2"/><circle class="dot" cx="80" cy="52" r="2"/><path class="ln" d="M50 52h20"/><circle class="blink b2" cx="22" cy="28" r="2.2"/><path class="wave" d="M34 28h4l2-4 3 8 3-8 3 8 3-6 2 2h44"/><!--cat--></svg>`,
  sim: `<svg viewBox="0 0 100 100"><path class="ln" d="M30 92V40q0-22 20-22t20 22v52z"/><path class="ln" d="M36 56q14-10 28 0"/><circle class="pulse" cx="50" cy="62" r="8"/><circle class="pulse p2" cx="50" cy="62" r="8"/><circle class="dot" cx="50" cy="62" r="2.4"/><path class="ln" d="M22 92h56"/><!--cat--></svg>`,
};

// The Admiral: awake at home in the Mess, a sleeping loaf anywhere else (drawn into that room's prop).
const CAT_SIT = `<g class="cat"><path class="tail" d="M98 70q14 0 12-14"/><path class="fill" d="M78 72q-2-22 10-22t12 22z"/><path class="fill" d="M79 52l-1-9 6 4q4-2 8 0l6-4-1 9q-1 7-9 7t-9-7z"/><circle class="eye" cx="85" cy="51" r="1.3"/><circle class="eye" cx="93" cy="51" r="1.3"/></g>`;
const catLoaf = (x, y, k) => `<g class="cat nap" transform="translate(${x} ${y}) scale(${k})"><path class="tail" d="M11 -2q9 1 8 -9"/><path class="cfill" d="M-13 0q-2-11 9-11h7q11 0 10 11z"/><path class="cfill" d="M-17-6l-1-7 5 3q3-1 6 0l5-3-1 7q0 6-7 6t-7-6z"/><path class="lid" d="M-14-6q1 2 3 0M-9-6q1 2 3 0"/><path class="zz" d="M-7-19h4l-4 4h4"/><path class="zz z2" d="M0-25h3l-3 3h3"/></g>`;
const CAT_AT = { mess: CAT_SIT, bridge: catLoaf(38, 52, 0.9), hangar: catLoaf(24, 76, 1), archive: catLoaf(82, 22, 0.9), sim: catLoaf(52, 19, 0.8) };

// ── who is where ─────────────────────────────────────────────────────────────
// Presence is flavour only: it lives in memory, never in the save, and no room function depends on it.
const HOME = { oda: 'bridge', kettle: 'bridge', tam: 'hangar', laz: 'mess', log: 'archive', biscuit: 'mess', pip: 'sim' };
const CREW_ORDER = ['oda', 'kettle', 'tam', 'laz', 'log', 'biscuit', 'pip'];
const ROAM = { // weighted haunts: home most of the time
  oda: [['bridge', 66], ['mess', 28], ['hangar', 6]],
  tam: [['hangar', 64], ['bridge', 23], ['mess', 13]],
  laz: [['mess', 62], ['hangar', 27], ['bridge', 11]],
};
const CREW = { where: { ...HOME }, barked: {}, heard: {}, opened: 0 };
const WANDER_NOTE = {
  'oda>mess': 'THE CAPTAIN IS IN THE MESS · IT IS NOT FRIDAY', 'oda>hangar': 'THE CAPTAIN IS INSPECTING THE HANGAR · TAM IS THRILLED', 'oda>bridge': 'CAPTAIN ON THE BRIDGE',
  'tam>bridge': 'TAM IS ON THE BRIDGE · VOICES ARE RAISED', 'tam>mess': 'TAM HAS DOWNED TOOLS · SOUP', 'tam>hangar': 'TAM IS BACK IN THE HANGAR · SOMETHING IS BEING HIT',
  'laz>hangar': 'LAZ HAS GONE TO BOTHER TAM', 'laz>bridge': 'LAZ IS ON THE BRIDGE QUOTING ODDS', 'laz>mess': 'LAZ IS BACK BEHIND THE BAR',
  'kettle>mess': 'SOMEBODY HAS CARRIED KETTLE TO THE MESS · KETTLE OBJECTS', 'kettle>bridge': 'KETTLE HAS BEEN RETURNED TO THE BRIDGE · NO APOLOGY WAS MADE',
  'biscuit>*': 'THE ADMIRAL HAS RELOCATED · NO REASON GIVEN', 'pip>sim': 'PIP HAS GONE HOME TO CHARGE', 'pip>*': 'PIP IS FOLLOWING THE CAT AGAIN',
};

// Overheard exchanges, by pairing: [who, line, who, line, { min, max, in, when }]. Two lines, ≤ 90 chars each.
// `when`: pre = before the "Don't trust the new pilot" reveal · sus = stage 4, after it · (min/max are S.stage bounds)
const BANTER = {
  'oda+tam': [
    ['tam', "Port coupling's weeping again. I've named the leak. It's called Budget.", 'oda', "Then it's the only thing aboard with a name and no tab."],
    ['oda', "Tam. Why is there a wrench in my chair?", 'tam', "It's holding the chair together. Sit round it.", { in: 'bridge' }],
    ['tam', "I need forty scrap for gaskets or the next jump's a surprise.", 'oda', "Take it out of the flask fund. ...No. Take it out of Laz."],
    ['oda', "Give me a number, Tam. Will she hold?", 'tam', "She'll hold. She'll complain, I'll complain, but she'll bloody hold."],
    ['tam', "You've been steering with the trim tabs again. I can hear it in the hull.", 'oda', "The hull tells tales. I liked it better when it only leaked."],
    ['tam', "New hire parked the Runt nose-in. Nose-IN, Captain.", 'oda', "They parked it. That puts them in the top third of our pilots.", { max: 3 }],
    ['tam', "I've put a cut-out on the Runt's drive. You should hear it from me.", 'oda', "I'd have ordered it. I'm glad I didn't have to.", { when: 'sus' }],
    ['oda', "You took the cut-out off before I asked.", 'tam', "You were going to ask? Thought you'd gone soft. Welcome back.", { min: 5 }],
    ['tam', "Nobody's dead and nothing's on fire. I don't know what to do with my hands.", 'oda', "There's a ship, Tam. Swear at it lovingly.", { min: 6 }],
  ],
  'laz+oda': [
    ['laz', "Captain. The usual? Or the usual, but in a clean glass?", 'oda', "Surprise me. Not like last time.", { in: 'mess' }],
    ['oda', "What are the odds on the next job, Laz?", 'laz', "For you, darling? I never quote odds to people I'd miss."],
    ['laz', "Your tab has reached a number I only know in theory.", 'oda', "Put it with the Combine's. They can fight over me."],
    ['oda', "That bottle was full on Tuesday.", 'laz', "Evaporation, Captain. The Hollow is very dry. Ask anyone. Ask me."],
    ['oda', "It is not Friday.", 'laz', "It's Friday somewhere in the Hollow, Captain. Time's gone funny out here.", { min: 1 }],
    ['laz', "I've a small book open on the new hire. Care to—", 'oda', "I'm not betting on my own pilot. ...What's the over?", { max: 3 }],
    ['laz', "Nobody's asked me the odds on Rook. First time my book's gone quiet.", 'oda', "Keep it closed, Laz. That's an order. And a favour.", { when: 'sus' }],
    ['oda', "You had money on Rook turning Voss down.", 'laz', "I had everything on it. First sure thing I ever lost sleep over.", { min: 5 }],
    ['laz', "Day twenty-one, Captain. What do we drink to now?", 'oda', "Twenty-two.", { min: 6 }],
  ],
  'laz+tam': [
    ['laz', "Tam, light of my life, what does this lever do?", 'tam', "Removes quartermasters. Pull it and find out.", { in: 'hangar' }],
    ['laz', "I'm running a book on the fabricator finishing on time.", 'tam', "Put me down for 'when it's bloody done'. And shift, you're on my flux.", { in: 'hangar' }],
    ['tam', "Who stacked gin crates on my reactor spares?", 'laz', "Those ARE reactor spares, darling. Read the label I put on them."],
    ['laz', "You look ravishing in that welding mask.", 'tam', "I'm not wearing it. That's just my face, you plum."],
    ['tam', "You owe me a torque wrench and an apology.", 'laz', "I'll give you three-to-one on the wrench."],
    ['tam', "This soup's got a rivet in it.", 'laz', "Iron's good for you. That one's on the house.", { in: 'mess' }],
    ['laz', "You gave them the pen, Tam. That's not nothing.", 'tam', "Thirty-seven of me did. Sod off, Laz. ...Leave the tea.", { when: 'sus' }],
    ['laz', "You took the cut-out off early. I saw. I see everything.", 'tam', "Tell anyone and I'll weld your till shut.", { min: 5 }],
    ['laz', "A plaque, Tam. For a coupling.", 'tam', "It's a teabag on a staple and I've never been prouder. Hands off.", { min: 6 }],
  ],
  'kettle+laz': [
    ['laz', "Kettle, sweetheart, what are my chances tonight?", 'kettle', "Of what? I have checked four categories. All of them are low."],
    ['kettle', "The bar inventory is short by one bottle. I have checked four times.", 'laz', "Check a fifth, darling. I'll be over here. Humming."],
    ['laz', "Fancy a wager? Loser descales the winner.", 'kettle', "I do not gamble. I calculate. Also: how dare you."],
    ['kettle', "You have relabelled the coolant as 'gin (strong)'. Again.", 'laz', "And the gin as coolant. It balances, sweetheart. Like a ledger."],
    ['kettle', "I would like it noted that I was carried here without consent.", 'laz', "Noted, darling. You're the best-looking thing on my counter.", { in: 'mess' }],
    ['laz', "You ranked yourself sixth on the 'don't trust' list.", 'kettle', "Sixth of four hundred. I have decided that is flattering.", { min: 1, when: 'pre' }],
    ['kettle', "I have revoked Rook's galley privileges. It felt proportionate.", 'laz', "You'll have them back on the tea rota by Tuesday. Two-to-one.", { when: 'sus' }],
    ['laz', "Odds on tomorrow, Kettle?", 'kettle', "Unknown. For the first time, genuinely unknown. I am boiling. It is joy.", { min: 6 }],
  ],
  'kettle+tam': [
    ['kettle', "You have exceeded the rated torque on that bolt by a factor of three.", 'tam', "Rated by cowards. She likes it tight."],
    ['tam', "Kettle, did you reorder my toolbox alphabetically?", 'kettle', "By mass. Alphabetical is for amateurs. You are welcome."],
    ['kettle', "The fabricator queue is in order. I have checked four times.", 'tam', "Check a fifth and I'm fitting you with a whistle."],
    ['tam', "Give me the reactor numbers. The real ones.", 'kettle', "The real ones are upsetting. I have prepared some kinder ones."],
    ['kettle', "There is a sandwich in bay two. Carbon dating suggests March.", 'tam', "That's load-bearing. Leave it."],
    ['tam', "Who put the AI next to the toaster?", 'kettle', "We have been talking. The toaster has concerns.", { in: 'mess' }],
    ['kettle', "You installed a cut-out on the Runt. I logged it. I did not flag it.", 'tam', "Ta. ...You boiled when I fitted it, though.", { when: 'sus' }],
    ['kettle', "I have had a plaque made for the port coupling.", 'tam', "It's a stapled teabag, you daft appliance. ...It stays up.", { min: 6 }],
  ],
  'kettle+oda': [
    ['kettle', "Captain, the chart drawer is clinking. I have checked four times.", 'oda', "Then stop checking, Kettle."],
    ['oda', "Status.", 'kettle', "Three payments behind, one cat ahead. Otherwise nominal-ish."],
    ['kettle', "I took the liberty of whistling at oh-six-hundred.", 'oda', "I noticed. The whole deck noticed. The Combine noticed."],
    ['oda', "Tea, Kettle.", 'kettle', "I am the ship's AI, not a— it is already brewing. Four minutes."],
    ['kettle', "For the record, it is not Friday. I mention it because of the drawer.", 'oda', "I was looking for a chart."],
    ['oda', "Run the recording again.", 'kettle', "That would be the twelfth time. It ends the same way. I am sorry.", { min: 1, when: 'pre' }],
    ['kettle', "I can lock Rook out of the Runt from here, Captain. Say the word.", 'oda', "No. If I'm wrong about them, I'll be wrong to their face.", { when: 'sus' }],
    ['oda', "What day is it, Kettle?", 'kettle', "Twenty-something. I have stopped counting down. I am counting up.", { min: 6 }],
  ],
  'biscuit+oda': [
    ['oda', "Admiral. That's my chair.", 'biscuit', "*does not move. Has never moved. Will outlive the chair.*", { in: 'bridge' }],
    ['oda', "Permission to come aboard my own bridge?", 'biscuit', "*one slow blink. Permission pending.*", { in: 'bridge' }],
    ['biscuit', "*asleep across the nav console, one paw resting on JETTISON*", 'oda', "Nobody breathe. Nobody breathe near that paw.", { in: 'bridge' }],
    ['oda', "Twelve years navy. Outranked by nine pounds of fur.", 'biscuit', "*purrs. It is not agreement. It is confirmation.*"],
    ['oda', "That's my glass you're sitting next to.", 'biscuit', "*moves the glass one inch toward the edge. Holds eye contact.*", { in: 'mess' }],
    ['oda', "Carry on, Admiral.", 'biscuit', "*was going to anyway*"],
  ],
  'biscuit+tam': [
    ['tam', "Oi. Off the Runt. That's fresh sealant.", 'biscuit', "*leaves. Leaves pawprints. Considers the panel signed.*", { in: 'hangar' }],
    ['biscuit', "*asleep in the parts tray, on the exact part required*", 'tam', "...Fine. I'll machine another. Don't get up, your ladyship."],
    ['tam', "If my ten-mil socket's gone down that grating again—", 'biscuit', "*looks at the grating. Looks at Tam. Looks at the grating.*"],
    ['tam', "Who's a good inspector? Who found the warm bit of the reactor?", 'biscuit', "*purring. Radioactive only in spirit.*"],
    ['tam', "That's my lunch.", 'biscuit', "*was. Past tense. Chews without breaking eye contact.*"],
  ],
  'biscuit+laz': [
    ['laz', "Admiral, the house extends you a line of credit.", 'biscuit', "*knocks a die off the table. Six. It is always six.*"],
    ['laz', "I'd never bet against you, gorgeous.", 'biscuit', "*accepts this, and also the anchovy*"],
    ['biscuit', "*sits on the tab ledger. Specifically on Laz's page.*", 'laz', "See? She understands discretion."],
    ['laz', "Two-to-one she ignores the new hire today.", 'biscuit', "*ignores Laz instead, on principle*"],
    ['laz', "That's the good cream, darling. That's for paying customers.", 'biscuit', "*is paid for. By everyone. Forever.*"],
    ['laz', "You're on that recording, you know. Purring, right at the end.", 'biscuit', "*washes one paw, unbothered by causality*", { min: 1 }],
    ['laz', "You knew the whole time, didn't you, Admiral?", 'biscuit', "*purrs. Declines to comment. Has always declined to comment.*", { min: 6 }],
  ],
  'biscuit+kettle': [
    ['kettle', "Admiral, you are sitting on a heat-exchange surface. That surface is me.", 'biscuit', "*aware. Warm. Staying.*"],
    ['kettle', "I have asked the Admiral to move. I have asked four times.", 'biscuit', "*a fifth request is received and filed under 'no'*"],
    ['biscuit', "*bats the kettle lid. It clinks. Bats it again.*", 'kettle', "Assault of an officer, by an officer. I have no form for this."],
    ['kettle', "For the log: the cat is on the keyboard. Our heading is now 'jjjjjjj'.", 'biscuit', "*stretches. Adds a semicolon.*"],
  ],
  'biscuit+pip': [
    ['pip', "Bweep?", 'biscuit', "*opens one eye. Closes it. Pip is permitted to remain.*"],
    ['pip', "Bweep-bweep! Bwee—", 'biscuit', "*places one paw on Pip. Pip is now off.*"],
    ['biscuit', "*asleep on top of Pip, who has not moved in an hour out of respect*", 'pip', "...bweep."],
    ['pip', "Bwoop. Bweep?", 'biscuit', "*tail flicks left. Pip hovers left. This has been going on a while.*"],
  ],
  'oda+pip': [
    ['oda', "Pip. Is the thing you brought aboard ticking?", 'pip', "Bweep! ...Bweep."],
    ['pip', "Bweep bweep bwoop!", 'oda', "At ease, Pip. ...That is at ease, is it? Hard to tell."],
  ],
  'pip+tam': [
    ['tam', "Hold still, you daft sprocket. Your antenna's on backwards.", 'pip', "Bweeeee!"],
    ['pip', "Bweep?", 'tam', "No, you can't have a gun. Ask again when you've stopped eating bolts."],
    ['tam', "Who's got a dent? Who fought a rock? C'mere.", 'pip', "Bwoop."],
  ],
  'laz+pip': [
    ['laz', "Pip, darling: one beep for red, two for black.", 'pip', "Bweep. ...Bweep-bweep. ...Bweep."],
    ['pip', "Bweep!", 'laz', "No tab for drones. House rule. ...Fine. One thimble of coolant."],
  ],
  'kettle+pip': [
    ['kettle', "Pip, your salvage report is four beeps long and three of them are 'yay'.", 'pip', "Bweep!"],
    ['pip', "Bwoop bweep?", 'kettle', "No, you may not be the ship's AI. We discussed it. The answer was a graph."],
  ],
  'biscuit+log': [ // the Admiral alone in the Archive, on the warm thing
    ['log', "[PLAYBACK PAUSED — OBSTRUCTION ON READER: 1 × CAT]", 'biscuit', "*asleep on the black box. It is the warmest thing in the room.*"],
    ['log', "[RECORDER TEMPERATURE: COSY]", 'biscuit', "*one ear turns toward a voice that is not playing*"],
    ['biscuit', "*curled on the reader, purring at the exact pitch of the tape hiss*", 'log', "[AUDIO MATCH: 0.4 s — SOURCE: THIS CAT]", { min: 1 }],
    ['log', "[WARNING: FUR IN TAPE PATH]", 'biscuit', "*is not sorry. Has never been sorry.*"],
  ],
};

// ── helpers ──────────────────────────────────────────────────────────────────
let H = null; // the open hub instance
const ds = (o) => { const r = {}; for (const k in o) if (o[k] != null && o[k] !== false) r[k] = o[k]; return r; };
const rnd = (a, b) => Math.round(a + Math.random() * (b - a));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const cast = (id) => (CAST && CAST[id]) || FALLBACK_CAST[id] || { name: String(id).toUpperCase(), role: '' };
const face = (id, mood) => { try { return portrait(id, mood); } catch { return ''; } };
const pic = (id, cls = '') => el('span.portrait' + cls, { html: face(id), title: cast(id).name, dataset: { who: id } });
const sfx = (n, o) => { try { audio.sfx(n, o); } catch { /* noop */ } };
const power = () => { try { return computeStats(S.frame, S.loadout, S.tune).powerOK !== false; } catch { return true; } };
const brief = (id) => (MISSION_BRIEFS && MISSION_BRIEFS[id]) || { title: id.toUpperCase(), brief: '' };
const logState = (n) => S.logs['log' + n];
const logGate = () => (S.stage >= 1 ? logState(S.stage) : 'read'); // state of the log that gates the next mission

function heal() {
  S.flags = S.flags || {}; S.logs = S.logs || {}; S.talkSeen = S.talkSeen || {}; S.buffs = S.buffs || {};
  S.dice = S.dice || {}; S.dice.owned = S.dice.owned || []; S.dice.wins = S.dice.wins || {}; S.dice.losses = S.dice.losses || {};
  S.contracts = S.contracts || { done: 0, bestThreat: 0, threat: 1 }; S.duel = S.duel || { wins: 0, losses: 0 };
  for (let n = 1; n <= Math.min(6, S.stage); n++) if (!S.logs['log' + n]) S.logs['log' + n] = n === S.stage ? 'ready' : 'read';
  for (const id in S.logs) if (S.logs[id] === 'decrypting' && !S.jobs.some((j) => j.kind === 'decrypt' && j.what === id)) S.logs[id] = 'ready';
}

/** First-timer nudge: there are blueprints the player can afford and they have never fabricated anything. */
function fabNudge() {
  try {
    if ((S.owned || []).length > 6 || (S.framesOwned || []).length > 1 || S.jobs.some((j) => j.kind === 'fab')) return false;
    return (S.blueprints || []).some((id) => { const d = itemDef(id); return !!d && !owns(id) && d.cost > 0 && canAfford(d.cost); });
  } catch { return false; }
}

function nextInfo() {
  const st = S.stage, g = logGate();
  if (g === 'ready') return { text: 'Decrypt the black box fragment in the ARCHIVE', room: 'archive' };
  if (g === 'decrypting') return { text: 'Decryption running — kill time: fit your ship, play Scram, talk to the crew', room: null };
  if (g === 'decoded') return { text: 'Play the decrypted log in the ARCHIVE', room: 'archive' };
  if (st < 6) {
    if (!power()) return { text: 'Power budget exceeded — fix your fitting in the HANGAR', room: 'hangar' };
    const nudge = fabNudge(); // appended, never reworded: agents and other code match on the leading phrase
    return { text: `Launch «${brief('m' + (st + 1)).title}» from the BRIDGE${nudge ? ' · Tam has new blueprints — visit the HANGAR first' : ''}`, room: 'bridge', nudge: nudge ? 'hangar' : null };
  }
  return { text: 'The Hollow is open: take CONTRACTS on the Bridge, duel in the SIM POD, beat everyone at Scram', room: 'bridge' };
}

/** For the agent API / integrator: what advances the story, and where the player is standing. */
export function hubStatus() {
  const n = nextInfo();
  return { next: n.text, nextRoom: n.room, room: H ? H.room : null, open: !!H };
}

function talkList(char) {
  const all = ((TALK && TALK[char]) || []).filter((t) => (t.stage || 0) <= S.stage);
  const stages = [...new Set(all.map((t) => t.stage || 0))].sort((a, b) => b - a).slice(0, 3);
  return all.filter((t) => stages.includes(t.stage || 0)).sort((a, b) => (b.stage || 0) - (a.stage || 0));
}
const unseenTalk = (room) => ROOM[room].crew.reduce((n, c) => n + talkList(c).filter((t) => !S.talkSeen[t.id]).length, 0);
const maxThreat = () => Math.max(1, S.storyComplete ? (S.contracts.bestThreat | 0) + 1 : Math.min((S.contracts.bestThreat | 0) + 1, S.stage));
const contractsOpen = () => S.storyComplete || S.stage >= 2;

function signature() {
  return JSON.stringify([S.scrap, S.stage, S.frame, S.logs, S.jobs.map((j) => j.id + (jobDone(j) ? 1 : 0)), buffActive('cat'), S.flags.drink, power(), S.storyComplete, input.lastDevice]);
}

// ── crew presence ────────────────────────────────────────────────────────────
const wpick = (opts) => { let r = Math.random() * opts.reduce((n, o) => n + o[1], 0); for (const o of opts) { r -= o[1]; if (r < 0) return o[0]; } return opts[0][0]; };
const whereIs = (c) => CREW.where[c] || HOME[c];
const occupants = (room) => CREW_ORDER.filter((c) => whereIs(c) === room);
const visitors = (room) => occupants(room).filter((c) => HOME[c] !== room);
const roomTag = (id) => (ROOM[id] ? ROOM[id].name.toUpperCase() : '');
const shortName = (c) => (c === 'oda' ? 'Captain' : c === 'biscuit' ? 'Admiral' : c === 'log' ? 'Box' : cast(c).name.split(' ').pop());
const calmMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const propFor = (id) => PROPS[id].replace('<!--cat-->', whereIs('biscuit') === id ? CAT_AT[id] || '' : '');

/** A fresh, believable arrangement for this visit: home most of the time, a few people where they shouldn't be. */
function arrange() {
  const w = CREW.where, first = !CREW.opened++ && S.stage === 0 && !Object.keys(S.talkSeen || {}).length;
  const catWas = w.biscuit;
  Object.assign(w, HOME);
  if (!first) {
    for (const c in ROAM) w[c] = wpick(ROAM[c]);
    if (Math.random() < 0.07) w.kettle = 'mess'; // somebody wanted tea and could not be bothered to walk
    w.biscuit = pick(ROOMS.map((r) => r.id).filter((id) => id !== catWas)); // a different room every visit
    if (S.stage >= 1 && Math.random() < 0.55) w.pip = w.biscuit;
    for (const r of ROOMS) { // nobody likes a crowd: at most four to a room, and it is the guests who leave
      const crowd = () => occupants(r.id).filter((c) => c !== 'log');
      const guests = crowd().filter((c) => ROAM[c] && HOME[c] !== r.id);
      while (crowd().length > 4 && guests.length) { const c = guests.pop(); w[c] = HOME[c]; }
    }
  }
  CREW.barked = {};
}

/** One small move while the player idles on the deck plan. Returns [{ who, from, to }]. */
function wanderStep() {
  const w = CREW.where, moves = [];
  const go = (who, to) => { const from = whereIs(who); if (to && to !== from) { w[who] = to; moves.push({ who, from, to }); } };
  const r = Math.random();
  if (whereIs('kettle') === 'mess' && r < 0.3) go('kettle', 'bridge'); // the joke does not outstay its welcome
  else if (r < 0.34) {
    go('biscuit', pick(ROOMS.map((x) => x.id).filter((id) => id !== whereIs('biscuit'))));
    if (S.stage >= 1 && Math.random() < 0.6) go('pip', whereIs('biscuit'));
  } else if (r < 0.9) {
    const who = pick(Object.keys(ROAM));
    const away = whereIs(who) !== HOME[who];
    go(who, away && Math.random() < 0.65 ? HOME[who] : wpick(ROAM[who].filter((o) => o[0] !== whereIs(who))));
  } else if (r < 0.94) go('kettle', whereIs('kettle') === 'mess' ? 'bridge' : 'mess');
  else if (S.stage >= 1) go('pip', whereIs('pip') === 'sim' ? whereIs('biscuit') : 'sim');
  for (const m of moves) { delete CREW.barked[m.from]; delete CREW.barked[m.to]; }
  return moves;
}

/** Idle on the deck plan: someone gets up and goes somewhere. The portrait slides across the ship; nothing else changes. */
function wander() {
  const h = H; if (!h || h.closed || h.room) return;
  const rects = {};
  for (const p of h.main.querySelectorAll('.room-crew .portrait[data-who]')) rects[p.dataset.who] = p.getBoundingClientRect();
  const moves = wanderStep();
  if (!moves.length) return;
  const calm = calmMotion(), now = performance.now();
  if (!calm) moves.forEach((m, i) => { h.arrive[m.who] = now + 1150 + i * 380; }); // a follower sets off a beat later
  const lead = moves[0];
  h.note = { text: WANDER_NOTE[`${lead.who}>${lead.to}`] || WANDER_NOTE[`${lead.who}>*`] || '', until: now + 9000 };
  render(false);
  if (calm) return;
  moves.forEach((m, i) => {
    const a = rects[m.who], dst = h.main.querySelector(`.room-crew .portrait[data-who="${m.who}"]`);
    if (!a || !dst || !a.width) return;
    const b = dst.getBoundingClientRect();
    const g = el('span.portrait.crew-ghost', { html: face(m.who), 'aria-hidden': 'true', style: { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px' } });
    h.root.append(g);
    const lift = Math.min(18, a.width * 0.3);
    const an = g.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${(b.left - a.left) * 0.12}px,${(b.top - a.top) * 0.12 - lift}px) scale(1.08)`, opacity: 1, offset: 0.16 },
      { transform: `translate(${(b.left - a.left) * 0.9}px,${(b.top - a.top) * 0.9 - lift}px) scale(${(1.08 + b.width / a.width) / 2})`, opacity: 1, offset: 0.84 },
      { transform: `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${b.width / a.width})`, opacity: 0.2 },
    ], { duration: 1250, delay: i * 380, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' });
    const done = () => g.remove();
    an.onfinish = done; an.oncancel = done; setTimeout(done, 1700 + i * 380);
  });
}

// ── overheard ────────────────────────────────────────────────────────────────
const revealed = () => S.stage > 4 || (S.stage === 4 && S.logs.log4 === 'read');
function banterOK(x, room) {
  const o = x[4]; if (!o) return true;
  if (o.min != null && S.stage < o.min) return false;
  if (o.max != null && S.stage > o.max) return false;
  if (o.in && o.in !== room) return false;
  if (o.when === 'pre' && revealed()) return false;
  if (o.when === 'sus' && !(S.stage === 4 && revealed())) return false;
  return true;
}
/** Pick an exchange for whoever is in the room right now; a pairing's pool is used up before any of it repeats. */
function pickBanter(room) {
  const here = occupants(room), opts = [];
  for (let i = 0; i < here.length; i++) for (let j = i + 1; j < here.length; j++) {
    const key = [here[i], here[j]].sort().join('+'), pool = BANTER[key]; if (!pool) continue;
    const ok = pool.map((x, n) => n).filter((n) => banterOK(pool[n], room)); if (!ok.length) continue;
    const heard = CREW.heard[key] || (CREW.heard[key] = new Set());
    let fresh = ok.filter((n) => !heard.has(n)); const used = !fresh.length;
    if (used) fresh = ok.length > 1 ? ok.filter((n) => n !== heard.last) : ok; // pool used up: start over, but not with the one just heard
    const guest = HOME[here[i]] !== room || HOME[here[j]] !== room;
    opts.push({ pool, ok, fresh, used, heard, w: (guest ? 3 : 1) * (used ? 0.4 : 1) }); // visitors make better gossip; so does anything new
  }
  if (!opts.length) return null;
  const o = wpick(opts.map((x) => [x, x.w])), n = pick(o.fresh);
  if (o.used) for (const k of o.ok) o.heard.delete(k);
  o.heard.add(n); o.heard.last = n;
  return o.pool[n];
}

function killBark() { const h = H; if (!h) return; clearTimeout(h.barkT); h.barkT = 0; if (h.bark) { h.bark.remove(); h.bark = null; } }
function queueBark(room) {
  const h = H; if (!h) return;
  killBark();
  if (CREW.barked[room]) return;
  h.barkT = setTimeout(() => {
    h.barkT = 0;
    if (H !== h || h.closed || h.room !== room || ui.scopeDepth !== h.depth || h.root.classList.contains('hub--sub') || CREW.barked[room]) return;
    const x = pickBanter(room); if (!x) return;
    CREW.barked[room] = true;
    const line = (who, text) => el('div.bark-l' + (text[0] === '*' || text[0] === '[' ? '.sd' : ''), el('span.bark-who', { text: shortName(who), style: { color: cast(who).color || '' } }), el('span.bark-t', { text }));
    const b = (h.bark = el('div.hub-bark', { 'aria-hidden': 'true' }, el('span.bark-k.mono', 'OVERHEARD'), line(x[0], x[1]), line(x[2], x[3])));
    h.frame.append(b);
    h.barkT = setTimeout(() => { if (h.bark === b) { h.barkT = 0; killBark(); } }, 8200);
  }, 650);
}

// ── scroll affordance: panes fade at whichever edge still hides something ────
function watchScroll(pane, more) {
  const up = () => {
    const room = pane.scrollHeight - pane.clientHeight;
    const dn = room - pane.scrollTop > 6, top = pane.scrollTop > 6;
    pane.classList.toggle('more-down', dn); pane.classList.toggle('more-up', top);
    if (more) more.classList.toggle('on', dn);
  };
  pane.addEventListener('scroll', up, { passive: true });
  H.live.push(up);
  return pane;
}
/** Bring an element fully into its scroll pane (with a margin for the edge fade). Only ever scrolls that pane. */
function reveal(node) {
  const pane = node && node.closest('.scroll'); if (!pane) return;
  const p = pane.getBoundingClientRect(), r = node.getBoundingClientRect(), pad = Math.min(56, p.height * 0.18);
  if (r.bottom > p.bottom - pad) pane.scrollTop += Math.min(r.bottom - (p.bottom - pad), r.top - p.top - 8);
  else if (r.top < p.top + 8) pane.scrollTop -= p.top + 8 - r.top;
}

// ── open / close ─────────────────────────────────────────────────────────────
export function openHub(ctx = {}) {
  if (H) closeHub();
  heal();
  const root = el('div.hub');
  const head = el('header.hub-head'), main = el('main.hub-main'), foot = el('footer.hub-foot'), sub = el('div.hub-sub');
  const frame = el('div.hub-frame', head, main, foot);
  root.append(el('div.hub-scrim'), frame, sub);
  ui.root.append(root);
  arrange();
  const h = (H = { ctx, root, frame, head, main, foot, sub, bark: null, barkT: 0, arrive: {}, note: null, nextWander: performance.now() + rnd(40, 70) * 1000, room: null, lastRoom: null, live: [], flavor: {}, sig: '', closed: false, depth: 0, threat: 0, modals: new Set(), doneSeen: new Set(), subKind: null, sysHold: 0 });
  h.pop = ui.pushScope(root, { onBack: () => goBack() });
  h.depth = ui.scopeDepth;
  h.timer = setInterval(tick, 500);
  try { audio.music('base'); } catch { /* noop */ }
  settleJobs();
  notifyJobs(true); // whatever finished while we were away is already badged on the deck plan: no toast storm on arrival
  render(true);
  return { close: closeHub };
}

function closeHub() {
  const h = H; if (!h || h.closed) return;
  closeModals(h); killBark();
  h.closed = true; clearInterval(h.timer);
  try { h.pop(); } catch { /* noop */ }
  h.root.remove(); H = null;
}

function tick() {
  const h = H; if (!h || h.closed) return;
  if (!document.contains(h.root)) { closeHub(); return; }
  closeStrays(h);
  if ((h.bark || h.barkT) && (ui.scopeDepth !== h.depth || h.root.classList.contains('hub--sub'))) killBark(); // a dialogue / drawer / console opened
  if (h.root.classList.contains('hub--sub')) { settleJobs(); notifyJobs(); return; } // hangar / dice own the screen (jobs still report in)
  const changed = settleJobs();
  notifyJobs();
  if (changed || signature() !== h.sig) { render(false, changed); return; }
  if (!h.room && !h.modals.size && ui.scopeDepth === h.depth && performance.now() >= h.nextWander) { h.nextWander = performance.now() + rnd(40, 70) * 1000; wander(); return; }
  for (const f of h.live) f();
}

/** Finish decrypt jobs whose clock ran out. Returns true if anything changed. */
function settleJobs() {
  let ch = false;
  for (const j of S.jobs.slice()) {
    if (j.kind === 'decrypt' && jobDone(j)) {
      if (S.logs[j.what] === 'decrypting' || !S.logs[j.what] || S.logs[j.what] === 'ready') S.logs[j.what] = 'decoded';
      removeJob(j); ch = true;
      sfx('craft_done'); ui.toast('Decryption complete — play the fragment in the <b>ARCHIVE</b>', 'good');
    }
  }
  if (ch) save();
  return ch;
}

/** One toast per real-time job that finishes while the hub is open (fabricator / probes; decrypts report from settleJobs). */
function notifyJobs(quiet) {
  const h = H; if (!h) return;
  for (const j of S.jobs) {
    if (j.claimed || !jobDone(j) || h.doneSeen.has(j.id)) continue;
    h.doneSeen.add(j.id);
    if (quiet || (j.kind !== 'fab' && j.kind !== 'probe')) continue;
    if (j.kind === 'fab' && h.subKind === 'hangar') continue; // the fabricator screen announces its own
    sfx('craft_done');
    if (j.kind === 'fab') ui.toast(`Fabricator: <b>${esc(fabName(j.what))}</b> ready — <b>HANGAR</b>`, 'good');
    else { const d = PROBES.find((p) => p.id === j.what); ui.toast(`Probe back${d ? ` from the ${esc(d.name.toLowerCase())}` : ''} — unload it on the <b>BRIDGE</b>`, 'good'); }
  }
}

/** Close every hub modal (system drawer, haul, code entry). Nothing of ours may sit on top of another screen. */
function closeModals(h = H) {
  if (!h) return;
  for (const c of [...h.modals]) { try { c(true); } catch { /* noop */ } }
  h.modals.clear();
  closeStrays(h);
}
function closeStrays(h) { // belt and braces: a modal node whose close handle we no longer hold, or one under a sub-screen
  const sub = h.root.classList.contains('hub--sub');
  for (const m of h.root.querySelectorAll('.hub-modal')) if (sub || !m._live) m.remove();
}

function goBack() {
  const h = H; if (!h) return;
  const had = h.modals.size; closeModals(h);
  killBark();
  if (h.room) { h.lastRoom = h.room; h.room = null; h.nextWander = Math.max(h.nextWander, performance.now() + 8000); render(true); } else if (!had && performance.now() > h.sysHold) systemMenu();
}
function enter(id) { const h = H; if (!h) return; closeModals(h); h.room = id; h.lastRoom = id; render(true); queueBark(id); }

// ── render ───────────────────────────────────────────────────────────────────
function render(viewChanged, preferFirst) {
  const h = H; if (!h || h.closed) return;
  const act = document.activeElement;
  const fid = act && h.root.contains(act) && act.dataset ? act.dataset.fid : null;
  const hadFocus = act && (h.main.contains(act) || h.head.contains(act));
  const sc = h.main.querySelector('.rv-body'), sTop = sc ? sc.scrollTop : 0, sd = h.main.querySelector('.rv-side'), sdTop = sd ? sd.scrollTop : 0;
  h.live = [];
  h.sig = signature();
  h.root.dataset.view = h.room || 'deck';
  h.main.classList.toggle('still', !viewChanged);
  buildHead(); clear(h.main);
  if (h.room) h.main.append(buildRoom(h.room)); else h.main.append(buildDeck());
  buildFoot();
  if (!viewChanged) { const a = h.main.querySelector('.rv-body'), b = h.main.querySelector('.rv-side'); if (a) a.scrollTop = sTop; if (b) b.scrollTop = sdTop; }
  for (const f of h.live) f();
  const top = ui.scopeDepth === h.depth;
  const want = viewChanged
    ? (h.room ? h.main.querySelector('[data-first]') || h.main.querySelector('.rv-body button:not([disabled])') || h.main.querySelector('.rv-side button:not([disabled])') || h.head.querySelector('.hub-back') : h.main.querySelector(`[data-room="${h.lastRoom || nextInfo().room || 'bridge'}"]`))
    : ((preferFirst && (!fid || fid === 'back')) || (hadFocus && !fid) ? h.main.querySelector('[data-first]') : null) || (fid && h.root.querySelector(`[data-fid="${fid}"]:not([disabled])`)) || (hadFocus || !h.root.contains(document.activeElement) ? h.main.querySelector('[data-first]') : null);
  if (viewChanged) requestAnimationFrame(() => { if (H === h && ui.scopeDepth === h.depth && want && document.contains(want)) { want.focus({ preventScroll: true }); if (h.room) { reveal(want); for (const f of h.live) f(); } } });
  else if (top && want) want.focus({ preventScroll: true });
  else if (top && hadFocus) ui.refocus(h.room ? '.rv-body button:not([disabled])' : '.room');
}

function buildHead() {
  const h = H, n = nextInfo();
  clear(h.head);
  const fr = FRAMES[S.frame] || { name: S.frame };
  h.head.append(...[
    h.room
      ? el('button.btn.back.hub-back', { dataset: { fid: 'back' }, onclick: goBack }, el('span.hub-back-a', '◂'), el('span', 'Deck plan'))
      : el('div.hub-brand', el('b', 'BAD PENNY'), el('span.mono', 'MC-7714 · DECK PLAN')),
    el('div.hub-next', el('span.hub-next-k.mono', 'NEXT'), el('span.hub-next-t', { text: n.text })),
    el('div.hub-stats',
      el('div.hub-stat', el('span.k', 'Scrap'), el('span.v.mono', { text: S.scrap.toLocaleString('en-US') })),
      el('div.hub-stat', el('span.k', 'Frame'), el('span.v', { text: fr.name })),
      buffActive('cat') ? el('div.hub-stat.buff', el('span.k', 'Blessing'), liveText('span.v.mono', () => fmtTime((S.buffs.cat - Date.now()) / 1000))) : null,
    ),
    h.room ? null : el('button.btn.small.hub-sys', { dataset: { fid: 'sys' }, onclick: systemMenu }, '≡ System'),
  ].filter(Boolean));
}

function buildFoot() {
  const h = H; clear(h.foot);
  const tip = h.room ? `${key('ok')} select &nbsp; ${key('back')} deck plan` : `${key('ok')} enter room &nbsp; ${key('back')} system`;
  h.foot.append(el('span.hub-foot-keys', { html: tip }), h.room ? el('span.hub-foot-id.mono', { text: `${ROOM[h.room].code} · ${ROOM[h.room].name.toUpperCase()}` })
    : liveText('span.hub-foot-id.mono', () => (h.note && h.note.text && performance.now() < h.note.until ? h.note.text : 'ALL DECKS NOMINAL-ISH')));
}

function liveText(spec, fn) { const e = el(spec); const up = () => { e.textContent = fn(); }; up(); H.live.push(up); return e; }
function liveBar(job, cls = '') { const i = el('i'); const b = el('div.bar' + cls, i); const up = () => { i.style.width = (jobProgress(job) * 100).toFixed(1) + '%'; }; up(); H.live.push(up); return b; }

// ── deck plan ────────────────────────────────────────────────────────────────
function roomBadges(id) {
  const out = [];
  const kind = JOB_KIND[id];
  const jobs = kind ? jobsOf(kind) : [];
  const ready = jobs.filter(jobDone), running = jobs.filter((j) => !jobDone(j)).sort((a, b) => jobRemaining(a) - jobRemaining(b));
  if (unseenTalk(id)) out.push(el('span.badge.new', el('b', '!'), ' talk'));
  if (id === 'archive') {
    const st = Object.values(S.logs);
    if (st.includes('ready')) out.push(el('span.badge.new', el('b', '!'), ' fragment'));
    if (st.includes('decoded')) out.push(el('span.badge.ready', '✓ ready'));
  } else if (ready.length) out.push(el('span.badge.ready', id === 'bridge' ? '✓ probe back' : '✓ ready'));
  if (running.length) out.push(el('span.badge.run.mono', '◷ ', liveText('span', () => fmtTime(jobRemaining(running[0])))));
  if (id === 'mess' && S.flags.drink) out.push(el('span.badge', 'on the tab'));
  if (id === 'mess' && buffActive('cat')) out.push(el('span.badge.buff', '♥ blessed'));
  if (id === 'hangar' && nextInfo().nudge === 'hangar') out.push(el('span.badge.new', el('b', '!'), ' blueprints'));
  if (id === 'sim' && S.stage < 1) out.push(el('span.badge', 'laundry'));
  if (id === 'bridge' && S.stage < 6 && logGate() === 'read' && power()) out.push(el('span.badge.go', '▸ job ready'));
  return { badges: out, running: running[0] };
}

function buildDeck() {
  const n = nextInfo();
  const grid = el('div.deck-grid');
  ROOMS.forEach((r, i) => {
    const { badges, running } = roomBadges(r.id);
    const here = occupants(r.id), tNow = performance.now();
    const b = el('button.room.room--' + r.id + (n.room === r.id ? '.is-next' : '') + (running ? '.is-busy' : '') + (r.id === 'bridge' && whereIs('kettle') !== 'bridge' ? '.kettle-away' : ''), {
      dataset: { room: r.id, fid: 'room-' + r.id }, style: { animationDelay: 60 + i * 55 + 'ms' }, onclick: () => enter(r.id),
    },
      el('span.room-code.mono', { text: r.code }),
      el('span.room-name', { text: r.name }),
      el('span.room-sub', { text: r.sub }),
      el('span.room-crew', { dataset: { n: here.length } }, here.map((c) => { const p = pic(c, HOME[c] !== r.id ? '.guest' : ''); const t = (H.arrive[c] || 0) - tNow; if (t > 0) { p.classList.add('arriving'); p.style.animationDelay = Math.round(t) + 'ms'; } return p; })),
      el('span.room-badges', badges),
      el('span.room-prop', { html: propFor(r.id) }),
      n.room === r.id ? el('span.room-next.mono', 'NEXT ▸') : null,
      running ? liveBar(running, '.room-bar') : null,
    );
    grid.append(b);
  });
  const hull = `<svg class="hull-svg" viewBox="0 0 1000 400" preserveAspectRatio="none"><path class="hull-fill" d="M34 22H742L880 78 986 176 1000 200 986 224 880 322 742 378H34V300L4 290V226L34 216V184L4 174V110L34 100Z"/><path class="hull-rib" d="M120 22v356M300 22v356M480 22v356M660 22v356M34 200h708"/></svg>`;
  return el('div.deck',
    el('div.hull', { html: hull },
      el('span.hull-eng.e1'), el('span.hull-eng.e2'), el('span.hull-lamp.l1'), el('span.hull-lamp.l2'),
      el('span.hull-name.mono', 'BAD PENNY — CLASS-D SALVAGE CARRIER — THREE PAYMENTS BEHIND'),
      grid,
    ),
  );
}

// ── room screens ─────────────────────────────────────────────────────────────
function buildRoom(id) {
  const h = H, r = ROOM[id];
  if (!h.flavor[id]) { const fl = (ROOM_FLAVOR && ROOM_FLAVOR[id]) || []; h.flavor[id] = fl.length ? pick(fl) : ''; }
  const side = el('aside.rv-side.scroll',
    el('div.rv-title', el('span.mono.rv-code', { text: r.code }), el('h1', { text: r.name })),
    el('div.rv-crew',
      occupants(id).map((c) => el('div.rv-mate' + (HOME[c] !== id ? '.guest' : ''), pic(c), el('div.rv-mate-t', el('b', { text: cast(c).name, style: { color: cast(c).color || '' } }), el('span', { text: HOME[c] !== id ? 'Visiting' : cast(c).role || '' })))),
      r.crew.filter((c) => whereIs(c) !== id).map((c) => el('div.rv-away', el('b', { text: cast(c).name, style: { color: cast(c).color || '' } }), el('span', { text: ` — in the ${roomTag(whereIs(c))}` })))),
    h.flavor[id] ? el('p.rv-flavor', { text: h.flavor[id] }) : null,
    buildTalk(r),
  );
  const body = el('section.rv-body.scroll');
  ({ bridge: bodyBridge, hangar: bodyHangar, mess: bodyMess, archive: bodyArchive, sim: bodySim })[id](body);
  [...body.children].forEach((c, i) => { c.style.animationDelay = 40 + i * 60 + 'ms'; });
  const more = el('span.rv-more.mono', { 'aria-hidden': 'true' }, 'MORE ▾');
  watchScroll(side); watchScroll(body, more);
  const rv = el('div.rv.rv--' + id, side, body, more);
  watchScroll(rv);
  return rv;
}

function buildTalk(r) {
  const list = (crew) => {
    const rows = [];
    for (const c of crew) for (const t of talkList(c)) rows.push({ c, t });
    rows.sort((a, b) => (S.talkSeen[a.t.id] ? 1 : 0) - (S.talkSeen[b.t.id] ? 1 : 0) || (b.t.stage || 0) - (a.t.stage || 0));
    return rows.map(({ c, t }) => el('button.btn.talk' + (S.talkSeen[t.id] ? '.seen' : '.new'), { dataset: { fid: 'talk-' + t.id }, onclick: () => playTalk(t) },
      el('span.talk-mark', { text: S.talkSeen[t.id] ? '·' : '!' }), el('span.talk-who', { text: cast(c).name.split(' ').pop() }), el('span.talk-t', { text: t.title || 'Chat' })));
  };
  const home = list(r.crew), guests = list(visitors(r.id));
  if (!home.length && !guests.length) return null;
  const away = r.crew.filter((c) => whereIs(c) !== r.id && talkList(c).length);
  return el('div.rv-talk',
    home.length ? el('h3', 'Talk', away.map((c) => el('span.talk-away', { text: `${cast(c).name.split(' ').pop()} — in the ${roomTag(whereIs(c))}` }))) : null, home,
    guests.length ? el('h3.talk-visit', 'Talk · dropping by') : null, guests);
}

async function playTalk(t) {
  const h = H; killBark();
  const i = await playDialogue(t.lines || [], { choices: t.choices });
  if (i != null && t.choices && t.choices[i] && t.choices[i].lines && t.choices[i].lines.length) await playDialogue(t.choices[i].lines);
  S.talkSeen[t.id] = true; save();
  if (H === h) { render(false); setTimeout(() => { if (H === h && ui.scopeDepth === h.depth) ui.refocus(`[data-fid="talk-${t.id}"]`); }, 40); }
}

const sec = (title, tagText, ...kids) => el('div.sec.panel', el('div.sec-h', el('h2', { text: title }), tagText ? el('span.tag', { text: tagText }) : null), ...kids);

// Bridge ───────────────────────────────────────────────────────────────────────
function bodyBridge(body) {
  const h = H, st = S.stage;
  if (st < 6) {
    const id = 'm' + (st + 1), b = brief(id), g = logGate(), pw = power();
    const lock = g !== 'read' ? 'KETTLE: “There is an unread black-box fragment from the last job. Archive first. I will hold the engines. Pointedly.”'
      : !pw ? 'TAM: “Power budget’s blown. I’m not signing that launch — fix the fitting in the Hangar.”' : null;
    body.append(el('div.sec.panel.job' + (lock ? '.locked' : ''),
      el('div.job-k.mono', { text: `STORY JOB ${st + 1} / 6` }),
      el('h1.job-title', { text: b.title }),
      el('p.job-brief', { text: b.brief || '' }),
      lock ? el('p.job-lock', { text: lock }) : null,
      el('div.row.job-go',
        el('button.btn.primary.big', { disabled: !!lock, dataset: ds({ fid: 'launch', first: lock ? null : '1' }), onclick: () => h.ctx.launchMission && h.ctx.launchMission(id) }, el('span', lock ? 'Launch locked' : 'Launch'), el('span.big-a', '▸')),
        lock ? el('button.btn', { dataset: { fid: 'goto', first: '1' }, onclick: () => enter(g !== 'read' ? 'archive' : 'hangar') }, g !== 'read' ? 'Go to Archive' : 'Go to Hangar') : null,
      ),
    ));
  } else {
    body.append(el('div.sec.panel.job.done', el('div.job-k.mono', 'CHAPTER COMPLETE'), el('h1.job-title', 'A Bad Penny'), el('p.job-brief', 'The loop is broken. The debt is not. The Hollow is yours to work — take contracts, hunt what is left out there, and keep the kettle on.')));
  }
  if (contractsOpen()) {
    const mx = maxThreat();
    if (!h.threat) h.threat = Math.min(mx, Math.max(1, S.contracts.threat | 0 || 1));
    h.threat = Math.min(mx, Math.max(1, h.threat));
    const t = h.threat;
    const set = (d) => { h.threat = Math.min(mx, Math.max(1, t + d)); S.contracts.threat = h.threat; save(); render(false); };
    body.append(sec(S.storyComplete ? 'Contracts' : 'Side work', `best threat ${S.contracts.bestThreat | 0}`,
      el('p.dim', { text: S.storyComplete ? 'Procedural salvage jobs. Threat climbs as far as you can carry it.' : 'Oda takes odd jobs between disasters. Pays in scrap, costs in paint.' }),
      el('div.row.threat',
        el('button.btn.step', { disabled: t <= 1, dataset: { fid: 'thr-' }, 'aria-label': 'Lower threat', onclick: () => set(-1) }, '−'),
        el('div.threat-v', el('span.k', 'Threat'), el('span.v.mono', { text: String(t).padStart(2, '0') }), el('div.threat-pips', Array.from({ length: Math.min(mx, 12) }, (_, i) => el('i' + (i < t ? '.on' : ''))))),
        el('button.btn.step', { disabled: t >= mx, dataset: { fid: 'thr+' }, 'aria-label': 'Raise threat', onclick: () => set(1) }, '+'),
        el('div.threat-pay', el('span.k', 'Est. payout · 120 + 90×threat'), el('span.v.mono', { text: `≈ ${120 + 90 * t} scrap` })),
      ),
      el('p.dim.small.contract-note', el('b', 'Threat 2+'), ' contracts roll a mutator: Swarm · Armoured · Volatile · Sniper nest · Hunters. ', el('b', 'Threat 3+'), ' ends with an elite. High threat can turn up rare reactor rods.'),
      el('button.btn.primary', { dataset: ds({ fid: 'contract', first: st >= 6 ? '1' : null }), onclick: () => h.ctx.launchContract && h.ctx.launchContract({ threat: t }) }, `Take contract · threat ${t} ▸`),
    ));
  }
  if (st >= 1) body.append(bodyProbes());
  else body.append(el('div.sec.panel.note', el('p.dim', 'KETTLE: “Probe expeditions and side work unlock once you have survived a first day. Statistically, that is the difficult one.”')));
  const done = [];
  for (let n = 1; n <= Math.min(st, 6); n++) done.push(n);
  if (done.length) body.append(sec('Flown jobs', 'replay · scrap only',
    el('div.replays', done.map((n) => el('button.btn.small', { dataset: { fid: 'replay' + n }, onclick: () => h.ctx.launchMission && h.ctx.launchMission('m' + n) }, el('span.mono.dim', { text: `M${n} ` }), brief('m' + n).title)))));
}

function bodyProbes() {
  const jobs = jobsOf('probe');
  const free = PROBE_SLOTS - jobs.length;
  const slots = jobs.map((j) => {
    const d = PROBES.find((p) => p.id === j.what) || PROBES[0];
    const done = jobDone(j);
    return el('div.probe' + (done ? '.done' : ''),
      el('div.probe-t', el('b', { text: d.name }), done ? el('span.green', 'Pip is back, and smug') : el('span.mono.dim', '◷ ', liveText('span', () => fmtTime(jobRemaining(j))))),
      done ? el('button.btn.primary.small', { dataset: { fid: 'claim-' + j.id }, onclick: () => claimProbe(j) }, 'Unload ▸') : liveBar(j));
  });
  for (let i = 0; i < free; i++) slots.push(el('div.probe.empty', el('span.mono.dim', `SLOT ${jobs.length + i + 1} — IDLE`)));
  return sec('Kettle’s probes', `${jobs.length}/${PROBE_SLOTS} out`,
    el('p.dim', 'Real-time salvage runs. They keep flying while you do — even with the game shut.'),
    el('div.probes', slots),
    el('div.dests', PROBES.map((d) => el('button.btn.dest', { disabled: free <= 0, dataset: { fid: 'dest-' + d.id }, onclick: () => { if (jobsOf('probe').length >= PROBE_SLOTS) return; startJob('probe', d.id, d.secs, { dest: d.id }); sfx('probe_launch'); ui.toast(`Probe away: <b>${d.name}</b> — back in ${fmtTime(d.secs)}`); render(false); } },
      el('span.dest-n', { text: d.name }), el('span.dest-m.mono', { text: `${fmtTime(d.secs)} · ${d.min}–${d.max} scrap${d.bonus ? ' · rare find?' : ''}` }), el('span.dest-d', { text: d.desc })))),
  );
}

function claimProbe(job) {
  if (!S.jobs.includes(job) || !jobDone(job)) return; // double-activation: the haul is only unloaded once
  const d = PROBES.find((p) => p.id === job.what) || PROBES[0];
  let scrap = rnd(d.min, d.max); const items = [];
  const blessed = buffActive('cat');
  if (blessed) scrap = Math.round(scrap * 1.1);
  items.push({ k: `${scrap} scrap`, d: blessed ? 'incl. Biscuit’s Blessing +10%' : 'assorted, mostly not radioactive' });
  if (d.bonus && Math.random() < d.bonus) {
    const pool = BONUS_DICE.filter((x) => !S.dice.owned.includes(x));
    if (pool.length) { const die = pick(pool); S.dice.owned.push(die); items.push({ k: (dice.DICE_DEFS && dice.DICE_DEFS[die] && dice.DICE_DEFS[die].name) || DIE_NAME[die] || 'Strange die', d: 'a special Scram rod — it’s in your Rod Locker (Mess → Scram)', rare: true }); }
    else { scrap += 120; items.push({ k: '+120 scrap', d: 'a sealed Combine strongbox. Was sealed.', rare: true }); }
  }
  removeJob(job); addScrap(scrap); save();
  sfx('scrap_big'); sfx('ui_buy');
  modal((close) => el('div.panel.dialog.haul',
    el('div.haul-h', pic('pip'), el('div', el('div.mono.dim', { text: `PROBE RETURN · ${d.name.toUpperCase()}` }), el('h2', 'Pip dragged home…'))),
    el('div.haul-items', items.map((it, i) => el('div.haul-item' + (it.rare ? '.rare' : ''), { style: { animationDelay: 120 + i * 140 + 'ms' } }, el('b', { text: it.k }), el('span.dim', { text: it.d })))),
    el('div.haul-q', pic('kettle'), el('p', { text: '“' + pick(HAUL_LINES) + '”' })),
    el('button.btn.primary', { onclick: close }, 'Stow it'),
  ), null, () => {
    // the Unload button is gone: land on the next haul, else a free destination, else the room's main action
    const h = H; if (!h || ui.scopeDepth !== h.depth) return;
    const f = h.main.querySelector('[data-fid^="claim-"]') || h.main.querySelector('.dest:not([disabled])') || h.main.querySelector('[data-first]');
    if (f) requestAnimationFrame(() => { if (H === h && ui.scopeDepth === h.depth && document.contains(f)) { f.focus({ preventScroll: true }); f.scrollIntoView({ block: 'nearest' }); } });
  });
  render(false);
}

// Hangar ───────────────────────────────────────────────────────────────────────
function subScreen(open, kind = null) {
  const h = H; if (!h) return;
  closeModals(h); killBark();
  clear(h.sub); h.root.classList.add('hub--sub'); h.subKind = kind;
  let closed = false, inst = null;
  const onClose = () => {
    if (closed) return; closed = true;
    try { if (inst && inst.close) inst.close(); } catch (e) { console.warn(e); }
    if (H !== h) return;
    h.root.classList.remove('hub--sub'); clear(h.sub); h.subKind = null;
    closeModals(h); settleJobs(); notifyJobs(); render(true);
    setTimeout(() => { if (H === h && ui.scopeDepth === h.depth && !h.root.contains(document.activeElement)) ui.refocus('[data-first]'); }, 60);
  };
  try { inst = open(h.sub, onClose); if (closed && inst && inst.close) inst.close(); } catch (e) { console.error(e); onClose(); ui.toast('That console is out of order.', 'bad'); }
}

function bodyHangar(body) {
  const fr = FRAMES[S.frame] || { name: S.frame, desc: '' };
  let st = null; try { st = computeStats(S.frame, S.loadout, S.tune); } catch { /* noop */ }
  const fab = jobsOf('fab');
  const num = (v) => (typeof v === 'number' ? (Math.round(v * 10) / 10).toString() : '—');
  body.append(el('div.sec.panel.job',
    el('div.job-k.mono', 'ON THE CRADLE'),
    el('h1.job-title', { text: fr.name }),
    el('p.job-brief', { text: fr.desc || '' }),
    st ? el('div.readouts',
      el('div.readout' + (st.powerOK === false ? '.bad' : ''), el('span.k', 'Power'), el('span.v.mono', { text: `${num(st.powerUse)} / ${num(st.powerCap)}` })),
      el('div.readout', el('span.k', 'Mass'), el('span.v.mono', { text: num(st.mass) })),
      st.hull != null ? el('div.readout', el('span.k', 'Hull'), el('span.v.mono', { text: num(st.hull) })) : null,
      st.dps != null ? el('div.readout', el('span.k', 'DPS'), el('span.v.mono', { text: num(st.dps) })) : null,
      st.maxSpeed != null ? el('div.readout', el('span.k', 'Speed'), el('span.v.mono', { text: num(st.maxSpeed) })) : null,
    ) : null,
    st && st.powerOK === false ? el('p.job-lock', 'TAM: “You’re drawing more than the reactor makes. Physics noticed. Pull something or tune it down.”') : null,
    el('div.row.job-go', el('button.btn.primary.big', { dataset: { fid: 'fit', first: '1' }, onclick: () => subScreen((c, onClose) => openHangar(c, { onClose }), 'hangar') }, el('span', 'Fitting & Fabricator'), el('span.big-a', '▸'))),
  ));
  if (fab.length) body.append(sec('Fabricator', `${fab.length} job${fab.length > 1 ? 's' : ''}`,
    el('div.probes', fab.map((j) => el('div.probe' + (jobDone(j) ? '.done' : ''),
      el('div.probe-t', el('b', { text: fabName(j.what) }), jobDone(j) ? el('span.green', '✓ ready — collect at the fabricator') : el('span.mono.dim', '◷ ', liveText('span', () => fmtTime(jobRemaining(j))))),
      jobDone(j) ? null : liveBar(j))))));
  else body.append(el('div.sec.panel.note', el('p.dim', `Fabricator idle. ${S.blueprints.length} blueprint${S.blueprints.length === 1 ? '' : 's'} on file. Tam is looking at you like that is a personal failing.`)));
}
function fabName(what) { const s = String(what || ''); if (s.startsWith('frame:')) return (FRAMES[s.slice(6)] || {}).name || s.slice(6); let d = null; try { d = itemDef(s); } catch { /* unknown id */ } return (d && d.name) || s.replace(/_/g, ' ').toUpperCase(); }

// Mess ─────────────────────────────────────────────────────────────────────────
function bodyMess(body) {
  const h = H;
  const unlocked = (o) => (o.id === 'voss' ? !!S.storyComplete : S.stage >= o.stage);
  body.append(sec('Scram', 'reactor dice',
    el('p.dim', 'Push your luck, don’t melt the core. Pick who you’re taking scrap from.'),
    el('div.opps', OPPONENTS.map((o, i) => {
      const ok = unlocked(o), c = cast(o.id);
      const w = S.dice.wins[o.id] | 0, l = S.dice.losses[o.id] | 0;
      return el('button.btn.opp' + (ok ? '' : '.locked'), { disabled: !ok, dataset: ds({ fid: 'opp-' + o.id, first: i === 0 && ok ? '1' : null }), onclick: () => subScreen((cn, onClose) => openDice(cn, { opponent: o.id, onClose }), 'dice') },
        ok ? pic(o.id) : el('span.portrait.shade', { html: face(o.id) }),
        el('span.opp-n', { text: ok ? c.name.replace(/^Adjuster |^Capt\. /, '') : '???' }),
        el('span.opp-l', { text: ok ? o.line : (o.id === 'voss' ? 'After the story' : `After job ${o.stage}`) }),
        ok ? el('span.opp-r.mono', { text: `W${w} · L${l}` }) : el('span.opp-r.mono', 'LOCKED'));
    })),
  ));
  const blessed = buffActive('cat');
  body.append(el('div.sec.panel.cat',
    el('div.sec-h', el('h2', 'Admiral Biscuit'), blessed ? el('span.tag.t1', '♥ ', liveText('span.mono', () => fmtTime((S.buffs.cat - Date.now()) / 1000))) : el('span.tag', 'unblessed')),
    el('div.cat-row', pic('biscuit'),
      el('div.col.grow', whereIs('biscuit') !== 'mess' ? el('p.dim.small.cat-away', { text: `Currently asleep in the ${roomTag(whereIs('biscuit'))}. Tribute may be left here. She will know.` }) : null, el('p.dim', { text: blessed ? 'The Admiral has acknowledged your existence. +10% scrap from everything while it lasts.' : 'Outranks you. Tolerates tribute. A proper petting earns Biscuit’s Blessing: +10% scrap for 20 minutes.' }),
        el('button.btn', { dataset: { fid: 'pet' }, onclick: petCat }, whereIs('biscuit') !== 'mess' ? (blessed ? 'Leave more tribute' : 'Leave tribute in her bowl') : blessed ? 'Pet the Admiral again' : 'Pet the Admiral'))),
  ));
  const tab = S.flags.drink;
  body.append(sec('Laz’s bar', tab ? `on the tab: ${(DRINKS.find((d) => d.id === tab) || {}).name || tab}` : 'one drink per sortie',
    el('div.drinks', DRINKS.map((d) => el('button.btn.drink' + (tab === d.id ? '.on' : '') + (tab !== d.id && !canAfford(d.cost) ? '.broke' : ''), {
      disabled: tab === d.id || !canAfford(d.cost), dataset: { fid: 'drink-' + d.id }, onclick: () => {
        if (!canAfford(d.cost) || S.flags.drink === d.id) return;
        const had = S.flags.drink; addScrap(-d.cost); S.flags.drink = d.id; save(); sfx('ui_buy');
        ui.toast(`<b>${d.name}</b> is on the tab — ${d.fx} next sortie${had ? '. Laz pours the other one back in the bottle.' : ''}`, 'good'); render(false);
      } },
      el('span.drink-n', { text: d.name }), el('span.drink-fx.mono', { text: d.fx + ' · next sortie' }), el('span.drink-d', { text: d.desc }),
      el('span.drink-c.mono', { text: tab === d.id ? 'ON THE TAB' : `${d.cost} scrap` }, tab !== d.id && !canAfford(d.cost) ? el('small.drink-no', { text: `can’t afford · need ${d.cost - S.scrap} more` }) : null)))),
    tab ? el('p.dim.small', 'Only one drink rides along. Ordering another replaces it — no refunds, house policy.') : null,
    DRINKS.some((d) => tab !== d.id && !canAfford(d.cost)) ? el('p.dim.small', 'LAZ: “No scrap, no pour. The tab is a figure of speech, not a credit line.”') : null,
  ));
  void h;
}

function petCat() {
  const h = H;
  setBuff('cat', 1200); S.stats.pets = (S.stats.pets | 0) + 1; save();
  sfx('cat_purr');
  ui.toast('Biscuit’s Blessing: <b>+10% scrap</b> for 20:00', 'good');
  const talks = ((TALK && TALK.biscuit) || []).filter((t) => (t.stage || 0) <= S.stage);
  const fresh = talks.filter((t) => !S.talkSeen[t.id]);
  if (talks.length && (S.stats.pets === 1 || Math.random() < 0.3)) {
    const t = pick(fresh.length ? fresh : talks);
    playDialogue(t.lines || []).then(() => { S.talkSeen[t.id] = true; save(); if (H === h) { render(false); setTimeout(() => { if (H === h && ui.scopeDepth === h.depth) ui.refocus('[data-fid="pet"]'); }, 40); } });
  }
  render(false);
}

// Archive ──────────────────────────────────────────────────────────────────────
function bodyArchive(body) {
  const h = H;
  const logs = (LOGS && LOGS.length ? LOGS : Array.from({ length: 6 }, (_, i) => ({ id: 'log' + (i + 1), title: 'Fragment ' + (i + 1), stamp: '', lines: [] })));
  const pri = (st) => (st === 'decoded' ? 0 : st === 'ready' ? 1 : st === 'read' ? 2 : 9);
  const firstId = (logs.slice().sort((a, b) => pri(S.logs[a.id]) - pri(S.logs[b.id]))[0] || {}).id;
  const rows = logs.map((lg, i) => {
    const st = S.logs[lg.id];
    const job = S.jobs.find((j) => j.kind === 'decrypt' && j.what === lg.id);
    const n = el('span.log-n.mono', { text: String(i + 1).padStart(2, '0') });
    const mk = (attrs) => { const a = { ...attrs }; if (lg.id === firstId) a.dataset = { ...a.dataset, first: '1' }; return a; };
    if (!st) return el('div.log.none', n, el('div.log-t', el('b.mono', '— no signal —'), el('span', 'fragment not recovered')));
    if (st === 'ready') return el('div.log.ready', n, el('div.log-t', el('b', 'Encrypted fragment'), el('span.mono', { text: `Combine flight-recorder cipher · est. ${fmtTime(DECRYPT_SECS[lg.id] || 60)}` })),
      el('button.btn.primary', mk({ dataset: { fid: 'dec-' + lg.id }, onclick: () => { if (S.logs[lg.id] !== 'ready' || S.jobs.some((j) => j.kind === 'decrypt' && j.what === lg.id)) return; startJob('decrypt', lg.id, DECRYPT_SECS[lg.id] || 60); S.logs[lg.id] = 'decrypting'; save(); sfx('decrypt_start'); render(false); } }), 'Begin decryption'));
    if (st === 'decrypting' && job) return el('div.log.busy', n, el('div.log-t', el('b', 'Decrypting…'), liveText('span.mono.cipher', () => cipher(lg.id, jobProgress(job))), liveBar(job)),
      el('span.log-c.mono', '◷ ', liveText('span', () => fmtTime(jobRemaining(job)))));
    const read = st === 'read';
    return el('div.log' + (read ? '.read' : '.decoded'), n, el('div.log-t', el('b', { text: lg.title || 'Fragment ' + (i + 1) }), el('span.mono', { text: lg.stamp || '' })),
      el('button.btn' + (read ? '' : '.primary'), mk({ dataset: { fid: 'play-' + lg.id }, onclick: async () => {
        await playDialogue(lg.lines || [], { style: 'log', title: lg.title, stamp: lg.stamp });
        if (S.logs[lg.id] !== 'read') { S.logs[lg.id] = 'read'; save(); }
        if (H === h) { render(false); setTimeout(() => { if (H === h && ui.scopeDepth === h.depth) ui.refocus(`[data-fid="play-${lg.id}"]`); }, 40); }
      } }), read ? 'Replay' : '▸ Play'));
  });
  const empty = !Object.keys(S.logs).length;
  body.append(el('div.sec.panel.logs',
    el('div.sec-h', el('h2', 'Black box fragments'), el('span.tag', { text: `${Object.values(S.logs).filter((s) => s === 'read').length}/6 heard` })),
    el('p.dim', empty ? 'Six empty cradles and a reader that hums to itself. Nothing recovered yet.' : 'Recovered from wrecks with our name on the hull. Each one is us, a few weeks from now, getting it wrong.'),
    empty ? el('p.job-lock', 'KETTLE: “The reader is warm and the shelves are bare. Bring back a black box and I will have something to decrypt. Until then this room is, technically, a cupboard.”') : null,
    empty ? el('div.row.job-go', el('button.btn', { dataset: { fid: 'goto-bridge', first: '1' }, onclick: () => enter('bridge') }, 'First job is on the Bridge ▸')) : null,
    el('div.loglist', rows)));
}
const GLY = '▓▒░#%&@$01<>/\\=+*';
function cipher(seed, p) {
  const base = 'RECOVERING VOICE TRACK ' + seed.toUpperCase() + ' // KEY SCHEDULE';
  let out = ''; const cut = Math.floor(base.length * p);
  for (let i = 0; i < base.length; i++) out += i < cut || base[i] === ' ' ? base[i] : GLY[Math.floor(Math.random() * GLY.length)];
  return out;
}

// Sim pod ──────────────────────────────────────────────────────────────────────
function bodySim(body) {
  const h = H, go = (o) => h.ctx.launchDuel && h.ctx.launchDuel(o);
  if (S.stage < 1) {
    body.append(el('div.sec.panel.job.locked', el('div.job-k.mono', 'OUT OF ORDER'), el('h1.job-title', 'Sim Pod'),
      el('p.job-lock', 'TAM’S NOTE, TAPED TO THE HATCH: “Sim pod’s full of Laz’s laundry. Fly one real job and I’ll dig it out. — T”'),
      el('p.dim', 'Something in there goes beep when you knock. Pip, probably. It has opinions about your flying and nowhere to load them.'),
      el('div.row.job-go', el('button.btn', { dataset: { fid: 'goto-bridge', first: '1' }, onclick: () => enter('bridge') }, 'Fly a real job — Bridge ▸'))));
    return;
  }
  body.append(el('div.sec.panel.job',
    el('div.job-k.mono', 'DUEL RECORD'),
    el('div.readouts', el('div.readout', el('span.k', 'Wins'), el('span.v.mono', { text: S.duel.wins | 0 })), el('div.readout', el('span.k', 'Losses'), el('span.v.mono', { text: S.duel.losses | 0 }))),
    el('p.job-brief', 'Full-fidelity combat sim. Your real fitting, none of the funerals. Settle arguments properly.'),
    el('div.row.job-go', el('button.btn.primary.big', { dataset: { fid: 'couch', first: '1' }, onclick: () => go({ mode: 'local' }) }, el('span', 'Enter the sim'), el('span.big-s', '2 controllers: couch PvP · solo: duel the Echo pattern'), el('span.big-a', '▸'))),
  ));
  body.append(sec('Online duel', 'peer-to-peer',
    el('p.dim', 'Host a room and read your friend the four-letter code, or punch in theirs.'),
    el('div.row.wrap', el('button.btn', { dataset: { fid: 'host' }, onclick: () => go({ mode: 'host' }) }, 'Host online room'),
      el('button.btn', { dataset: { fid: 'join' }, onclick: () => codeEntry('Join duel room', (code) => go({ mode: 'join', code })) }, 'Join online room'))));
  body.append(sec('Online co-op', 'two ships, one debt',
    el('p.dim', 'Fly the Hollow together. Tow heavy cargo as a pair; revive each other; argue about whose fault it was.'),
    el('div.row.wrap', el('button.btn', { dataset: { fid: 'cohost' }, onclick: () => go({ mode: 'coop-host' }) }, 'Host online co-op'),
      el('button.btn', { dataset: { fid: 'cojoin' }, onclick: () => codeEntry('Join co-op room', (code) => go({ mode: 'coop-join', code })) }, 'Join online co-op'))));
}

function codeEntry(title, onCode) {
  modal((close) => {
    const inp = el('input.code-in.mono', { maxlength: 4, placeholder: '····', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', inputmode: 'text', 'aria-label': 'Room code' });
    const goBtn = el('button.btn.primary.code-go', { disabled: true, onclick: () => { const c = inp.value; if (c.length === 4) { close(); onCode(c); } } }, 'Connect ▸');
    const sync = () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); goBtn.disabled = inp.value.length !== 4; };
    inp.addEventListener('input', sync);
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && inp.value.length === 4) { e.preventDefault(); goBtn.click(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } // one Esc cancels (not blur-then-Esc)
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); ui.handle(e.key === 'ArrowDown' ? 'down' : 'up', 0); } // reach the letter grid / buttons
    });
    const add = (ch) => { if (inp.value.length < 4) { inp.value += ch; sync(); if (inp.value.length === 4) goBtn.focus(); } };
    const pad = el('div.code-pad', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ch) => el('button.btn.code-k', { onclick: () => add(ch) }, ch)),
      el('button.btn.code-k.code-del', { 'aria-label': 'Delete', onclick: () => { inp.value = inp.value.slice(0, -1); sync(); } }, '⌫'));
    if (input.lastDevice === 'kbm') setTimeout(() => inp.focus(), 80);
    return el('div.panel.dialog.code', el('h2', { text: title }), el('p.dim', 'Four letters, from whoever is hosting.'), inp, pad, el('div.row', goBtn, el('button.btn.back', { onclick: close }, 'Cancel')));
  }, '.code-k');
}

// ── modals ───────────────────────────────────────────────────────────────────
function modal(build, initial, onClosed) {
  const h = H; if (!h) return;
  let open = true, pop = null;
  // close(true) = swept away by navigation: tear down without the "what next" callback
  const close = (swept) => { if (!open) return; open = false; h.modals.delete(close); m._live = false; if (pop) pop(); m.remove(); if (onClosed && swept !== true) onClosed(); };
  const m = el('div.modal.hub-modal');
  m._live = true;
  m.append(build(close));
  m.addEventListener('click', (e) => { if (e.target === m) close(); });
  h.root.append(m);
  h.modals.add(close);
  pop = ui.pushScope(m, { onBack: () => close(), initial: initial || '.btn.primary' });
  return close;
}

function systemMenu(focus) {
  const h = H; if (!h || h.closed) return;
  closeModals(h); // never two drawers, never a drawer under a room
  if (h.room || h.root.classList.contains('hub--sub')) return;
  modal((close) => el('div.panel.dialog.sysmenu',
    el('h2', 'System'),
    el('p.dim.mono', { text: `STAGE ${S.stage}/6 · ${S.scrap} SCRAP · ${S.stats.missions | 0} SORTIES` }),
    el('button.btn.wide.sys-ship', { onclick: () => close() }, 'Back to the ship'),
    el('button.btn.wide.sys-set', { onclick: () => {
      close(); // the drawer is gone (DOM + scope) before Settings mounts…
      const reopen = () => { if (H !== h || h.closed) return; h.sysHold = performance.now() + 250; if (!h.room && !h.root.classList.contains('hub--sub') && ui.scopeDepth === h.depth) systemMenu('.sys-set'); };
      if (h.ctx.openSettings) h.ctx.openSettings(reopen); // …and Back from Settings returns one level up, to System; Back again is the deck plan
    } }, 'Settings'),
    el('button.btn.wide.danger', { onclick: async () => { close(); if (await ui.confirm('Leave the Bad Penny and return to the title screen?<br><span class="dim">Progress is saved. Jobs keep running.</span>', 'Exit to title', 'Stay')) { save(); if (h.ctx.exitToTitle) h.ctx.exitToTitle(); } } }, 'Exit to title'),
  ), typeof focus === 'string' ? focus : '.btn', () => { h.sysHold = performance.now() + 250; }); // (also wired straight to onclick: ignore the event)
}
