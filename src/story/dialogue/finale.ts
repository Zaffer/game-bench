// The finale — The Dark Beacon. Unlock, the climb, Maren, the Undertow, the hearth, three endings.
// The ending scripts (ending_<id>) are generated from the data in ../endings.ts.
import type { Cond, Option, ScriptTable, Step } from '../types';
import { DIR } from '../leads';
import { ENDINGS, RELIGHT_WAX } from '../endings';
import {
  all, banner, bark, call, choice, complete, done, emote, f, hook, is, lead, major, nar, not, opt, say, set, take, toast, wait, when,
} from '../dsl';

const S = (t: string) => say('sabine', t);
const O = (t: string) => say('odile', t);
const B = (t: string) => say('brannoch', t);
const M = (t: string) => say('marta', t);
const Mn = (t: string) => say('maren', t);

/** One closing line per speaker: the first line whose condition holds. */
function npcClosers(e: (typeof ENDINGS)[number]): Step[] {
  const order: string[] = [];
  for (const l of e.npcLines) if (!order.includes(l.who)) order.push(l.who);
  return order.map(who => {
    const lines = e.npcLines.filter(l => l.who === who);
    let chain: Step[] = [];
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i];
      chain = l.if === undefined ? [say(who, l.text)] : [when(l.if, [say(who, l.text)], chain.length ? chain : undefined)];
    }
    return chain[0];
  });
}

function endingScript(e: (typeof ENDINGS)[number]): Step[] {
  return [
    set('ending_pending', e.id),
    ...(e.id === 'long_burn' ? [when(not(done('oil')), [
      take('wax', RELIGHT_WAX),
      toast('Four hundred wax, every flame I ever earned, poured into the cup. It will do for oil.'),
    ])] : []),
    hook('fade', { dir: 'out', ms: 1200 }),
    ...e.worldHooks.map(id => hook('world_change', { id })),
    hook('music', { state: 'ending', id: e.id }),
    hook('fade', { dir: 'in', ms: 2400 }),
    banner(e.title, e.sub, 'victory'),
    wait(2),
    ...npcClosers(e),
    hook('epilogue', { id: e.id }),
    ...e.epilogue.map(l => typeof l === 'string' ? nar(l) : when(l.if, [nar(l.text)])),
    nar(e.closing),
    emote('pip', e.id === 'quiet_tide' ? 'sad' : 'heart'),
    lead('beacon', 'done_' + e.id),
    when(is('maren_fate', 'descended'), [hook('move_npc', { npc: 'maren', to: 'inn' })]),
    when(is('maren_fate', 'tide'), [hook('move_npc', { npc: 'maren', to: 'nowhere' })]),
    hook('unlock', { what: 'endgame' }),
    hook('save'),
    hook('credits', { ending: e.id }),
    complete(e.id),
  ];
}

const hearthOptions: Option[] = ENDINGS.map(e => opt(e.choice, [call('ending_' + e.id)], {
  if: e.requires as Cond, req: e.req, hint: e.stake,
}));

export const FINALE: ScriptTable = {
  // Run by the runner the moment a second main lead is resolved.
  beacon_unlock: [
    emote('pip', 'alert'),
    toast('Two answers out of three. That is enough to climb with.', 'good'),
    toast('Sabine will want to count them first. The third question keeps, if I want it.'),
    lead('beacon', 'unlocked'),
  ],

  // Sabine, once two leads are resolved.
  beacon_sabine: [
    S('Two answers. Set them on the table where I can count them.'),
    when(done('flame'), [S('A flame that burns the dead. I have warmed my hands at it for sixty years.')]),
    when(done('oil'), [S("Oil that is paid for in somebody else's life. Brannoch always said so; nobody thanked him.")]),
    when(done('glass'), [S('And a glass ground to pull the fog in. So the Beacon was never a wall. It was a mouth.')]),
    when(not(done('flame')), [S('You never went into the marsh. Then we climb without knowing what the flame is.')]),
    when(not(done('oil')), [S('You never settled the oil. If the hearth wants feeding, it will be from your own purse.')]),
    when(not(done('glass')), [S('And nobody has told me why the lens cracked. I dislike a tower with a secret left in it.')]),
    S('It does not tell me who put the Beacon out. That one you fetch down yourself.'),
    S(DIR.beacon_causeway),
    S(DIR.beacon_lamps),
    S(DIR.beacon_night),
    S("Whoever means to come will meet you on the causeway. I stay. Somebody must keep the count."),
    lead('beacon', 'climb'),
    hook('open_gate', { id: 'causeway' }),
    hook('save'),
  ],

  // Trigger: the foot of the causeway.
  beacon_causeway: [
    banner("Keeper's Rise", 'Wind, heather, and nothing lit', 'area'),
    when(f('ally_odile'), [
      hook('move_npc', { npc: 'odile', to: 'causeway' }),
      O("Don't make a face. I taught myself that lamp room in the dark; you'll want me in it."),
    ]),
    when(f('ally_marta'), [
      hook('move_npc', { npc: 'marta', to: 'causeway' }),
      M('Gertrude has never seen a view before! Mind your toes, she is heavier uphill.'),
    ]),
    when(is('oil', 'tallow'), [
      hook('move_npc', { npc: 'brannoch', to: 'causeway' }),
      B('Two barrels at the tower foot, as promised. I will not go in. I know what I am good for.'),
    ]),
    when(is('oil', 'glimmercap'), [
      nar('Far down in the Thornwood, one pale light keeps pace with you along the tree line.'),
      emote('pip', 'spark'),
    ]),
    when(is('flame', 'ember'), [toast('The ember in my lantern is humming. Second row, alto, unless I am mistaken.')]),
    when(all(not(f('ally_odile')), not(f('ally_marta')), not(done('oil'))), [
      emote('pip', 'dots'),
      toast('Nobody on the causeway. Pip and I, then. We have managed on less.'),
    ]),
  ],

  // Trigger: the tower door.
  beacon_tower: [
    nar('The door stands open on fog. Every stair inside is a lamp bracket, and every bracket is cold.'),
    banner('The Beacon', 'Three nights dark. Four, now.', 'area'),
    lead('beacon', 'tower'),
    hook('open_gate', { id: 'beacon_door' }),
  ],
  // Trigger: the tower door by DAY (the runtime picks this one while the Gloam is down).
  beacon_tower_locked: [
    nar('The tower door is shut, and beaded with fog on the inside of the grain.'),
    toast('Fog-locked. It will open when the Gloam is up. I shall have to come back in the dark.'),
  ],
  // Trigger: halfway up the stair.
  beacon_stair: [
    nar('Scratched in the plaster by the stair, at lamp height: I AM SORRY. I LISTENED.'),
    emote('pip', 'question'),
  ],

  // Maren in the lamp room (until an ending exists).
  beacon_maren_pre: [
    when(f('undertow_down'), [call('beacon_hearth')], [
      Mn('A Guild lantern. They were quick, for once. I had hoped for a slower year.'),
      Mn('Nobody broke this Beacon, Wick. I put it out. Wet thumb and finger, like a candle.'),
      Mn('My husband spoke to me out of the flame. Edrin. He asked what was burning him.'),
      choice(
        opt('The dead burn. I know.', [Mn('Then you know why I cannot let you near that cup.')],
          { if: done('flame') }),
        opt('You heard what you wished to hear.', [Mn('I wished to hear nothing. Nineteen years I heard nothing, and slept well.')]),
        opt('Fourteen have died since.', [Mn('Fifteen. I count myself. It is a keeper’s habit; ask Sabine.')]),
      ),
      when(f('ally_odile'), [
        O('You locked me out! I stood at that door three nights. Three!'),
        Mn('So that you would never have to stand here. It seems I mended nothing, as usual.'),
      ]),
      when(is('flame', 'ember'), [Mn('An ember only. Then you heard them too, and left most of them be. That is more than I managed.')]),
      when(is('flame', 'taken'), [Mn('You brought the whole Flame. I can hear the chapel in it from here. They are not pleased with you.')]),
      when(is('oil', 'tallow'), [Mn('And hart-fat for the cup. The wood went dark so the tower need not. I made that trade for nineteen years.')]),
      when(is('oil', 'glimmercap'), [Mn('The wood still has its light; I saw it from the gallery. So you can leave a thing alone. Good.')]),
      when(is('lens', 'burning'), [Mn('And you carry a burning-glass up my stair. Marta ground it true. That is the pity of it.')]),
      Mn('I will not be argued out of this room. You may try the other way; they trained us alike.'),
      banner('Keeper Maren', 'Nineteen years, and one night', 'boss'),
      hook('music', { state: 'boss' }),
      hook('spawn_boss', { id: 'maren', then: 'beacon_maren_down' }),
    ]),
  ],
  beacon_maren_p2: [bark('maren', 'That roll is Guild issue. I taught the woman who taught it you.')],
  beacon_maren_p3: [bark('maren', 'Stop being kind with a pole in your hand!')],
  // Allies: the boss module plays these as each ally acts.
  beacon_ally_odile: [bark('odile', "Left brazier's lit! I can do this room blind, remember!")],
  beacon_ally_choir: [bark('choir', 'The fog thins to a hum. Somebody downstairs is holding a note for you.')],
  beacon_ally_hart: [bark('', 'White light through the lamp-room glass. Far below, the hart has lifted its head.')],
  beacon_ally_marta: [bark('marta', 'Gertrude says GOOD EVENING!')],

  beacon_maren_down: [
    Mn('Enough. You have my reach and half my years. Sit me against the wall.'),
    Mn('Do you hear the tide? There is no sea in this valley. I have checked.'),
    emote('pip', 'alert'),
    nar('The Gloam comes in over the sill like water finding its level, and closes around her.'),
    hook('ally', { odile: 'ally_odile', choir: 'flame=ember', hart: 'ally_hart', marta: 'ally_marta' }),
    banner('The Undertow', 'Everything the Beacon burned, come to ask why', 'boss'),
    hook('spawn_boss', { id: 'undertow', then: 'beacon_undertow_dead' }),
  ],
  beacon_undertow_tide: [bark('', 'The room is flooding with Gloam. Four braziers on the rim: kindle them.')],
  beacon_undertow_pull: [bark('maren', 'It only wants to be let in. Do not let it be me that opens.')],

  beacon_undertow_dead: [
    hook('music', { state: 'silence' }),
    set('undertow_down', true),
    nar('The tide goes out of the room. It leaves Maren on the boards, breathing, and a cold hearth.'),
    wait(1.2),
    Mn('It let go. It did not have to. Remember that, when you decide what it is.'),
    Mn("I'm done choosing for this valley; I chose badly and alone. What becomes of me, Wick?"),
    major(
      opt('Come down to the village.', [
        set('maren_fate', 'descended'),
        Mn('Down. To Sabine, and her count. She will add me in without looking up. I dread it.'),
      ], { hint: 'She lives among the people she left in the dark, and must look at them daily.' }),
      opt('Stay. This is your room.', [
        set('maren_fate', 'keeper'),
        Mn('Then I keep whatever you make of it. Light or dark, I will not leave it twice.'),
      ], { hint: 'The Beacon keeps its Keeper. She never comes down from the tower again.' }),
      opt('Go to him.', [
        set('maren_fate', 'tide'),
        Mn('You would let me? Nobody has offered me a kindness I could not afford before.'),
        nar('She walks out along the gallery into the fog. It parts for her, the way a crowd parts.'),
      ], { hint: 'She walks into the Gloam after Edrin. Nobody in the valley sees her again.' }),
    ),
    lead('beacon', 'hearth'),
    toast('The hearth is cold, and mine to answer for. Nobody else is going to.'),
    hook('save'),
    call('beacon_hearth'),
  ],

  // Interact: the Beacon hearth. The final choice; each option shows its requirement and its stake.
  beacon_hearth: [
    when(f('ending'), [
      nar('The hearth is as you left it. What was decided here stays decided.'),
    ], [when(not(f('undertow_down')), [
      nar('A cold iron cup the size of a cart wheel. Somebody is watching you look at it.'),
    ], [
      nar('The Beacon hearth. Cold iron, a cracked lens frame, and the whole valley below, waiting.'),
      when(not(done('glass')), [toast('I never learned why the lens cracked. I shall be choosing without that.')]),
      when(not(done('flame')), [toast('I never learned what the First Flame burns. I shall be choosing without that.')]),
      { op: 'choice', major: true, options: [
        ...hearthOptions,
        opt('Not yet.', [toast('The hearth can wait a little. It has had practice.')],
          { hint: 'Nothing is decided. The valley spends another night as it is.' }),
      ] },
    ])]),
  ],

  ...Object.fromEntries(ENDINGS.map(e => ['ending_' + e.id, endingScript(e)])),
};
