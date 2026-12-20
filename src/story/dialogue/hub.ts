// Hub talk trees: one per NPC. Greeting (reacts to flags and to the ORDER leads were resolved in),
// then a looping menu. Shops, crafting, cards and the Pit are engine screens opened through hooks.
import type { ScriptTable, Step } from '../types';
import { DIR } from '../leads';
import { ENDINGS } from '../endings';
import {
  all, any, call, choice, done, emote, f, give, gte, hook, is, lead, leave, lt, major, mark, menu, nar, not, nth, opt, remind, say, seen, set, toast, when, wait,
} from '../dsl';

const S = (t: string) => say('sabine', t);
const O = (t: string) => say('odile', t);
const B = (t: string) => say('brannoch', t);
const W = (t: string) => say('wren', t);
const M = (t: string) => say('marta', t);
const F = (t: string) => say('finch', t);
const H = (t: string) => say('hob', t);
const Gr = (t: string) => say('greaves', t);
const T = (t: string) => say('tam', t);
const Fe = (t: string) => say('fenwick', t);
const Mn = (t: string) => say('maren', t);

/** After the finale every NPC greets you with one line for the ending you chose. */
export function postGreeting(npc: string): Step[] {
  return ENDINGS.filter(e => e.post[npc]).map(e => when(is('ending', e.id), [say(npc, e.post[npc])]));
}
/** A one-off reaction: plays once, the first time its condition holds. */
const once = (key: string, cond: Parameters<typeof when>[0], steps: Step[]): Step =>
  when(all(cond, not(seen(key))), [...steps, mark(key)]);

export const HUB: ScriptTable = {
  // ------------------------------------------------------------------ SABINE
  talk_sabine: [
    when(f('ending'), postGreeting('sabine'), [
      when(all(gte('leads_done', 2), lt('lead_beacon', 2)),
        [S('Two answers and a tower. Go when the fog is up; I shall keep the count till then.')],
        [S("Sit or stand, but don't hover. Hovering costs me candles.")]),
    ]),
    once('sab_flame_taken', is('flame', 'taken'), [S("No singing from the marsh last night. I hadn't known I was listening for it.")]),
    once('sab_flame_ember', is('flame', 'ember'), [S("The choir still sings, then. My sister's down there; she never could hold a tune.")]),
    once('sab_oil_tallow', is('oil', 'tallow'), [S('Brannoch came back with barrels and no smile. The Thornwood went dark behind him.')]),
    once('sab_oil_glim', is('oil', 'glimmercap'), [S("You fought Brannoch over a deer, I'm told. He is sulking in arithmetic.")]),
    once('sab_lens', done('glass'), [S("Marta says the old lens ate the fog. I've lit my hearth from that Beacon sixty years.")]),
    once('sab_first_flame', all(is('order_flame', 1), lt('leads_done', 2)), [S('The marsh first. You went to the dead before the living; I have known priests less direct.')]),
    once('sab_first_oil', all(is('order_oil', 1), lt('leads_done', 2)), [S('The oil first. Practical. Brannoch will take it as a compliment, so I shall not pass it on.')]),
    once('sab_first_glass', all(is('order_glass', 1), lt('leads_done', 2)), [S('The glass first. Most folk ask who before they ask why. You may be cleverer than your boots.')]),
    once('sab_third_late', all(f('ending'), gte('leads_done', 3)), [S('The last answer, after the question is closed. Write it down anyway. Somebody will ask again.')]),
    once('sab_fenwick_lost', is('fenwick_saved', false), [S("Fenwick's lamp is out. Forty, then. I had hoped to stop at forty-one.")]),
    once('sab_fenwick_saved', is('fenwick_saved', true), [S('Fenwick sent eggs up, with his thanks. He counts you as kin, which is his mistake to make.')]),
    menu('sabine', 'Well?',
      opt('The valley.', [
        S('Forty-one living, since Tuesday. I count at dusk and again at dawn.'),
        S("The two ought to match. Lately they don't."),
      ]),
      opt('The Keeper.', [
        S("Maren Halloway kept that light nineteen years. Buried a husband and didn't miss a night."),
        S("Then she missed one. I should like to know what it cost her."),
      ]),
      opt('The others.', [
        choice(
          opt('Odile.', [S("Sharp girl. Blames herself for a door she didn't open, which is a waste of good blame.")]),
          opt('Brannoch.', [S("He'll feed you, arm you and outlive you. His sums always come out; mind what's in them.")]),
          opt('Marta.', [S('Loud. Honest. Sets fire to things on purpose and calls it a trade.')]),
          opt('Old Greaves.', [S('Digs a tidy grave and runs an untidy pit. I permit one because of the other.')]),
        ),
      ]),
      opt('Remind me of the way.', [remind('sabine')]),
      opt('What is on the noticeboard?', [
        S(DIR.bounties),
        lead('bounties', 'board'),
      ], { once: 'sab_bounties' }),
      opt('Supper, or supplies.', [hook('open_shop', { shop: 'inn' })]),
      opt('A bench for the night.', [
        S("The bench by the hearth is free. Name your hour and I'll kick it."),
        hook('rest', { at: 'inn' }),
      ]),
      opt('Deal me in.', [
        S("Vigil? Penny a point. I've buried better players than you, and I mean that kindly."),
        hook('open_cards', { opponent: 'sabine' }),
      ]),
      leave('Good evening, Elder.', [S('Mind the step. Mind everything.')]),
    ),
  ],

  // ------------------------------------------------------------------ ODILE
  talk_odile: [
    when(f('ending'), postGreeting('odile'), [
      when(done('flame'),
        [O("Guild. I'm sharpening a boat-hook. Don't read anything into it.")],
        [O('Guild. Still alive, I see. The marsh will be disappointed.')]),
    ]),
    once('od_oil_tallow', all(is('oil', 'tallow'), not(done('flame'))), [O("You smell of rendered fat. Brannoch's sums, I take it.")]),
    once('od_oil_glim', all(is('oil', 'glimmercap'), not(done('flame'))), [O('I hear you stood between Brannoch and a deer. Do as much for me at a door.')]),
    once('od_glass', all(done('glass'), done('flame')), [O('A burning-glass, and a flame that eats the dead to feed it. We were thorough, at least.')]),
    menu('odile', 'What?',
      opt('The First Flame.', [call('flame_odile_hearth')], { if: all({ lead: 'flame', at: 'asked' }, not({ lead: 'flame', at: 'marsh_edge' })) }),
      opt('The valley.', [
        O("It's a bowl. Fog fills it from the bottom, and we live a little above the bottom."),
        O('The Beacon was the lid. Somebody took the lid off.'),
      ]),
      opt('Keeper Maren.', [
        O("She taught me the lamp room by touch, in the dark. 'So you'll know it when it matters.'"),
        O("Then she locked me out of it. I'd like to ask her why, at some volume."),
      ]),
      opt('The others.', [
        choice(
          opt('Sabine.', [O('She counts us like eggs. I thought it was cold; now I think it is how she prays.')]),
          opt('Brannoch.', [O("He's kind, and he means it, and he'd skin a saint for lamp oil.")]),
          opt('Marta.', [O('The only person here who enjoys her work. I try not to hold it against her.')]),
        ),
      ]),
      opt('Lanterns.', [
        O('One wick, three lenses. The wick is your temper; the lenses are what you do about it.'),
        O('Lenses are taught, found or earned. Nobody ever looted one off a wolf.'),
      ]),
      opt('Remind me of the way.', [remind('odile')]),
      leave('Later, Odile.', [O("Don't die anywhere I'd have to fetch you from.")]),
    ),
  ],

  // ------------------------------------------------------------------ BRANNOCH
  talk_brannoch: [
    when(f('ending'), postGreeting('brannoch'), [
      when(is('oil', 'glimmercap'),
        [B("Wick. My ribs remember you. Sit down; I'm not a man for grudges, I haven't the shelf.")],
        [B('Sit, eat. Nobody thinks straight on a Guild stipend.')]),
    ]),
    once('br_flame_taken', all(is('flame', 'taken'), not(done('oil'))), [B('You carried the First Flame out of a crypt. Then you know what a hard sum looks like.')]),
    once('br_flame_ember', all(is('flame', 'ember'), not(done('oil'))), [B("An ember, and the rest left burning for ghosts. Tender. Tender doesn't light a valley.")]),
    once('br_glass', all(done('glass'), not(done('oil'))), [B('Marta has her glass, I hear. A lens with no oil is a very fine window.')]),
    menu('brannoch', "What'll it be?",
      opt("What is the Beacon's oil made of?", [call('oil_brannoch_ledger')], { if: all({ lead: 'oil', at: 'asked' }, not({ lead: 'oil', at: 'thornwood' })) }),
      opt('The valley.', [
        B('Good ground, bad neighbours. Everything out there is hungry, and most of it is honest about it.'),
        B('Wolves fear fire, boars fear nothing, and neither is half so patient as the fog.'),
      ]),
      opt('Your ledger.', [
        B('Name, date, place, and whether it could have been stopped. I fill in every column.'),
        B("Somebody ought to know what it costs. Sabine counts the living; I've the other book."),
      ]),
      opt('The others.', [
        choice(
          opt('Wren.', [B("Sweet girl. Loves that wood more than the people in it, and she'll tell you so.")]),
          opt('Odile.', [B('Brave as a badger and twice as sour. Maren broke her heart by shutting a door.')]),
          opt('Sabine.', [B("If Sabine's count and my ledger ever agree, the valley's empty.")]),
        ),
      ]),
      opt('Remind me of the way.', [remind('brannoch')]),
      opt('Hunting gear.', [hook('open_shop', { shop: 'hunt' })]),
      leave('Good hunting.', [B('Watch your back, and the tree behind your back.')]),
    ),
  ],

  // ------------------------------------------------------------------ WREN
  talk_wren: [
    emote('pip', 'heart'),
    when(f('ending'), postGreeting('wren'), [
      when(is('oil', 'tallow'),
        [W("Hello, Pip. Hello, person. I'm still speaking to one of you.")],
        [W('Hello, Pip! Oh, and you brought your person again. Well done.')]),
    ]),
    menu('wren', 'Mm?',
      opt('The Thornwood.', [
        W('It has light of its own, if you let your eyes go soft. Moss, caps, the hart.'),
        W("People think a wood is trees. It's mostly who is awake."),
      ]),
      opt('Moths.', [
        W('Moths remember what people set down. Grief, mostly, and where the honey is.'),
        W(DIR.shrines),
        lead('moth_shrines', 'told'),
      ]),
      opt('Critters.', [
        W('Shutter your lantern, hold out what they like, and wait. Waiting is the whole trick.'),
        W("I'll drill any friend you make. Short lessons; they've better things to do than you."),
      ]),
      opt('Brannoch.', [
        W("He isn't cruel. He's a man with a book of sums, and the wood is on the wrong side of it."),
      ]),
      opt('Remind me of the way.', [remind('wren')]),
      opt('Train my familiar.', [hook('open_pets', { mode: 'train' })]),
      opt('Seeds and treats.', [hook('open_shop', { shop: 'grove' })]),
      leave('Goodbye, Wren.', [W('Goodbye, Pip. Mind your person near water.')]),
    ),
  ],

  // ------------------------------------------------------------------ MARTA
  talk_marta: [
    when(f('ending'), postGreeting('marta'), [
      when(done('glass'),
        [M("There's my Wick! Gertrude asks after you. She's a bolt-thrower; she has few friends.")],
        [M("Mind the slag heap, it's still got opinions! What can I burn for you?")]),
    ]),
    once('ma_flame', all(done('flame'), not(done('glass'))), [M("You've been in the chapel; you've the look. Hold a hammer a while, it helps.")]),
    once('ma_oil_tallow', all(is('oil', 'tallow'), not(done('glass'))), [M("Brannoch's got his oil, then. Poor beast. Still, oil wants a lens to look through.")]),
    once('ma_oil_glim', all(is('oil', 'glimmercap'), not(done('glass'))), [M("You put Brannoch on his arse! Slag and cinders, I'd have paid to see it.")]),
    menu('marta', 'Go on, then!',
      opt('The quarry.', [
        M('Cinder stone, sand, and a mine nobody sensible goes down. I go down it constantly.'),
        M('Danger up here is honest, at least. A thing wants to eat you; it says so.'),
      ]),
      opt('Glass.', [
        M("Sand is just glass that hasn't been shouted at. You heat it till it listens."),
        M('A lens is a promise about where light goes. The old Beacon lens kept a strange one.'),
      ]),
      opt('The others.', [
        choice(
          opt('Sabine.', [M('Never once raised her voice at me. I find it terrifying.')]),
          opt('Brannoch.', [M("Lovely man. I'd not want to be a number in that book of his.")]),
          opt('Odile.', [M('All flint, that one. Somebody should strike her on something and see what lights.')]),
        ),
      ]),
      opt('Remind me of the way.', [remind('marta')]),
      opt('Flasks and fire.', [hook('open_shop', { shop: 'kiln' })]),
      leave('Mind your fingers, Marta.', [M("I've nine! Plenty in reserve!")]),
    ),
  ],

  // ------------------------------------------------------------------ FINCH
  talk_finch: [
    when(f('ending'), postGreeting('finch'), [
      when(seen('finch_met'),
        [F('Oh! The Wick. Welcome, welcome; do mind the tapers, they are, ah, alphabetical.')],
        [F('Oh! A Guild Wick, in my shop. Candles? Wicks? Oil? I have, ah, nearly all three.'), mark('finch_met')]),
    ]),
    menu('finch', 'How may I, ah, serve?',
      opt('Show me your stock.', [hook('open_shop', { shop: 'chandlery' })]),
      opt('A hand of Vigil.', [
        F("Vigil? Oh, I couldn't possibly. Well, one hand, penny a point?"),
        lead('vigil_cards', 'table'),
        hook('open_cards', { opponent: 'finch' }),
      ]),
      opt('How is Vigil played?', [
        F('Lamps beat shades, shades beat folk, folk tend lamps. Simple, yes?'),
        F('Everyone says so, just before they lose.'),
        F(DIR.cards),
        lead('vigil_cards', 'table'),
      ]),
      opt('The Guild.', [
        F('The Guild has not answered my letters since the oil ran short. An oversight, I am sure.'),
        F('I am sure. I have written to say how sure I am.'),
      ]),
      opt('The others.', [
        F('Elder Orrell plays a mean hand. Old Greaves cheats, but so slowly one feels rude objecting.'),
      ]),
      leave('Good day, Finch.', [F('Do come again! Bring, ah, wax.')]),
    ),
  ],

  // ------------------------------------------------------------------ HOB
  talk_hob: [
    when(f('ending'), postGreeting('hob'), [H('Mm.')]),
    menu('hob', 'Blade or pole?',
      opt('Work on my gear.', [hook('open_craft', { station: 'smithy' })]),
      opt('What are you knitting?', [
        H('Scarf.'),
        H('For the moth.'),
        emote('pip', 'heart'),
        when(all(is('tam_petted_pip', true), not(seen('pip_scarf'))), [
          H('Done. The boy chose the colour.'),
          hook('pip', { do: 'scarf' }),
          emote('pip', 'note'),
          mark('pip_scarf'),
        ]),
      ]),
      opt('The Beacon.', [
        H('Hinges were mine. Good hinges.'),
        H('Whatever went wrong up there, it was not the hinges.'),
      ]),
      opt('Maren.', [H('Paid on time. Sad eyes.')]),
      leave('Thanks, Hob.', [H('Mm. Keep it oiled.')]),
    ),
  ],

  // ------------------------------------------------------------------ GREAVES & THE PIT
  talk_greaves: [
    when(f('ending'), postGreeting('greaves'), [
      when(seen('greaves_met'),
        [Gr("Still upright! Don't mind me measuring; it is only habit.")],
        [Gr("Everyone comes to me in the end. Some walk. You're walking; that's a good start."), mark('greaves_met')]),
    ]),
    once('gr_fenwick', is('fenwick_saved', false), [Gr('I dug one for Fenwick, on spec. Empty, of course; the marsh keeps its own.')]),
    menu('greaves', 'What can I do you for?',
      opt('The Pit.', [
        Gr('Old plague pit, long since emptied. Folk settle things in it now, and I hold the coats.'),
        Gr(DIR.pit),
        lead('the_pit', 'invited'),
      ]),
      opt('A duel.', [
        Gr('Player rules: they dodge, they parry, they sulk. Nobody dies; I have enough to do.'),
        hook('open_pit', { mode: 'duel' }),
      ]),
      opt('A bout for my familiar.', [
        Gr('Critter bouts! First to flee loses. I have seen a hedgehog end a career.'),
        hook('open_pit', { mode: 'pets' }),
      ]),
      opt('The new graves.', [
        Gr('Fourteen since the dark. I dug them shallow; nobody is staying down just now.'),
      ]),
      opt('The dead.', [
        Gr('They come up with the fog and stand about. I nod; it costs nothing to be civil.'),
        Gr('Forty years I have put them under. Lately I wonder where I thought they went.'),
      ]),
      leave('Not today, Greaves.', [Gr("No rush. I'll keep one warm for you.")]),
    ),
  ],

  // ------------------------------------------------------------------ TAM & PIP
  talk_tam: [
    when(is('tam_petted_pip', true), [
      emote('pip', 'heart'),
      when(f('ending'), postGreeting('tam'), [T("Hello, Pip! Hello, Pip's person.")]),
      choice(
        opt('Let Tam pet Pip again.', [
          emote('pip', 'note'),
          T("It remembers me! It did the wing thing! That's the remembering thing!"),
        ]),
        opt('What have you heard, Tam?', [
          when(is('fenwick_saved', false),
            [T("Mum says the fog took Mister Fenwick. Did it take him somewhere nice?")],
            [T('Hob is knitting something tiny. He will not say who for, but it has wing holes.')]),
        ]),
        opt('Off you go.', [T('Bye, Pip!')]),
      ),
    ], [
      T('Is that a moth? In your lantern? Does it bite?'),
      emote('pip', 'question'),
      T("Can I pet it? I'll swap you. I've got a card, a really good one."),
      major(
        opt('Go on, then. Gently.', [
          emote('pip', 'alert'),
          wait(0.8),
          emote('pip', 'heart'),
          T("It's so soft. It's like petting a sneeze."),
          T("Here. It's the Lamplighter. That's you, sort of, but with a better hat."),
          give('card_lamplighter', 1),
          set('tam_petted_pip', true),
          hook('pip', { do: 'bond', n: 1 }),
          toast('Pip tolerated it. Pip would like that noted, and would like honey.', 'good'),
        ], { hint: 'Pip puts up with it. Tam parts with his best card.' }),
        opt('Pip is shy of strangers.', [
          emote('pip', 'dots'),
          T("Oh. That's all right. I'll ask again when it knows me."),
        ], { hint: 'Pip stays unruffled. Tam keeps his card, and his hopes.' }),
      ),
    ]),
  ],

  // Pip never speaks. Interacting with Pip (or idling) plays this.
  talk_pip: [
    when(is('tam_petted_pip', true), [emote('pip', 'note')], [emote('pip', 'question')]),
    choice(
      opt('Offer a honey treat.', [
        hook('feed_pip'),
        emote('pip', 'heart'),
      ]),
      opt('Where to, Pip?', [
        emote('pip', 'alert'),
        hook('pip', { do: 'point' }),
      ]),
      opt('Back in the lantern.', [emote('pip', 'sleep')]),
    ),
  ],

  // ------------------------------------------------------------------ FENWICK (after the first meeting)
  talk_fenwick: [
    when(is('fenwick_saved', true), [
      when(f('ending'), postGreeting('fenwick'), [Fe("Wick! Mind the third plank. It's the one I've been meaning to fix since spring.")]),
      menu('fenwick', 'Tea? It is mostly marsh.',
        opt('How is the farm?', [
          Fe('Saltwort is up, the goats are not, and the lamp is lit. One out of three is a living.'),
        ]),
        opt('The marsh.', [
          when(is('flame', 'taken'),
            [Fe('Nasty, since the singing stopped. They used to drift; now they come looking.')],
            [Fe('You get used to them. They stand in the reeds of an evening like folk at a fence.')]),
        ]),
        opt('The chapel.', [
          Fe('My wife is in the second pew. I row past on her birthday; I do not go in.'),
        ]),
        leave('Keep it lit, Fenwick.', [Fe('Every night. It is the only crop that never fails.')]),
      ),
    ], [
      nar("Fenwick's stilts stand dark. The door is open, and the lamp on the roof is cold."),
      emote('pip', 'sad'),
      toast('A dark week costs exactly this.'),
    ]),
  ],

  // ------------------------------------------------------------------ MAREN (after the finale, unless she took the tide)
  talk_maren: [
    when(is('maren_fate', 'tide'), [
      nar('Nobody is here. The lamp-room stool has been pushed in neatly under the bench.'),
    ], [
      ...postGreeting('maren'),
      menu('maren', 'Ask, Wick.',
        opt('Edrin.', [
          Mn('My husband. He mended nets and sang off-key. I knew the voice before I knew the words.'),
        ]),
        opt('Odile.', [
          when(done('flame'),
            [Mn('She shouted at me for an hour and then made tea. I think that is forgiveness.')],
            [Mn('I locked her out to spare her. It did not, and I should have known it would not.')]),
        ]),
        opt('The Undertow.', [
          Mn('It is still down there, under the Hollow. What you fought was only what came upstairs.'),
          hook('unlock', { what: 'undertow' }),
        ]),
        leave('Rest, Keeper.', [
          when(is('maren_fate', 'keeper'), [Mn('I shall keep watch instead. It is nearly the same thing.')], [Mn('I am learning how. It is harder than the lamp.')]),
        ]),
      ),
    ]),
  ],

  // ------------------------------------------------------------------ world objects
  noticeboard: [
    when(not({ lead: 'bounties', at: 'board' }), [
      nar('Notices, pinned four deep. Each one has a name, a place and a price in wax.'),
      lead('bounties', 'board'),
    ]),
    hook('open_noticeboard'),
  ],
  moth_shrine: [
    emote('pip', 'alert'),
    nar('A stone bowl under old moss. Honey, long dried, and a dusting of wing-scale.'),
    emote('pip', 'heart'),
    hook('pip', { do: 'shrine' }),
    when(not({ lead: 'moth_shrines', at: 'first' }), [lead('moth_shrines', 'first')]),
    when(gte('shrines_found', 6), [lead('moth_shrines', 'done')]),
  ],
  // Fired by the integrator when the matching deed is done.
  side_pit_won: [lead('the_pit', 'done'), Gr('Walked out! I had the coat folded and everything. Well done.')],
  side_cards_won: [lead('vigil_cards', 'done'), F('Well played. Oh, very well played. I shall, ah, remember every card of it.')],
  side_bounty_done: [lead('bounties', 'done'), toast('Bounty settled. The notice comes down; the pin goes back in the tin.', 'good')],
  side_first_harvest: [lead('fallow_rise', 'done'), emote('pip', 'note')],
};

// keep the unused-import checker honest for helpers used only in some builds
void any; void nth;
