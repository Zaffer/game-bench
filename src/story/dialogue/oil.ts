// Lead B — The Oil. Brannoch's ledger, Wren's plea, the glade. The choice is made by ACTION:
// strike the hart (oil_hunt_start) or shutter the lantern and hold out honeythistle (oil_calm).
import type { ScriptTable } from '../types';
import { DIR } from '../leads';
import {
  banner, bark, choice, done, emote, give, hook, is, lead, mark, nar, not, opt, say, set, take, toast, wait, when,
} from '../dsl';

const B = (t: string) => say('brannoch', t);
const W = (t: string) => say('wren', t);
const P = (t: string) => say('poacher', t);

export const OIL: ScriptTable = {
  // Hub: Brannoch's menu.
  oil_brannoch_ledger: [
    B('Glimmer-fat, rendered slow. That is what the Beacon drank, a barrel a month.'),
    B('The stores went the first night. One beast in the Thornwood still carries enough: the hart.'),
    nar('He turns the ledger round. Fourteen names in a careful hand; the last has an age beside it.'),
    B('Six. She was six. I have the column for whether it could have been stopped.'),
    choice(
      opt('And could it?', [B('With a lit Beacon, every one of them. So I do not much care what the hart is worth.')]),
      opt('Why not hunt it yourself?', [B('It knows my step. It has never seen yours. I am being honest about using you.')]),
    ),
    B(DIR.oil_wood),
    B(DIR.oil_shine),
    B(DIR.oil_grove),
    B("She will try to talk you round. Hear her out; she's earned that, if not the answer."),
    when(is('flame', 'ember'), [B('And do not go tender on me twice, Wick. The first time was a chapel; this is a larder.')]),
    lead('oil', 'thornwood'),
  ],

  // Wren at her grove.
  oil_wren_plea: [
    emote('pip', 'heart'),
    W('Hello, moth. Who is this you have brought? It smells of Brannoch.'),
    W("He has shown you the ledger. He shows everyone. It's a true book; I have never said it wasn't."),
    W('But the hart is why this wood has light of its own. Take it, and the moss forgets how.'),
    W('I can press glimmercap. It is slower, and smaller, and it wants tending like a child.'),
    choice(
      opt('Slower costs people.', [W('It does. I count them too. I just count the wood as well, and nobody else will.')]),
      opt('Show me how it is done.', [W('Not with steel. Put the lantern to sleep and let it see your hands.')]),
    ),
    W(DIR.oil_glade),
    W(DIR.oil_calm),
    give('honeythistle', 3),
    emote('pip', 'angry'),
    W('No, moth, that is not for you. Well. One is for you.'),
    lead('oil', 'spoor'),
  ],

  // Trigger: first glowing track.
  oil_spoor: [
    emote('pip', 'question'),
    toast('A hoofprint, shining faintly. Moss has begun to grow in it already.'),
    toast('Something else has walked over it since. Four toes, and not alone.'),
  ],
  // Trigger: the poacher camp.
  oil_poacher_camp: [
    P("Huntmaster's orders: nobody east of here till the beast is down. That means lanterns too."),
    P('Oh, you are the lantern. Then mind our snares, and tell him we were civil.'),
  ],

  // Trigger: the ring of stones.
  oil_glade: [
    banner("Hart's Glade", 'Seven stones, one light', 'area'),
    nar('The Glimmerhart stands between the stones, bright as a lamp nobody lit.'),
    emote('pip', 'spark'),
    toast('It has seen me. It has not decided anything yet. Nor have I.'),
    toast('Steel would start a hunt. {Lantern} to shutter, then honeythistle, might start something else.'),
    lead('oil', 'glade'),
    hook('reveal_boss', { id: 'glimmerhart', passive: true }),
  ],

  // --- HUNT: fired on the first blow landed on the hart.
  oil_hunt_start: [
    nar('The hart screams like a kettle and the whole glade goes white.'),
    banner('The Glimmerhart', 'The last light of the Thornwood', 'boss'),
    hook('music', { state: 'boss' }),
    hook('spawn_boss', { id: 'glimmerhart', then: 'oil_hart_dead' }),
  ],
  oil_hart_dead: [
    hook('music', { state: 'explore' }),
    set('oil', 'tallow'),
    nar('The light goes out of the hart first. Then out of the moss. Then, tree by tree, the wood.'),
    emote('pip', 'sad'),
    wait(1),
    give('glimmer_fat', 1),
    give('bow_harthorn', 1),
    toast('Took the Hart-horn Bow, and fat enough for a full Beacon. My hands smell of lamps.', 'good'),
    hook('world_change', { id: 'thornwood_dark' }),
    hook('move_npc', { npc: 'brannoch', to: 'inn' }),
    lead('oil', 'done_tallow'),
    hook('save'),
  ],

  // --- STAND: fired when honeythistle is offered with the lantern shuttered.
  oil_calm: [
    take('honeythistle', 1),
    nar('Dark, and a held breath. Then a warm nose in your palm, and the thistle is gone.'),
    emote('pip', 'heart'),
    wait(1),
    emote('pip', 'alert'),
    nar('Lanterns between the trees. Dogs. Somebody whistles the way a man whistles at work.'),
    P('There! It is standing still for once. Bless you, Wick, you have done the hard part.'),
    lead('oil', 'stood'),
    hook('music', { state: 'combat' }),
    hook('spawn_wave', { id: 'glade_poachers', near: 'hart_glade', protect: 'glimmerhart', then: 'oil_duel_pre' }),
  ],
  oil_duel_pre: [
    B('Call them off? I did. They ran. So it is the two of us, and a deer.'),
    B('Fourteen names, Wick. I will read them while we work, if it helps you choose.'),
    choice(
      opt('Read them afterwards.', [B('I mean to. To you, or over you.')]),
      opt('There is another oil.', [B("Wren's jars. A fortnight a flask. Who do I bury in that fortnight? Pick me a name.")]),
    ),
    banner('Brannoch Vane', 'Huntmaster. He is not wrong.', 'boss'),
    hook('music', { state: 'boss' }),
    hook('spawn_boss', { id: 'brannoch', then: 'oil_brannoch_down' }),
  ],
  oil_brannoch_p2: [bark('brannoch', 'Greedy. I would have taught you better than that.')],
  oil_brannoch_hounds: [bark('brannoch', 'Bramble! Soot! Mind his lantern arm.')],
  oil_brannoch_down: [
    hook('music', { state: 'explore' }),
    set('oil', 'glimmercap'),
    B('Enough. Enough. I know when a sum has gone against me.'),
    B("You'll have your little jars. And when the fifteenth name comes, I shall write yours beside it."),
    B('Not as blame. As a witness. Somebody should sign for it.'),
    nar('The hart touches its nose to your lantern, once, and walks back between the stones.'),
    emote('pip', 'note'),
    give('charm_harts_favour', 1),
    toast("Gained the charm Hart's Favour. Wren's glimmercap beds will take at Fallow Rise.", 'good'),
    set('ally_hart', true),
    hook('unlock', { what: 'glimmercap_beds' }),
    hook('world_change', { id: 'hart_spared' }),
    hook('move_npc', { npc: 'brannoch', to: 'inn' }),
    lead('oil', 'done_glimmercap'),
    hook('save'),
  ],

  // Brannoch, first talk after the hunt.
  oil_hunt_brannoch: [
    mark('brannoch_after'),
    B('Barrels in the cellar, and the wood gone black behind you. You did the sum.'),
    B('I will not thank you. Thanks would make it sound cheap.'),
    when(done('flame'), [B('Flame and oil. Two thirds of a Beacon, and all of it paid for by somebody else.')]),
    B("Here. The dogs' share of the bounty. They'd only spend it on bones."),
    give('wax', 60),
  ],

  // Wren, first talk after either resolution.
  oil_wren_after: [
    mark('wren_after'),
    when(is('oil', 'tallow'), [
      emote('pip', 'sad'),
      W('The moths came home early. They would not say why; I worked it out.'),
      W("I'll still trade with you. The wood needs lamps now, like everywhere else. That is your doing."),
    ], [
      emote('pip', 'heart'),
      W('It ate from your hand! It has never done that for me. I am trying to be gracious about it.'),
      W('I have set caps in your soil at the Rise. Water them at dusk and sing if you can bear to.'),
      when(not(done('flame')), [W('And be gentle in the marsh, too. Things there are only doing what they did alive.')]),
    ]),
  ],
};
