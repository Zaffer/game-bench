// Lead C — The Glass. The kiln siege at the quarry, the flawed cast, the Hollow Maw at the mine mouth,
// the truth in the old shards, the choice of grind. Everything happens on the overworld (no mine interior).
import type { ScriptTable } from '../types';
import { DIR } from '../leads';
import {
  banner, bark, done, emote, give, hook, is, lead, major, nar, opt, say, set, take, toast, wait, when,
} from '../dsl';

const M = (t: string) => say('marta', t);

const lightKiln = major(
  opt('Light the kiln.', [
    M('HA! Stand back, she spits when she wakes.'),
    hook('sfx', { id: 'kindle' }),
    hook('set_time', { to: 'dusk' }),
    banner('The Kiln', 'Keep her burning until dawn', 'area'),
    hook('music', { state: 'combat' }),
    hook('start_siege', { id: 'kiln_siege', near: 'kiln_camp', from: 'mine_mouth', waves: 3, then: 'glass_siege_dawn', fail: 'glass_siege_fail' }),
  ], { hint: 'Three waves up from the mine before dawn. If the kiln goes cold, the night is wasted.' }),
  opt('Not tonight.', [M("Then stack more timber and sharpen something. She'll keep.")],
    { hint: 'The kiln stays cold, and the lens stays sand, for another day.' }),
);

export const GLASS: ScriptTable = {
  // Marta at the kiln, until the siege is won.
  glass_marta_kiln: [
    when({ lead: 'glass', at: 'siege' }, [
      M('Back for another go? The kiln is laid and Gertrude is wound.'),
      lightKiln,
    ], [
      M("There's my Wick! Mind the slag, it's still thinking about being lava."),
      M('I can cast your lens. Sand, cinder stone, a pinch of sunstone, and one full night of fire.'),
      M("That last is the trouble. Things come up the old shaft after dark, and they can't abide a glow."),
      M('Pickers, mostly. Miners the Gloam kept. They want the kiln out more than they want us dead.'),
      M('So: lamps where you want them to slow, barricades where you want them to stop.'),
      M('And this is Gertrude. She throws bolts. Point her at whatever you love least.'),
      give('barricade_kit', 4),
      give('lamp_post_kit', 2),
      hook('unlock', { what: 'build' }),
      toast('Build mode: place lamps and barricades around the kiln before I light it.'),
      when(done('oil'), [M('You have held a line before, I hear. This one is the same, with more swearing.')]),
      lead('glass', 'siege'),
      lightKiln,
    ]),
  ],

  // Siege barks: the siege runner plays these by id.
  glass_siege_wave1: [bark('marta', 'Lamps on the left! They slow down in the light, the darlings!')],
  glass_siege_wave2: [bark('marta', 'Snuffers! Never mind me, mind the KILN!')],
  glass_siege_wave3: [bark('marta', "That is the lot, I can hear the shaft emptying! Gertrude, sing for 'em!")],
  glass_siege_low: [bark('marta', "She's cooling! Feed her, Wick, anything that burns!")],
  glass_siege_fail: [
    M('Cold. Stone cold, and the cast with her. Slag and cinders.'),
    M("No harm but a night. We lay her again at dusk; I've sand for exactly as long as you have nerve."),
  ],

  // Siege won.
  glass_siege_dawn: [
    hook('music', { state: 'explore' }),
    hook('set_time', { to: 'dawn' }),
    M('Dawn! She burned the whole night through! Kiss that bolt-thrower for me.'),
    nar('Marta breaks the mould with a mallet and holds the disc up to the first light.'),
    wait(1),
    emote('pip', 'question'),
    M('Oh, you beautiful, useless thing.'),
    M("See the pale seam through her heart? Spent sunstone. One hard frost and she goes like the last."),
    M('The only live seam left is at the Hollow. Where your pickers were coming from.'),
    M(DIR.glass_mine),
    M(DIR.glass_hollow),
    M('And bring me bits of the old lens if you see any. They rolled a good deal of it down there.'),
    lead('glass', 'mine'),
    hook('open_gate', { id: 'quarry_terraces' }),
    hook('save'),
  ],

  // Trigger: the mine mouth.
  glass_hollow: [
    banner('The Hollow', 'The first grave in the valley', 'area'),
    nar('A wide pit before the mine mouth. Cart rails run to its lip and simply stop.'),
    nar('No stones, no names. Only the shape plague carts leave when they are tipped.'),
    emote('pip', 'sad'),
    toast('The sunstone seam shows in the far wall, warm as a window. The ground between is breathing.'),
    emote('pip', 'alert'),
    banner('The Hollow Maw', 'It was fed, once, and remembers', 'boss'),
    hook('music', { state: 'boss' }),
    hook('spawn_boss', { id: 'hollow_maw', then: 'glass_maw_dead' }),
  ],
  glass_maw_slag: [toast('It spits slag that pools like oil. Oil burns. I have a lantern.')],
  glass_maw_dead: [
    hook('music', { state: 'explore' }),
    nar('The Maw folds back into the pit, and the pit is only a pit again.'),
    give('sunstone', 1),
    give('lens_shards', 1),
    toast('Sunstone, warm as a held hand. And shards of the old lens, ground the wrong way round.', 'good'),
    emote('pip', 'question'),
    lead('glass', 'return'),
    hook('save'),
  ],

  // Marta, with the sunstone and the shards.
  glass_lens_truth: [
    take('sunstone', 1),
    take('lens_shards', 1),
    M('Sunstone! Live as a coal. And the old girl herself, in pieces. Give here.'),
    nar('She fits two shards together, squints through them at the fog, and stops talking.'),
    wait(1.2),
    M("That's not a lamp lens. A lamp lens throws light out. This is ground to pull."),
    M("It's a burning-glass, Wick. The Beacon never kept the Gloam off. It drew it in and burned it."),
    M('Sixty years of fog down that glass. No wonder she cracked; I should have.'),
    when(done('flame'), [M('And you know what the fog is, after that chapel. Do not tell me. I can add.')]),
    M('I can grind her the old way, true to the pattern. She will work. She always did.'),
    M('Or my way. Shallow, wide: gathers without burning. Pretty on paper, and never once tried.'),
    major(
      opt('The old grind.', [
        set('lens', 'burning'),
        M('The old grind. Aye. I shall make her well, and try not to think what for.'),
        give('hammer_kiln', 1),
        toast('Marta lent me the Kiln Hammer, "since we are breaking things properly".', 'good'),
        lead('glass', 'done_burning'),
      ], { hint: 'A true Beacon lens: certain to work. It burns whatever the fog is made of.' }),
      opt("Marta's grind.", [
        set('lens', 'hearth'),
        M('Mine? Slag and cinders. Nobody ever picks mine.'),
        M("She may not hold. I want that said before I'm proud of her."),
        give('lens_ward', 1),
        toast('Learned the lantern art Ward, from the offcuts: a halo that shelters whoever stands in it.', 'good'),
        lead('glass', 'done_hearth'),
      ], { hint: 'Gathers without burning. Untested: Marta is not sure it will hold.' }),
    ),
    set('ally_marta', true),
    M("And I'm bringing Gertrude up that tower when you go. Don't argue; she is already packed."),
    when(is('lens', 'hearth'), [emote('pip', 'heart')]),
    hook('save'),
  ],
};
