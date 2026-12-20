// Lead A — The Flame. Saltmarsh -> Drowned Chapel -> the Choirmaster -> the choice at the cup.
// Hooks that start a fight carry `then`: the script the runtime runs when that fight is won.
import type { ScriptTable } from '../types';
import { DIR } from '../leads';
import {
  banner, bark, choice, done, emote, give, hook, is, lead, major, mark, nar, not, opt, say, set, toast, wait, when,
} from '../dsl';

const O = (t: string) => say('odile', t);
const Fe = (t: string) => say('fenwick', t);
const C = (t: string) => say('choirmaster', t);

export const FLAME: ScriptTable = {
  // Hub: Odile's menu, "The First Flame."
  flame_odile_hearth: [
    O('The First Flame sits in a stone cup under the chapel. Every lamp we own descends from it.'),
    O('I went for it the second night. Got as far as the door.'),
    O('There was singing inside. Vespers. I knew one of the voices.'),
    choice(
      opt('Whose voice?', [O("If I'm right, you'll read it off a pew. If I'm wrong, I'd rather not have said.")]),
      opt('You turned back.', [O('I turned back. Write it in your journal; I have written it in mine.')]),
    ),
    O(DIR.flame_road),
    lead('flame', 'marsh_edge'),
    hook('move_npc', { npc: 'odile', to: 'marsh_edge' }),
  ],

  // Odile at the marsh edge.
  flame_odile_marsh: [
    O('You came. I had a speech ready in case you did not.'),
    O('This is the lowest ground in the valley. The Gloam sleeps here by day, like a dog on a step.'),
    O(DIR.flame_walk),
    O(DIR.flame_braziers),
    O('And mind still water that ripples for no reason. It has a reason.'),
    O(DIR.flame_tower),
    lead('flame', 'boardwalk'),
    when(done('oil'), [O('You have done harder things than a wet walk, by all accounts. Go on.')]),
    hook('move_npc', { npc: 'odile', to: 'drowned_chapel' }),
  ],

  // Fenwick, first meeting: what a dark week costs.
  flame_fenwick: [
    Fe('A lantern! Stand where I can see it. Oh, that is a proper one.'),
    Fe("Fenwick. I'd shake hands, but I daren't let go of the lamp rope."),
    Fe('One lamp, three nights of oil, and this is the third night. The goats went on the first.'),
    mark('fenwick_met'),
    major(
      opt('Stand the night with him.', [
        Fe("You'd stop? There's tea. It is mostly marsh, but it is hot."),
        set('fenwick_saved', true),
        give('lamp_oil', 2),
        toast('Fenwick pressed his last two flasks on me. I am to pour them into his lamp, not mine.'),
        hook('start_siege', { id: 'fenwick_night', near: 'fenwick_farm', waves: 2, then: 'flame_fenwick_dawn' }),
      ], { hint: 'Two waves out of the reeds before dawn, and the chapel waits a night longer.' }),
      opt('The chapel will not wait.', [
        Fe('No. No, it would not. Mind the third plank as you go; I never did fix it.'),
        set('fenwick_saved', false),
        emote('pip', 'sad'),
        toast('His lamp was guttering when I looked back. I did not look back twice.', 'bad'),
        hook('world_change', { id: 'fenwick_dark' }),
      ], { hint: 'You keep the night. Fenwick keeps whatever one lamp can hold.' }),
    ),
  ],
  flame_fenwick_dawn: [
    Fe('Dawn. I had honestly stopped believing in it.'),
    Fe("I'll trade with you now, and gladly. Saltwort, eggs, and the tea you were so polite about."),
    hook('unlock', { what: 'shop_fenwick' }),
    emote('pip', 'heart'),
  ],

  // Odile at the chapel door.
  flame_chapel_door: [
    O('Here is the step. I said I would stop on it, and I am a woman of my word.'),
    O(DIR.flame_crypt),
    O("They won't mind you while you leave them be. Walk soft and let them finish the verse."),
    choice(
      opt('Come in with me.', [O('Ask me again when you come out. I shall have got braver by then, or not.')]),
      opt('Wait here, then.', [O("I'm good at this door. I have had practice.")]),
    ),
    lead('flame', 'chapel'),
    hook('open_gate', { id: 'chapel_door' }),
  ],

  // Trigger: entering the nave.
  flame_nave: [
    banner('The Drowned Chapel', 'Vespers, sung to nobody', 'area'),
    nar('Shades sit in the pews, knee deep, singing. Not one of them looks up.'),
    emote('pip', 'dots'),
    toast('They are not hunting. I can walk between them, if I am no ruder than the tide.'),
  ],
  // Trigger: reading the pew plaque with Elspeth Marsh on it (lore id chapel_plaque_odile).
  flame_plaque: [
    nar('SECOND ROW, ALTO. Elspeth Marsh. "She kept the beat with her foot."'),
    emote('pip', 'sad'),
    toast('Marsh. Odile knew the voice because it taught her to talk.'),
    lead('flame', 'crypt'),
  ],
  // Trigger: the choir is struck or a pew brazier is kindled too close.
  flame_choir_disturbed: [
    nar('The verse stops in the middle of a word. Every head turns at once.'),
    emote('pip', 'alert'),
    hook('choir', { state: 'hostile' }),
  ],

  // Trigger: the crypt stair.
  flame_choirmaster_pre: [
    when(not({ lead: 'flame', at: 'crypt' }), [lead('flame', 'crypt')]),
    nar('A stone cup, and a flame in it no bigger than a thumb. It gives no heat at all.'),
    C('Late. And you have not brought your part.'),
    C('No matter. There is room in the second row; we lost our alto to a draught.'),
    C('Stand in the ring when the bell asks. Out of it when it tells.'),
    banner('The Choirmaster', 'He keeps the time', 'boss'),
    hook('music', { state: 'boss' }),
    hook('spawn_boss', { id: 'choirmaster', then: 'flame_choirmaster_dead' }),
  ],
  // Mid-fight lines (the boss module plays these by id at its phase changes).
  flame_choirmaster_p2: [bark('choirmaster', 'From the top. You were flat.')],
  flame_choirmaster_p3: [bark('choirmaster', 'They will forget the words without me. Is that what you want?')],
  flame_choirmaster_dead: [
    hook('music', { state: 'explore' }),
    C('Then who will count them in?'),
    nar('The baton falls in the water. Upstairs the choir carries on, a little ragged, unconducted.'),
    emote('pip', 'sad'),
    toast('The cup is in reach. The flame leans towards my lantern like something hungry.'),
  ],

  // Interact: the First Flame.
  flame_altar: [
    when(done('flame'), [
      when(is('flame', 'taken'),
        [nar('An empty stone cup. The water has started coming in over the lip.')],
        [nar('The First Flame, a little smaller than you left it. It bows to your lantern.')]),
    ], [
      nar('Round the rim of the cup, cut small: WHAT IS BURNED HERE IS REMEMBERED NOWHERE ELSE.'),
      nar('Hold a hand near and a name goes out of your head. You cannot tell whose it was.'),
      toast('So that is the fuel. Every lamp lit from this eats a little of the dead.'),
      major(
        opt('Take the First Flame.', [
          set('flame', 'taken'),
          hook('sfx', { id: 'kindle' }),
          nar('It comes away from the cup as if it had been waiting to be asked.'),
          wait(0.8),
          nar('Above you the vespers stop in the middle of a line. Nobody takes a breath to go on.'),
          emote('pip', 'sad'),
          give('lens_requiem', 1),
          toast('Learned the lantern art Requiem. It is very quiet, and then it is not.', 'good'),
          hook('world_change', { id: 'choir_silent' }),
          hook('world_change', { id: 'marsh_feral' }),
          lead('flame', 'done_taken'),
        ], { hint: 'Enough flame for a full Beacon. The choir falls silent and the marsh turns feral.' }),
        opt('Take only an ember.', [
          set('flame', 'ember'),
          hook('sfx', { id: 'kindle' }),
          nar('One ember, lifted on the wick. The flame in the cup barely notices the loss.'),
          wait(0.8),
          nar('The choir finds the note again and sings you up the stair.'),
          emote('pip', 'note'),
          give('wick_choir', 1),
          toast('Gained the Choir Wick. Shades hesitate before they strike at me.', 'good'),
          hook('world_change', { id: 'choir_sings' }),
          lead('flame', 'done_ember'),
        ], { hint: 'The choir sings on and may stand with you. An ember is little to carry up a tower.' }),
      ),
      hook('move_npc', { npc: 'odile', to: 'inn' }),
      hook('save'),
    ]),
  ],

  // Odile, the first talk after the flame choice.
  flame_odile_after: [
    mark('odile_after'),
    O('Second row, alto. Did she have a plaque? You need not soften it.'),
    choice(
      opt('Elspeth Marsh. She kept the beat with her foot.', [O('She did. Drove my father mad. It was the left foot.')]),
      opt('She was singing when I went in.', [O('Of course she was. Nothing ever stopped her; I rather counted on that.')]),
    ),
    when(is('flame', 'taken'), [
      O('And now she is not singing. I know. The whole marsh heard it stop.'),
      O("I don't forgive you. I would have done the same, which is worse."),
      O("I'm coming up that tower with you. Somebody should carry what she is paying for."),
    ], [
      O('An ember. You left her the rest, and the tune with it.'),
      O('That was not the sensible choice, Guild. Thank you for not being sensible.'),
      O("I'm coming up that tower with you. I have a door to settle with."),
    ]),
    when(done('glass'), [O('Marta told me what the lens was for. A flame that eats and a glass that feeds it.')]),
    set('ally_odile', true),
  ],
};
