// The opening: dusk on the Tallow Road, the gate, the hearth. About six minutes.
// The Wick has no spoken lines. Tutorial text is the Wick's inner voice: short journal-style toasts.
// {Interact} {Attack} {Dodge} {Lantern} {Heavy} {Journal} are replaced with the player's button glyphs by the runner.
import type { ScriptTable } from '../types';
import { DIR } from '../leads';
import { banner, choice, emote, give, hook, lead, nar, opt, say, set, toast, wait, when, f, not, call, mark } from '../dsl';

const S = (t: string) => say('sabine', t);
const O = (t: string) => say('odile', t);
const B = (t: string) => say('brannoch', t);
const M = (t: string) => say('marta', t);

export const OPENING: ScriptTable = {
  // Trigger: new game. Pip wakes — emotes only.
  opening_wake: [
    hook('fade', { dir: 'in', ms: 1800 }),
    hook('music', { state: 'explore' }),
    // the posting, read once on the road: three lines of framing before the player has control
    nar('The letter is four lines long. "To the Wick, journeyman lamplighter: the Beacon at Gloamwick has been dark three nights."'),
    nar('"Walk the Tallow Road. Kindle what is dead. Ask for Elder Orrell. Do not ask for more wax."'),
    nar('It is signed by a clerk. Nobody mentions the fog, or the moth asleep in the lantern.'),
    banner('The Tallow Road', 'Dusk. Three nights since the Beacon went dark.', 'area'),
    emote('pip', 'sleep'),
    wait(1.2),
    emote('pip', 'alert'),
    hook('pip', { do: 'wake' }),
    wait(0.8),
    emote('pip', 'question'),
    wait(0.6),
    emote('pip', 'note'),
    toast('Pip is awake. That makes one of us.'),
    toast('Guild orders: follow the road, kindle what is dead, ask for Elder Orrell.'),
    set('opening', 1),
  ],

  // Trigger: near the dead waylamp.
  opening_waylamp: [
    emote('pip', 'alert'),
    toast('A Wick is bound to the flames it kindles. Fall, and the last one wakes you.'),
  ],

  // Trigger: the road waylamp is kindled (flag lamp:last is written by the kindle event).
  opening_kindled: [
    emote('pip', 'heart'),
    when(f('lamp:last'), [toast('Kindled. Should I gutter, I wake here. The wax I carried waits where I fell.', 'good')]),
    wait(1.5),
    toast('Fog on the road. It was not there a minute ago.'),
    emote('pip', 'alert'),
    hook('spawn_wave', { id: 'opening_dimlings', near: 'road_waylamp' }),
    toast('They hate the lantern. Stand in my own light and make them come to me.'),
  ],

  // Trigger: first dimlings dead.
  opening_shutter: [
    emote('pip', 'note'),
    toast('They left gloamwax. It burns clean, which makes it money.', 'good'),
  ],

  // Trigger: near the overturned cart.
  opening_cart: [
    emote('pip', 'question'),
    toast('A Guild oil cart, on its side. Nobody puts one of those in a ditch sober.'),
    toast('No driver. The harness is cut from the inside.'),
    hook('spawn_wave', { id: 'opening_cart', near: 'oil_cart' }),
    emote('pip', 'alert'),
    toast('Oil burns. So does anything standing in it.'),
  ],

  // Trigger: talk to Sabine at the gate.
  opening_gate: [
    S('Stop there. Hold the lantern up where I can count your shadow.'),
    S("One shadow. Good. I'm Sabine Orrell, and you are what the Guild sent."),
    emote('pip', 'question'),
    S('And a moth. They sent one Wick and a moth.'),
    choice(
      opt('The Guild sent what it could spare.', [
        S('It spared very little. Well. Little is more than we had this morning.'),
      ]),
      opt('The moth is called Pip.', [
        emote('pip', 'note'),
        S("Pip. I'll add it to the count, then. Forty-one souls and a moth."),
      ]),
    ),
    when(f('lamp:road_waylamp'), [
      S('You kindled the road lamp. I saw it from the wall; first new light in three nights.'),
    ], [
      S('The road lamp is still dark behind you. Kindle what you pass, Wick; it is the job.'),
    ]),
    S('The gate shuts at full dark. Come up to the Guttered Candle; the others are arguing.'),
    set('met_sabine', true),
    set('opening', 2),
    hook('open_gate', { id: 'village_south' }),
    hook('move_npc', { npc: 'sabine', to: 'inn' }),
    hook('music', { state: 'village' }),
    banner('Gloamwick', 'Forty-one souls, by the last count', 'area'),
  ],

  // Trigger: enter the inn / talk to Sabine at the hearth.
  hearth_scene: [
    when(not(f('met_sabine')), [call('opening_gate')]),
    hook('camera_pan', { to: 'inn' }),
    banner('The Guttered Candle', undefined, 'area'),
    S("You're late. And young. Sit."),
    S('Three nights dark. Fourteen dead. Keeper Halloway gone. That is the whole of the count.'),
    O('The Beacon needs flame, oil and glass, Guild. As of tonight it has none of the three.'),
    O('It was lit from the First Flame, and the chapel that kept it drowned.'),
    O('So where did the First Flame go? I think it never left.'),
    B("Flame's no use dry. Ask me what the Beacon's oil is made of, and I'll show you a ledger."),
    M('Slag and cinders, none of you ask the real question. Why did the lens crack?'),
    M("Good glass doesn't crack from cold. Something asked too much of it."),
    S("Three questions and one Wick. Take them in any order; the dead aren't particular."),
    lead('flame', 'asked'),
    lead('oil', 'asked'),
    M(DIR.glass_road),
    lead('glass', 'asked'),
    hook('move_npc', { npc: 'marta', to: 'kiln_camp' }),
    S("The Guild's letter said you'd want lodging. I've no rooms. I have a deed."),
    give('deed_fallow_rise', 1),
    S(DIR.fallow),
    lead('fallow_rise', 'deed'),
    S('It grows nothing in the dark. Then again, nor do we.'),
    emote('pip', 'heart'),
    toast('Pin a lead and Pip will drift towards it when I stand idle.'),
    set('opening', 3),
    mark('hearth_done'),
    hook('unlock', { what: 'hub' }),
    hook('save'),
  ],

  // Trigger: first arrival at Fallow Rise.
  fallow_rise_arrive: [
    banner('Fallow Rise', 'Yours, according to the deed', 'area'),
    nar('A roofless lamphouse, a scarecrow in a Guild coat, and a square of soil gone grey.'),
    emote('pip', 'question'),
    toast('Crops only grow inside lamplight. First, then: a lamp.'),
    S(DIR.fallow_bell),
    lead('fallow_rise', 'arrived'),
    hook('unlock', { what: 'homestead' }),
  ],

  // Trigger: interact with the dusk bell at Fallow Rise.
  dusk_bell: [
    nar('The dusk bell. Its rope is new; somebody expected it to be rung.'),
    { op: 'choice', major: true, options: [
      opt('Ring it.', [
        hook('sfx', { id: 'bell' }),
        toast('The bell carries a long way. Something in the low ground turns to listen.'),
        hook('start_siege', { id: 'homestead_raid', waves: 5 }),
      ], { hint: 'Five waves come for the Rise tonight. Whatever is unlit, they take.' }),
      opt('Leave it be.', [
        toast('A quiet night, then. The crops will not mind.'),
      ], { hint: 'No raid, no spoils. The fog stays a stranger a little longer.' }),
    ] },
  ],

  // Trigger: the party guttered and woke at a waylamp.
  gutter_wake: [
    emote('pip', 'sad'),
    when(f('lamp:last'), [
      toast('Guttered. The lamp paid to light me again; my wax stayed where I fell.', 'bad'),
    ], [
      toast('Guttered. The road gave me back. I should kindle a lamp before I try that again.', 'bad'),
    ]),
    when(not(f('guttered_once')), [
      toast('The dropped wax burns as a small flame where I went down. It will not wait for ever.'),
      set('guttered_once', true),
    ]),
    emote('pip', 'heart'),
  ],
};
