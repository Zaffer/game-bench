// WICKBOUND — procedural WebAudio engine: SFX, chiptune music sequencer, stingers.
// No assets, no dependencies. Everything is synthesised from three primitives
// (swept tone, filtered noise burst, FM blip) plus a tiny data-driven sequencer.
//
//   import { Sound } from './audio.js';
//   Sound.init();            // from a user gesture (safe to call repeatedly)
//   Sound.music('village');  // crossfades; may be called before init()
//   Sound.sfx('hit', { vol: 1, pitch: 1, pan: 0 });
//   Sound.stinger('levelup');

const TICK_MS = 25;      // scheduler interval
const LOOK = 0.12;       // normal lookahead (s); grows automatically if timers are throttled
const XFADE = 1.2;       // music crossfade (s)
const MAX_SFX = 24;      // concurrent sfx voices
const SFX_GAP = 0.035;   // min seconds between identical sfx names

const vol = { master: 0.8, music: 0.5, sfx: 0.8 };

let ctx = null, dead = false, paused = false, timer = 0, lastWall = 0;
let master, sfxBus, musBus, musIn, musDuck, stingBus, sfxEcho, noiseBuf;
let wave = {};
let want = null;           // requested music track (remembered before init)
let playing = null;        // track the newest deck is playing
let dirty = false;         // want changed; the next scheduler tick performs the switch
const decks = [];          // playing music decks + stinger decks
const live = [];           // every sounding voice: { end, n: [nodes], d: deck, vib, sfx }
const sfxLive = [];        // sfx voices only (for the concurrency cap)
const lastSfx = {};
const seqCache = {};
let errs = 0, lastErr = null;   // swallowed runtime errors, surfaced via _debug()
const oops = e => { errs++; lastErr = e; };

// ───────────────────────────────────────────────────────────── helpers ──

const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const fit = (pc, lo) => lo + (((pc - lo) % 12) + 12) % 12;   // pitch class -> note in [lo, lo+12)
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function noteToMidi(s) {
  const m = /^([a-g])([#b]?)(\d)$/.exec(s);
  return m ? PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1) : null;
}

const QUAL = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10],
  sus2: [0, 2, 7], sus4: [0, 5, 7], dim: [0, 3, 6], aug: [0, 4, 8], add9: [0, 2, 4, 7],
  6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 5: [0, 7], m7b5: [0, 3, 6, 10],
};
const chordCache = {};
function chord(name) {
  if (chordCache[name]) return chordCache[name];
  const m = /^([A-G])([#b]?)(m7b5|maj7|m7|m6|sus2|sus4|add9|dim|aug|m|7|6|5|)(?:\/([A-G])([#b]?))?$/.exec(name);
  if (!m) throw new Error('audio: bad chord ' + name);
  const acc = a => (a === '#' ? 1 : a === 'b' ? -1 : 0);
  const root = (PC[m[1].toLowerCase()] + acc(m[2]) + 12) % 12;
  const iv = QUAL[m[3]];
  const bass = m[4] ? (PC[m[4].toLowerCase()] + acc(m[5]) + 12) % 12 : root;
  return (chordCache[name] = { key: name, root, iv, bass, pcs: iv.map(i => (root + i) % 12) });
}
const voicing = (c, lo) => c.pcs.map(pc => fit(pc, lo)).sort((a, b) => a - b);

// ───────────────────────────────────────────────────────── instruments ──
// w: waveform, a/d/s/r: envelope (s = 0 → plucked, rings for d regardless of
// note length), lp: channel lowpass, det: detuned pair (cents), vib: vibrato cents.

const PRESET = {
  pulse:   { w: 'p25', a: .012, d: .25, s: .6, r: .14, vib: 5 },
  square:  { w: 'sq', a: .010, d: .30, s: .6, r: .12, vib: 5 },
  thin:    { w: 'p12', a: .010, d: .20, s: .55, r: .12, vib: 6 },
  reed:    { w: 'p12', a: .045, d: .30, s: .75, r: .22, vib: 9, lp: 2600 },
  flute:   { w: 'triangle', a: .035, d: .30, s: .85, r: .18, vib: 7 },
  brass:   { w: 'saw', a: .04, d: .25, s: .75, r: .16, lp: 1500, vib: 4 },
  bell:    { w: 'sine', a: .004, d: 1.5, s: 0 },
  glass:   { w: 'triangle', a: .004, d: .8, s: 0 },
  harp:    { w: 'triangle', a: .004, d: .55, s: 0 },
  pluck:   { w: 'p25', a: .004, d: .26, s: 0 },
  pick:    { w: 'p12', a: .003, d: .15, s: 0 },
  bass:    { w: 'tb', a: .008, d: .25, s: .8, r: .08, gate: .88 },
  sbass:   { w: 'sq', a: .008, d: .2, s: .7, r: .07, gate: .8, lp: 520 },
  sawbass: { w: 'saw', a: .012, d: .25, s: .75, r: .1, gate: .9, lp: 380 },
  pad:     { w: 'saw', a: .55, d: .6, s: .85, r: .9, gate: 1, lp: 950, det: 7 },
  warm:    { w: 'triangle', a: .4, d: .6, s: .9, r: .8, gate: 1, det: 5 },
};
const SEND = { lead: .34, lead2: .3, arp: .24 };     // default delay sends per channel
const PAN = { arp: -.25, lead2: .25 };

// ─────────────────────────────────────────────────────────────── music ──
// Track format
//   bpm, beats (per bar, default 4), swing (0..0.3, swung 8ths), echo [beats, feedback, mix],
//   lo {arp,bass,pad}: bottom of each channel's voicing window (midi),
//   inst: channel -> [preset, volume, overrides]   (drums: volume number)
//   form: section names in play order; loopFrom: index in form the loop restarts at
//   S: sections. Each row is bars separated by '|'; a bar is split evenly among its tokens.
//     ch    chords, 1+ per bar ("Em A")
//     lead  note names (c4 = middle C), '-' holds, '.' rests, trailing '!' accents
//     arp   chord-tone indices (0 = lowest tone of the voicing, wraps up octaves), 'x' = chord stab
//     bass  chord degrees 1 3 4 5 6 7 8, or literal note names
//     dr    one char per step: k kick, s snare, h hat, o open hat, t tom, r rim, c crash,
//           x shaker, K/S/R = k/s/r + hat
//     harm  truthy → lead2 doubles the lead on the nearest chord tone a 3rd–6th below
//     base  inherit from another section
//   Short rows cycle, so a one-bar arp/bass/drum pattern covers a whole section.

const TITLE_A4 = 'f#4 a4 d5 - - - c#5 d5 | e5 - d5 - b4 - - - | g4 b4 d5 - - - e5 d5 | c#5 - b4 - a4 - - -';
const TITLE_A = TITLE_A4 + ' | f#4 a4 d5 - - - e5 f#5 | g5 - f#5 - d5 - - b4 | e5 - d5 b4 c#5 - e5 - | d5 - - - - - . .';
const TITLE_A2 = TITLE_A4 + ' | f#5 - e5 d5 b4 - d5 - | e5 - d5 b4 g4 - b4 - | d5 - - e5 c#5 - a4 - | d5 - - - - - - -';
const TITLE_CH = 'D | Bm | G | A | D/F# | G | Em A | D';
const TITLE_CH2 = 'D | Bm | G | A | Bm | G | Asus4 A | D';

const MEADOW_A4 = 'c5 - g4 c5 e5 - d5 c5 | d5 - - b4 g4 - - - | c5 - a4 c5 e5 - d5 c5 | b4 - - g4 e4 - - -';
const MEADOW_A = MEADOW_A4 + ' | a4 - c5 f5 - e5 c5 - | g4 - c5 e5 - d5 c5 - | f5 - e5 d5 a4 - d5 - | d5 - - - b4 - g4 -';
const MEADOW_A2 = MEADOW_A4 + ' | a4 - c5 f5 - g5 a5 - | g5 - - e5 c5 - e5 - | f5 - e5 d5 b4 - d5 - | c5 - - - - - . .';

const TRACKS = {
  // Main theme. D major. The "lantern motif" (3-5-8 rising, held, then a falling step) opens it.
  title: {
    bpm: 76, gain: 1.1, echo: [.75, .32, .24], lo: { arp: 57, bass: 40, pad: 54 },
    inst: { lead: ['pulse', .1], lead2: ['flute', .075], arp: ['harp', .09], bass: ['bass', .16], pad: ['pad', .03], drums: .3 },
    form: 'A A2 B A3',
    S: {
      A: { ch: TITLE_CH, lead: TITLE_A, arp: '0 1 2 1 3 1 2 1', bass: '1 - - - - - 5 -' },
      A2: { ch: TITLE_CH2, lead: TITLE_A2, arp: '0 2 1 2 3 2 1 2', bass: '1 - - 1 5 - 1 -', dr: 'K.h.R.h.' },
      B: {
        ch: 'Bm | G | D | A | Bm | G | Em | A',
        lead: 'b4 - d5 f#5 - e5 d5 - | b4 - - - g4 - b4 - | a4 - d5 f#5 - e5 d5 - | c#5 - - - a4 - e5 - | d5 - f#5 b5 - a5 f#5 - | g5 - - f#5 d5 - b4 - | g4 - b4 e5 - d5 b4 - | c#5 - - b4 a4 - - -',
        arp: '0 1 2 3 2 1 2 1', bass: '1 - - 5 8 - 5 -', dr: 'K.h.R.hh',
      },
      A3: { base: 'A2', harm: 1, dr: 'K.hhR.h. | K.h.R.hk' },
    },
  },

  // Cosy waltz. G major, 3/4.
  village: {
    bpm: 104, beats: 3, echo: [1, .22, .16], lo: { arp: 55, bass: 40, pad: 55 },
    inst: { lead: ['flute', .14], lead2: ['pulse', .04], arp: ['pluck', .07], bass: ['bass', .16], pad: ['warm', .035], drums: .22 },
    form: 'A A2 B B2 A2',
    S: {
      A: {
        ch: 'G | D/F# | Em | C | G/B | C | D | G',
        lead: 'd5 - b4 - g4 - | a4 - - - d5 - | e5 - d5 - b4 - | c5 - - - e5 d5 | d5 - b4 - g4 - | e4 - g4 - c5 - | b4 - a4 - f#4 - | g4 - - - - .',
        arp: '. x x', bass: '1 - -',
      },
      A2: {
        ch: 'G | D/F# | Em | C | G/B | Am | D7 | G',
        lead: 'd5 - b4 d5 g5 - | f#5 - - e5 d5 - | e5 - g5 - e5 - | c5 - - d5 e5 - | d5 - g5 - b4 - | c5 - e5 - a4 - | b4 - a4 - c5 - | b4 - g4 - - -',
        arp: '0 1 2 3 2 1', bass: '1 - - - 5 -', dr: 'k.h.h.',
      },
      B: {
        ch: 'Em | Bm | C | G | Em | Bm7 | C | D',
        lead: 'g4 - b4 - e5 - | d5 - - - b4 - | c5 - e5 - g5 - | d5 - - - b4 - | e5 - g5 - b5 - | a5 - f#5 - d5 - | e5 - - d5 c5 - | d5 - - - . .',
        arp: '0 2 1 2 1 2', bass: '1 - - - 5 -', dr: 'k.h.h.',
      },
      B2: {
        ch: 'C | D | Bm | Em | C | Am | D | D7',
        lead: 'e5 - g5 - e5 - | f#5 - a5 - f#5 - | d5 - f#5 - d5 - | e5 - - - b4 - | c5 - e5 - g5 - | a5 - g5 - e5 - | f#5 - e5 - d5 - | c5 - a4 - f#4 -',
        arp: '0 1 2 3 2 1', bass: '1 - - - 5 -', dr: 'k.h.h. | k.h.hh', harm: 1,
      },
    },
  },

  // Bright overworld. C major.
  meadow: {
    bpm: 120, echo: [.75, .28, .2], lo: { arp: 60, bass: 40, pad: 55 },
    inst: { lead: ['square', .085], lead2: ['pulse', .05], arp: ['pluck', .07], bass: ['sbass', .155], pad: ['warm', .028], drums: .38 },
    form: 'A A2 B B2',
    S: {
      A: {
        ch: 'C | G/B | Am | Em | F | C/E | Dm | G', lead: MEADOW_A,
        arp: '0 2 1 2 0 2 1 2', bass: '1 - . 1 . 1 5 -', dr: 'K.h.S.h.K.K.S.h.',
      },
      A2: { base: 'A', ch: 'C | G/B | Am | Em | F | C/E | Dm G | C', lead: MEADOW_A2, harm: 1, dr: 'K.h.S.h.K.K.S.h. | K.h.S.h.K.K.S.hh' },
      B: {
        ch: 'F | G | Em | Am | F | G | C | C',
        lead: 'a5 - - g5 f5 - c5 - | b4 - d5 g5 - - d5 - | g5 - - e5 b4 - e5 - | c5 - e5 a5 - - e5 - | a5 - - g5 f5 - a5 - | g5 - - f5 d5 - b4 - | c5 - e5 - g5 - e5 - | c5 - - - . . g4 -',
        arp: '0 1 2 3 2 1 2 1', bass: '1 - 1 - 5 - 1 -', dr: 'K.h.S.h.K.hkS.h.',
      },
      B2: {
        base: 'B', ch: 'F | G | E | Am | Dm | F | G | G',
        lead: 'a4 - c5 - f5 - a5 - | g5 - - d5 b4 - d5 - | g#5 - - e5 b4 - e5 - | a5 - - - e5 - c5 - | d5 - f5 - a5 - f5 - | c5 - f5 - a5 - c6 - | b5 - - a5 g5 - d5 - | d5 - - - g4 - b4 -',
      },
    },
  },

  // Mysterious and sparse. D dorian. A glassy "birdcall" answers the flute in the gaps.
  forest: {
    bpm: 72, echo: [1.5, .4, .3], lo: { arp: 57, bass: 41, pad: 53 },
    inst: { lead: ['flute', .14, { send: .45 }], lead2: ['glass', .06, { send: .5 }], arp: ['harp', .09], bass: ['bass', .15], pad: ['pad', .03], drums: .2 },
    form: 'A A2 B A2',
    S: {
      A: {
        ch: 'Dm | G | Dm | C | Dm | G | Am | Dm',
        lead: 'd5 - - a4 - - . . | b4 - - d5 - - . . | f5 - e5 d5 - - a4 - | e5 - - - g4 - . . | d5 - - a4 - - . . | b4 - - d5 - g5 - - | e5 - - c5 - a4 - - | d5 - - - . . . .',
        lead2: '. . . . . . a5 d6 | . . . . . . g5 b5 | . | . . . . . . g5 c6 | . . . . . . f5 a5 | . | . | . . . . f5 a5 d6 -',
        arp: '0 . 2 . 1 . 2 .', bass: '1 - - - - - - -', dr: '....r... | ........',
      },
      A2: {
        base: 'A', lead2: '',
        lead: 'd5 - e5 f5 - - a5 - | g5 - - d5 - - b4 - | a4 - d5 f5 - e5 d5 - | e5 - - - c5 - g4 - | d5 - e5 f5 - - a5 - | b5 - - g5 - - d5 - | c5 - e5 - a5 - g5 e5 | d5 - - - - - . .',
        arp: '0 2 1 2 3 2 1 2', bass: '1 - - - 5 - - -', dr: 'x.x.r.x.',
      },
      B: {
        ch: 'F | C | Em | Am | F | G | Dm | Dm',
        lead: 'a4 - c5 - f5 - - - | e5 - - - g4 - c5 - | b4 - - - e5 - g5 - | e5 - - - - - . . | a4 - c5 - f5 - a5 - | g5 - - - d5 - b4 - | a4 - - - d5 - f5 - | d5 - - - . . . .',
        arp: '0 1 2 3 2 1 2 1', bass: '1 - - - - - 5 -', dr: 'x...r...',
      },
    },
  },

  // Murky and slow. E phrygian — the flat second (F) and the B–F tritone do the unsettling.
  marsh: {
    bpm: 63, echo: [1, .42, .3], lo: { arp: 52, bass: 40, pad: 52 },
    inst: { lead: ['reed', .13, { send: .45 }], lead2: ['flute', .06], arp: ['pluck', .075], bass: ['sawbass', .2], pad: ['pad', .032], drums: .3 },
    form: 'A A2 B A2',
    S: {
      A: {
        ch: 'Em | Em | F | F | Em | Dm | F | Em',
        lead: 'e4 - - - b4 - - - | g4 - f4 e4 - - . . | f4 - - - c5 - - - | a4 - g4 f4 - - . . | e4 - - - b4 - - d5 | f5 - - - d5 - a4 - | c5 - - - a4 - f4 - | e4 - - - - - . .',
        arp: '0 . . 1 . . 2 .', bass: '1 - - . 1 - . .', dr: 't....... | ....x.x.',
      },
      A2: { base: 'A', arp: '0 . 2 1 . 2 . 1', harm: 1, dr: 't.....x. | ..x.t.x.' },
      B: {
        ch: 'Am | Am | F | F | Dm | Dm | Esus4 | Em',
        lead: 'a4 - - - e5 - - - | c5 - b4 a4 - - . . | f5 - - e5 - c5 - - | a4 - - - - - . . | d5 - - - f5 - - e5 | d5 - a4 - f4 - - - | a4 - - - b4 - - - | g4 - - f4 e4 - - -',
        arp: '0 . 2 . 1 . 2 1', bass: '1 - - - - - 5 -', dr: 't.....x. | ....x.x.',
      },
    },
  },

  // Cold and glassy. E minor with open sus/maj7 colours, bell lead, lots of air.
  peaks: {
    bpm: 66, gain: 1.1, echo: [1.5, .45, .34], lo: { arp: 64, bass: 40, pad: 55 },
    inst: { lead: ['bell', .15, { send: .5 }], arp: ['glass', .07, { send: .4 }], bass: ['bass', .14], pad: ['pad', .036, { lp: 1300 }], drums: .3 },
    form: 'A A2 B A2',
    S: {
      A: {
        ch: 'Em | Cmaj7 | G | Dsus4 | Em | Cmaj7 | Am7 | Bm',
        lead: 'b5 - - - g5 - e5 - | b5 - - - e5 - - - | d6 - - - b5 - g5 - | a5 - - - g5 - - - | e5 - g5 - b5 - e6 - | d6 - - b5 - - g5 - | c6 - - - a5 - e5 - | f#5 - - - - - . .',
        arp: '0 . 2 . 3 . 2 .', bass: '1 - - - - - - -',
      },
      A2: { base: 'A', arp: '0 2 4 . 3 . 2 4', dr: '....x...' },
      B: {
        ch: 'C | D | Bm | Em | C | D | Em | Em',
        lead: 'e5 - g5 - c6 - - - | f#5 - a5 - d6 - - - | d6 - - b5 - - f#5 - | g5 - - - e5 - - - | e5 - g5 - c6 - e6 - | d6 - - a5 - - f#5 - | g5 - - - b5 - - - | e5 - - - - - . .',
        arp: '0 1 2 3 4 3 2 1', bass: '1 - - - 5 - - -', dr: 'x...x...',
      },
    },
  },

  // Tense and driving. C minor, low brass over a relentless eighth-note pulse.
  ash: {
    bpm: 100, gain: .9, echo: [.75, .3, .18], lo: { arp: 60, bass: 36, pad: 51 },
    inst: { lead: ['brass', .15], lead2: ['brass', .07], arp: ['pick', .075], bass: ['sawbass', .21], pad: ['pad', .028], drums: .4 },
    form: 'A A2 B A2',
    S: {
      A: {
        ch: 'Cm | Cm | Ab | Bb | Cm | Cm | Ab | G',
        lead: 'c4 - - - eb4 - - d4 | c4 - - - g3 - - - | c4 - - - eb4 - - f4 | d4 - - - bb3 - - - | g4 - - - eb4 - - d4 | c4 - - eb4 g4 - - - | ab4 - - g4 eb4 - - c4 | d4 - - - b3 - - -',
        arp: '0 . . 0 . . 2 . 0 . . 0 . . 1 .', bass: '1 1 1 1 1 1 8 1', dr: 'k..t..t.k..t.tt.',
      },
      A2: { base: 'A', harm: 1, arp: '0 2 1 2 0 2 1 2 0 2 1 2 3 2 1 2', dr: 'k..t..t.s..t.tt. | k..t..t.s..tsttt' },
      B: {
        ch: 'Fm | Fm | Cm | Cm | Ab | Ab | G | G',
        lead: 'f4 - - ab4 c5 - - - | c5 - bb4 ab4 f4 - - - | eb4 - - g4 c5 - - - | d5 - c5 - g4 - - - | ab4 - - c5 eb5 - - - | eb5 - - c5 ab4 - - - | g4 - - b4 d5 - - - | d5 - - c5 b4 - - g4',
        arp: '0 . 2 . 1 . 2 . 0 . 2 . 1 . 2 .', bass: '1 1 1 1 1 1 1 5', dr: 'k..t..t.s..t.tt.',
      },
    },
  },

  // Nocturne: the meadow tune at half speed over soft seventh chords, plus its own lullaby strain.
  night: {
    bpm: 60, echo: [1.5, .4, .3], lo: { arp: 60, bass: 40, pad: 55 },
    inst: { lead: ['flute', .12, { send: .45 }], arp: ['harp', .08], bass: ['bass', .14], pad: ['pad', .036] },
    form: 'A A2 B A2',
    S: {
      A: { ch: 'Cmaj7 | G/B | Am7 | Em7 | Fmaj7 | C/E | Dm7 | G', lead: MEADOW_A, arp: '0 . 2 . 1 . 3 .', bass: '1 - - - - - - -' },
      A2: { ch: 'Cmaj7 | G/B | Am7 | Em7 | Fmaj7 | C/E | Dm7 G | C', lead: MEADOW_A2, arp: '0 1 2 3 4 3 2 1', bass: '1 - - - 5 - - -' },
      B: {
        ch: 'Fmaj7 | Em7 | Dm7 | Cmaj7 | Fmaj7 | Em7 | Dm7 | G',
        lead: 'e5 - - - c5 - a4 - | d5 - - - b4 - g4 - | c5 - - - a4 - f4 - | b4 - - - g4 - e4 - | a4 - c5 - e5 - - - | g4 - b4 - d5 - - - | f4 - a4 - c5 - d5 - | d5 - - - b4 - - -',
        arp: '0 . 1 . 2 . 3 .', bass: '1 - - - - - 5 -',
      },
    },
  },

  // Dark and minimal. D minor, pulse bass, drips of glass far above.
  dungeon: {
    bpm: 88, echo: [1.5, .45, .3], lo: { arp: 69, bass: 38, pad: 50 },
    inst: { lead: ['square', .082, { send: .45 }], arp: ['glass', .065, { send: .5 }], bass: ['sbass', .18], pad: ['pad', .03], drums: .34 },
    form: 'A A2 B A2',
    S: {
      A: {
        ch: 'Dm | Dm | Bb | A | Dm | Dm | Gm | A',
        lead: 'd4 - - - . . a4 - | f4 - - e4 d4 - . . | d4 - - - . . bb4 - | a4 - - g4 e4 - . . | d4 - - - . . a4 - | d5 - - c5 a4 - . . | bb4 - - a4 g4 - . . | e4 - - - - - . .',
        arp: '. . . . 2 . . . | . . 4 . . . 3 .', bass: '1 . 1 . 1 . 1 1', dr: 'k.......r....... | k.....k.r...x.x.',
      },
      A2: { base: 'A', arp: '0 . 2 . 4 . 2 .', dr: 'k...h...r...h... | k...h.k.r...h.h.' },
      B: {
        ch: 'Gm | Gm | Dm | Dm | Bb | Bb | A | A',
        lead: 'g4 - bb4 - d5 - - - | c5 - bb4 - g4 - - - | f4 - a4 - d5 - - - | e5 - d5 - a4 - - - | d5 - - f5 - - d5 - | bb4 - - - . . . . | c#5 - - e5 - - a4 - | a4 - - - . . . .',
        arp: '. . 2 . . . 4 . | . 3 . . 2 . . .', bass: '1 . 1 1 . 1 8 .', dr: 'k...h...r...h...',
      },
    },
  },

  // Fast and urgent. E minor.
  boss: {
    bpm: 152, echo: [.75, .25, .15], lo: { arp: 64, bass: 40, pad: 52 },
    inst: { lead: ['square', .092], lead2: ['pulse', .055], arp: ['pick', .075], bass: ['sbass', .185], pad: ['pad', .022], drums: .42 },
    form: 'A A2 B C A2 B',
    S: {
      A: {
        ch: 'Em | Em | C | D | Em | Em | C | B',
        lead: 'e5 - b4 e5 g5 - f#5 e5 | f#5 - e5 - b4 - - - | e5 - c5 e5 g5 - f#5 e5 | f#5 - - d5 a4 - d5 - | e5 - b4 e5 g5 - a5 b5 | b5 - - g5 e5 - g5 - | c6 - b5 - g5 - e5 - | d#5 - - f#5 b4 - - -',
        arp: '0 2 1 2 3 2 1 2 0 2 1 2 3 2 1 2', bass: '1 1 8 1 1 8 1 1', dr: 'K.h.S.h.K.K.S.h. | K.h.S.h.K.K.S.SS',
      },
      A2: { base: 'A', harm: 1 },
      B: {
        ch: 'Am | Am | Em | Em | C | D | B | B',
        lead: 'a5 - - e5 c5 - e5 - | a5 - g5 a5 - e5 c5 - | g5 - - e5 b4 - e5 - | g5 - f#5 g5 - e5 b4 - | e5 - g5 c6 - - b5 a5 | a5 - f#5 - d5 - f#5 - | b5 - - a5 f#5 - d#5 - | f#5 - d#5 - b4 - - -',
        arp: '0 1 2 3 2 1 2 1 0 1 2 3 2 1 2 1', bass: '1 . 1 1 . 1 1 5', dr: 'K.hkS.h.K.hkS.h. | K.hkS.h.K.hkS.SS',
      },
      C: {
        ch: 'Em | D | C | B | Em | D | C | B',
        lead: 'e4 - - - g4 - b4 - | a4 - - - f#4 - d4 - | g4 - - - e4 - c4 - | f#4 - - - d#4 - b3 - | e5 - - - g5 - b5 - | a5 - - - f#5 - d5 - | g5 - - - e5 - c5 - | f#5 - - - b5 - - -',
        arp: '0 . 2 . 1 . 2 . 3 . 2 . 1 . 2 .', bass: '1 . . 1 . . 1 .', dr: 'k..t..t.k..t..t. | k..t..t.k..t.ttt',
      },
    },
  },

  // Epic. D minor. The title melody, bar for bar, bent into minor over an Andalusian descent.
  finalboss: {
    bpm: 138, echo: [.75, .28, .17], lo: { arp: 62, bass: 38, pad: 53 },
    inst: { lead: ['square', .092], lead2: ['brass', .07], arp: ['pick', .075], bass: ['sbass', .185], pad: ['pad', .026], drums: .42 },
    form: 'I A A2 B C A2 B', loopFrom: 1,
    S: {
      I: {
        ch: 'Dm | Dm | Dm | A',
        lead: 'd4 - - - - - - - | f4 - - - a4 - - - | d5 - - - - - - - | c#5 - - - e5 - - -',
        bass: '1 - - - - - - -', dr: 'k.......t....... | k...t...t.t.t.tt',
      },
      A: {
        ch: 'Dm | C | Bb | Asus4 A | Dm | Bb | Gm A | Dm',
        lead: 'f4 a4 d5 - - - c5 d5 | e5 - d5 - c5 - - - | bb4 d5 f5 - - - g5 f5 | e5 - d5 - c#5 - - - | f4 a4 d5 - - - e5 f5 | bb5 - a5 - f5 - - d5 | g5 - f5 d5 e5 - c#5 - | d5 - - - - - . .',
        arp: '0 2 1 2 3 2 1 2 0 2 1 2 3 2 1 2', bass: '1 1 8 1 1 8 1 5', dr: 'K.h.S.h.K.K.S.h. | K.h.S.h.K.K.S.SS',
      },
      A2: { base: 'A', harm: 1, dr: 'K.hkS.h.K.K.S.h. | K.hkS.h.K.KkS.SS' },
      B: {
        ch: 'Bb | C | Dm | Dm | Bb | C | A | A',
        lead: 'd5 - f5 - bb5 - a5 f5 | g5 - - e5 c5 - e5 - | f5 - a5 - d6 - c6 a5 | a5 - - f5 d5 - - - | d5 - f5 - bb5 - a5 f5 | g5 - - e5 g5 - c6 - | c#6 - - a5 e5 - a5 - | e5 - c#5 - a4 - - -',
        arp: '0 1 2 3 2 1 2 1 0 1 2 3 2 1 2 1', bass: '1 . 1 1 . 1 1 5', dr: 'K.hkS.h.K.hkS.h.', harm: 1,
      },
      C: {
        ch: 'Dm | Dm | Bb | Bb | Gm | Gm | A | A',
        lead: 'f4 - a4 - d5 - - - | - - - - c5 - d5 - | f5 - - - d5 - - - | bb4 - - - - - . . | g4 - bb4 - d5 - - - | - - - - g5 - f5 - | e5 - - - c#5 - - - | a4 - - - c#5 - e5 -',
        arp: '0 . 2 . 1 . 2 . 3 . 2 . 1 . 2 .', bass: '1 - - - - - - -', dr: 'k.......k....... | k...t...k.t.t.t.',
      },
    },
  },

  // Roguelike endgame. A minor. Long floating lead over hypnotic sixteenth arps.
  rift: {
    bpm: 126, echo: [.75, .42, .3], lo: { arp: 57, bass: 40, pad: 52 },
    inst: { lead: ['pulse', .088, { send: .5 }], arp: ['pluck', .075, { send: .35 }], bass: ['sbass', .18], pad: ['pad', .028], drums: .4 },
    form: 'A A2 B A2',
    S: {
      A: {
        ch: 'Am | Am | F | F | C | C | G | G',
        lead: 'e5 - - - - - c5 - | a4 - - - - - . . | f5 - - - - - c5 - | a4 - - - - - . . | g5 - - - - - e5 - | c5 - - - - - e5 - | d5 - - - - - b4 - | g4 - - - b4 - d5 -',
        arp: '0 2 4 2 3 2 4 2 0 2 4 2 3 2 5 2', bass: '1 . . 1 . . 1 . . . 1 . 1 . 8 .', dr: 'k.h.k.h.k.h.k.h.',
      },
      A2: {
        base: 'A',
        lead: 'a4 - c5 e5 - - a5 - | g5 - e5 - c5 - e5 - | a4 - c5 f5 - - a5 - | g5 - f5 - c5 - f5 - | g4 - c5 e5 - - g5 - | e5 - c5 - g4 - c5 - | b4 - d5 g5 - - b5 - | a5 - g5 - d5 - b4 -',
        dr: 'k.h.S.h.k.h.S.h. | k.h.S.h.k.h.S.hh',
      },
      B: {
        ch: 'Dm | Dm | Am | Am | F | F | E | E',
        lead: 'f5 - - - d5 - a4 - | d5 - - - - - . . | e5 - - - c5 - a4 - | c5 - - - - - . . | f5 - - - a5 - f5 - | c5 - - - - - f5 - | e5 - - - g#5 - b5 - | b5 - - g#5 e5 - - -',
        arp: '0 1 2 3 4 3 2 1 0 1 2 3 4 3 2 1', bass: '1 . . 1 . . 1 . . . 1 . 5 . 8 .', dr: 'k.h.S.h.k.h.S.h.',
      },
    },
  },

  // Tavern card table. F major, swung, oom-pah.
  cards: {
    bpm: 112, gain: 1.2, swing: .2, echo: [.5, .2, .12], lo: { arp: 57, bass: 41, pad: 55 },
    inst: { lead: ['pulse', .095], lead2: ['flute', .06], arp: ['pluck', .07], bass: ['bass', .18], drums: .3 },
    form: 'A A2 B A2',
    S: {
      A: {
        ch: 'F | F | Bb | F | F | Dm | G7 | C7',
        lead: 'c5 - a4 c5 f5 - c5 - | a4 c5 f5 a5 g5 - f5 - | d5 - bb4 d5 f5 - d5 - | c5 - a4 - f4 - - - | c5 - a4 c5 f5 - c5 - | d5 f5 a5 f5 d5 - a4 - | b4 - d5 - g5 - f5 - | e5 - - c5 bb4 - g4 -',
        arp: '. . x . . . x .', bass: '1 - . . 5 - . .', dr: 'k.S.k.Sh',
      },
      A2: {
        base: 'A', ch: 'F | F | Bb | F | Bb | F C7 | F | F',
        lead: 'c5 - a4 c5 f5 - c5 - | a4 c5 f5 a5 g5 - f5 - | d5 - bb4 d5 f5 - d5 - | c5 - a4 - f4 - - - | d5 - f5 - bb5 - a5 g5 | f5 - c5 a4 bb4 - g4 e4 | f4 - a4 c5 f5 - - - | f5 - . . . . c5 -',
        harm: 1,
      },
      B: {
        ch: 'Bb | F | C7 | F | Bb | F | G7 | C7',
        lead: 'bb4 - d5 - f5 - d5 - | a4 - c5 - f5 - c5 - | g4 - bb4 - e5 - c5 - | f5 - - - a4 - c5 - | d5 - f5 - bb5 - f5 - | c5 - f5 - a5 - f5 - | g5 - f5 - d5 - b4 - | c5 - e5 - g5 - bb5 -',
        arp: '. x . x . x . x', bass: '1 - 3 - 5 - 3 -', dr: 'k.S.k.Sh | k.S.khSh',
      },
    },
  },

  // Pet battles. A major, bouncy octave bass and offbeat stabs.
  arena: {
    bpm: 138, echo: [.5, .22, .14], lo: { arp: 57, bass: 40, pad: 55 },
    inst: { lead: ['square', .09, { gate: .8 }], lead2: ['pulse', .055], arp: ['pluck', .065], bass: ['sbass', .175], drums: .4 },
    form: 'A A2 B A2',
    S: {
      A: {
        ch: 'A | D | A | E | A | D | E | A',
        lead: 'e5 . c#5 . a4 . c#5 e5 | f#5 . d5 . a4 . d5 f#5 | e5 . c#5 e5 a5 - e5 - | g#5 . e5 . b4 - - - | e5 . c#5 . a4 . c#5 e5 | f#5 . a5 . f#5 . d5 - | e5 - g#5 - b5 - g#5 - | a5 - - - . . e5 -',
        arp: '. x . x . x . x', bass: '1 . 8 1 . 1 8 .', dr: 'K...S...K.K.S... | K...S...K.K.S.h.',
      },
      A2: { base: 'A', harm: 1, dr: 'K.h.S.h.K.K.S.h. | K.h.S.h.K.K.S.SS' },
      B: {
        ch: 'F#m | D | A | E | F#m | D | Bm | E',
        lead: 'a5 - - f#5 c#5 - f#5 - | a5 - - f#5 d5 - f#5 - | e5 - - c#5 a4 - c#5 - | b4 - e5 - g#5 - - - | a5 - - f#5 c#5 - f#5 - | d5 - f#5 - a5 - d6 - | d6 - b5 - f#5 - b5 - | b5 - g#5 - e5 - g#5 -',
        arp: '0 2 1 2 0 2 1 2', bass: '1 . 1 5 . 1 8 .', dr: 'K.h.S.h.K.hkS.h.',
      },
    },
  },

  // Ending / credits. A fanfare once, then the title theme come home, warm and unhurried.
  victory: {
    bpm: 100, echo: [.75, .3, .22], lo: { arp: 57, bass: 40, pad: 54 },
    inst: { lead: ['square', .088], lead2: ['pulse', .05], arp: ['harp', .09], bass: ['bass', .16], pad: ['pad', .03], drums: .32 },
    form: 'F A A2 C A2', loopFrom: 1,
    S: {
      F: {
        ch: 'D | G | A | D',
        lead: 'd5 . d5 d5 f#5 - a5 - | b5 - - a5 g5 - b5 - | c#6 - - b5 a5 - e5 - | f#5 - a5 - d6 - - -',
        arp: '0 1 2 3 4 3 2 1', bass: '1 - 1 1 5 - 1 -', dr: 'k.kkS.k. | k.kkS.k. | k.kkS.SS | c.......', harm: 1,
      },
      A: { ch: TITLE_CH, lead: TITLE_A, arp: '0 1 2 1 3 1 2 1', bass: '1 - - - 5 - - -', dr: 'k.h.R.h.' },
      A2: { ch: TITLE_CH2, lead: TITLE_A2, arp: '0 2 1 2 3 2 1 2', bass: '1 - - 1 5 - 1 -', dr: 'K.h.R.hh', harm: 1 },
      C: {
        ch: 'G | A | F#m | Bm | G | A | D | D',
        lead: 'b4 - d5 - g5 - - f#5 | e5 - - c#5 a4 - - - | a4 - c#5 - f#5 - - e5 | d5 - - b4 f#4 - - - | b4 - d5 - g5 - - a5 | g5 - - e5 c#5 - e5 - | f#5 - - e5 d5 - - - | d5 - - - . . . .',
        arp: '0 1 2 3 2 1 2 1', bass: '1 - - - 5 - 8 -', dr: 'k.h.R.h.',
      },
    },
  },

  // Fishing / cooking. F major, mostly pentatonic, no drums.
  calm: {
    bpm: 69, gain: 1.1, echo: [1.5, .38, .28], lo: { arp: 57, bass: 41, pad: 53 },
    inst: { lead: ['flute', .1, { a: .05, send: .45 }], arp: ['harp', .075], bass: ['bass', .125], pad: ['pad', .032] },
    form: 'A A2 B A2',
    S: {
      A: {
        ch: 'Fmaj7 | Dm7 | Bbmaj7 | C | Fmaj7 | Dm7 | Gm7 | C',
        lead: 'c5 - - - a4 - - - | f4 - a4 - d5 - - - | d5 - - - f5 - - - | c5 - - - g4 - - - | a4 - c5 - f5 - - - | d5 - - c5 a4 - - - | g4 - bb4 - d5 - - - | c5 - - - - - . .',
        arp: '0 . 2 . 1 . 3 .', bass: '1 - - - - - - -',
      },
      A2: { base: 'A', arp: '0 2 1 3 2 1 3 2', bass: '1 - - - 5 - - -' },
      B: {
        ch: 'Bbmaj7 | Am7 | Gm7 | C | Bbmaj7 | Am7 | Gm7 C | F',
        lead: 'f5 - - d5 - - bb4 - | e5 - - c5 - - a4 - | d5 - - bb4 - - g4 - | c5 - - - e5 - g5 - | f5 - - d5 - - f5 - | g5 - - e5 - - c5 - | d5 - - bb4 c5 - - e5 | f5 - - - - - . .',
        arp: '0 1 2 3 4 3 2 1', bass: '1 - - - - - 5 -',
      },
    },
  },
};

// One-shot phrases played over the (ducked) music.
const STINGERS = {
  levelup: {
    bpm: 150, echo: [.5, .32, .26], lo: { arp: 62, bass: 38, pad: 57 },
    inst: { lead: ['square', .1], lead2: ['pulse', .055], arp: ['harp', .07], bass: ['bass', .2], pad: ['warm', .04] },
    form: 'S', S: { S: { ch: 'D | D', lead: 'a4 d5 f#5 a5 - f#5 a5 - | d6 - - - - - . .', arp: '0 1 2 3 4 5 6 7 | x - - - . . . .', bass: '1 - - - 5 - - - | 1 - - - - - . .', harm: 1 } },
  },
  questdone: {
    bpm: 132, echo: [.5, .3, .24], lo: { arp: 59, bass: 40, pad: 55 },
    inst: { lead: ['pulse', .1], lead2: ['flute', .07], arp: ['harp', .07], bass: ['bass', .2], pad: ['warm', .04] },
    form: 'S', S: { S: { ch: 'C D | G', lead: 'e4 g4 c5 - d5 - a4 - | b4 - d5 - g5 - - -', arp: '0 1 2 3 0 1 2 3 | x - - - . . . .', bass: '1 - - - 1 - - - | 1 - - - - - - -', harm: 1 } },
  },
  beacon: {
    bpm: 126, echo: [.75, .36, .3], lo: { arp: 57, bass: 38, pad: 54 },
    inst: { lead: ['square', .095], lead2: ['pulse', .055], arp: ['harp', .075], bass: ['bass', .22], pad: ['pad', .036] },
    form: 'S', S: { S: { ch: 'D | G A | D', lead: 'f#4 a4 d5 - - - e5 f#5 | g5 - f#5 d5 e5 - c#5 e5 | d5 - f#5 - a5 - d6 -', arp: '0 1 2 3 4 3 2 1 | 0 1 2 3 0 1 2 3 | 0 1 2 3 4 5 6 7', bass: '1 - - - 5 - - - | 1 - - - 1 - - - | 1 - - - - - - -', harm: 1 } },
  },
  death: {
    bpm: 80, echo: [1, .4, .3], lo: { arp: 57, bass: 38, pad: 50 },
    inst: { lead: ['reed', .11], bass: ['bass', .2], pad: ['pad', .04] },
    form: 'S', S: { S: { ch: 'Dm A | Dm', lead: 'd5 - a4 - e4 - c#4 - | d4 - - - - - - -', bass: '1 - - - 1 - - - | 1 - - - - - - -' } },
  },
  victory: {
    bpm: 138, echo: [.5, .3, .22], lo: { arp: 60, bass: 36, pad: 55 },
    inst: { lead: ['square', .1], lead2: ['pulse', .055], arp: ['pluck', .045], bass: ['sbass', .22], pad: ['warm', .035], drums: .4 },
    form: 'S', S: { S: { ch: 'C | F G | C', lead: 'g4 c5 e5 g5 - - e5 g5 | a5 - - f5 b5 - - g5 | c6 - - - - - - -', arp: '0 1 2 3 4 3 2 1 | 0 1 2 3 0 1 2 3 | x - - - . . . .', bass: '1 - 1 1 5 - 1 - | 1 - - - 1 - - - | 1 - - - - - - -', dr: 'k.kkS.k. | K.h.S.SS | c.......', harm: 1 } },
  },
  legendary: {
    bpm: 120, echo: [.75, .42, .34], lo: { arp: 64, bass: 40, pad: 56 },
    inst: { lead: ['bell', .16], arp: ['glass', .06], bass: ['bass', .2], pad: ['pad', .036] },
    form: 'S', S: { S: { ch: 'E | E', lead: 'b4 e5 g#5 b5 - - e6 - | - - - - - - . .', arp: '0 1 2 3 4 5 6 7 8 7 6 5 4 5 6 7 | 8 - - - . . . . . . . . . . . .', bass: '1 - - - - - - -' } },
  },
  discover: {
    bpm: 96, echo: [.75, .42, .34], lo: { arp: 60, bass: 36, pad: 55 },
    inst: { lead: ['glass', .14], arp: ['harp', .06], bass: ['bass', .17], pad: ['pad', .036] },
    form: 'S', S: { S: { ch: 'Cmaj7 | D', lead: 'e5 - g5 - b5 - - - | a5 - f#5 - d6 - - -', arp: '0 1 2 3 4 3 2 1', bass: '1 - - - - - - -' } },
  },
};

// ──────────────────────────────────────────────────── track compiler ──

const bars = s => s.split('|').map(b => b.trim());
const HARM_IV = [3, 4, 8, 9, 5, 7];   // preferred intervals below the melody

function section(T, name) {
  const s = T.S[name];
  return s.base ? Object.assign({}, section(T, s.base), s) : s;
}

function pitches(k, tok, c, lo) {
  const n = noteToMidi(tok);
  if (n != null) return [n];
  if (k === 'arp') {
    const v = voicing(c, lo);
    if (tok === 'x') return v;
    const i = +tok;
    return i >= 0 ? [v[i % v.length] + 12 * Math.floor(i / v.length)] : null;
  }
  if (k === 'bass') {
    const r = fit(c.root, lo), iv = c.iv;
    switch (tok) {
      case '1': return [fit(c.bass, lo)];
      case '8': return [fit(c.bass, lo) + 12];
      case '3': return [r + iv[1]];
      case '4': return [r + 5];
      case '5': return [r + (iv[2] || 7)];
      case '6': return [r + 9];
      case '7': return [r + (iv[3] >= 9 ? iv[3] : 10)];
    }
  }
  return null;
}

function compile(T) {
  const beats = T.beats || 4, I = T.inst, lo = T.lo || {}, ev = [], last = {};
  const form = T.form.split(/\s+/);
  let bar0 = 0, loopAt = 0, padLast = null;

  form.forEach((name, fi) => {
    if (fi === (T.loopFrom | 0)) loopAt = bar0;
    const S = section(T, name), chBars = bars(S.ch), rows = {};
    for (const k of ['lead', 'lead2', 'arp', 'bass', 'dr']) rows[k] = S[k] ? bars(S[k]) : null;

    chBars.forEach((cb, b) => {
      const t0 = bar0 + b * beats, names = cb.split(/\s+/);
      const segs = names.map((n, i) => ({ c: chord(n), t: t0 + i * beats / names.length, d: beats / names.length }));
      const chordAt = t => { let s = segs[0]; for (const x of segs) if (x.t <= t + 1e-6) s = x; return s.c; };

      if (I.pad && S.pad !== false) {
        for (const sg of segs) {
          if (padLast && padLast.key === sg.c.key && Math.abs(padLast.end - sg.t) < 1e-6) {
            for (const e of padLast.evs) e.d += sg.d;
            padLast.end += sg.d;
          } else {
            const evs = voicing(sg.c, lo.pad || 53).map(m => ({ t: sg.t, d: sg.d, ch: 'pad', m, v: 1 }));
            ev.push(...evs);
            padLast = { key: sg.c.key, end: sg.t + sg.d, evs };
          }
        }
      } else padLast = null;

      for (const k of ['lead', 'lead2', 'arp', 'bass']) {
        const row = rows[k];
        if (!row || !I[k]) { if (!(k === 'lead2' && S.harm)) last[k] = null; continue; }
        const toks = row[b % row.length].split(/\s+/), step = beats / toks.length;
        toks.forEach((tok, i) => {
          const t = t0 + i * step;
          if (tok === '.') { last[k] = null; return; }
          if (tok === '-') { if (last[k]) for (const e of last[k]) e.d += step; return; }
          let v = 1;
          if (tok.endsWith('!')) { v = 1.25; tok = tok.slice(0, -1); }
          const c = chordAt(t), ms = pitches(k, tok, c, lo[k] || (k === 'bass' ? 38 : 57));
          if (!ms) { last[k] = null; return; }
          const pos = t - t0, acc = pos < 1e-6 ? 1 : Math.abs(pos - Math.round(pos)) < 1e-6 ? .93 : .85;
          const evs = ms.map(m => ({ t, d: step, ch: k, m, v: v * acc * (ms.length > 1 ? .6 : 1) }));
          if (k === 'lead' && S.harm && I.lead2) {
            const m = ms[0];
            for (const d of HARM_IV) {
              if (c.pcs.includes((((m - d) % 12) + 12) % 12)) { evs.push({ t, d: step, ch: 'lead2', m: m - d, v: v * acc }); break; }
            }
          }
          ev.push(...evs);
          last[k] = evs;
        });
      }

      if (rows.dr && I.drums) {
        const s = rows.dr[b % rows.dr.length].replace(/\s+/g, ''), step = beats / s.length;
        for (let i = 0; i < s.length; i++) if (s[i] !== '.') ev.push({ t: t0 + i * step, d: step, ch: 'dr', k: s[i], v: 1 });
      }
    });
    bar0 += chBars.length * beats;
  });

  if (T.swing) {
    const sw = T.swing, warp = t => { const b = Math.floor(t + 1e-9), f = t - b; return b + (f < .5 ? f * (1 + sw) : .5 * (1 + sw) + (f - .5) * (1 - sw)); };
    for (const e of ev) if (e.ch !== 'pad') { const a = warp(e.t), z = warp(e.t + e.d); e.t = a; e.d = z - a; }
  }
  ev.sort((a, b) => a.t - b.t);
  let loopIdx = ev.findIndex(e => e.t >= loopAt - 1e-9);
  if (loopIdx < 0) { loopIdx = 0; loopAt = 0; }
  return { ev, len: bar0, loopAt, loopIdx };
}

const seqOf = (kind, table, name) => seqCache[kind + name] || (seqCache[kind + name] = compile(table[name]));

// ────────────────────────────────────────────────────── audio graph ──

const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
function biquad(type, f, q) {
  const b = ctx.createBiquadFilter();
  b.type = type; b.frequency.value = f; b.Q.value = q == null ? .7 : q;
  return b;
}
function setWave(o, w) { if (wave[w]) o.setPeriodicWave(wave[w]); else o.type = w; }

function build() {
  const sr = ctx.sampleRate;

  // Band-limited, slightly rolled-off chip waves (kinder than raw square/saw).
  const mk = fn => {
    const N = 24, re = new Float32Array(N + 1), im = new Float32Array(N + 1);
    for (let n = 1; n <= N; n++) { const r = 1 / (1 + 3 * (n / N) * (n / N)), c = fn(n); re[n] = c[0] * r; im[n] = c[1] * r; }
    return ctx.createPeriodicWave(re, im);
  };
  const pulse = d => n => [Math.sin(2 * Math.PI * n * d) / n, (1 - Math.cos(2 * Math.PI * n * d)) / n];
  const TB = [0, 1, .42, .2, .1, .06, .03];   // round bass with enough 2nd/3rd harmonic to read on small speakers
  wave = { sq: mk(n => [0, n % 2 ? 1 / n : 0]), saw: mk(n => [0, (n % 2 ? 1 : -1) / n]), p25: mk(pulse(.25)), p12: mk(pulse(.125)), tb: mk(n => [0, TB[n] || 0]) };

  noiseBuf = ctx.createBuffer(1, sr * 2, sr);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  // master: volume → compressor → trim → soft clipper (hard guarantee |out| < 0.9) → speakers
  master = gain(vol.master);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 6; comp.attack.value = .004; comp.release.value = .2;
  const trim = gain(.85);
  const clip = ctx.createWaveShaper(), cv = new Float32Array(2049);
  for (let i = 0; i < 2049; i++) {
    const x = i / 1024 - 1, a = Math.abs(x);
    cv[i] = Math.sign(x) * (a <= .5 ? a : .5 + .4 * Math.tanh((a - .5) / .4));
  }
  clip.curve = cv;
  master.connect(comp); comp.connect(trim); trim.connect(clip); clip.connect(ctx.destination);

  sfxBus = gain(vol.sfx); sfxBus.connect(master);
  musBus = gain(vol.music); musBus.connect(master);
  stingBus = gain(1); stingBus.connect(musBus);
  musDuck = gain(1); musDuck.connect(musBus);
  musIn = biquad('lowpass', 7000, .5); musIn.connect(musDuck);

  // small shared echo for sparkly sfx
  sfxEcho = gain(1);
  const d = ctx.createDelay(.5), lp = biquad('lowpass', 2800, .5), fb = gain(.32);
  d.delayTime.value = .19;
  sfxEcho.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(sfxBus);
}

function startTimer() {
  if (!timer && typeof setInterval === 'function') { lastWall = Date.now(); timer = setInterval(tick, TICK_MS); }
}
function stopTimer() { if (timer) { clearInterval(timer); timer = 0; } }

// ──────────────────────────────────────────────────────────── decks ──
// A deck is one playing track: per-channel gains, its own tempo-synced feedback delay,
// a vibrato LFO, and a cursor into the compiled event list.

function makeDeck(T, seq, dest) {
  const spb = 60 / T.bpm, e = T.echo || [.75, .3, .2];
  const d = { T, seq, spb, nodes: [], ch: {}, dr: null, i: 0, base: 0, t0: 0, born: ctx.currentTime, killAt: Infinity };
  const N = n => (d.nodes.push(n), n);
  d.out = N(gain(0)); d.out.connect(dest);

  const send = N(gain(1)), dl = N(ctx.createDelay(1.6)), lp = N(biquad('lowpass', 2600, .5)), fb = N(gain(e[1])), wet = N(gain(e[2]));
  dl.delayTime.value = Math.min(1.5, e[0] * spb);
  send.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(d.out);

  d.lfo = ctx.createOscillator(); d.lfo.frequency.value = 5.2; d.lfo.start();

  for (const k in T.inst) {
    const def = T.inst[k];
    if (k === 'drums') {
      const g = N(gain(def)), hat = N(biquad('highpass', 7500, .7)), sn = N(biquad('bandpass', 1900, .7));
      hat.connect(g); sn.connect(g); g.connect(d.out);
      d.dr = { g, hat, sn };
      continue;
    }
    const P = Object.assign({}, PRESET[def[0]], def[2]), g = N(gain(def[1]));
    let tail = g;
    if (P.lp) { const f = N(biquad('lowpass', P.lp, .6)); tail.connect(f); tail = f; }
    const pan = P.pan == null ? PAN[k] : P.pan;
    if (pan && ctx.createStereoPanner) { const p = N(ctx.createStereoPanner()); p.pan.value = pan; tail.connect(p); tail = p; }
    tail.connect(d.out);
    const s = P.send == null ? SEND[k] : P.send;
    if (s) { const sg = N(gain(s)); tail.connect(sg); sg.connect(send); }
    let vib = null;
    if (P.vib) { vib = N(gain(P.vib)); d.lfo.connect(vib); }
    d.ch[k] = { P, in: g, vib };
  }
  return d;
}

function killDeck(d) {
  try { d.lfo.stop(); d.lfo.disconnect(); } catch (e) { /* already stopped */ }
  for (const n of d.nodes) try { n.disconnect(); } catch (e) { /* ignore */ }
  d.nodes.length = 0;
  for (const v of live) if (v.d === d) v.end = 0;      // its notes are inaudible now; let sweep() stop them
  const i = decks.indexOf(d);
  if (i >= 0) decks.splice(i, 1);
}

function playNote(d, k, m, t, dur, vel) {
  const c = d.ch[k];
  if (!c) return;
  const P = c.P, g = ctx.createGain(), gg = g.gain, n = P.det ? 2 : 1, pk = Math.min(1.3, vel) * (n > 1 ? .6 : 1);
  let end;
  gg.setValueAtTime(0, t);
  gg.linearRampToValueAtTime(pk, t + P.a);
  if (!P.s) {
    gg.setTargetAtTime(0, t + P.a, P.d / 4.5);
    end = t + P.a + P.d * 1.3;
  } else {
    gg.setTargetAtTime(pk * P.s, t + P.a, P.d / 3);
    const off = Math.max(t + dur * (P.gate || .92), t + P.a + .01);
    gg.setTargetAtTime(0, off, P.r / 4.5);
    end = off + P.r * 1.3;
  }
  g.connect(c.in);
  const v = { end, n: [g], d, vib: null };
  const f = mtof(m);
  for (let i = 0; i < n; i++) {
    const o = ctx.createOscillator();
    setWave(o, P.w);
    o.frequency.value = f;
    if (P.det) o.detune.value = i ? P.det : -P.det;
    if (c.vib && dur > .3) { c.vib.connect(o.detune); (v.vib || (v.vib = [])).push(c.vib, o.detune); }
    o.connect(g); o.start(t); o.stop(end);
    v.n.push(o);
  }
  live.push(v);
}

function drumOsc(d, type, f0, f1, ft, v, dec, t) {
  const o = ctx.createOscillator(), g = ctx.createGain(), end = t + dec * 1.3;
  o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + ft);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .002); g.gain.setTargetAtTime(0, t + .002, dec / 4.5);
  o.connect(g); g.connect(d.dr.g); o.start(t); o.stop(end);
  live.push({ end, n: [o, g], d });
}
function drumNoise(d, dest, v, dec, t) {
  const s = ctx.createBufferSource(), g = ctx.createGain(), end = t + dec * 1.3;
  s.buffer = noiseBuf; s.loop = true;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .001); g.gain.setTargetAtTime(0, t + .001, dec / 4.5);
  s.connect(g); g.connect(dest); s.start(t, Math.random() * 1.5); s.stop(end);
  live.push({ end, n: [s, g], d });
}
function drum(d, c, t) {
  const D = d.dr;
  if (!D) return;
  if (c === 'K' || c === 'S' || c === 'R') { drumNoise(d, D.hat, .22, .04, t); c = c.toLowerCase(); }
  switch (c) {
    case 'k': drumOsc(d, 'sine', 165, 48, .09, 1, .2, t); drumOsc(d, 'triangle', 330, 110, .03, .22, .04, t); break;
    case 's': drumNoise(d, D.sn, .75, .13, t); drumOsc(d, 'triangle', 200, 140, .06, .35, .09, t); break;
    case 'h': drumNoise(d, D.hat, .28, .04, t); break;
    case 'o': drumNoise(d, D.hat, .26, .2, t); break;
    case 't': drumOsc(d, 'sine', 150, 72, .18, .8, .24, t); break;
    case 'r': drumOsc(d, 'triangle', 900, 700, .02, .3, .04, t); drumNoise(d, D.sn, .14, .03, t); break;
    case 'c': drumNoise(d, D.hat, .4, .9, t); break;
    case 'x': drumNoise(d, D.hat, .13, .03, t); break;
  }
}

function playEvent(d, e, t) {
  if (e.k) drum(d, e.k, t); else playNote(d, e.ch, e.m, t, e.d * d.spb, e.v);
}

// Schedule everything for deck d that starts before `hz`. If the scheduler was starved (throttled
// tab, long main-thread stall) and events are already in the past, slide the deck's timeline
// forward so the music resumes where it left off: nothing is dropped and no backlog is machine-gunned.
function schedule(d, now, hz) {
  const E = d.seq.ev, n = E.length;
  if (!n) return;
  for (let guard = 0; guard < 800; guard++) {
    const e = E[d.i];
    let te = d.t0 + (d.base + e.t) * d.spb;
    if (te > hz) break;
    if (te < now - .04) { d.t0 += now + .03 - te; te = now + .03; }
    playEvent(d, e, Math.max(te, now + .002));
    if (++d.i >= n) { d.i = d.seq.loopIdx; d.base += d.seq.len - d.seq.loopAt; }
  }
}

function sweep(now) {
  let w = 0;
  for (let i = 0; i < live.length; i++) {
    const v = live[i];
    if (v.end + .05 > now) { live[w++] = v; continue; }
    if (v.vib) for (let j = 0; j < v.vib.length; j += 2) try { v.vib[j].disconnect(v.vib[j + 1]); } catch (e) { /* ignore */ }
    for (const n of v.n) { if (n.stop) try { n.stop(); } catch (e) { /* ignore */ } try { n.disconnect(); } catch (e) { /* ignore */ } }
    if (v.sfx) { const j = sfxLive.indexOf(v); if (j >= 0) sfxLive.splice(j, 1); }
  }
  live.length = w;
}

function tick() {
  if (!ctx) return;
  try {
    const now = ctx.currentTime, wall = Date.now(), gap = (wall - lastWall) / 1000;
    lastWall = wall;
    const look = Math.min(1.6, Math.max(LOOK, gap * 1.5 + .06));   // stretch when timers are throttled
    if (dirty) { dirty = false; if (want !== playing) setTrack(want); }
    for (let i = decks.length - 1; i >= 0; i--) {
      const d = decks[i];
      if (d.killAt <= now) killDeck(d); else if (!d.sting) schedule(d, now, now + look);
    }
    sweep(now);
  } catch (e) { oops(e); }   // never let audio break the game loop
}

function setTrack(name) {
  const now = ctx.currentTime, running = ctx.state === 'running';
  playing = name;
  for (let i = decks.length - 1; i >= 0; i--) {
    const d = decks[i];
    if (d.sting || d.dying) continue;
    if (!running) { killDeck(d); continue; }
    const fade = now - d.born < .3 ? .08 : XFADE, g = d.out.gain;
    d.dying = true;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + fade);
    d.killAt = now + fade + .1;
  }
  if (!name || !own(TRACKS, name)) return;
  const T = TRACKS[name], d = makeDeck(T, seqOf('m', TRACKS, name), musIn);
  d.t0 = now + .1;
  d.out.gain.setValueAtTime(0, now);
  d.out.gain.linearRampToValueAtTime(T.gain || 1, now + XFADE * .7);
  decks.push(d);
}

// ─────────────────────────────────────────────────────────────── sfx ──
// Three primitives write into the voice V currently being built.
//   tone(type, f0, f1, dur, vol, o)   swept oscillator          o: { at, a, h, lp, sw }
//   noise(type, f0, f1, dur, vol, o)  filtered noise burst      o: { at, a, h, lp, q }
//   fm(fc, ratio, index, dur, vol, o) two-operator FM blip      o: { at, a, h, lp, f1 }
// at = start offset, a = attack, h = hold before decay, f1 = 0 → no sweep.

let V = null;
const NO = {};
const FT = { lp: 'lowpass', hp: 'highpass', bp: 'bandpass' };

function tail(srcs, from, o, t, dur, v, a) {
  const g = ctx.createGain(), gp = g.gain, end = t + dur * 1.15 + .02, ds = t + a + (o.h || 0);
  gp.setValueAtTime(0, t);
  gp.linearRampToValueAtTime(v, t + a);
  gp.setTargetAtTime(0, ds, Math.max(.004, (t + dur - ds) / 5));
  if (o.lp) { const f = biquad('lowpass', o.lp * V.p, .7); from.connect(f); from = f; V.n.push(f); }
  from.connect(g); g.connect(V.out);
  for (const s of srcs) { s.stop(end); V.n.push(s); }
  V.n.push(g);
  if (end > V.end) V.end = end;
}

function tone(type, f0, f1, dur, v, o) {
  o = o || NO;
  const t = V.t + (o.at || 0), p = V.p, s = ctx.createOscillator();
  setWave(s, type === 'tri' ? 'triangle' : type);
  s.frequency.setValueAtTime(f0 * p, t);
  if (f1 && f1 !== f0) s.frequency.exponentialRampToValueAtTime(f1 * p, t + dur * (o.sw || 1));
  s.start(t);
  tail([s], s, o, t, dur, v, o.a || .004);
}

function noise(type, f0, f1, dur, v, o) {
  o = o || NO;
  const t = V.t + (o.at || 0), p = V.p, s = ctx.createBufferSource(), f = biquad(FT[type], f0 * p, o.q || .9);
  s.buffer = noiseBuf; s.loop = true;
  if (f1 && f1 !== f0) { f.frequency.setValueAtTime(f0 * p, t); f.frequency.exponentialRampToValueAtTime(f1 * p, t + dur); }
  s.connect(f);
  s.start(t, Math.random() * 1.5);
  V.n.push(f);
  tail([s], f, o, t, dur, v, o.a || .003);
}

function fm(fc, ratio, idx, dur, v, o) {
  o = o || NO;
  const t = V.t + (o.at || 0), p = V.p, car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain();
  const dev = idx * fc * p * ratio;
  car.frequency.setValueAtTime(fc * p, t);
  if (o.f1) car.frequency.exponentialRampToValueAtTime(o.f1 * p, t + dur);
  mod.frequency.value = fc * p * ratio;
  mg.gain.setValueAtTime(dev, t);
  mg.gain.setTargetAtTime(dev * .08, t, dur / 3);
  mod.connect(mg); mg.connect(car.frequency);
  car.start(t); mod.start(t);
  V.n.push(mg);
  tail([car, mod], car, o, t, dur, v, o.a || .003);
}

const bell = (f, at, dur, v) => fm(f, 3.01, 1.1, dur, v, { at });
// run of notes; the last one rings twice as long
const run = (type, fs, step, dur, v, at) => fs.forEach((f, i) => tone(type, f, 0, i === fs.length - 1 ? dur * 2 : dur, v, { at: (at || 0) + i * step }));
function echo(amt) { const g = gain(amt); V.out.connect(g); g.connect(sfxEcho); V.n.push(g); }

const SFX = {
  // ── combat ──
  swing() { noise('bp', 600, 2600, .15, .55, { a: .04, q: 1.2 }); },
  swingHeavy() { noise('bp', 300, 1700, .26, .62, { a: .07, q: 1 }); tone('sine', 150, 60, .22, .24, { a: .03 }); },
  hit() { noise('lp', 3200, 500, .09, .4); tone('sine', 190, 55, .13, .5); tone('sq', 240, 90, .05, .1); },
  hitHeavy() { noise('lp', 2400, 200, .2, .48); tone('sine', 140, 38, .26, .62); tone('tri', 95, 45, .2, .28); },
  crit() { noise('lp', 3600, 600, .09, .36); tone('sine', 200, 60, .13, .45); fm(1760, 2.01, 1.5, .22, .18, { at: .01 }); fm(2637, 1.5, 1, .26, .12, { at: .04 }); noise('hp', 6000, 0, .07, .1); echo(.2); },
  hurt() { tone('saw', 330, 130, .2, .26, { lp: 1400 }); tone('sq', 165, 80, .16, .12); noise('lp', 1200, 300, .1, .24); },
  block() { fm(540, 2.76, 3, .14, .26); fm(1220, 1.41, 2, .08, .12); noise('bp', 3200, 0, .04, .2, { q: 2 }); tone('sine', 220, 120, .06, .2); },
  dodge() { noise('bp', 900, 3800, .17, .3, { a: .05, q: .8 }); noise('hp', 5000, 0, .1, .08, { a: .04, at: .03 }); },
  bow() { tone('tri', 340, 170, .13, .3); fm(230, 3, 2, .09, .14); noise('bp', 1800, 5200, .16, .16, { a: .03, at: .03, q: 1.5 }); },
  arrowHit() { tone('sine', 260, 100, .07, .4); noise('bp', 1700, 900, .05, .28, { q: 1.5 }); tone('tri', 950, 700, .025, .1); },
  magic() { fm(620, 1.5, 2.2, .3, .28, { f1: 1040 }); tone('sine', 1245, 1865, .26, .14, { at: .05, a: .03 }); noise('bp', 2500, 5000, .2, .05, { a: .08 }); echo(.3); },
  fire() { noise('bp', 350, 2200, .38, .42, { a: .1, q: .7 }); noise('lp', 500, 200, .34, .3, { a: .05 }); tone('sine', 120, 70, .3, .2, { a: .05 }); },
  explode() { noise('lp', 3500, 100, .6, .55, { a: .005 }); tone('sine', 120, 30, .55, .6); tone('sq', 75, 36, .28, .16); noise('hp', 2500, 0, .08, .2); },
  frost() { fm(1760, 3.01, 1.4, .32, .2); fm(2637, 3.01, 1.2, .3, .15, { at: .06 }); fm(3520, 2.01, 1, .34, .1, { at: .12 }); noise('hp', 7000, 0, .22, .05, { a: .05 }); echo(.35); },
  shatter() { noise('hp', 3500, 0, .26, .3); fm(2100, 2.7, 2, .1, .13); fm(2950, 3.3, 2, .12, .1, { at: .04 }); fm(3700, 2.2, 2, .14, .08, { at: .09 }); tone('sine', 300, 150, .06, .2); },
  spark() { fm(950, 7.3, 6, .13, .22, { f1: 400, lp: 6000 }); tone('saw', 2000, 240, .07, .12, { lp: 5000 }); noise('hp', 4500, 0, .05, .15); fm(1400, 5.1, 5, .07, .09, { at: .07, lp: 6000 }); },
  poison() { tone('sine', 260, 520, .06, .26); tone('sine', 340, 640, .06, .22, { at: .07 }); tone('sine', 230, 470, .06, .22, { at: .13 }); tone('sine', 400, 780, .07, .2, { at: .2 }); noise('lp', 700, 300, .25, .1, { a: .05 }); },
  gloam() { tone('saw', 82, 62, .7, .22, { a: .25, lp: 700 }); tone('saw', 85.5, 64, .7, .22, { a: .25, lp: 700 }); tone('sine', 55, 41, .7, .34, { a: .2 }); noise('lp', 400, 150, .6, .18, { a: .25 }); fm(311, 1.06, 3, .5, .07, { a: .2, at: .05 }); },
  heal() { run('tri', [523, 659, 784, 1047], .07, .3, .17); bell(1568, .21, .5, .07); tone('sine', 262, 392, .4, .1, { a: .08 }); echo(.35); },
  buff() { tone('tri', 330, 660, .26, .26, { a: .03 }); bell(880, .12, .3, .16); bell(1320, .2, .4, .13); noise('bp', 1500, 4500, .25, .05, { a: .1 }); echo(.25); },
  enemyDie() { tone('sine', 420, 90, .12, .36); noise('lp', 1800, 300, .18, .26, { a: .01 }); tone('sq', 620, 200, .06, .08); },
  bossRoar() { tone('saw', 78, 50, .9, .34, { a: .08, h: .3, lp: 600 }); fm(66, .5, 8, .9, .3, { a: .1, h: .3, f1: 45, lp: 800 }); noise('lp', 500, 200, .9, .3, { a: .15, h: .2 }); tone('saw', 117, 72, .8, .14, { a: .1, h: .2, lp: 900, at: .05 }); },
  bossDie() { tone('sine', 160, 28, 1.4, .5, { h: .2 }); noise('lp', 2200, 80, 1.4, .42, { a: .01, h: .1 }); tone('saw', 110, 30, 1.3, .2, { lp: 500, h: .2 }); noise('hp', 2500, 0, .1, .2); bell(1568, .5, .5, .09); bell(2093, .7, .5, .09); bell(2637, .9, .5, .08); bell(3136, 1.1, .7, .07); echo(.35); },
  death() { run('tri', [440, 349, 294, 220], .2, .3, .24); run('sine', [220, 175, 147, 110], .2, .3, .14); tone('sine', 110, 40, 1, .3, { a: .05, at: .1 }); noise('lp', 800, 100, .9, .14, { a: .1 }); echo(.3); },
  telegraph() { tone('sq', 1100, 0, .045, .09); tone('sine', 880, 0, .08, .1); },
  stun() { tone('tri', 980, 520, .1, .2); tone('tri', 880, 470, .1, .17, { at: .1 }); tone('tri', 780, 420, .12, .14, { at: .2 }); bell(1976, 0, .3, .06); },
  summon() { tone('saw', 110, 220, .5, .2, { a: .2, lp: 900 }); fm(440, 2, 2, .45, .14, { f1: 880, a: .1, at: .12 }); noise('bp', 500, 2500, .45, .12, { a: .3 }); bell(1319, .4, .4, .08); echo(.3); },

  // ── world ──
  step() { noise('lp', 520, 260, .05, .11); tone('sine', 95, 58, .045, .11); },
  pickup() { tone('sq', 660, 990, .07, .18); tone('sine', 1320, 0, .09, .15, { at: .045 }); },
  gold() { fm(1900, 2.4, 1.2, .09, .2); fm(2500, 2.4, 1.2, .16, .19, { at: .055 }); },
  lootCommon() { tone('tri', 784, 0, .16, .22); tone('sine', 1175, 0, .2, .15, { at: .05 }); },
  lootMagic() { bell(988, 0, .2, .2); bell(1319, .08, .32, .19); noise('hp', 7000, 0, .2, .03, { a: .05 }); echo(.25); },
  lootRare() { bell(880, 0, .2, .19); bell(1175, .08, .22, .19); bell(1480, .16, .26, .19); bell(1760, .24, .45, .15); tone('tri', 440, 0, .4, .1); noise('hp', 7000, 0, .3, .035, { a: .1 }); echo(.3); },
  lootLegend() {
    [[587, 0], [880, .15], [1175, .3]].forEach(([f, at], i) => { tone('sq', f, 0, i === 2 ? .7 : .2, .14, { at }); tone('tri', f * 1.5, 0, i === 2 ? .7 : .2, .08, { at }); bell(f * 2, at, i === 2 ? .8 : .25, .09); });
    tone('tri', 147, 0, .9, .16, { a: .02 }); noise('hp', 6500, 0, .7, .04, { a: .25, at: .2 }); bell(3520, .5, .5, .04); bell(2794, .62, .5, .04); echo(.4);
  },
  chest() { tone('saw', 90, 150, .24, .16, { a: .04, lp: 800 }); fm(120, 1.37, 4, .22, .08, { a: .04, lp: 1200 }); tone('sine', 150, 70, .08, .3, { at: .24 }); noise('lp', 900, 300, .07, .2, { at: .24 }); bell(1568, .3, .3, .1); bell(2093, .38, .4, .1); echo(.25); },
  door() { tone('saw', 70, 115, .22, .16, { a: .05, lp: 700 }); fm(95, 1.41, 3, .2, .07, { a: .05, lp: 900 }); tone('sine', 120, 50, .13, .34, { at: .22 }); noise('lp', 600, 200, .09, .22, { at: .22 }); },
  portal() { tone('sine', 220, 880, .55, .16, { a: .1 }); tone('sine', 331, 1324, .55, .1, { a: .15 }); fm(440, 1.01, 2, .5, .1, { f1: 1320, a: .1 }); noise('bp', 600, 3200, .5, .1, { a: .25, q: 2 }); bell(1760, .42, .5, .07); echo(.4); },
  campfire() { noise('bp', 300, 1600, .32, .32, { a: .06 }); tone('sine', 110, 70, .25, .15, { a: .04 }); [.24, .3, .37, .43, .52, .6].forEach((at, i) => noise('hp', 2500 + i * 300, 0, .02, .16 - i * .015, { at })); noise('lp', 600, 300, .5, .1, { a: .2, at: .1 }); },
  beacon() {
    noise('bp', 200, 4200, .65, .28, { a: .3, q: .8 }); tone('sine', 55, 110, .9, .34, { a: .15, h: .3 });
    [294, 440, 587, 740, 880].forEach((f, i) => { tone('tri', f, 0, 1.1 - i * .08, .13, { at: .12 + i * .08, a: .02 }); tone('sq', f, 0, .9 - i * .08, .035, { at: .12 + i * .08, a: .02 }); });
    bell(2349, .6, .5, .07); bell(2960, .74, .5, .06); bell(3520, .88, .4, .05); echo(.45);
  },
  levelup() { run('sq', [523, 659, 784, 1047], .08, .17, .14); run('tri', [262, 330, 392, 523], .08, .17, .12); bell(2093, .32, .5, .07); tone('tri', 131, 0, .6, .14); echo(.3); },
  quest() { tone('tri', 587, 0, .13, .2); tone('tri', 880, 0, .32, .2, { at: .12 }); bell(1760, .12, .35, .07); echo(.25); },
  questDone() { run('sq', [392, 494, 587, 784], .075, .15, .13); run('tri', [784, 988, 1175, 1568], .075, .15, .09); tone('tri', 196, 0, .5, .13); bell(2349, .3, .45, .06); echo(.3); },
  xp() { tone('sine', 1200, 1800, .06, .09); },
  potion() { tone('sine', 300, 160, .07, .26); tone('sine', 270, 140, .07, .24, { at: .1 }); tone('sine', 240, 125, .07, .2, { at: .2 }); noise('hp', 5000, 0, .26, .07, { a: .04, at: .26 }); bell(1319, .3, .25, .06); },
  equip() { noise('bp', 2500, 1200, .06, .2); fm(700, 2.2, 2, .11, .15, { at: .035 }); tone('sine', 200, 120, .07, .22, { at: .03 }); },
  craft() { fm(1250, 2.83, 2.5, .26, .2); fm(2100, 1.4, 1.5, .16, .1); noise('bp', 4000, 0, .025, .2, { q: 2 }); tone('sine', 160, 80, .06, .24); },
  cook() { noise('hp', 4500, 0, .5, .12, { a: .04, h: .2 }); noise('bp', 2500, 3200, .45, .09, { a: .04, h: .15, q: 2 }); tone('sine', 320, 520, .04, .1, { at: .14 }); tone('sine', 380, 600, .04, .08, { at: .3 }); },
  splash() { noise('bp', 950, 300, .3, .34, { a: .01 }); noise('hp', 3000, 0, .16, .14, { at: .02, a: .02 }); tone('sine', 200, 80, .1, .2); },
  bite() { tone('sq', 1320, 0, .05, .24); tone('sq', 1760, 0, .07, .24, { at: .065 }); tone('sq', 1320, 0, .05, .24, { at: .17 }); tone('sq', 1760, 0, .1, .24, { at: .235 }); noise('bp', 1200, 500, .12, .14); },
  reel() { for (let i = 0; i < 6; i++) { tone('sq', 820 + i * 45, 0, .014, .1, { at: i * .034 }); noise('bp', 2200, 0, .012, .1, { at: i * .034, q: 2 }); } },
  catch() { noise('bp', 1000, 350, .22, .24); run('tri', [784, 988, 1319], .07, .16, .18, .06); bell(2637, .2, .3, .06); echo(.2); },
  tame() { run('tri', [659, 831, 988, 1319], .09, .18, .18); run('sine', [330, 415, 494, 659], .09, .18, .1); bell(2637, .36, .5, .06); bell(1976, .45, .5, .06); echo(.3); },
  tameFail() { tone('tri', 392, 365, .16, .2, { h: .08 }); tone('tri', 311, 262, .3, .2, { at: .17, h: .1 }); },
  petAttack() { tone('sq', 900, 1500, .05, .13); noise('bp', 3200, 1800, .07, .18, { at: .03, q: 1.5 }); tone('sine', 300, 150, .05, .18, { at: .04 }); },
  herb() { noise('hp', 2600, 0, .05, .13, { a: .01 }); noise('bp', 3500, 2500, .06, .12, { at: .06, a: .01 }); noise('hp', 3000, 0, .06, .1, { at: .13, a: .01 }); },
  ore() { fm(1700, 3.2, 2, .13, .17); noise('bp', 2500, 0, .03, .2, { q: 2 }); tone('sine', 180, 90, .06, .26); fm(2550, 2.1, 1, .1, .06, { at: .03 }); },
  secret() { run('tri', [440, 554, 659, 831, 988, 1319], .07, .16, .16); run('sine', [880, 1109, 1319, 1661, 1976, 2637], .07, .16, .05); bell(2637, .42, .5, .05); echo(.4); },
  thunder() { noise('hp', 1800, 0, .09, .26); noise('lp', 900, 70, 1.3, .52, { a: .02, h: .1 }); tone('sine', 70, 30, 1.1, .42, { a: .03, h: .1 }); noise('lp', 300, 100, 1, .32, { at: .25, a: .2 }); },

  // ── ui ──
  uiClick() { tone('sq', 880, 660, .035, .13); tone('sine', 1320, 0, .025, .08); },
  uiHover() { tone('sine', 1500, 0, .018, .03); },
  uiOpen() { tone('tri', 440, 660, .08, .14); tone('tri', 660, 990, .1, .12, { at: .055 }); },
  uiClose() { tone('tri', 880, 600, .08, .13); tone('tri', 600, 400, .1, .12, { at: .055 }); },
  uiError() { tone('sq', 160, 0, .09, .15, { lp: 900, h: .05 }); tone('sq', 151, 0, .12, .15, { lp: 900, h: .06, at: .12 }); },
  uiTab() { tone('tri', 700, 0, .035, .13); noise('hp', 5000, 0, .015, .05); },
  cardPlay() { noise('bp', 3200, 1200, .07, .2, { a: .01 }); tone('sine', 220, 140, .06, .22, { at: .05 }); },
  cardFlip() { noise('hp', 3500, 0, .03, .15); tone('tri', 1200, 1600, .03, .09, { at: .022 }); },
  cardDraw() { noise('bp', 1500, 4200, .09, .3, { a: .02, q: 1.5 }); },
  cardHit() { noise('lp', 2200, 600, .06, .3); tone('sine', 260, 110, .09, .34); tone('sq', 520, 0, .02, .07); },
  win() { run('sq', [523, 659, 784, 1047, 1319], .085, .16, .13); run('tri', [262, 330, 392, 523, 659], .085, .16, .11); tone('tri', 131, 0, .7, .13); bell(2093, .42, .5, .06); bell(2637, .5, .5, .05); echo(.3); },
  lose() { run('tri', [392, 311, 262], .2, .3, .22); run('sine', [196, 156, 131], .2, .3, .14); tone('saw', 98, 65, .7, .1, { lp: 500, at: .4, a: .05 }); echo(.25); },
  text() { tone('sq', 520, 0, .024, .07); },
};

// Sounds that stay exactly in tune (UI and jingles); everything else gets ±4% pitch drift.
const FIXED = new Set(('heal buff levelup quest questDone lootMagic lootRare lootLegend beacon tame tameFail secret catch death win lose ' +
  'uiClick uiHover uiOpen uiClose uiError uiTab bite').split(' '));

function playSfx(name, o) {
  if (!own(SFX, name)) return;
  const def = SFX[name], now = ctx.currentTime;
  if (now - (lastSfx[name] == null ? -1 : lastSfx[name]) < SFX_GAP) return;
  lastSfx[name] = now;

  if (sfxLive.length >= MAX_SFX) {                 // steal the oldest voice
    const old = sfxLive.shift(), g = old.out.gain;
    g.cancelScheduledValues(now); g.setTargetAtTime(0, now, .012);
    old.end = Math.min(old.end, now + .08);
  }

  let p = o && o.pitch > 0 ? +o.pitch : 1;
  if (!FIXED.has(name)) p *= 1 + (Math.random() * 2 - 1) * (name === 'text' ? .08 : .04);
  const v = o && o.vol != null ? Math.max(0, Math.min(2, +o.vol || 0)) : 1;
  const pan = o && o.pan ? Math.max(-1, Math.min(1, +o.pan || 0)) : 0;

  const out = gain(v);
  V = { t: now + .004, p, out, end: now, n: [out], sfx: true };
  if (pan && ctx.createStereoPanner) {
    const pn = ctx.createStereoPanner(); pn.pan.value = pan;
    out.connect(pn); pn.connect(sfxBus); V.n.push(pn);
  } else out.connect(sfxBus);
  try { def(); } finally {
    live.push(V); sfxLive.push(V);
    V = null;
  }
}

function playStinger(name) {
  const key = String(name).toLowerCase();
  if (!own(STINGERS, key)) return;
  const T = STINGERS[key];
  const now = ctx.currentTime;
  if (now - (lastSfx['~' + key] == null ? -9 : lastSfx['~' + key]) < .25) return;
  lastSfx['~' + key] = now;
  const seq = seqOf('s', STINGERS, key), d = makeDeck(T, seq, stingBus), t0 = now + .04, len = seq.len * d.spb;
  d.sting = true;
  d.out.gain.value = T.gain || 1;
  for (const e of seq.ev) playEvent(d, e, t0 + e.t * d.spb);
  d.killAt = t0 + len + 3;
  decks.push(d);
  const g = musDuck.gain;                          // duck the music under the phrase
  g.cancelScheduledValues(now);
  g.setTargetAtTime(.22, now, .05);
  g.setTargetAtTime(1, t0 + len * .8, .45);
}

// ───────────────────────────────────────────────────────────── public ──

const BUS = { master: () => master, music: () => musBus, sfx: () => sfxBus };

export const Sound = {
  init() {
    if (dead) return;
    try {
      if (!ctx) {
        const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
        if (!AC) { dead = true; return; }
        ctx = new AC({ latencyHint: 'interactive' });
        try { build(); } catch (e) { oops(e); try { ctx.close(); } catch (e2) { /* ignore */ } ctx = null; dead = true; return; }
        if (!paused) startTimer();
        dirty = !!want;
      }
      if (!paused && ctx.state !== 'running' && ctx.state !== 'closed') {
        const p = ctx.resume();
        if (p && p.catch) p.catch(() => {});
      }
    } catch (e) { oops(e); }   // audio is optional
  },

  sfx(name, opts) {
    if (!ctx || ctx.state !== 'running') return;
    try { playSfx(name, opts); } catch (e) { V = null; oops(e); }
  },

  music(track) {
    track = track || null;
    if (track && !own(TRACKS, track)) return;     // unknown name: keep whatever is playing
    if (track === want) return;
    want = track;
    dirty = true;          // applied on the next scheduler tick (≤ 25 ms), so rapid flip-flopping costs nothing
  },

  stinger(name) {
    if (!ctx || ctx.state !== 'running') return;
    try { playStinger(name); } catch (e) { oops(e); }
  },

  setVolume(kind, v) {
    v = +v;
    if (!own(vol, kind) || v !== v) return;
    vol[kind] = clamp01(v);
    if (ctx) try { BUS[kind]().gain.setTargetAtTime(vol[kind], ctx.currentTime, .02); } catch (e) { /* ignore */ }
  },

  getVolume(kind) { return own(vol, kind) ? vol[kind] : 0; },

  suspend() {
    paused = true;
    stopTimer();
    if (ctx && ctx.state === 'running') try { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ }
  },

  resume() {
    paused = false;
    if (!ctx) return;
    startTimer();
    if (ctx.state !== 'running' && ctx.state !== 'closed') try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ }
  },

  get ready() { return !!ctx && ctx.state === 'running'; },

  // Introspection (not needed by the game): name lists for menus / tests.
  get sfxNames() { return Object.keys(SFX); },
  get tracks() { return Object.keys(TRACKS); },
  get stingers() { return Object.keys(STINGERS); },

  // Test hook: live node counts, compiled sequences, and a non-realtime "schedule N seconds
  // of a track right now" used with OfflineAudioContext to measure levels.
  _debug() {
    return {
      ctx, errs, lastErr, voices: live.length, sfxVoices: sfxLive.length, decks: decks.length,
      deckNodes: decks.reduce((a, d) => a + d.nodes.length, 0),
      compile: (name, sting) => compile((sting ? STINGERS : TRACKS)[name]),
      track: name => TRACKS[name], stinger: name => STINGERS[name],
      prime(name, secs, sting) {
        const T = (sting ? STINGERS : TRACKS)[name], d = makeDeck(T, compile(T), sting ? stingBus : musIn);
        d.out.gain.value = T.gain || 1; d.t0 = .05; d.sting = true;
        const E = d.seq.ev;
        for (let i = 0, base = 0; E.length;) {
          const t = d.t0 + (base + E[i].t) * d.spb;
          if (t > secs) break;
          playEvent(d, E[i], t);
          if (++i >= E.length) { if (sting) break; i = d.seq.loopIdx; base += d.seq.len - d.seq.loopAt; }
        }
        decks.push(d);
      },
      primeSfx(name, at, opts) {
        const def = SFX[name], out = gain(opts && opts.vol != null ? opts.vol : 1);
        out.connect(sfxBus);
        V = { t: at, p: 1, out, end: at, n: [out], sfx: true };
        def(); const v = V; V = null; live.push(v);
        return v.end - at;
      },
    };
  },
};

export default Sound;
