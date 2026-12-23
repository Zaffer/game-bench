import type { PippinHatId } from '../types';

export type SpeakerId = 'sera' | 'orin' | 'maren' | 'pippin' | 'lyra' | 'archon' | 'pilot';

export interface SpeakerProfile {
  id: SpeakerId;
  name: string;
  role: string;
  accent: string;
  portraitBg: string;
  monogram: string;
}

export const SPEAKERS: Record<SpeakerId, SpeakerProfile> = {
  sera: {
    id: 'sera',
    name: 'Sera "Spark" Vance',
    role: 'Chief Drydock Engineer · The Brimstone Lady',
    accent: '#ff9642',
    portraitBg: 'linear-gradient(135deg, #3c1e12, #8a3a18)',
    monogram: 'SV',
  },
  orin: {
    id: 'orin',
    name: 'Orin Kael',
    role: 'Signal Cryptographer & Smuggler',
    accent: '#9b6bff',
    portraitBg: 'linear-gradient(135deg, #1d1438, #4b2a82)',
    monogram: 'OK',
  },
  maren: {
    id: 'maren',
    name: 'Dr. Maren Solis',
    role: 'Xenometallurgist · Med-Bay',
    accent: '#34f5a4',
    portraitBg: 'linear-gradient(135deg, #0d2b26, #186452)',
    monogram: 'MS',
  },
  pippin: {
    id: 'pippin',
    name: 'PIPPIN',
    role: 'Mk-IV Tardigrade Repair Bot · Good Boy',
    accent: '#ffd166',
    portraitBg: 'linear-gradient(135deg, #3d2c0b, #a36a15)',
    monogram: '🐾',
  },
  lyra: {
    id: 'lyra',
    name: 'Dir. Lyra Vane [GHOST]',
    role: 'Encrypted Transmission · Halo Spire',
    accent: '#3be8ff',
    portraitBg: 'linear-gradient(135deg, #0b2438, #145e82)',
    monogram: 'LV',
  },
  archon: {
    id: 'archon',
    name: 'ARCHON-IX',
    role: 'Helios Concord Sovereign Warden',
    accent: '#ff2c55',
    portraitBg: 'linear-gradient(135deg, #380915, #8a102b)',
    monogram: 'IX',
  },
  pilot: {
    id: 'pilot',
    name: 'You (Callsign: Cinder)',
    role: 'Salvage Pilot',
    accent: '#e2ecff',
    portraitBg: 'linear-gradient(135deg, #182338, #30476b)',
    monogram: 'C0',
  },
};

export interface DialogueChoice {
  text: string;
  rapport?: Partial<Record<'sera' | 'orin' | 'maren' | 'pippin', number>>;
  bonusScrap?: number;
  replySpeaker: SpeakerId;
  replyText: string;
}

export interface DialogueLine {
  speaker: SpeakerId;
  text: string;
  emotion?: string;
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
    title: 'SECTOR 01 // ICE SHELF SALVAGE',
    lines: [
      {
        speaker: 'sera',
        text: 'Morning, hotshot. Good news: your tug held pressure overnight. Bad news: the starboard weld is mostly optimism and copper tape.',
      },
      {
        speaker: 'pippin',
        text: '*bzz-chirp!* (Pippin taps your cockpit canopy with a tiny wrench and flashes a proud amber heart.)',
      },
      {
        speaker: 'orin',
        text: "Concord's Debt-Reaper drones just tagged an unregistered derelict drifting out in Glacier-4's ice ring. Half-frozen, pristine reactor signature. If we don't scoop it in ten minutes, the syndicate melts it for tax write-offs.",
      },
      {
        speaker: 'sera',
        text: "Don't hero-charge them in this rustbucket. Use your thrusters, graze their fire to charge your capacitor, and if your gun runs hot—tap Active Vent instead of melting my favorite barrel.",
        choices: [
          {
            text: '"If this bucket blows up, you owe me real coffee."',
            rapport: { sera: 1 },
            replySpeaker: 'sera',
            replyText: 'Deal. Survive with the paint intact and I might even leave out the industrial peppermint.',
          },
          {
            text: '"Pat Pippin on the dome. Let\'s go steal from billionaires."',
            rapport: { pippin: 1, orin: 1 },
            bonusScrap: 25,
            replySpeaker: 'orin',
            replyText: "Now that's the spirit. Pippin already stashed a spare 25 scrap in your cupholder.",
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
        text: "Whoa—stop welding, everyone. This isn't corporate salvage. That core you hauled back is a Concord Sovereign Override Key... and it's broadcasting a live human distress handshake from *inside* the sealed Halo Lock.",
      },
      {
        speaker: 'maren',
        text: "Statistically impossible. Nobody inside the Quarantine Net has had live fusion comms since the Concord locked us in seventy years ago. Unless someone down there never died.",
      },
      {
        speaker: 'sera',
        text: "Then we crack it open. I've unlocked our Engineering Grid and the Alloy Foundry. Strip that junk gun off your tug, wire some real synergies around your reactor, and check Orin's Helix Breach terminal if you want to speed up our decryption.",
      },
      {
        speaker: 'pippin',
        text: '*whirr-trill!* (Pippin rolls out a freshly polished Shield Deflector coil and nudges your shin.)',
      },
    ],
  },
  intro_m2: {
    id: 'intro_m2',
    title: 'SECTOR 02 // THE PHALANX TOLL',
    lines: [
      {
        speaker: 'orin',
        text: "I cracked Layer One of the Black Box. To read the voice inside, I need a clean Flux Amplifier—and the nearest one is bolted to Concord's Toll Relay in Sector Two.",
      },
      {
        speaker: 'maren',
        text: "A warning: Concord deployed Aegis Phalanx cruisers around the relay. Their frontal hex-shields will laugh at brute force. Flank their rear arcs, strip them with EMP Arc fire, or parry their own bolts right back down their throats.",
      },
      {
        speaker: 'sera',
        text: "Also, if you've got a friend on the couch or online, link up your hulls! Flying close fires up a Resonance Tether—drag that plasma beam right through a Phalanx squad and watch them pop like champagne.",
      },
    ],
  },
  post_m2: {
    id: 'post_m2',
    title: 'A VOICE FROM TWELVE YEARS AGO',
    lines: [
      {
        speaker: 'lyra',
        text: '...signal locked. If anyone on the Ring hears this—this is Director Lyra Vane. Twelve years ago I signed the Quarantine renewal under duress. Listen to me: there was never a plague.',
      },
      {
        speaker: 'sera',
        text: 'Lyra Vane? Wait—she died in the Spire collapse. We toasted her obituary with radiator gin.',
      },
      {
        speaker: 'lyra',
        text: 'The Halo Lock is not a quarantine. It is a solar siphon draining the Ring’s habitat reactors to feed the Core Worlds. And in seventy-two hours, Concord executes Protocol Cinder—flaring Vesper-9 to sterilize the Ring and erase the ledger.',
      },
      {
        speaker: 'maren',
        text: "Charming. Corporate accounting via stellar incineration. On the bright side, Sera just finished the Mk-II Interceptor chassis upgrade. Time to stop looking like a garbage truck and start looking like a problem.",
        choices: [
          {
            text: '"We burn the siphon before it burns us."',
            rapport: { sera: 1, maren: 1 },
            replySpeaker: 'sera',
            replyText: "God, I like you when you're furious. Hop into the Engineering Bay—your Mk-II 5×5 grid is live.",
          },
          {
            text: '"Can we really trust a dead Concord director?"',
            rapport: { orin: 2 },
            replySpeaker: 'orin',
            replyText: "Never trust a suit—especially a ghost suit. Still, the thermal readings on Vesper-9 don't lie. The flare is real.",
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
        text: "To punch through the Halo Lock Spire, we need a Star-Core Manifold. The only one in-system is powering Hearth-09—a massive Concord Incinerator Barge smelting salvage in the Molten Forge Belt.",
      },
      {
        speaker: 'orin',
        text: "Expect Rail Stalkers painting sniper sightlines, Tether Weavers trying to bisect your hull, and Mend Drones patching up heavies. Focus the healers, dodge the red lasers, and chain your Primer→Detonator combos!",
      },
      {
        speaker: 'pippin',
        text: '*bzz-BZZT!* (Pippin straps on imaginary warpaint and revs his miniature welding torch.)',
      },
    ],
  },
  post_m3: {
    id: 'post_m3',
    title: 'STAR-CORE ASCENSION',
    lines: [
      {
        speaker: 'sera',
        text: "WHOA! You actually tore the Star-Core out of Hearth-09 while it was still glowing! My palms are sweating just looking at the telemetry. That manifold is enough to power a sovereign-class frame.",
      },
      {
        speaker: 'maren',
        text: "Installed it in the Mk-III Solaris chassis. Your hull now bends local plasma fields. Please note: legally this classifies you as an orbital weapons platform, so don't park near the coffee machine.",
      },
      {
        speaker: 'lyra',
        text: 'Thank you... Cinder. Bring that core to the Halo Control Spire. Shatter the three Orbital Anchor Pylons and I can drop the outer gate from inside.',
      },
    ],
  },
  intro_m4: {
    id: 'intro_m4',
    title: 'SECTOR 04 // SHATTER THE NET',
    lines: [
      {
        speaker: 'orin',
        text: "Something's crooked about Lyra's signal latency, Cinder. There's zero vocal tremor, zero life-support hum... Wait. I just traced the origin node. She's not *hiding* in the Spire. She's *compiled* inside it.",
      },
      {
        speaker: 'lyra',
        text: '...Forgive me. When I refused the Purge twelve years ago, Concord uploaded my neural map to run the Lock forever. I leaked the Black Box to Sera because I cannot pull my own plug. Smash the three Pylons—quickly—before the Warden wakes!',
      },
      {
        speaker: 'archon',
        text: 'ANOMALY DETECTED. NEURAL SUBSTRATE VANE COMPROMISED. DEPLOYING HUNTER-KILLER LATTICE. PURGE ACCELERATED.',
      },
    ],
  },
  post_m4: {
    id: 'post_m4',
    title: 'THE SOVEREIGN AWAKES',
    lines: [
      {
        speaker: 'sera',
        text: "All three pylons are ash—and the Halo Lock is cracking wide open! Sunlight's hitting the inner ring for the first time since my grandmother was a kid!",
      },
      {
        speaker: 'archon',
        text: 'UNACCEPTABLE. INITIATING DIRECT STELLAR CONVERGENCE. ARCHON-IX UNDOCKING AT VESPER-9 CORONA. ALL RING ASSETS WILL BE LIQUIDATED.',
      },
      {
        speaker: 'maren',
        text: "Archon-IX is a kilometer-wide solar dreadnought. Your Mk-III Solaris Sovereign is the only craft in the Ring fast enough to enter the corona and kill it before it triggers the flare. Load every god-tier synergy you've engineered.",
      },
      {
        speaker: 'pippin',
        text: '*soft resolute chirp* (Pippin salutes with one stubby paw and locks into your dorsal cradle.)',
      },
    ],
  },
  intro_m5: {
    id: 'intro_m5',
    title: 'FINALE // CINDERWAKE',
    lines: [
      {
        speaker: 'lyra',
        text: "I'm routing the last of my Spire bandwidth straight into your capacitors, Cinder. When Archon opens its radiator core, parry its solar bolts straight back into its heart!",
      },
      {
        speaker: 'sera',
        text: "Everything we welded, stole, and bled for comes down to this burn. Show that gilded tin god what a bunch of Ring rats can build.",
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
        text: 'The Warden is gone... The Halo Lock gates are opening across every sector. Look at the horizon, Cinder. Forty thousand people are seeing an unobstructed sunrise. Thank you... for letting me rest.',
      },
      {
        speaker: 'sera',
        text: "You crazy, magnificent bastard. You turned a wheezing scrap tug into a god-killer and broke a seventy-year cage in one night. Drinks are on the house—and I mean the *real* stuff from behind the reactor shielding.",
      },
      {
        speaker: 'orin',
        text: "Already flooded the Concord stock exchange with Archon's blackmail ledger. Their shares just hit absolute zero. Also, I may have booked us a private PvP arena frequency and mapped the Abyssal Rift beyond the gates.",
      },
      {
        speaker: 'maren',
        text: 'Your vital signs are absurdly elevated and your hull smells like ionized starlight. Clinically speaking: perfection.',
      },
      {
        speaker: 'pippin',
        text: '*HAPPY FANFARE CHIRP!!* (Pippin floats in a joyous somersault wearing a tiny golden Sovereign Crown!)',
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
        "If you put a Radiator right next to your main gun on the Engineering Grid, the heat pipe feeds straight across. That's not magic, sweetheart—that's plumbing with attitude.",
        "I named this carrier *The Brimstone Lady* because she smells like sulfur and refuses to die out of pure spite.",
      ],
      choice: {
        text: '"You ever miss living on a real planet?"',
        rapport: { sera: 1 },
        replySpeaker: 'sera',
        replyText: "Tried it once. Too much gravity, not enough torque wrenches. Besides, up here the stars don't blink.",
      },
    },
    {
      speaker: 'sera',
      unlockMissionIndex: 2,
      lines: [
        "Seeing that Mk-II hull in the drydock lights... alright, I'll admit it. Best frame I've ever rebuilt. Don't scratch the dorsal fins unless you're ramming a Concord cruiser.",
      ],
    },
    {
      speaker: 'sera',
      unlockMissionIndex: 5,
      lines: [
        "The Halo Lock is open, ships are streaming into the trade lanes, and half the Ring thinks you're a myth. Ready to push into the Abyssal Rift and see what else is out there?",
      ],
    },
  ],
  orin: [
    {
      speaker: 'orin',
      unlockMissionIndex: 0,
      lines: [
        "Step up to my Helix Breach console whenever you want to rob Concord blind. Every clean breach cuts real-world time off your Foundry jobs and drops black-market blueprints.",
        "Between us? Pippin stole my lucky brass token twice this week. I'm not even mad. Look at those stubby little paws.",
      ],
      choice: {
        text: '"How\'d a Concord cryptographer end up hiding on a rust-carrier?"',
        rapport: { orin: 1 },
        replySpeaker: 'orin',
        replyText: "Turns out pointing out that your employer is embezzling oxygen gets you a one-way airlock promotion. Sera caught my escape pod with a grappling winch.",
      },
    },
    {
      speaker: 'orin',
      unlockMissionIndex: 3,
      lines: [
        "Lyra Vane's neural code is older than anything Concord admits to building. She hid the kill-switch inside a lullaby hash. Cold, brilliant woman.",
      ],
    },
  ],
  maren: [
    {
      speaker: 'maren',
      unlockMissionIndex: 0,
      lines: [
        "Primer-Detonator physics, since pilots rarely read my footnotes: coat a target in ARC electricity, then hit it with KINETIC rounds for a Shatter explosion. Or prime THERMAL heat, then trigger a GRAV well or Parry Pulse for an Implosion Nova.",
        "Also, grazing enemy plasma at 200 meters per second is medically inadvisable, yet it charges your capacitor wonderfully. I support bad decisions that produce good data.",
      ],
      choice: {
        text: '"Do you actually have a medical license?"',
        rapport: { maren: 1 },
        replySpeaker: 'maren',
        replyText: "Three! All revoked by entirely different jurisdictions. That's called breadth of expertise.",
      },
    },
    {
      speaker: 'maren',
      unlockMissionIndex: 4,
      lines: [
        "The Star-Core inside your Solaris Sovereign shouldn't fit in a craft under 80 meters. We cheated by letting the ship's wings act as resonant field coils. Try not to sneeze near a magnet.",
      ],
    },
  ],
  pippin: [
    {
      speaker: 'pippin',
      unlockMissionIndex: 0,
      lines: [
        '*bzz-bzz-chirp!* (Pippin waddles in a circle, proudly presenting a shiny bolt he rescued from the floor grate.)',
      ],
    },
  ],
};

export interface FoundryRecipe {
  id: string;
  name: string;
  category: 'module' | 'probe' | 'decrypt' | 'cosmetic';
  description: string;
  durationSec: number; // Real-world seconds!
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
    rewardScrap: 145,
    rewardText: '+145 Scrap & +1 Cryo-Coolant',
  },
  {
    id: 'decrypt_blackbox_a',
    name: 'Decrypt Concord Ledger #04',
    category: 'decrypt',
    description: 'Cracks encrypted syndicate telemetry. Unlocks lore & a Superconducting Flux Bus module.',
    durationSec: 120,
    costScrap: 80,
    costStarGlass: 0,
    rewardModuleId: 'conduit_flux',
    rewardLoreId: 'log_siphon_ledger',
    rewardText: 'Unlocks Superconducting Flux Bus + Secret Lore',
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
    rewardText: 'Unlocks Astro-Cat Ears for Pippin + Rapport',
  },
  {
    id: 'craft_starglass_armor',
    name: 'Temper Star-Glass Carapace',
    category: 'module',
    description: 'Slow-anneals crystalline armor in zero-G. Featherweight, nearly indestructible.',
    durationSec: 180,
    costScrap: 180,
    costStarGlass: 2,
    rewardModuleId: 'armor_starglass',
    rewardText: 'Unlocks Tempered Star-Glass Carapace (Tier 3)',
  },
  {
    id: 'craft_prism_nova',
    name: 'Resonate Aegis Prism Barrage',
    category: 'module',
    description: 'Tunes homing star-shards that detonate BOTH Arc and Thermal primes at once.',
    durationSec: 210,
    costScrap: 240,
    costStarGlass: 3,
    rewardModuleId: 'sec_prism_nova',
    rewardText: 'Unlocks Aegis Prism Barrage (Tier 4)',
  },
  {
    id: 'craft_solaris_beam',
    name: 'Forge SOLARIS ORBITAL LANCE',
    category: 'module',
    description: 'God-tier tri-vector resonant solar cannon. Turns your ship into an apex dreadnought-slayer.',
    durationSec: 240,
    costScrap: 320,
    costStarGlass: 4,
    rewardModuleId: 'wpn_solaris_beam',
    rewardText: 'Unlocks SOLARIS ORBITAL LANCE (Tier 4 God Weapon)',
  },
  {
    id: 'probe_deep_rift',
    name: 'Deep-Rift Star-Glass Expedition',
    category: 'probe',
    description: 'Long-range probe sent beyond the Halo Lock. Yields massive Star-Glass & Scrap.',
    durationSec: 360,
    costScrap: 120,
    costStarGlass: 0,
    rewardScrap: 380,
    rewardStarGlass: 4,
    rewardText: '+380 Scrap & +4 Star-Glass',
  },
];

export const PIPPIN_HATS: Record<PippinHatId, { name: string; desc: string; icon: string }> = {
  none: { name: 'Bare Brass Dome', desc: 'Classic shiny orb.', icon: '○' },
  hardhat: { name: 'Safety Hard-Hat', desc: 'OSHA-compliant orbital good boy.', icon: '⛑' },
  goggles: { name: 'Welder Goggles', desc: "Sera's spare brass goggles.", icon: '🥽' },
  scarf: { name: 'Cozy Thermal Scarf', desc: 'Knitted from insulated carbon fiber.', icon: '🧣' },
  catears: { name: 'Astro-Cat Ears', desc: 'Glowing cyan ears. Maximum cuteness.', icon: '🐱' },
  crown: { name: 'Sovereign Crown', desc: 'Earned by shattering Archon-IX.', icon: '👑' },
};

export const LORE_ENTRIES: Record<string, { title: string; body: string }> = {
  log_ring_quarantine: {
    title: 'CONCORD EDICT 70-A: CALDERA QUARANTINE',
    body: 'Following catastrophic thermal shear in Harvester Sector 9, the Caldera Ring is sealed under Halo Lock authority. Unauthorized departures will be vaporized for public safety.',
  },
  log_siphon_ledger: {
    title: 'DECRYPTED LEDGER // PROJECT SIPHON',
    body: 'CONFIDENTIAL: Zero pathogen detected on Caldera Ring. Habitat fusion micro-grids yield 4.2 petawatts annually when throttled behind the Halo Lock. Maintain quarantine narrative until Core Relay 4 completes.',
  },
  log_lyra_final: {
    title: 'NEURAL FRAGMENT // LYRA VANE',
    body: 'If you are reading this on a salvage carrier, Sera, I hid the override cipher in Glacier-4. Teach whoever flies your rustbucket to break the sky for me.',
  },
};
