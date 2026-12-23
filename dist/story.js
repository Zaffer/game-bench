// Each group in a route is one encounter. R = raider, S = lance, T = bastion, B = flagship.
export const routes = [
  [
    'Dead Air',
    'Clear the patrol',
    'You’re towing scrap when a distress call cuts in from Orra. Eleven years since we took the last shuttle out. That’s my sister on the radio. I buried her flight suit.',
    'RRR RRRR RRS RRRS RRSRR',
    'Mara',
    'The patrol was shooting at a recorder. Last entry, six minutes ago. My sister still clears her throat twice before she lies.',
  ],
  [
    'The Black Box',
    'Recover three recorders',
    'There’s more tape in the wreckage. Fly through the gold signals. If you hear me screaming on channel two, that’s just the kettle.',
    'RSRR RHH RSRRS HHRR SHRS RRHHRS',
    'Ivo',
    'Thirty-eight names. All on the official list of people we brought home. Including me. I never set foot on Orra.',
  ],
  [
    'Cross Traffic',
    'Protect the courier',
    'Our courier carries the original passenger ledger. Stay close to share shields. Those yellow bastions shrug off frontal fire. Get behind them or hit the pulse.',
    'RRRR RRT RSRRR RHTR RRTS RTTH RSTT',
    'Mara',
    'The shuttles flew empty. The company got paid per head and hauling ore paid better. I signed those manifests.',
  ],
  [
    'Listening Post',
    'Link three relays',
    'Hold inside a gold ring to tune it. The second you get a carrier wave, I can call down. I’ve spent eleven years rehearsing what to say.',
    'RSSR RRSTR HHRHS SSRTS RRTH RSRTH RTTRR',
    'Mara',
    'I said hello. She said, “About bloody time.” Then we just sat there, breathing on company bandwidth.',
  ],
  [
    'Toll Collector',
    'Break the blockade',
    'Customs ship on intercept. It has your registration and my outstanding parking fines. We’re going to need something bigger than an appeal.',
    'RRRST RTHR RSSRR TRTR HHRTR SRSTR B',
    'Ivo',
    'That ship was guarding a sun mirror. They’ve been growing food under it all this time. And now it’s going dark.',
  ],
  [
    'Sun Dogs',
    'Recover three power cells',
    'I can put the mirror back online if we salvage enough cells. Somebody has to tell those people the sun is going to be late.',
    'RTTR RHHS RSRRS THRRT SSRTT RTSTR HHRRTS RRTTSS',
    'Ivo',
    'The mirror’s back. Kids are running out to play in the light. They look like little matchsticks from up here.',
  ],
  [
    'The Long Lift',
    'Protect the lifeboat',
    'Thirty-eight people going up. Thirty-nine, counting the baby. I get to meet my nephew in nine minutes. Keep that ship in one piece.',
    'RRRSS RTTTR RRHSR RSSTR RRSTRS RHTTR SSRTTR RRTTSS',
    'Mara',
    'He hates my face. He loves my keys. I’m going to be the best damn aunt in the system.',
  ],
  [
    'Open Channel',
    'Link three transmitters',
    'They won’t let us dock. They say there’s nobody aboard. Let’s put thirty-nine heartbeats on every radio in the fleet. Hold those gold rings.',
    'SSRRR STRRT RHHSRS TTRRSS HHTTSS RSRRTS RHTRHT RTTRSS',
    'Mara',
    'Eleven captains just broke formation. They’re coming to escort us. Every single one has an empty seat on the bridge.',
  ],
  [
    'Wakefall',
    'Sink the flagship',
    'The company sent its flagship to scuttle the witnesses. Kill its escorts first. When the petals open, throw those rounds right back. Bring us home.',
    'RRSRRT TSRTTS SHHRHT B RRTTSS SHHRRT RSTRTS RRHHS BRRS',
    'Mara',
    'Docking clearance. For the first time in eleven years I’m signing a list with real names on it. Just one thing left. Where does the ledger go?',
  ],
]
export const crew = [
  [
    'Mara',
    'Flight director',
    [
      'My little sister used to fake distress calls to get me to pick her up from school. The authorities were very understanding. Once.',
      'She taught me to fly. First lesson was how to turn the radio off when the instructor started yelling.',
      'I keep watching the kids on the mirror feed. My sister has grey hair now. I missed all that.',
      'I’m taking a year off. Somebody’s got to teach that kid to lie to air traffic control.',
    ],
  ],
  [
    'Ivo',
    'Drive mechanic',
    [
      'I guarantee this engine for the lifetime of the pilot. You’d be amazed how often those two numbers line up.',
      'I got my papers off a man at the docks. Never thought to ask where he got the names.',
      'My name belongs to a retired nurse. We had a nice chat. She wants back pay.',
      'She’s agreed we can both be Ivo. Says it’ll make Christmas cheaper.',
    ],
  ],
  [
    'Pip',
    'Service unit',
    [
      'I have counted all the screws in your ship. The number changes. Is this a game?',
      'I have listened to the recording 978 times. I like the bit where someone says good morning.',
      'The smallest passenger has no teeth. I am lending him my spare set.',
      'Good morning. I am practising for when everyone wakes up. Good morning.',
    ],
  ],
]
export const weapons = [
  ['Twin autocannon', 'Fast paired rounds. Steady damage at any range.'],
  ['Scattergun', 'Seven pellets. Get close and cut through armor.'],
  ['Rail driver', 'Charged piercing slugs. Line up a whole squadron.'],
]
export const upgrades = [
  ['Capacitors', 'Increase weapon damage by 20% per rank.'],
  ['Plating', 'Add 24 hull and 8 shield per rank.'],
  ['Afterburner', 'Faster flight and shorter dash recovery.'],
  ['Flux coils', 'Increase pulse range and reduce cooldown.'],
  ['Wing drones', 'Deploy autonomous gun drones.'],
]

// Radio updates at the flight's turning point.
export const radio = [
  [2, 'This is not a recording. This is Pip. The other thing is a recording.'],
  [
    1,
    'The recorder has two clocks. One stopped eleven years ago. The other’s still billing us for storage.',
  ],
  [0, 'Courier says the seals on the ledger are intact. The pilot says he’d like a raise.'],
  [0, 'I can hear her making tea. She’s still got that stupid whistling kettle.'],
  [1, 'The collector is charging its main battery. Look for a gap in the red lines and dash.'],
  [2, 'Mirror temperature falling. I have sent the sun a strongly worded letter.'],
  [0, 'My sister’s aboard. She says she’ll take it from here. Tell her absolutely not.'],
  [1, 'The fleet can hear us. One captain’s asking for proof. Give them the whole tape.'],
  [0, 'They’ve put a price on our heads. Yours is higher. I’m trying not to take it personally.'],
  [2, 'Good news. There are an infinite number of parts out here. Bad news. They are attached to ships.'],
]
export const gifts = [
  ['Overdrive', 'Fire 35% faster', 'aim'],
  ['Aegis', 'Repair hull and add 40 shield', 'hangar'],
  ['Reactor', 'Halve dash and pulse cooldowns', 'power'],
]
