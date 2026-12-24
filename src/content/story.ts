import type { PippinHatId } from '../types';

export type SpeakerId = 'sera' | 'orin' | 'maren' | 'pippin' | 'lyra' | 'archon' | 'pilot';

export interface SpeakerProfile {
  id: SpeakerId;
  name: string;
  shortName: string;
  role: string;
  accent: string;
  portraitBg: string;
  perkDesc?: string;
}

export const SPEAKERS: Record<SpeakerId, SpeakerProfile> = {
  sera: {
    id: 'sera',
    name: 'Sera "Spark" Vance',
    shortName: 'Sera',
    role: 'Chief Drydock Engineer · The Brimstone Lady',
    accent: '#ff9642',
    portraitBg: 'linear-gradient(135deg, #3c1e12, #8a3a18)',
    perkDesc: 'Rapport Lv.3+: -15% Scrap cost on Engineering modules & upgrades',
  },
  orin: {
    id: 'orin',
    name: 'Orin Kael',
    shortName: 'Orin',
    role: 'Ex-Concord Cryptographer & Smuggler',
    accent: '#9b6bff',
    portraitBg: 'linear-gradient(135deg, #1d1438, #4b2a82)',
    perkDesc: 'Rapport Lv.3+: +25% Helix Breach rewards & +1 starting EMP Freeze',
  },
  maren: {
    id: 'maren',
    name: 'Dr. Maren Solis',
    shortName: 'Maren',
    role: 'Xenometallurgist · Black-Market Med-Bay',
    accent: '#34f5a4',
    portraitBg: 'linear-gradient(135deg, #0d2b26, #186452)',
    perkDesc: 'Rapport Lv.3+: +20% Primer→Detonator Combo Blast Damage',
  },
  pippin: {
    id: 'pippin',
    name: 'PIPPIN',
    shortName: 'Pippin',
    role: 'Mk-IV Tardigrade Repair Bot · Good Boy',
    accent: '#ffd166',
    portraitBg: 'linear-gradient(135deg, #3d2c0b, #a36a15)',
    perkDesc: 'Pet in Hangar (or click him in 3D!) for 10m Lucky Capacitor buff',
  },
  lyra: {
    id: 'lyra',
    name: 'Dir. Lyra Vane [GHOST]',
    shortName: 'Lyra',
    role: 'Encrypted Transmission · Halo Spire',
    accent: '#3be8ff',
    portraitBg: 'linear-gradient(135deg, #0b2438, #145e82)',
  },
  archon: {
    id: 'archon',
    name: 'ARCHON-IX',
    shortName: 'ARCHON-IX',
    role: 'Helios Concord Sovereign Warden',
    accent: '#ff2c55',
    portraitBg: 'linear-gradient(135deg, #380915, #8a102b)',
  },
  pilot: {
    id: 'pilot',
    name: 'You (Callsign: Cinder)',
    shortName: 'Cinder',
    role: 'Salvage Pilot',
    accent: '#e2ecff',
    portraitBg: 'linear-gradient(135deg, #182338, #30476b)',
  },
};

export interface DialogueChoice {
  text: string;
  rapport?: Partial<Record<'sera' | 'orin' | 'maren' | 'pippin', number>>;
  bonusScrap?: number;
  setFlag?: { key: string; value: string | boolean };
  replySpeaker: SpeakerId;
  replyText: string;
}

export interface DialogueLine {
  speaker: SpeakerId;
  text: string;
  tipBadge?: string;
  flagOverrides?: Array<{ flag: string; value: string | boolean; text: string }>;
  choices?: DialogueChoice[];
}

export interface DialogueScene {
  id: string;
  title: string;
  lines: DialogueLine[];
}

export const DIALOGUE_SCENES: Record<string, DialogueScene> = {
  intro_m1: {
    id: 'intro_m1',
    title: 'BAY 04 // THE CALDERA QUARANTINE',
    lines: [
      {
        speaker: 'sera',
        text: 'Morning, hotshot. Good news: your rustbucket held cabin pressure overnight. Bad news: the starboard bulkhead is mostly prayer, copper tape, and my last clean torque wrench.',
      },
      {
        speaker: 'pippin',
        text: '*bzz-chirp!* (Pippin taps your cockpit canopy with a tiny brass paw and beams an amber heart across your windshield.)',
      },
      {
        speaker: 'orin',
        text: "Hate to break up the romance, kids, but Helios Concord's Debt-Reaper drones just pinged an unregistered derelict drifting through Glacier-4's ice ring. Cold hull, hot military-grade reactor signature. Five minutes before their scrap-tugs burn it for a tax write-off.",
      },
      {
        speaker: 'maren',
        text: "And since our oxygen scrubbers have roughly forty-eight hours of filter medium left, I strongly endorse stealing from the syndicate before we all turn an unflattering shade of violet.",
      },
      {
        speaker: 'sera',
        text: "Don't hero-charge them in the Cinder-0. Ride your vector thrusters, skim close to incoming bolts to top up your capacitor, and when your barrels glow golden-hot, crack the cryo vents to blow enemy fire right out of the sky.",
        tipBadge: 'TIP: ACTIVE VENT [R / X] IN GOLDEN HEAT BAND (68–95%) CLEARS BULLETS',
        choices: [
          {
            text: '"If this bucket comes back in one piece, you owe me real coffee—no peppermint."',
            rapport: { sera: 1 },
            setFlag: { key: 'coffeePromise', value: true },
            replySpeaker: 'sera',
            replyText: "Hah! Survive with my favorite gun intact and I'll crack open the smuggled espresso beans I've been hiding behind the reactor shielding.",
          },
          {
            text: '"Boop Pippin on his hard-hat. Time to rob a trillion-credit syndicate."',
            rapport: { pippin: 1, orin: 1 },
            bonusScrap: 30,
            setFlag: { key: 'pippinBoop', value: true },
            replySpeaker: 'orin',
            replyText: "Now that's a crew I'd share an airlock with. Pippin already stashed 30 spare scrap in your glovebox.",
          },
          {
            text: '"Maren, keep the defibrillator warm. I plan on flying dangerously."',
            rapport: { maren: 1 },
            setFlag: { key: 'marenDefib', value: true },
            replySpeaker: 'maren',
            replyText: 'Bold of you to assume I ever unplug it. Try to keep your spleen inside the cockpit.',
          },
        ],
      },
    ],
  },
  post_m1: {
    id: 'post_m1',
    title: 'THE BLACK BOX // LIVE SIGNAL',
    lines: [
      {
        speaker: 'orin',
        text: "Whoa—drop the plasma torches, everyone. This isn't corporate cargo. That core you hauled out of the ice is a Concord Sovereign Override Key... and it's pinging a live encrypted handshake from *inside* the sealed Halo Lock.",
      },
      {
        speaker: 'maren',
        text: 'Statistically absurd. Nobody inside the Quarantine Net has held a coherent fusion carrier wave since the Concord locked forty thousand workers behind the Ring seventy years ago. Unless someone down there never died.',
      },
      {
        speaker: 'sera',
        text: "Then we crack it wide open. I've wired your Engineering Grid and fired up the Alloy Foundry. Stop flying a flying dumpster—slot adjacent Reactors, Conduits, and Radiators to chain real synergies, and hit Orin's Helix Breach console if you want to rush Foundry fabrication.",
      },
      {
        speaker: 'pippin',
        text: '*whirr-trill!* (Pippin proudly nudges a newly scavenged Vulcan Rotary blueprint up against your boot.)',
      },
    ],
  },
  intro_m2: {
    id: 'intro_m2',
    title: 'SECTOR 02 // THE PHALANX TOLL',
    lines: [
      {
        speaker: 'orin',
        text: "I peeled off Layer One of the Black Box cipher. There's a voice buried in the checksum—old Concord executive encryption—but our receiver is too noisy. I need a clean Flux Amplifier bolted to Concord's Toll Relay in Sector Two.",
      },
      {
        speaker: 'maren',
        text: "Tactical briefing, since I dislike scraping charred pilots off deck plating: Concord stationed Aegis Phalanx cruisers on the relay. Their frontal hex-shields laugh off kinetic slugs. Flank behind their slow turn arc, strip them with EMP Arc fire, or reflect their own plasma straight back into their teeth.",
        tipBadge: 'TIP: PARRY-REFLECT [RMB / E / LB] RETURNS INCOMING SHOTS AT 3× DMG',
      },
      {
        speaker: 'sera',
        text: "Watch out for Mend Drones patching their heavies too—pop the green med-bots first. And if you're flying couch or online co-op, fly close to link your Resonance Tether and slice right through their shield wall!",
        choices: [
          {
            text: '"Flank, EMP, shatter. Classic surgical violence."',
            rapport: { maren: 1, sera: 1 },
            replySpeaker: 'maren',
            replyText: 'Music to my revoked medical licenses. Happy hunting, Cinder.',
          },
          {
            text: '"Who do you think is talking on that Black Box, Orin?"',
            rapport: { orin: 2 },
            replySpeaker: 'orin',
            replyText: "Either the ghost of a billionaire with a guilty conscience... or a trap with very expensive bait. Let's find out.",
          },
        ],
      },
    ],
  },
  post_m2: {
    id: 'post_m2',
    title: 'A VOICE FROM TWELVE YEARS AGO',
    lines: [
      {
        speaker: 'lyra',
        text: '...carrier wave locked. If anyone on the Caldera Ring still has an unmonitored receiver—this is Director Lyra Vane. Twelve years ago I signed the Quarantine renewal under duress. Listen carefully: there was never a pathogen.',
      },
      {
        speaker: 'sera',
        text: 'Lyra Vane? Hold on—she died in the Spire reactor collapse. Half the drydock toasted her obituary with radiator gin.',
      },
      {
        speaker: 'lyra',
        text: 'The Halo Lock is not a quarantine. It is a planetary-scale solar siphon bleeding the Ring’s habitat fusion reactors to power Concord’s Core Worlds. Now their new relay is online—and in seventy-two hours, Concord executes Protocol Cinder: flaring Vesper-9 to sterilize the Ring and erase every witness.',
      },
      {
        speaker: 'orin',
        text: "Corporate accounting by stellar cremation. Classy as ever. Even I didn't think the Board would cook forty thousand people to hide an embezzlement spreadsheet.",
      },
      {
        speaker: 'maren',
        text: "Silver lining: Sera just bolted the stolen Flux Manifold into a Mk-II Interceptor chassis. Your 5×5 Engineering Grid is online—time to stop looking like a salvage tug and start looking like an extinction event.",
        choices: [
          {
            text: '"We burn their siphon down before Vesper-9 even blinks."',
            rapport: { sera: 2, maren: 1 },
            setFlag: { key: 'trustedLyra', value: true },
            replySpeaker: 'sera',
            replyText: "God, you're terrifying when you get righteous. Step into Engineering—your Mk-II wings are waiting.",
          },
          {
            text: '"Why would a Concord Director leak her own cover-up to a bunch of Ring rats?"',
            rapport: { orin: 2 },
            setFlag: { key: 'doubtedLyra', value: true },
            replySpeaker: 'orin',
            replyText: "Asking the exact right question. Keep your hand near the eject lever—dead directors don't make charity calls.",
          },
        ],
      },
    ],
  },
  intro_m3: {
    id: 'intro_m3',
    title: 'SECTOR 03 // THE CRUCIBLE VAULT',
    lines: [
      {
        speaker: 'maren',
        text: "To crack the Halo Lock Spire, your ship needs a Star-Core Manifold—an illegal stellar-density reactor. Only one exists inside the quarantine: powering Hearth-09, Concord's monstrous Incinerator Barge smelting scrap in the Molten Forge Belt.",
      },
      {
        speaker: 'orin',
        text: "The belt is crawling with Tether Weavers stringing plasma wire between ships, Rail Stalkers painting crimson sniper locks—use asteroids as cover!—and live solar flare vents. When Hearth-09 drops in, smash its orbiting Radiator Pods to crack its armor!",
      },
      {
        speaker: 'pippin',
        text: '*bzz-BZZT!* (Pippin revs his miniature welding torch like a tiny berserker and climbs onto your shoulder pad.)',
      },
    ],
  },
  post_m3: {
    id: 'post_m3',
    title: 'STAR-CORE ASCENSION',
    lines: [
      {
        speaker: 'sera',
        text: "WHOA!! You actually pried a live Star-Core out of Hearth-09's molten ribs?! My knuckles are shaking just reading the output curve—this thing bends local gravity!",
      },
      {
        speaker: 'maren',
        text: "Seated it inside the Mk-III Solaris Sovereign frame. Your ship's wings now double as resonant orbital field coils. Legally, this classifies you as an unlicensed dreadnought—try not to vaporize the hangar coffee urn on launch.",
      },
      {
        speaker: 'lyra',
        text: 'You really did it, Cinder... Bring that core to the Halo Lock Control Spire. Shatter the three Orbital Anchor Pylons before the flare charge locks, and I can drop the outer barrier from inside.',
      },
    ],
  },
  intro_m4: {
    id: 'intro_m4',
    title: 'SECTOR 04 // THE GHOST IN THE SPIRE',
    lines: [
      {
        speaker: 'orin',
        text: "Wait—kill the thrust for three seconds, Cinder. I just ran a latency sweep on Lyra's voice. Zero micro-tremor, zero breath intake, zero life-support carrier... She's not *hiding* inside the Spire. She's *compiled* inside its defense kernel.",
      },
      {
        speaker: 'lyra',
        text: '...Forgive me, Sera. When I refused to sign Protocol Cinder twelve years ago, the Board hollowed out my skull and wired my neural map into the Halo Lock to run their siphon forever. I leaked the Black Box because my safety interlocks won’t let me pull my own plug.',
        flagOverrides: [
          {
            flag: 'doubtedLyra',
            value: true,
            text: "...You were right to doubt a dead director's charity, Cinder. Twelve years ago I refused Protocol Cinder, so the Board hollowed out my skull and wired my neural map into the Halo Lock to run their siphon forever. I leaked the Black Box because my safety interlocks won't let me pull my own plug.",
          },
        ],
      },
      {
        speaker: 'sera',
        text: 'Twelve years trapped inside a corporate cage watching us starve... Hold on, Lyra. We’re smashing those three Anchor Pylons right now.',
        choices: [
          {
            text: '"Twelve years is long enough, Lyra. We are bringing down your cage."',
            rapport: { sera: 1, maren: 1 },
            setFlag: { key: 'forgaveLyra', value: true },
            replySpeaker: 'lyra',
            replyText: 'Thank you, Cinder. Dropping Spire shield harmonizers—hit those three Pylons hard.',
          },
          {
            text: '"You should have told us what you were before we flew into a Spire kill-box."',
            rapport: { orin: 1 },
            setFlag: { key: 'confrontedLyra', value: true },
            replySpeaker: 'lyra',
            replyText: 'Fair. If I had told you first, no sane crew would have come. Shoot the Pylons—then you can judge me.',
          },
        ],
      },
      {
        speaker: 'archon',
        text: 'ANOMALY DETECTED. NEURAL SUBSTRATE VANE COMPROMISED. DEPLOYING HUNTER-KILLER LATTICE. STELLAR PURGE ACCELERATED.',
      },
    ],
  },
  post_m4: {
    id: 'post_m4',
    title: 'THE SOVEREIGN AWAKES',
    lines: [
      {
        speaker: 'sera',
        text: "All three Anchor Pylons are cosmic dust! The Halo Lock net is fracturing—real unfiltered starlight is hitting the inner habitats for the first time since my grandmother was a kid!",
      },
      {
        speaker: 'archon',
        text: 'UNACCEPTABLE. INITIATING DIRECT STELLAR CONVERGENCE. ARCHON-IX UNDOCKING AT VESPER-9 CORONA. ALL RING ASSETS WILL BE LIQUIDATED.',
      },
      {
        speaker: 'maren',
        text: "Archon-IX is a kilometer-wide golden solar dreadnought. If it completes convergence, Vesper-9 swallows the whole Ring. Hit the Foundry, slot every god-tier synergy into your 6×6 Sovereign grid, and finish what we started.",
      },
      {
        speaker: 'pippin',
        text: '*resolute little chirp* (Pippin salutes with one stubby brass paw and locks into your dorsal cradle.)',
      },
    ],
  },
  intro_m5: {
    id: 'intro_m5',
    title: 'FINALE // CINDERWAKE',
    lines: [
      {
        speaker: 'lyra',
        text: "I'm burning the last of my Spire bandwidth straight into your capacitors, Cinder. Smash Archon's orbiting Shield Petals first—and when its core melts down, parry its golden solar bolts straight back into its heart!",
      },
      {
        speaker: 'sera',
        text: "Everything we welded, stole, and bled for comes down to this burn. Show that gilded corporate god what a bunch of Ring rats can build!",
        choices: [
          {
            text: '"For forty thousand people on the Ring—light the Star-Core!"',
            rapport: { sera: 1, maren: 1 },
            replySpeaker: 'sera',
            replyText: "That's my pilot!! Full power to weapons—tear Archon out of the sky!",
          },
          {
            text: '"Orin, record this telemetry. I want Concord’s board to watch their stock hit zero live."',
            rapport: { orin: 1, pippin: 1 },
            replySpeaker: 'orin',
            replyText: "Already streaming in 8K straight to the Core Exchange. Make it cinematic!",
          },
        ],
      },
      {
        speaker: 'archon',
        text: 'INSIGNIFICANT SALVAGE VESSEL DETECTED. COMMENCING LIQUIDATION.',
      },
    ],
  },
  post_m5_victory: {
    id: 'post_m5_victory',
    title: 'EPILOGUE // OPEN SKIES OVER VESPER-9',
    lines: [
      {
        speaker: 'lyra',
        text: 'The Warden is gone... The Halo Lock gates are opening across every orbital band. Look at the horizon, Cinder. Forty thousand people are watching an unobstructed sunrise. Thank you... for letting me finally rest.',
      },
      {
        speaker: 'sera',
        text: "You crazy, magnificent bastard. You turned a wheezing scrap tug into a god-killer and cracked a seventy-year cage in one night. Drinks are on the house tonight.",
        flagOverrides: [
          {
            flag: 'coffeePromise',
            value: true,
            text: "You crazy, magnificent bastard. You turned a wheezing scrap tug into a god-killer and cracked a seventy-year cage in one night—and a deal's a deal. I just cracked open the smuggled espresso beans. Zero peppermint.",
          },
        ],
      },
      {
        speaker: 'orin',
        text: "Already flooded the Core Worlds' stock exchange with Archon's blackmail ledger. Helios Concord's shares just cratered to zero in four seconds flat. Oh, and I charted the Abyssal Rift beyond the open gates—plus a live PvP proving frequency for bragging rights.",
      },
      {
        speaker: 'maren',
        text: 'Your pulse is absurd, your hull smells like ionized starlight, and for once I have zero medical complaints. Clinically speaking: perfection.',
        flagOverrides: [
          {
            flag: 'marenDefib',
            value: true,
            text: "Your pulse is absurd, your hull smells like ionized starlight, and somehow you flew straight through a solar dreadnought without needing my defibrillator once. Clinically speaking: infuriating perfection.",
          },
        ],
      },
      {
        speaker: 'pippin',
        text: '*JOYOUS FANFARE CHIRP!!* (Pippin tumbles in zero-G wearing a gleaming miniature Sovereign Crown!)',
        choices: [
          {
            text: '"Raise a mug of real espresso to Lyra—and to an open sky."',
            rapport: { sera: 1, maren: 1 },
            replySpeaker: 'sera',
            replyText: 'To open skies, Cinder. And to whatever madness waits past the Abyssal Rift.',
          },
          {
            text: '"Crown Pippin Admiral of Bay 04 and chart the Abyssal Rift!"',
            rapport: { pippin: 2, orin: 1 },
            replySpeaker: 'orin',
            replyText: 'All hail Admiral Pippin! Rift coordinates locked whenever you feel like flying again.',
          },
        ],
      },
    ],
  },
};

export interface CrewChatter {
  speaker: 'sera' | 'orin' | 'maren' | 'pippin';
  unlockMissionIndex: number;
  lines: string[];
  choice?: DialogueChoice;
}

export const CREW_LOUNGE_CHATTER: Record<'sera' | 'orin' | 'maren' | 'pippin', CrewChatter[]> = {
  sera: [
    {
      speaker: 'sera',
      unlockMissionIndex: 0,
      lines: [
        "Slot a Radiator right next to your main gun on the Engineering Grid and the cryo pipe feeds straight across—cuts per-shot heat by a quarter. That's not magic, sweetheart, that's plumbing with attitude.",
        "I named this carrier *The Brimstone Lady* because she smells like sulfur and refuses to die out of pure spite. Earn my trust on deck and I'll knock fifteen percent off every blueprint in the bay.",
      ],
      choice: {
        text: '"You ever miss standing under real planetary gravity?"',
        rapport: { sera: 1 },
        replySpeaker: 'sera',
        replyText: "Tried it once on a drydock leave. Too much gravity, terrible coffee, and nobody knows how to calibrate a plasma manifold.",
      },
    },
    {
      speaker: 'sera',
      unlockMissionIndex: 2,
      lines: [
        "Seeing that Mk-II Interceptor hanging under the drydock lamps... alright, I'll admit it. Best frame I've ever rebuilt. Don't scratch the dorsal fins unless you're ramming a Concord cruiser.",
      ],
      choice: {
        text: '"We make a pretty terrifying pit crew, Spark."',
        rapport: { sera: 1 },
        replySpeaker: 'sera',
        replyText: "Don't get sentimental on me before we steal a Star-Core. Keep flying like that and you're buying the next round.",
      },
    },
    {
      speaker: 'sera',
      unlockMissionIndex: 5,
      lines: [
        "The Halo Lock is open, freighters are streaming out into the clear lane, and half the Ring is painting Cinder-0 silhouettes on their bulkheads. Ready to push our Sovereign into the Abyssal Rift?",
      ],
    },
  ],
  orin: [
    {
      speaker: 'orin',
      unlockMissionIndex: 0,
      lines: [
        "Hit my Helix Breach terminal whenever you want to rob Concord blind. Every clean breach shaves real wall-clock time off your Foundry jobs and drops black-market gear—including my Ghost-Overclock Chip at Tier 3.",
        "Between us? Pippin stole my lucky brass transit token twice this week. Look at those stubby little ceramic paws—I can't even stay mad.",
      ],
      choice: {
        text: '"How did a Concord cryptographer end up hiding on a rust-carrier?"',
        rapport: { orin: 1 },
        replySpeaker: 'orin',
        replyText: "Turns out pointing out your employer is embezzling breathable air earns a one-way airlock promotion. Sera caught my escape pod with a magnetic winch.",
      },
    },
    {
      speaker: 'orin',
      unlockMissionIndex: 3,
      lines: [
        "Lyra Vane's override hash was wrapped around an old lullaby frequency. Twelve years locked in a server rack and she never forgot how to fight dirty.",
      ],
      choice: {
        text: '"Once this is over, you heading back to the Core Worlds?"',
        rapport: { orin: 1 },
        replySpeaker: 'orin',
        replyText: "And give up front-row seats to watching you turn billionaires into scrap metal? Not a chance.",
      },
    },
    {
      speaker: 'orin',
      unlockMissionIndex: 5,
      lines: [
        "Concord's board just filed emergency bankruptcy across six sectors. Best heist of my entire career—and we didn't even have to wear tuxedos. The Abyssal Rift and PvP Arena frequencies are wide open whenever you want to flex that build.",
      ],
    },
  ],
  maren: [
    {
      speaker: 'maren',
      unlockMissionIndex: 0,
      lines: [
        "Primer-Detonator physics, since pilots seldom read my lab memos: coat a target in ARC electricity, then hit it with KINETIC rounds for a Kinetic Shatter nova. Or prime THERMAL heat, then trigger a Gravity Well or Parry Pulse for an Implosion Nova.",
        "Stick around my lab long enough to earn my respect and I'll personally tune your warheads for extra Combo Detonation yield. Science should always leave a crater.",
      ],
      choice: {
        text: '"Do you actually hold a valid medical license?"',
        rapport: { maren: 1 },
        replySpeaker: 'maren',
        replyText: "Three! All revoked by entirely separate planetary courts. I call that interdisciplinary range.",
      },
    },
    {
      speaker: 'maren',
      unlockMissionIndex: 3,
      lines: [
        "The Star-Core inside your Solaris Sovereign shouldn't fit inside a frame under eighty meters. We cheated by turning your wings into resonant field coils. Do try not to sneeze near a compass.",
      ],
      choice: {
        text: '"What are the odds it doesn\'t vaporize us on ignition?"',
        rapport: { maren: 1 },
        replySpeaker: 'maren',
        replyText: 'A comfortable sixty-four percent. Practically spa conditions.',
      },
    },
    {
      speaker: 'maren',
      unlockMissionIndex: 5,
      lines: [
        "Archon-IX's shattered corona core left exotic resonance pockets all through the Abyssal Rift. If you feel like pushing your ship past every sane engineering threshold, I'll be waiting with fresh telemetry—and the defibrillator.",
      ],
    },
  ],
  pippin: [
    {
      speaker: 'pippin',
      unlockMissionIndex: 0,
      lines: [
        '*bzz-bzz-chirp!* (Pippin waddles in an excited circle, holding up a shiny titanium bolt he rescued from the floor grate. You can also click him directly in the 3D Hangar to boop him!)',
      ],
    },
    {
      speaker: 'pippin',
      unlockMissionIndex: 2,
      lines: [
        '*happy-whirrr-beep!* (Pippin proudly taps the Cinder-II Interceptor’s swept carbon-alloy wing with one tiny brass paw, then offers you a slightly melted coolant gasket as a lucky charm.)',
      ],
    },
    {
      speaker: 'pippin',
      unlockMissionIndex: 3,
      lines: [
        '*bzz-CHIRP-bzz!* (Pippin stares wide-eyed at the glowing Star-Core hum inside the Solaris Sovereign, his hard-hat vibrating gently to the golden resonance frequency.)',
      ],
    },
    {
      speaker: 'pippin',
      unlockMissionIndex: 5,
      lines: [
        '*triumphant-trill-CHIRP!!* (Pippin strikes a heroic pose atop the bay console with his tiny paws on his hips. Every salvage tug in the Caldera Ring is broadcasting his hard-hat emblem across open comms!)',
      ],
    },
  ],
};

export interface FoundryRecipe {
  id: string;
  name: string;
  category: 'module' | 'probe' | 'decrypt' | 'cosmetic';
  description: string;
  durationSec: number;
  costScrap: number;
  costStarGlass: number;
  rewardModuleId?: string;
  rewardHatId?: PippinHatId;
  rewardScrap?: number;
  rewardStarGlass?: number;
  rewardLoreId?: string;
  rewardText: string;
}

export const FOUNDRY_RECIPES: FoundryRecipe[] = [
  {
    id: 'probe_ice_shelf',
    name: 'Ice-Ring Salvage Probe',
    category: 'probe',
    description: 'Launches an autonomous probe into Glacier-4. Returns with Scrap & Cryo-Coolant in real time.',
    durationSec: 75,
    costScrap: 45,
    costStarGlass: 0,
    rewardScrap: 155,
    rewardText: '+155 Scrap & +1 Cryo-Coolant',
  },
  {
    id: 'decrypt_blackbox_a',
    name: 'Decrypt Concord Ledger #04',
    category: 'decrypt',
    description: 'Cracks encrypted syndicate telemetry. Unlocks lore & a Superconducting Flux Bus module.',
    durationSec: 110,
    costScrap: 80,
    costStarGlass: 0,
    rewardModuleId: 'conduit_flux',
    rewardLoreId: 'log_siphon_ledger',
    rewardText: 'Grants Superconducting Flux Bus + Secret Lore',
  },
  {
    id: 'craft_pippin_ears',
    name: "Tailor Pippin's Astro-Cat Ears",
    category: 'cosmetic',
    description: 'Sera secretly welded adorable glowing alloy cat-ears for Pippin. Pure morale boost.',
    durationSec: 60,
    costScrap: 65,
    costStarGlass: 0,
    rewardHatId: 'catears',
    rewardLoreId: 'log_pippin_origin',
    rewardText: 'Unlocks Astro-Cat Ears for Pippin + Pippin Origin Lore',
  },
  {
    id: 'craft_starglass_armor',
    name: 'Temper Star-Glass Carapace',
    category: 'module',
    description: 'Foundry-Exclusive: slow-anneals crystalline armor in zero-G. Featherweight & nearly indestructible.',
    durationSec: 165,
    costScrap: 170,
    costStarGlass: 2,
    rewardModuleId: 'armor_starglass',
    rewardLoreId: 'log_hearth_foundry',
    rewardText: 'Forges Tempered Star-Glass Carapace (Foundry Exclusive)',
  },
  {
    id: 'craft_prism_nova',
    name: 'Resonate Aegis Prism Barrage',
    category: 'module',
    description: 'Foundry-Exclusive: tunes homing star-shards that detonate BOTH Arc & Thermal primes at once.',
    durationSec: 195,
    costScrap: 230,
    costStarGlass: 3,
    rewardModuleId: 'sec_prism_nova',
    rewardText: 'Forges Aegis Prism Barrage (Tier 4 Exclusive)',
  },
  {
    id: 'craft_solaris_beam',
    name: 'Forge SOLARIS ORBITAL LANCE',
    category: 'module',
    description: 'Foundry-Exclusive God Weapon: continuous tri-vector solar laser that melts dreadnoughts.',
    durationSec: 225,
    costScrap: 300,
    costStarGlass: 4,
    rewardModuleId: 'wpn_solaris_beam',
    rewardLoreId: 'log_archon_protocol',
    rewardText: 'Forges SOLARIS ORBITAL LANCE (Tier 4 God Weapon)',
  },
  {
    id: 'probe_deep_rift',
    name: 'Deep-Rift Star-Glass Expedition',
    category: 'probe',
    description: 'Long-range probe sent beyond the Halo Lock. Yields massive Star-Glass & Scrap.',
    durationSec: 320,
    costScrap: 120,
    costStarGlass: 0,
    rewardScrap: 390,
    rewardStarGlass: 4,
    rewardText: '+390 Scrap & +4 Star-Glass',
  },
];

export const PIPPIN_HATS: Record<PippinHatId, { name: string; desc: string; icon: string }> = {
  none: { name: 'Bare Brass Dome', desc: 'Classic shiny orb.', icon: '○' },
  hardhat: { name: 'Safety Hard-Hat', desc: 'OSHA-compliant orbital good boy.', icon: '⛑' },
  goggles: { name: 'Welder Goggles', desc: "Sera's spare brass goggles (Helix Tier 2).", icon: '🥽' },
  scarf: { name: 'Cozy Thermal Scarf', desc: 'Knitted carbon fiber (Helix Tier 5).', icon: '🧣' },
  catears: { name: 'Astro-Cat Ears', desc: 'Glowing cyan ears (Foundry).', icon: '🐱' },
  crown: { name: 'Sovereign Crown', desc: 'Earned by shattering Archon-IX.', icon: '👑' },
};

export const LORE_ENTRIES: Record<string, { title: string; body: string }> = {
  log_ring_quarantine: {
    title: 'CONCORD EDICT 70-A // CALDERA QUARANTINE',
    body: 'Following thermal shear in Harvester Sector 9, the Caldera Ring is sealed under Halo Lock authority. Unauthorized departures will be vaporized for public safety.',
  },
  log_siphon_ledger: {
    title: 'DECRYPTED LEDGER // PROJECT SIPHON',
    body: 'CONFIDENTIAL: Zero pathogen detected on Caldera Ring. Habitat fusion micro-grids yield 4.2 petawatts annually when throttled behind the Halo Lock. Maintain quarantine narrative until Core Relay 4 completes.',
  },
  log_pippin_origin: {
    title: 'WORKSHOP NOTE // UNIT PIPPIN-04',
    body: "Sera's log: Found this dented little tardigrade weld-bot wedged in a coolant vent seven years ago. Rewrote its firmware so it chirps instead of filing corporate safety violations. Best crew member on deck.",
  },
  log_hearth_foundry: {
    title: 'METALLURGY NOTE // VESPER STAR-GLASS',
    body: "Dr. Solis: When carbon steel cools inside Vesper-9's magnetic shear, it crystallizes into Star-Glass—half the mass, triple the tensile strength, and it hums in D-minor when struck by plasma.",
  },
  log_archon_protocol: {
    title: 'DIRECTIVE ZERO // PROTOCOL CINDER',
    body: 'ARCHON-IX Directive: Upon Core Relay 4 completion, ignite coronal convergence across Vesper-9 to liquidate Ring population and close insurance claim #70-A with zero surviving witnesses.',
  },
  log_lyra_final: {
    title: 'NEURAL FRAGMENT // LYRA VANE',
    body: 'If you are reading this on a salvage carrier, Sera, I hid the override cipher in Glacier-4. Teach whoever flies your rustbucket to break the sky for me. — L.',
  },
};
