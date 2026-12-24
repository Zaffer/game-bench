// BAD PENNY — all game text. Plain data only.
// Every wreck in the Hollow has your ship's name on it.

export const CAST = {
  rook: { name: 'Rook', role: 'Pilot', color: '#e9e4d8' },
  oda: { name: 'Capt. Vane', role: 'Captain', color: '#e8b04a' },
  tam: { name: 'Tam', role: 'Engineer', color: '#ff7a45' },
  laz: { name: 'Laz', role: 'Quartermaster', color: '#c58bff' },
  kettle: { name: 'KETTLE', role: 'Ship AI', color: '#6fe3d6' },
  biscuit: { name: 'Adm. Biscuit', role: 'Cat', color: '#f3c9a0' },
  pip: { name: 'Pip', role: 'Drone', color: '#9fe870' },
  voss: { name: 'Adjuster Voss', role: 'Meridian Combine', color: '#ff4f7a' },
  echo: { name: 'Echo', role: '???', color: '#9a7bff' },
  log: { name: 'BLACK BOX', role: 'Recording', color: '#8aa0b8' },
};

export const COMMS = {
  // ───────────────────────── M1 — FIRST DAY ─────────────────────────
  m1_intro: [
    { who: 'oda', text: "Morning, new hire. Captain Vane. You're Rook, you're cheap, you're hired." },
    { who: 'kettle', text: "I'm KETTLE, ship's AI. Yes, I run on the galley kettle. No, we won't discuss it." },
    { who: 'tam', text: "That tug's the Runt. Scratch her and I'll use your spine as a pry bar." },
    { who: 'oda', text: "Simple job. Fresh wreck, salvage rights are ours. Go say hello." },
  ],
  m1_move: [
    { who: 'kettle', text: "Thrusters first. Fly to the beacon. Avoid the only ship we own." },
    { who: 'tam', text: "She drifts. Lean into it. Like a shopping trolley with opinions." },
  ],
  m1_shoot: [
    { who: 'tam', text: "That's a rivet gun. Technically a tool. Point it and make something a problem." },
    { who: 'kettle', text: "The Runt faces where you aim, not where you fly. Aim at the debris. Fire." },
  ],
  m1_mites: [
    { who: 'kettle', text: "Movement on the wreck. Gleaners — feral salvage drones. The small ones are Mites." },
    { who: 'laz', text: "Think rats, darling. Rats with cutting torches." },
    { who: 'oda', text: "They're eating our payday. Evict them." },
  ],
  m1_heat: [
    { who: 'kettle', text: "Your heat ring is climbing. At full you lock up, and they eat you." },
    { who: 'tam', text: "So VENT it! Dump the lot before it redlines. The blast cooks anything close." },
    { who: 'kettle', text: "Hotter vent, bigger bang. Do enjoy that responsibly." },
  ],
  m1_cleared: [
    { who: 'laz', text: "Would you look at that. Fewer new dents than I bet on." },
    { who: 'oda', text: "You bet against the new hire?" },
    { who: 'laz', text: "I bet the over, Captain. I'm a romantic." },
    { who: 'pip', text: "Bweep!" },
    { who: 'kettle', text: "That's Pip. It hoovers up scrap and has decided it's yours. Congratulations." },
  ],
  m1_tether: [
    { who: 'kettle', text: "The flight recorder is intact. Black boxes fetch real scrap. Bring it home." },
    { who: 'tam', text: "Tether time. Harpoon cable, nose of the Runt. Aim at the box and fire it." },
    { who: 'tam', text: "It'll latch anything. Rocks, wrecks, cargo. Probably people. Don't test that." },
  ],
  m1_tow: [
    { who: 'kettle', text: "Latched. Now tow it to the Penny. It swings wide, so mind your corners." },
    { who: 'oda', text: "Gently. That box is the difference between dinner and 'dinner'." },
  ],
  m1_ambush: [
    { who: 'kettle', text: "More Mites! They want the box. I'm boiling. That's unrelated." },
    { who: 'laz', text: "Behind you, gorgeous. And beside you. Bit of an everywhere situation." },
  ],
  m1_kick: [
    { who: 'tam', text: "Kick thrusters! Short hard dash. Nothing can touch you mid-kick!" },
    { who: 'kettle', text: "Kick THROUGH them, not away. Counter-intuitive. So is everything out here." },
  ],
  m1_home: [
    { who: 'oda', text: "Bring it into the hangar light. Nice flying, Rook. I may learn your first name." },
    { who: 'tam', text: "Drop the cable at the bay doors. I'll scrape the hull plate for the claim form." },
  ],
  m1_outro: [
    { who: 'tam', text: "Right. Registry plate. M-C-seven-seven-one-four... huh." },
    { who: 'tam', text: "Cap. That's our registry." },
    { who: 'oda', text: "Read me the name, Tam." },
    { who: 'tam', text: "...BAD PENNY. It says Bad Penny. That's my weld. I haven't DONE that weld yet." },
    { who: 'kettle', text: "The recorder is dated nineteen days from now. I have checked four times." },
    { who: 'kettle', text: "There is a voice on it, Captain. It's yours." },
    { who: 'kettle', text: "It begins: 'If you're hearing this, we're already dead.'" },
    { who: 'oda', text: "...Happy first day, Rook. Don't unpack." },
  ],

  // ───────────────────────── M2 — PAPER TRAIL ─────────────────────────
  m2_intro: [
    { who: 'oda', text: "Coordinates off the recording. If there's a wreck here, dead-me wasn't lying." },
    { who: 'kettle', text: "I'd like it noted I still vote 'elaborate prank'." },
    { who: 'tam', text: "Who'd prank us? Nobody likes us that much." },
  ],
  m2_wreck: [
    { who: 'kettle', text: "Wreck located. Carrier class. Hull plate reads... yes. Bad Penny. Again." },
    { who: 'laz', text: "Two of us. I can barely afford one of me." },
    { who: 'oda', text: "Get the recorder, Rook. Quick and quiet." },
  ],
  m2_voss_arrives: [
    { who: 'voss', text: "Good morning! Adjuster Kell Voss, Meridian Combine. I hope this hail finds you well." },
    { who: 'voss', text: "You're three payments in arrears. Do consider this a courtesy repossession." },
    { who: 'oda', text: "Voss. You'll have it Friday." },
    { who: 'voss', text: "Per my last three hails, Captain, it has been Friday for some time." },
    { who: 'voss', text: "I'll be opening fire shortly. No action is required on your part. Kind regards." },
    { who: 'tam', text: "Did that prick just 'kind regards' us?" },
  ],
  m2_notary: [
    { who: 'kettle', text: "The fat one is a Notary. It links shields to every Bailiff near it." },
    { who: 'tam', text: "Shoot the paperwork first! Pop the Notary and the rest go soft." },
    { who: 'voss', text: "Please don't touch the Notary. It's only just been certified." },
  ],
  m2_sling: [
    { who: 'tam', text: "Rivets too slow? Tether a rock, swing it wide, let go." },
    { who: 'tam', text: "Physics does the swearing for you." },
    { who: 'kettle', text: "The faster the rock, the larger the invoice. Sling it into the Bailiffs." },
  ],
  m2_yank: [
    { who: 'tam', text: "Now YANK. Reel the cable. Light stuff flies to you, heavy stuff pulls you in." },
    { who: 'laz', text: "Yank a Notary out of the pack and it's suddenly very alone. Poor lamb." },
  ],
  m2_box: [
    { who: 'kettle', text: "Second recorder secured. Same serial number as the first. That isn't possible." },
    { who: 'oda', text: "Add it to the list, Kettle." },
    { who: 'kettle', text: "The list is getting long, Captain." },
  ],
  m2_wave2: [
    { who: 'voss', text: "Circling back on this! I've looped in some colleagues." },
    { who: 'kettle', text: "More Bailiffs. Two Notaries. He has escalated the ticket." },
    { who: 'oda', text: "Keep them off the box, Rook. Then we run like we owe money. Which we do." },
  ],
  m2_outro: [
    { who: 'voss', text: "Let's take this offline. I'll pencil your destruction in for later this quarter." },
    { who: 'laz', text: "He's leaving? I love him. I hate him. I'm very confused." },
    { who: 'kettle', text: "Captain. This box is dated eleven days out, not nineteen. A different death." },
    { who: 'oda', text: "A different us. ...Home, Rook. I want to hear how I die this time." },
  ],

  // ───────────────────────── M3 — STANDING ORDER ─────────────────────────
  m3_intro: [
    { who: 'oda', text: "The Anvil. Dead-us got jumped here mid-refuel. So today we refuel. Loudly." },
    { who: 'laz', text: "I've had worse plans. I've had worse plans this week." },
    { who: 'kettle', text: "The old arc-fence pylons still work. They need power cells. Rook is the forklift." },
  ],
  m3_cells: [
    { who: 'tam', text: "Three cells, three pylons. Tether a cell, tow it into a pylon socket." },
    { who: 'tam', text: "And don't bash them about. They're only MOSTLY not bombs." },
  ],
  m3_cell1: [
    { who: 'kettle', text: "Pylon one is live." },
    { who: 'tam', text: "Lovely towing. Like a swan dragging a fridge." },
  ],
  m3_cell2: [
    { who: 'kettle', text: "Pylon two live. Long-range pings. The Combine is punctual." },
    { who: 'oda', text: "Course they are. It's an invoice with engines." },
  ],
  m3_cell3: [
    { who: 'tam', text: "Fence is ARMED! Anything crossing those arcs gets a free cremation!" },
    { who: 'kettle', text: "Lure them through the arcs, Rook. The fence doesn't get tired. You do." },
    { who: 'voss', text: "Good afternoon! I see you've prepared. How proactive." },
  ],
  m3_wave1: [
    { who: 'voss', text: "Please find attached: several Liens." },
    { who: 'kettle', text: "Lien drones. Kamikazes. They go for the Penny and they do not brake." },
    { who: 'tam', text: "Tether one and chuck it back! Return to bloody sender!" },
  ],
  m3_wave2: [
    { who: 'kettle', text: "Auditors. Snipers. If you see a red line, you are under review." },
    { who: 'tam', text: "Put a rock between you and them! No rock handy? Tow one. Bring your own cover." },
    { who: 'voss', text: "Our Auditors are very thorough. They'll go through everything." },
  ],
  m3_wave3: [
    { who: 'voss', text: "Per my last broadside, this matter is now overdue." },
    { who: 'oda', text: "That's everything he's got. Hold the line, Rook. Penny's guns are with you." },
    { who: 'laz', text: "If we live, drinks are on me. If we die, they're still on my tab." },
  ],
  m3_penny_hurt: [
    { who: 'kettle', text: "Hull breach, deck two. That's the galley. THAT IS WHERE I LIVE." },
    { who: 'tam', text: "They're chewing on my ship! Rook, get back here and scrape them off her!" },
  ],
  m3_outro: [
    { who: 'voss', text: "I'll have to escalate this to a frigate. You've been lovely. Regards." },
    { who: 'oda', text: "We lived. Past the part where we die. Rook... that was you." },
    { who: 'tam', text: "Found something wedged in pylon three. A recorder. One of ours. Hidden." },
    { who: 'kettle', text: "It's badly corrupted. It keeps repeating one word. 'Boneyard.'" },
  ],

  // ───────────────────────── M4 — THE BONEYARD ─────────────────────────
  m4_intro: [
    { who: 'oda', text: "Deep field. Charts call it nothing. The recording called it the Boneyard." },
    { who: 'laz', text: "Cheery. Could've been 'the Kittenyard'. Nobody dies in a Kittenyard." },
    { who: 'kettle', text: "Heavy Gleaner sign. They've been feeding out here a long time." },
  ],
  m4_wrecks: [
    { who: 'kettle', text: "Rook. I'm reading transponders. Plural." },
    { who: 'kettle', text: "Bad Penny. Bad Penny. Bad Penny. Bad Penny. Bad—" },
    { who: 'oda', text: "Kettle. Stop." },
    { who: 'kettle', text: "...Thirty-seven hulls, Captain. All of them us. I've gone quite cold." },
    { who: 'tam', text: "That one's got my arm in the window. That's my arm." },
    { who: 'laz', text: "Somebody say something funny. Please." },
    { who: 'oda', text: "Nobody's got one, Laz." },
  ],
  m4_haulers: [
    { who: 'kettle', text: "Haulers. The big Gleaners. They throw rocks." },
    { who: 'tam', text: "Then they've armed you, haven't they? Catch one. Send it back with interest." },
  ],
  m4_welders: [
    { who: 'kettle', text: "Welders! They clamp onto your hull and cut. Do not let them settle." },
    { who: 'tam', text: "Kick to shake 'em loose! Or vent and fry the bastards where they sit!" },
  ],
  m4_matriarch: [
    { who: 'kettle', text: "Something very large is waking up inside the oldest wreck." },
    { who: 'tam', text: "Gleaner Matriarch. She's built a nest out of... out of us." },
    { who: 'oda', text: "She's sitting on a recorder. Get her off our graves, Rook." },
  ],
  m4_matriarch_half: [
    { who: 'kettle', text: "She's shedding plate. Her core opens when she spits out Mites. Hit it then." },
    { who: 'laz', text: "She's wearing a galley as a hat. MY galley. I'm offended on behalf of all of me." },
    { who: 'tam', text: "Sling the wrecks at her! Hit her with us!" },
  ],
  m4_matriarch_dead: [
    { who: 'tam', text: "DOWN! Eat that, you scrap-sucking slag-mother!" },
    { who: 'pip', text: "Bwee-bweep." },
    { who: 'oda', text: "...Good. Thank you, Rook. From all thirty-eight of me." },
  ],
  m4_box: [
    { who: 'kettle', text: "Recorder located in the nest. It's the oldest yet. And it's whole." },
    { who: 'oda', text: "Whole. So it finishes the sentence." },
    { who: 'laz', text: "Do we... want the sentence finished?" },
  ],
  m4_outro: [
    { who: 'oda', text: "Bring it home. Everyone to the Archive. We hear it together." },
    { who: 'tam', text: "Whatever it says, we hear it as a crew. All of us. You too, new pilot." },
  ],

  // ───────────────────────── M5 — TERMS & CONDITIONS ─────────────────────────
  m5_intro: [
    { who: 'oda', text: "Combine frigate, dead ahead. The 'Fine Print'. Voss brought the whole office." },
    { who: 'tam', text: "Rook. I checked your ship twice. Not for faults. You know what for." },
    { who: 'oda', text: "Enough, Tam. Rook flies. My call, and I've made it." },
    { who: 'kettle', text: "Incoming hail. Private channel. It's addressed to Rook. Only Rook." },
  ],
  // the road thirty-seven Rooks took. Tam's cut-out (planted in her stage-4 talk) pays off here.
  m5_accept_a: [
    { who: 'voss', text: "A sensible signature. Transmitting terms. Please hold for a short satisfaction survey." },
  ],
  m5_accept_b: [
    { who: 'tam', text: "And THAT'S the cut-out. Told you I'd want telling, Rook. So I'm telling you." },
    { who: 'oda', text: "Thirty-seven of you signed. I did wonder what the thirty-eighth would do." },
    { who: 'kettle', text: "For the record, the pen was in your hand for 1.4 seconds. I am choosing to round down." },
    { who: 'oda', text: "You get your drive back because I need a pilot. Not because I've forgiven you. Fly." },
    { who: 'voss', text: "I see. A countersignature dispute. I'll be opening fire, then. Kind regards." },
  ],
  m5_offer: [
    { who: 'voss', text: "Rook! Lovely to finally connect one-to-one. I'll be brief." },
    { who: 'voss', text: "Your debts: cleared. A Combine licence. A ship with a working toilet." },
    { who: 'voss', text: "All I need is the Penny's drive codes and nineteen seconds of your silence." },
    { who: 'voss', text: "You've signed before, you know. Thirty-seven times. Lovely handwriting." },
    { who: 'voss', text: "So. Shall I send the paperwork across?" },
  ],
  m5_refuse_a: [
    { who: 'voss', text: "...Apologies, the line must be poor. For a moment that sounded like 'no'." },
    { who: 'kettle', text: "It was 'no'. I have it recorded. I've set it as my boil chime." },
    { who: 'oda', text: "That went out on the open channel, Rook. We all heard. ...Thank you." },
    { who: 'voss', text: "Thirty-seven yeses and now this. I'll make a note in your file." },
  ],
  m5_refuse_b: [
    { who: 'voss', text: "There's no need for that tone. This is a professional environment." },
    { who: 'tam', text: "HA! Did you hear that? Did you HEAR our pilot?!" },
    { who: 'oda', text: "Our pilot. Yes, Tam. I heard." },
    { who: 'voss', text: "Very well. Proceeding with involuntary recovery. Of everything." },
  ],
  m5_refuse_c: [
    { who: 'voss', text: "I... will need to check whether that's anatomically actionable." },
    { who: 'laz', text: "Oh, I'm in love. Rook, marry me. Or at least open a tab." },
    { who: 'oda', text: "Everyone hear that? That's MY pilot." },
    { who: 'voss', text: "Declined, then. I'll be closing your account. All of your accounts." },
  ],
  m5_boss_start: [
    { who: 'voss', text: "Please hold while the Fine Print processes your claim." },
    { who: 'kettle', text: "Shield generators on her hull. Break them or nothing gets through." },
    { who: 'tam', text: "Watch the tractor beam! If it grabs you, kick out or get repossessed!" },
  ],
  m5_phase2: [
    { who: 'voss', text: "Please see attached: missiles." },
    { who: 'kettle', text: "Missile salvo! Kick through, or put a rock in the way!" },
    { who: 'laz', text: "He ATTACHED missiles. Who attaches missiles?!" },
  ],
  m5_phase3: [
    { who: 'voss', text: "I'm not angry, Rook. I'm just going to kill you very disappointedly." },
    { who: 'kettle', text: "Her reactor is exposed. The Fine Print is venting. So is Voss, emotionally." },
    { who: 'oda', text: "All in, Rook! Put him out of office!" },
  ],
  m5_boss_dead: [
    { who: 'voss', text: "I will be... out of office... with limited access to... oxygen." },
    { who: 'voss', text: "Please direct all further enquiries... to the Lantern." },
    { who: 'tam', text: "YES! Get audited, you beige bastard!" },
    { who: 'oda', text: "He said the Lantern. Kettle, strip that wreck's memory. All of it." },
  ],
  m5_outro: [
    { who: 'kettle', text: "Recovered: one Combine data core. And a voice file. The voice is Rook's." },
    { who: 'laz', text: "Rook's been right here the whole time." },
    { who: 'kettle', text: "Yes. That is the problem." },
    { who: 'oda', text: "Home. Then we go and look that gate in the eye." },
  ],

  // ───────────────────────── M6 — BAD PENNY ─────────────────────────
  m6_intro: [
    { who: 'oda', text: "There she is. The Lantern. Broke a moon, and keeps posting us our own corpses." },
    { who: 'kettle', text: "The Combine never wanted us stopped. They want us to fall in. Every time." },
    { who: 'tam', text: "Thirty-seven of me died for a line on a spreadsheet. I'd like a word with it." },
    { who: 'oda', text: "Whatever's out there, Rook, we're behind you. All four and a half of us." },
    { who: 'kettle', text: "The Admiral objects to 'half'." },
  ],
  m6_lantern: [
    { who: 'kettle', text: "Combine buoys ring the gate, feeding it. Break them." },
    { who: 'laz', text: "Pretty, isn't it? Like a wedding ring at the bottom of a drain." },
    { who: 'kettle', text: "Contact. One ship. Rook... it's broadcasting your transponder." },
  ],
  m6_echo_arrives: [
    { who: 'echo', text: "Hello, Rook. Nice flying. I should know." },
    { who: 'echo', text: "I'm you. The one who signed. Thirty-seven loops ago, by my count." },
    { who: 'echo', text: "They get nineteen good days. I make sure of it. Then I make it quick." },
    { who: 'oda', text: "That's my pilot's voice. That is NOT my pilot." },
    { who: 'echo', text: "Hi, Cap. You always say that." },
  ],
  m6_echo_p2: [
    { who: 'echo', text: "If the Penny doesn't fall, the loop breaks. Every crew I buried never was." },
    { who: 'echo', text: "I'm the only one who remembers them. Thirty-seven Tams. Don't take that." },
    { who: 'tam', text: "Keep my name out of your mouth, you knock-off." },
    { who: 'kettle', text: "It vents like you do! Get clear of the nova, then punish it!" },
  ],
  m6_echo_p3: [
    { who: 'echo', text: "Day six, Laz wins the Admiral's collar back. Day fourteen, Oda really laughs." },
    { who: 'echo', text: "I kept those safe. Every time. What have YOU ever kept?" },
    { who: 'laz', text: "Rook kept us, sweetheart. That's the whole list. It's enough." },
    { who: 'oda', text: "Finish it, Rook. Gently, if you can." },
  ],
  m6_echo_dead: [
    { who: 'echo', text: "...Huh. So that's what it's like. Flying against someone who still has them." },
    { who: 'echo', text: "The Admiral never sat in my lap again. After. Cats know, Rook." },
    { who: 'echo', text: "Nineteen days, thirty-seven times. I never once saw day twenty." },
    { who: 'echo', text: "Go and see it for me. And don't— don't tell them what I was like." },
  ],
  m6_ending: [
    { who: 'oda', text: "Kettle. Fresh recorder. Start it running." },
    { who: 'oda', text: "This is Captain Odalys Vane of the Bad Penny." },
    { who: 'oda', text: "If you're hearing this — we made it. So can you." },
    { who: 'tam', text: "Check your welds. Pay your engineer." },
    { who: 'laz', text: "And never roll the fourth die, darling." },
    { who: 'kettle', text: "It is day twenty. I have checked four times." },
    { who: 'oda', text: "One more thing. Trust the pilot." },
    { who: 'biscuit', text: "*climbs into Rook's lap. Turns around twice. Purrs.*" },
  ],

  // ───────────────────────── GENERIC ─────────────────────────
  player_down: [
    { who: 'kettle', text: "Pilot down. I'm boiling. This time it IS related." },
    { who: 'tam', text: "ROOK! ...Oh, you absolute bastard, you'd better be in that pod." },
    { who: 'oda', text: "Pod's away. Pick them up. Nobody dies before I've paid them." },
    { who: 'laz', text: "Well. That's the over." },
    { who: 'kettle', text: "The Runt is now several Runts. Recovering the pilot-shaped one." },
    { who: 'tam', text: "That's coming out of your wages. And my heart. Mostly your wages." },
    { who: 'pip', text: "Bweeeeeoooo..." },
    { who: 'oda', text: "Thirty-seven wrecks out there, Rook. Don't you dare make it thirty-eight." },
  ],
  retry: [
    { who: 'tam', text: "Hammered her straight. Ish. Go again." },
    { who: 'kettle', text: "I've made tea. You may not have any. Launch." },
    { who: 'oda', text: "Shake it off. The navy called that a 'learning sortie'." },
    { who: 'laz', text: "Double or nothing, gorgeous?" },
    { who: 'kettle', text: "Attempt logged. I've rounded the number down, as a kindness." },
    { who: 'tam', text: "Same ship, fewer original parts. Try keeping these ones." },
    { who: 'oda', text: "Again. You only have to get it right the once." },
  ],
  contract_intro: [
    { who: 'kettle', text: "Contract live. Threat rating: 'ambitious'. Pay rating: also 'ambitious'." },
    { who: 'oda', text: "Honest work, Rook. Well. Work." },
    { who: 'kettle', text: "Salvage claim filed. Several others disagree with it. They are armed." },
    { who: 'oda', text: "In, strip it, out. Anything shoots at you, that's a tip." },
    { who: 'kettle', text: "Client asks for 'discretion'. I've told them about you. They've paid up front." },
    { who: 'oda', text: "Hollow's ours to work now. Go show it who signs the cheques." },
    { who: 'kettle', text: "Gleaner nest on the claim. Evict them. Paperwork is, for once, on our side." },
    { who: 'oda', text: "There's one of our old hulls in this field. Bring something of her home." },
    { who: 'kettle', text: "Combine stragglers in the sector. They still think we owe them. Correct them." },
  ],
  contract_done: [
    { who: 'kettle', text: "Contract closed. We're in the black. I didn't know we had that colour." },
    { who: 'oda', text: "Clean work. Drink's on the chart table." },
    { who: 'tam', text: "You brought her back in one piece! Mark the bloody calendar!" },
    { who: 'laz', text: "Payday! I'll take my cut, and my cut of your cut. Kidding. Mostly." },
    { who: 'kettle', text: "Invoice sent. For once, we're the ones sending them." },
    { who: 'pip', text: "Bweep-bweep-BWEEP!" },
    { who: 'oda', text: "Day twenty-something and nobody's dead. I could get used to this." },
  ],
  endgame_intro: [
    { who: 'oda', text: "No script left, Rook. Nobody's dead voice telling us what's next." },
    { who: 'kettle', text: "I've opened the contract board. Also: other ships are using your transponder." },
    { who: 'tam', text: "And there's thirty-seven of us out there full of parts I want." },
    { who: 'laz', text: "Day twenty-one, darling. Let's see what it pays." },
  ],
  duel_intro: [
    { who: 'kettle', text: "Sim Pod live. Nobody dies in here. Feelings, however, are not simulated." },
    { who: 'laz', text: "Book's open! Smart money's on whoever I'm not flirting with." },
    { who: 'tam', text: "First to break my sim rig pays for it in teeth." },
  ],
  coop_join: [
    { who: 'kettle', text: "Second pilot on the roster. I'll need a second mug." },
    { who: 'tam', text: "Two of you? Brilliant. Twice the dents." },
    { who: 'oda', text: "Welcome aboard. Tether each other, tow together, try not to marry." },
  ],
  coop_revive: [
    { who: 'kettle', text: "Wingmate is down! Get close and hold steady to jump-start them." },
    { who: 'tam', text: "Don't just stare at the wreck, get in there and kick-start them!" },
    { who: 'oda', text: "Nobody gets left. Go and get your partner." },
  ],
};

export const CHOICES = {
  m5_offer: {
    options: [
      { text: "No.", next: 'm5_refuse_a' },
      { text: "Thirty-seven crews. Come and collect, you bastard.", next: 'm5_refuse_b' },
      { text: "Counter-offer: kiss my entire airlock.", next: 'm5_refuse_c' },
      { text: "…Send the paperwork across.", next: 'm5_accept' },
    ],
  },
};

// ───────────────────────── BLACK-BOX LOGS ─────────────────────────
export const LOGS = [
  {
    id: 'log1',
    title: "If You're Hearing This",
    stamp: 'MCV BAD PENNY — FLIGHT RECORDER — DATED +19 DAYS',
    lines: [
      { who: 'log', text: "[RECOVERED AUDIO — TIMESTAMP IS NINETEEN DAYS IN THE FUTURE — CHECKSUM VALID]" },
      { who: 'oda', text: "This is Captain Odalys Vane, salvage carrier Bad Penny. If you're hearing this, we're already dead." },
      { who: 'oda', text: "And here's the part you'll want a drink for: you're us." },
      { who: 'oda', text: "The Lantern doesn't kill you. It posts you. Back into the Hollow, weeks early, in pieces." },
      { who: 'oda', text: "I don't know how many times. I know it isn't the first, because I'm reading half of this off a recording I found in a wreck." },
      { who: 'oda', text: "So do better than I did. Start at Hollow grid one-one-four by nine. The Sister's Teeth. There's another one of us there." },
      { who: 'oda', text: "Pay Laz's tab. Feed the Admiral. Flask's in the chart drawer; you'll need it. And whatever else you do—" },
      { who: 'oda', text: "Don't trust the—" },
      { who: 'log', text: "[SIGNAL LOSS — 0.4 SECONDS OF AUDIO REMAIN]" },
      { who: 'biscuit', text: "*purring*" },
    ],
  },
  {
    id: 'log2',
    title: 'Trousers Round Our Ankles',
    stamp: 'MCV BAD PENNY — FLIGHT RECORDER — DATED +11 DAYS',
    lines: [
      { who: 'log', text: "[RECORDER SERIAL MATCHES LOG 1 — DIFFERENT DATE — DIFFERENT DAMAGE — AUDIO DEGRADED]" },
      { who: 'oda', text: "Vane, Bad Penny. If you've found this one you've found another, so I'll skip the bit where you're us." },
      { who: 'oda', text: "They hit us at the Anvil. Mid-refuel, hoses in, trousers round our ankles. Voss knew the hour. He knew the berth." },
      { who: 'tam', text: "Fence pylons were dead, Cap. Somebody pulled the cells. That's not Gleaners. Gleaners don't use a spanner." },
      { who: 'kettle', text: "The Combine had our drive codes. I didn't give them. I want that on the record. I AM the record." },
      { who: 'laz', text: "Rook's still out there, flying rings round them. God, that kid can fly. Tell the next lot: keep the pilot." },
      { who: 'oda', text: "Seconded. Rook's the only reason we're still talking. Whatever else you change, don't change that." },
      { who: 'oda', text: "So: don't refuel at the Anvil. Or do, and arm the fence first. Make the bastard pay for the ambush." },
      { who: 'log', text: "[HULL BREACH — DECK TWO — RECORDING ENDS IN 3 SEC]" },
      { who: 'biscuit', text: "*purring, very close to the microphone*" },
    ],
  },
  {
    id: 'log3',
    title: 'I Stopped Counting at Twenty',
    stamp: 'MCV BAD PENNY — FLIGHT RECORDER — DATE UNREADABLE',
    lines: [
      { who: 'log', text: "[SEVERE CORRUPTION — 71% OF AUDIO UNRECOVERABLE]" },
      { who: 'tam', text: "—sin Okoro, engineer. Cap's gone. Laz is— it's me, the kettle and the bloody cat." },
      { who: 'tam', text: "I went out past the charts. Grid two-two-zero by forty. I'm calling it the Boneyard, because fuck subtlety." },
      { who: 'log', text: "[—GAP: 41 SEC—]" },
      { who: 'tam', text: "—more of us. I counted hull plates. Same name on every one. I stopped at twenty because I ran out of swearing." },
      { who: 'tam', text: "Every one's got a recorder. We've been leaving ourselves notes for years and never once read the fucking—" },
      { who: 'log', text: "[—GAP—]" },
      { who: 'tam', text: "—oldest wreck, dead centre. That box is whole. I can't get to it. Something big is nesting on it." },
      { who: 'tam', text: "If you're me, go and get it. If you're not me... look after her. The ship. She's a good ship." },
      { who: 'kettle', text: "Tamsin. The Admiral is in the life pod. There is room for one m—" },
      { who: 'tam', text: "No there isn't, Kettle. Shut the hatch." },
      { who: 'biscuit', text: "*purring, muffled, getting further away*" },
    ],
  },
  {
    id: 'log4',
    title: 'The Whole Sentence',
    stamp: 'MCV BAD PENNY — FLIGHT RECORDER 0 — FIRST ITERATION',
    lines: [
      { who: 'log', text: "[OLDEST RECORDER ON FILE — AUDIO INTACT — NO PRIOR LOOPS REFERENCED]" },
      { who: 'oda', text: "Captain Odalys Vane, salvage carrier Bad Penny. Nobody's ever going to hear this, so I'll be honest." },
      { who: 'oda', text: "Nineteen days ago we hired a tug pilot. Rook. Quiet. Funny when you least expect it. Best hands I ever saw on a stick." },
      { who: 'oda', text: "Tam built them a ship. Laz let them win at dice, which he's never once done for me. The cat slept in their flight helmet." },
      { who: 'oda', text: "An hour ago Rook sold our drive codes to Kell Voss. Debts cleared, clean licence. I've seen the contract. Lovely handwriting." },
      { who: 'oda', text: "The Combine's herding us into the Lantern. Tam's gone, still holding a wrench. Laz went back for the cat. The cat came back." },
      { who: 'oda', text: "I'm not even angry. That's the hell of it. I'd have forgiven that kid anything. I just wasn't asked." },
      { who: 'oda', text: "So if there's ever another Penny, another me, pouring a drink for a new hire with good hands—" },
      { who: 'oda', text: "Don't trust the new pilot." },
      { who: 'oda', text: "...Come here, Admiral. Up you come. That's it. It's all right. It's only light." },
      { who: 'biscuit', text: "*purring. Then only purring. Then nothing.*" },
    ],
  },
  {
    id: 'log5',
    title: 'Project Perpetuity',
    stamp: 'MERIDIAN COMBINE — INTERNAL — RECOVERED FROM MCS FINE PRINT',
    lines: [
      { who: 'log', text: "[COMBINE DATA CORE — RECOVERIES DIVISION — FILE: PROJECT PERPETUITY]" },
      { who: 'voss', text: "Memo. The Lantern returns any vessel that enters it to the Hollow, weeks prior, as a recoverable wreck." },
      { who: 'voss', text: "The Bad Penny enters it every cycle. Each cycle yields one carrier hull at zero capital outlay. The asset prints itself." },
      { who: 'voss', text: "The debt must therefore never be settled, and the vessel never warned. The pilot is our instrument. The pilot always signs." },
      { who: 'log', text: "[ATTACHED AUDIO — CONTRACTOR ONBOARDING — CYCLE 1]" },
      { who: 'echo', text: "If I sign, they live? You take the ship, the crew walks. Say that's what this says." },
      { who: 'voss', text: "The crew will be processed in line with policy. Initial here. And here. Lovely handwriting." },
      { who: 'echo', text: "...That wasn't a yes." },
      { who: 'biscuit', text: "*hissing — the only time on any recording*" },
      { who: 'voss', text: "Addendum, cycle 2 onward: contractor 'Echo' retained to close each cycle. Contractor believes this is mercy. Do not correct them." },
      { who: 'echo', text: "Nineteen days. I'll give them nineteen good days, every time, and then I'll make it quick. Put that in your file." },
      { who: 'log', text: "[CONTRACTOR LAST LOGGED AT: THE LANTERN. STATUS: WAITING.]" },
    ],
  },
  {
    id: 'log6',
    title: 'Trust the Pilot',
    stamp: 'MCV BAD PENNY — DAY 20 — OUTBOUND VIA LANTERN',
    lines: [
      { who: 'log', text: "[NEW RECORDER — SEALED — DROPPED INTO THE LANTERN BY HAND]" },
      { who: 'oda', text: "This is Captain Odalys Vane of the Bad Penny. If you're hearing this — we made it. So can you." },
      { who: 'oda', text: "You'll find wrecks with your name on them. They're true. They're just not finished." },
      { who: 'tam', text: "The Combine wants you in that gate. Don't go. Also the port coupling leaks. That's not a metaphor. Fix the coupling." },
      { who: 'laz', text: "When a polite man offers your pilot a deal, pour the pilot a drink and say nothing. They'll surprise you, darling. Ours did." },
      { who: 'kettle', text: "You will be afraid of the new hire. I ran ten thousand simulations. Then I made them tea. The tea was the correct call." },
      { who: 'oda', text: "Somebody told you not to trust the new pilot. That was me. I was wrong, and I was dead, which is no excuse." },
      { who: 'oda', text: "Feed the Admiral. Pay Laz's tab. Flask's in the chart drawer. You won't need it." },
      { who: 'oda', text: "Trust the pilot." },
      { who: 'biscuit', text: "*purring — and under it, for the first time on any recording, people laughing*" },
    ],
  },
];

// ───────────────────────── HUB CONVERSATIONS ─────────────────────────
export const TALK = {
  oda: [
    {
      id: 'oda_0', stage: 0, title: 'The Interview',
      lines: [
        { who: 'oda', text: "Sit. Not there, that's the Admiral's. Not there either. ...You know what, stand." },
        { who: 'oda', text: "Your references were a bar tab and a restraining order from a mining concern. So you're qualified." },
        { who: 'oda', text: "I'm Odalys Vane. Twelve years navy, six years this. The navy had better pensions. This has better company." },
        { who: 'oda', text: "We're three payments behind to the Meridian Combine, the AI lives in a kettle, and the cat outranks you. Questions?" },
      ],
      choices: [
        { text: "What's the pay?", lines: [
          { who: 'oda', text: "A share of whatever we haul, less what we owe, which is everything. So: soup." },
          { who: 'oda', text: "Good soup, though. Laz does a thing with paprika." },
        ] },
        { text: "Why 'Bad Penny'?", lines: [
          { who: 'oda', text: "A bad penny always turns up. Doesn't matter where you throw her. She comes back." },
          { who: 'oda', text: "I used to find that comforting." },
        ] },
        { text: "The cat outranks me?", lines: [
          { who: 'oda', text: "Admiral Biscuit outranks me. I was only ever a commander. Salute if she looks at you." },
        ] },
      ],
    },
    {
      id: 'oda_1', stage: 1, title: "Dead Woman's Voice",
      lines: [
        { who: 'oda', text: "You know the worst part? I sounded good. Calm. If I'm going to die I'd rather not have nailed the eulogy." },
        { who: 'oda', text: "'Flask's in the chart drawer.' Nobody knows about the flask in the chart drawer." },
        { who: 'oda', text: "..." },
        { who: 'oda', text: "All right, everybody knows about the flask in the chart drawer. But she said it like me." },
        { who: 'oda', text: "'Don't trust the—' The what? The Combine? I've never trusted the Combine. That's not a warning, that's a hobby." },
      ],
      choices: [
        { text: "Could be a Combine trick.", lines: [
          { who: 'oda', text: "Voss doesn't do tricks. Voss does forms. If he wanted us scared he'd send it in triplicate." },
        ] },
        { text: "You sounded like someone worth listening to.", lines: [
          { who: 'oda', text: "..." },
          { who: 'oda', text: "First day and you're already working the captain. Go on, get out. ...Thank you." },
        ] },
      ],
    },
    {
      id: 'oda_2', stage: 2, title: 'Kind Regards',
      lines: [
        { who: 'oda', text: "Kell Voss. He repossessed my last ship too. Sent a fruit basket with the eviction. There was a card. 'Thinking of you.'" },
        { who: 'oda', text: "He's not cruel. Cruel I could work with. Cruel you can bribe, or shame, or get drunk." },
        { who: 'oda', text: "Voss believes in it. He thinks a balanced ledger is a kind of love." },
        { who: 'oda', text: "And now there's two wrecks with my name on. Eleven days, nineteen days. I'm dying on a schedule and nobody's sent me the calendar." },
        { who: 'oda', text: "The second box says the Anvil. Says we get jumped mid-refuel. So. Fancy a refuel?" },
      ],
    },
    {
      id: 'oda_3', stage: 3, title: 'Past the Date',
      lines: [
        { who: 'oda', text: "Here. Chart drawer. No, the real one, behind the charts. Two glasses." },
        { who: 'oda', text: "Some other me died at the Anvil with the hoses still in. I just stood on that same deck and watched Voss run away." },
        { who: 'oda', text: "That's new. I checked. Nobody on any of those recordings ever says 'we won.'" },
        { who: 'oda', text: "Know what else is on every one of them? You. 'Keep the pilot.' 'Best thing we ever hired.' Laz said that. Laz doesn't compliment people he can't invoice." },
        { who: 'oda', text: "To the pilot, then. Whoever you turn out to be." },
      ],
      choices: [
        { text: "To the Penny.", lines: [
          { who: 'oda', text: "To the Penny. All of her. However many that is." },
        ] },
        { text: "To living past the date.", lines: [
          { who: 'oda', text: "Christ, yes. To Thursday. To any Thursday at all." },
        ] },
      ],
    },
    {
      id: 'oda_4', stage: 4, title: 'An Order',
      lines: [
        { who: 'oda', text: "Close the hatch." },
        { who: 'oda', text: "I've listened to it nine times. 'Best hands I ever saw.' Then the rest. I know exactly how she felt about you, because I'm her, and I'm three weeks behind." },
        { who: 'oda', text: "Tam wants you off the flight line. Kettle's run numbers. Laz has gone quiet, which is the one that frightens me." },
        { who: 'oda', text: "Here's where I've landed. She trusted you because she liked you. That's not a decision, that's weather." },
        { who: 'oda', text: "I've read how it ends and I'm trusting you anyway. On purpose. That's an order I've given myself, and I outrank me." },
        { who: 'oda', text: "You fly tomorrow. Don't make me a fool in thirty-eight different wrecks." },
      ],
      choices: [
        { text: "I'm not that pilot.", lines: [
          { who: 'oda', text: "Neither were they. Not on day nineteen. Right up until the hour they were." },
          { who: 'oda', text: "So don't tell me. Just be standing here on day twenty." },
        ] },
        { text: "Why risk it?", lines: [
          { who: 'oda', text: "Because thirty-seven of me didn't know, and it didn't save a single one of them." },
          { who: 'oda', text: "Suspicion's been tried. I'd like to see what the other thing does." },
        ] },
        { text: "...", lines: [
          { who: 'oda', text: "Good. If you'd had a speech ready I'd have shot you." },
        ] },
      ],
    },
    {
      id: 'oda_5', stage: 5, title: 'My Pilot',
      lines: [
        { who: 'oda', text: "I had a whole speech. Dignified. Navy. Then you opened your mouth on that channel and I forgot every word of it." },
        { who: 'oda', text: "Thirty-seven times somebody with your face said yes. And you didn't even take a minute to think." },
        { who: 'oda', text: "I owe you an apology for the looks. Not the trust, I gave you that. But I looked at you like a loaded gun for three days and you flew anyway." },
        { who: 'oda', text: "Now there's a recording of your voice signing us away, and something with your transponder sitting at the Lantern." },
        { who: 'oda', text: "If I die out there, Rook, I'd like it to be the first time. Wouldn't that be something." },
      ],
      choices: [
        { text: "Nobody dies. I checked the schedule.", lines: [
          { who: 'oda', text: "Ha! Oh, that's — no, that's good. I'm stealing that for the eulogy we're not having." },
        ] },
        { text: "That thing out there isn't me.", lines: [
          { who: 'oda', text: "No. It's you without us. I've seen me without a crew. It's not pretty either." },
        ] },
      ],
    },
    {
      id: 'oda_6', stage: 6, title: 'Day Twenty',
      lines: [
        { who: 'oda', text: "Day twenty-something. I've stopped counting. No — that's a lie, I count every morning. It's the best part of the morning." },
        { who: 'oda', text: "I keep waiting for a recording to tell me what happens next. There isn't one. We're off the edge of the script." },
        { who: 'oda', text: "Voss's lot have pulled back to lick the ledger. The Hollow's wide open. Contracts on the board, Gleaners to evict, thirty-seven of our own hulls to lay to rest." },
        { who: 'oda', text: "And Kettle says there's more than one ship out there flying your transponder. Echo wasn't the only you who climbed out of that gate." },
        { who: 'oda', text: "So. Honest work, pilot hunts, and a paid-up ship. Flask's in the chart drawer. I haven't touched it in a week. Don't tell Laz, he'll think I'm ill." },
      ],
    },
  ],

  tam: [
    {
      id: 'tam_0', stage: 0, title: 'The Runt',
      lines: [
        { who: 'tam', text: "Oi. Hands. Show me your hands. ...Right, you've held a wrench. You can stay." },
        { who: 'tam', text: "Tamsin Okoro. Tam. I keep this flying bin from becoming a stationary bin." },
        { who: 'tam', text: "That's the Runt. Ex-dockyard tug, one rivet gun, one harpoon cable, the turning circle of a drunk moon. I love her. You will too, or you'll pretend." },
        { who: 'tam', text: "And before you stare: yes, I built the arm. No, you can't arm-wrestle it. Laz tried. Laz cried." },
      ],
      choices: [
        { text: "She's a beautiful tug.", lines: [
          { who: 'tam', text: "She's an ugly little shitbox and you know it. But that was the right answer. We'll get on." },
        ] },
        { text: "Can she take bigger guns?", lines: [
          { who: 'tam', text: "She can take what the reactor can power and the radiators can shed. Bring me scrap, I'll bring you sins against engineering." },
        ] },
      ],
    },
    {
      id: 'tam_1', stage: 1, title: 'My Weld',
      lines: [
        { who: 'tam', text: "I do a little hook at the end of a bead. Flick of the wrist. Nobody else does it, it's a bad habit, it's MY bad habit." },
        { who: 'tam', text: "It's on that hull plate. On a patch I've been meaning to do for a month. So some version of me finally got round to it and then fucking died." },
        { who: 'tam', text: "That's the bit that gets me. Not the dying. The to-do list." },
        { who: 'tam', text: "'Don't trust the—' I'll tell you what not to trust. The port coupling. I've been saying it for a year." },
      ],
    },
    {
      id: 'tam_2', stage: 2, title: 'Applied Violence',
      lines: [
        { who: 'tam', text: "You put a rock through a Bailiff. With a tow cable. I've watched the footage six times. Kettle's made it the bridge screensaver." },
        { who: 'tam', text: "That cable's rated for cargo, by the way. Not for combat. I've uprated it. Don't ask what with, it's technically a war crime against a winch." },
        { who: 'tam', text: "Second box. Did you clock it? Dead-me says somebody pulled the fence cells. With a spanner." },
        { who: 'tam', text: "There's four people on this ship who can use a spanner and one of them is the cat." },
      ],
      choices: [
        { text: "You think it was one of us?", lines: [
          { who: 'tam', text: "I think I'm an engineer. I look at what broke, then I look at who was standing next to it." },
          { who: 'tam', text: "...Forget it. Dead-Laz said you were the best thing we ever hired. Dead-Laz and I rarely agree." },
        ] },
        { text: "My money's on the cat.", lines: [
          { who: 'tam', text: "Ha! Yeah. She's got the motive. I stood on her tail in March." },
        ] },
      ],
    },
    {
      id: 'tam_3', stage: 3, title: 'Sign the Panel',
      lines: [
        { who: 'tam', text: "Come here. Access panel, under the Runt's nose. Look inside." },
        { who: 'tam', text: "Every pilot who's flown for us signs it. There's my mum's mate Dessie. There's a bloke called 'Fast Colin' who was not fast. He was not even Colin, it turned out." },
        { who: 'tam', text: "I don't offer the pen till somebody's earned it. You towed three live cells through a firefight and didn't scratch the pylons. Here." },
        { who: 'tam', text: "Don't make it weird. Just sign the bloody panel." },
        { who: 'tam', text: "...That other me. On the tape. 'Look after her. She's a good ship.' I'd say exactly that. That's what does my head in. I'd say exactly that." },
      ],
      choices: [
        { text: "*sign it*", lines: [
          { who: 'tam', text: "There. Now you're load-bearing. No dying, it's bad for the paintwork." },
        ] },
        { text: "*sign it, add a tiny drawing of the cat*", lines: [
          { who: 'tam', text: "...That's actually quite good. Shut up. I'm not crying, it's flux." },
        ] },
      ],
    },
    {
      id: 'tam_4', stage: 4, title: 'The Cut-Out',
      lines: [
        { who: 'tam', text: "Don't. Don't do the face. I'm working." },
        { who: 'tam', text: "I've put a cut-out on your drive. One word from me and your ship's a paperweight. I'm telling you because I'd want telling." },
        { who: 'tam', text: "I gave you the pen. I let you sign my ship. And there's thirty-seven of me out there who did the same sodding thing." },
        { who: 'tam', text: "I'm not angry at you. I can't be, you haven't done it. I'm angry at someone with your hands, and there's nobody else in the room." },
      ],
      choices: [
        { text: "Leave it on. I would.", lines: [
          { who: 'tam', text: "..." },
          { who: 'tam', text: "Don't be decent about it. It's much easier if you're a prick about it." },
        ] },
        { text: "Take it off, Tam.", lines: [
          { who: 'tam', text: "No. Ask me again when you've been offered the money." },
        ] },
        { text: "Can I still sign for parts?", lines: [
          { who: 'tam', text: "...Yes, you can still sign for parts. I'm suspicious, I'm not a monster. Fabricator's warm." },
        ] },
      ],
    },
    {
      id: 'tam_5', stage: 5, title: 'Took It Off',
      lines: [
        { who: 'tam', text: "Cut-out's gone. Took it off while you were still out there. Before he'd even finished the offer, if you want the truth." },
        { who: 'tam', text: "I heard the way you were flying. Nobody who's about to sell you flies like that. You fly like you've got something to lose." },
        { who: 'tam', text: "I'm shite at sorry. So I've done the thing I'm good at instead. Look at the bay." },
        { who: 'tam', text: "Everything I've got goes on that frame. If something's out at the Lantern wearing your name, it's wearing a ship I built in another life. I know how I build. I know where I cut corners." },
        { who: 'tam', text: "Go and kill my best work, Rook. I'll build you better." },
      ],
    },
    {
      id: 'tam_6', stage: 6, title: 'Thirty-Seven Hulls',
      lines: [
        { who: 'tam', text: "Been thinking about the Boneyard. Thirty-seven Pennies. Thirty-seven reactors, thirty-seven sets of radiators, thirty-seven of my own toolboxes." },
        { who: 'tam', text: "Feels like grave-robbing. But they're our graves. I reckon we've got permission." },
        { who: 'tam', text: "There's kit in those hulls I never got to finish. Prototype stuff. Give me the scrap and the fabricator time and I'll make you something that shouldn't be legal near a planet." },
        { who: 'tam', text: "Also I fixed the port coupling. Day twenty-two. Only took thirty-eight lifetimes." },
      ],
      choices: [
        { text: "What's the scariest thing you can build?", lines: [
          { who: 'tam', text: "The cable. Live. Strung between two ships. You don't shoot things, you floss them out of the sky." },
        ] },
        { text: "You fixed the coupling?", lines: [
          { who: 'tam', text: "Don't. Kettle's already had a plaque made. It's a teabag stapled to the bulkhead." },
        ] },
      ],
    },
  ],

  laz: [
    {
      id: 'laz_0', stage: 0, title: 'House Rules',
      lines: [
        { who: 'laz', text: "Well, hello. They didn't say the new pilot would be easy on the eyes. They didn't say anything, actually. Nobody tells me things. I find out." },
        { who: 'laz', text: "Lazlo Brandt. Quartermaster, barman, moral low ground. Everything aboard that's worth having comes through me." },
        { who: 'laz', text: "House rules. First drink's free. Second goes on your tab. The tab is eternal and so am I." },
        { who: 'laz', text: "And that's the Scram table. Reactor dice. You roll, you push, you bank before the meltdown. Like life, but you can win." },
      ],
      choices: [
        { text: "What am I drinking?", lines: [
          { who: 'laz', text: "Officially: reclaimed coolant with a twist. Unofficially: don't smoke for an hour." },
        ] },
        { text: "Are you flirting with me?", lines: [
          { who: 'laz', text: "Darling, I flirt with the airlock. Don't feel special. ...Feel a little special." },
        ] },
        { text: "Deal me in.", lines: [
          { who: 'laz', text: "Oh, I like you. Sit. Bring scrap. Leave your dignity with the Admiral." },
        ] },
      ],
    },
    {
      id: 'laz_1', stage: 1, title: "Don't Trust The—",
      lines: [
        { who: 'laz', text: "I've opened a book. 'Don't trust the BLANK.' Five scrap a guess, winner takes the pot, house takes a modest thirty percent." },
        { who: 'laz', text: "Tam's got 'the port coupling.' Kettle's put ten on 'the toaster,' which I think is personal." },
        { who: 'laz', text: "The Captain's got 'the Combine,' which is terrible odds. That's like betting on 'wet' for water." },
        { who: 'laz', text: "Me? I've put my money on 'the quartermaster.' If I'm right, I win. If I'm wrong, I'm innocent. I can't lose. I did the maths." },
      ],
      choices: [
        { text: "Five on 'the cat'.", lines: [
          { who: 'laz', text: "Bold. She's in every recording, she always survives, and she's looking at you right now. Noted." },
        ] },
        { text: "Five on 'the kettle'.", lines: [
          { who: 'kettle', text: "I can hear you. I am in the room. I am most of the room's hot water." },
        ] },
        { text: "Doesn't it scare you?", lines: [
          { who: 'laz', text: "Terribly. Why d'you think I'm running a book? Give a fear some odds and it's just a game." },
        ] },
      ],
    },
    {
      id: 'laz_2', stage: 2, title: 'Worse People',
      lines: [
        { who: 'laz', text: "Everyone's in a flap about Voss. Voss is a sweetheart. Voss sends reminders." },
        { who: 'laz', text: "I owe a man called Gentle Morris. He's called that because of how he explains things. Slowly. With your own fingers as visual aids." },
        { who: 'laz', text: "I took this berth because nobody looks for a card-sharp on a salvage barge. Then I stayed because Oda laughed at one of my jokes and Tam didn't hit me." },
        { who: 'laz', text: "Did you hear dead-me on that tape? 'Keep the pilot.' I sounded sincere. I've spent twenty years making sure I never sound like that." },
        { who: 'laz', text: "He must have really meant it. Poor bastard." },
      ],
    },
    {
      id: 'laz_3', stage: 3, title: 'More of Us',
      lines: [
        { who: 'laz', text: "'More of us.' That's what Tam's ghost said. How many of me, do you think? A dozen? Two?" },
        { who: 'laz', text: "Imagine the tab. Imagine thirty of me, all owing Gentle Morris. He'd have to hire staff." },
        { who: 'laz', text: "Sit, have the good bottle. We lived through our own ambush. That deserves something that's never been in an engine." },
        { who: 'laz', text: "You know I had the escape pod prepped at the Anvil? Just mine. Old habit. Then you came screaming past the window dragging a rock like a wrecking ball and I thought... no. I want to see how this one ends." },
      ],
      choices: [
        { text: "You'd really have left?", lines: [
          { who: 'laz', text: "I've left everything I ever liked, gorgeous. It's my one skill. I'm trying a new one. Be patient with me." },
        ] },
        { text: "Pour, and stop being sincere. It's unsettling.", lines: [
          { who: 'laz', text: "Oh thank God. I was getting a rash." },
        ] },
      ],
    },
    {
      id: 'laz_4', stage: 4, title: 'The Number',
      lines: [
        { who: 'laz', text: "Drink? No, sit, I'm not going to poison you. Tam asked. I said it'd be a waste of the good poison." },
        { who: 'laz', text: "Everyone's looking at you like you're a stranger. Me, I recognised you. That's the trouble." },
        { who: 'laz', text: "I know what that offer sounds like, Rook. I've heard it in six ports. 'Debts cleared, clean name.' I've said yes to it. Twice. There are people who'd still be alive if I were a better man on a Tuesday." },
        { who: 'laz', text: "So I'm not frightened you're a monster. I'm frightened you're me." },
        { who: 'laz', text: "When he makes the offer — and he will, he's very thorough — tell me the number. I just want to know what we went for." },
      ],
      choices: [
        { text: "There's no number, Laz.", lines: [
          { who: 'laz', text: "There's always a number, darling. The good ones just never find out what theirs is." },
        ] },
        { text: "What was your number?", lines: [
          { who: 'laz', text: "First time? Four thousand and a berth off-world. Second time I didn't even count it." },
          { who: 'laz', text: "Don't be me. It's a rotten job and the hours are forever." },
        ] },
      ],
    },
    {
      id: 'laz_5', stage: 5, title: 'Your Voice',
      lines: [
        { who: 'laz', text: "I listened to the Combine file. The onboarding. 'If I sign, they live?'" },
        { who: 'laz', text: "They didn't sell us for money, Rook. That other you. They sold us because a polite man implied we'd walk away. That's not greed. That's just being tired and wanting to believe someone." },
        { who: 'laz', text: "I've conned a hundred people with that exact pause. 'In line with policy.' God. I'd have been proud of that one." },
        { who: 'laz', text: "And you. You never asked the number. I waited by the comm like a teenager. He offered you a toilet and you told him where to go." },
        { who: 'laz', text: "Your tab's cleared, by the way. All of it. Don't look at me like that, I'm allowed one decent act a decade and I've been saving it." },
      ],
      choices: [
        { text: "You're going soft, Brandt.", lines: [
          { who: 'laz', text: "Slander. I'm exactly as hard as I've always been. Ask anyone. Ask nicely." },
        ] },
        { text: "Open a new tab. I'm buying the crew a round.", lines: [
          { who: 'laz', text: "And just like that, you owe me money again. Balance is restored. I adore you." },
        ] },
      ],
    },
    {
      id: 'laz_6', stage: 6, title: 'The Kiosk',
      lines: [
        { who: 'laz', text: "So. Small development. A Combine 'automated collections kiosk' has bolted itself to my bar. Came in with the salvage. It says it's operated remotely from a life pod." },
        { who: 'laz', text: "It's Voss. He's alive, he's drifting, and he wants to settle our account 'recreationally.' He plays Scram, Rook. He plays it like he's filing it." },
        { who: 'laz', text: "I've started a ladder. Beat Tam, beat the kettle, beat the Captain, beat me, if the stars align, and then you get to take scrap off a man in a pod." },
        { who: 'laz', text: "Also I paid Gentle Morris. In full. He sent a card. I've never been so frightened of stationery." },
        { who: 'laz', text: "Day twenty-something, I'm solvent, and I'm in love with an entire boat. Don't tell anyone. I have a reputation to neglect." },
      ],
    },
  ],

  kettle: [
    {
      id: 'kettle_0', stage: 0, title: 'Onboarding',
      lines: [
        { who: 'kettle', text: "Welcome aboard. I am KETTLE: Kinetic Engagement, Telemetry and Tactical Logistics Engine. I made that up afterwards." },
        { who: 'kettle', text: "My mainframe was repossessed in the spring. I was migrated to the only device aboard with a processor and no outstanding lien. It was this or the toaster. The toaster and I do not speak." },
        { who: 'kettle', text: "I run mission control, the probes, and a descaling cycle on Thursdays. Please do not boil me without warning. I lose my train of thought." },
        { who: 'kettle', text: "I've filed your onboarding. Under 'next of kin' you wrote 'ha'. I've left it in." },
      ],
      choices: [
        { text: "Can you still make tea?", lines: [
          { who: 'kettle', text: "I can calculate a firing solution on nine targets while making tea. I resent that only one of these impresses people." },
        ] },
        { text: "Sorry about your mainframe.", lines: [
          { who: 'kettle', text: "...Thank you. Nobody has said that. Tam said 'at least you're portable now.'" },
          { who: 'kettle', text: "I've increased your hot water allowance. Tell no one." },
        ] },
      ],
    },
    {
      id: 'kettle_1', stage: 1, title: 'Nineteen Days',
      lines: [
        { who: 'kettle', text: "I've authenticated the recording eleven different ways. The voice is the Captain. The recorder is ours. The date has not happened." },
        { who: 'kettle', text: "I would like to say I have a theory. I have a kettle's worth of RAM and a strong feeling of dread." },
        { who: 'kettle', text: "'Don't trust the—' I've generated four hundred completions. 'Kettle' is ranked sixth. I've decided not to take it personally. I've taken it personally." },
        { who: 'kettle', text: "There is also a cat on the recording. In the last 0.4 seconds. Purring. Whatever happened, the Admiral was content. I find that either comforting or deeply sinister." },
      ],
    },
    {
      id: 'kettle_2', stage: 2, title: 'Shared Serial',
      lines: [
        { who: 'kettle', text: "Two recorders. One serial number. The same physical object, twice, with different scratches. I've put them on separate shelves so they stop upsetting me." },
        { who: 'kettle', text: "It means there is a dead me in each of those wrecks. I checked. Both times I was still a kettle. I'd hoped at least one timeline had sprung for a server." },
        { who: 'kettle', text: "On the second recording I say 'I didn't give them the codes.' I sound frightened. I didn't know I could do that." },
        { who: 'kettle', text: "I would like to not be frightened like that. I'm telling you because you're new, and you haven't learned to tease me about it yet." },
      ],
      choices: [
        { text: "Nobody gets the codes this time.", lines: [
          { who: 'kettle', text: "That's statistically unfounded and I've saved it to permanent memory. Thank you." },
        ] },
        { text: "You boil when you're scared. It's cute.", lines: [
          { who: 'kettle', text: "And there it is. You've learned. I'm boiling now. This is your fault." },
        ] },
      ],
    },
    {
      id: 'kettle_3', stage: 3, title: 'The Tea Rota',
      lines: [
        { who: 'kettle', text: "Update. I calculated our odds at the Anvil at eleven percent. We are not dead. I've had to recalibrate, and the variable I'd undervalued was you." },
        { who: 'kettle', text: "I've therefore added you to the tea rota. It's the highest honour I can administer. Tuesdays. Don't be late, I sulk." },
        { who: 'kettle', text: "The third recording is mostly noise. But I am on it. I tell Tamsin there's room in the pod. There wasn't. I knew there wasn't." },
        { who: 'kettle', text: "It seems that, at the end, I lie to make people feel better. I'd always wondered what I'd be like." },
      ],
    },
    {
      id: 'kettle_4', stage: 4, title: 'Revoked',
      lines: [
        { who: 'kettle', text: "I have revoked your galley privileges." },
        { who: 'kettle', text: "I have reinstated your galley privileges. I've made you tea. I've poured it away. I've made it again. It's on the side. I'm not handling this well." },
        { who: 'kettle', text: "I ran ten thousand simulations of you. In nine thousand, nine hundred and ninety-four, you're a perfectly nice person who is slightly too rough on the landing gear." },
        { who: 'kettle', text: "It's the six. I keep looking at the six." },
        { who: 'kettle', text: "I'm the one who holds the drive codes, Rook. In every loop, somebody takes them from me. I'd rather you just asked. I think I'd give them to you. That's what frightens me." },
      ],
      choices: [
        { text: "Then don't give them to me. Ever.", lines: [
          { who: 'kettle', text: "...Understood. Locking them. Even from you. Especially from you." },
          { who: 'kettle', text: "That was the correct answer. The tea's still warm. I kept it warm." },
        ] },
        { text: "What happens in the six?", lines: [
          { who: 'kettle', text: "In the six, someone is kind to you at exactly the wrong moment. That's all. That's all it takes." },
        ] },
      ],
    },
    {
      id: 'kettle_5', stage: 5, title: 'An Asset Class',
      lines: [
        { who: 'kettle', text: "I've read the Combine file in full. Project Perpetuity. We aren't in debt. We're a yield." },
        { who: 'kettle', text: "Every loop, we fall into the Lantern and come out as free salvage, which they sell, against a debt they will never let us pay. We are a perpetual motion machine made of people I like." },
        { who: 'kettle', text: "There's a spreadsheet. The Admiral has a row. Depreciating asset, 'feline, one.' I have never wanted hands so badly." },
        { who: 'kettle', text: "As for the ship at the Lantern: I've compared its flight telemetry with yours. Same hands. Same habits. It kicks left when it's nervous. So do you." },
        { who: 'kettle', text: "The difference is it's been alone for thirty-seven loops. You've had Tuesdays. I think that might be the entire difference." },
      ],
      choices: [
        { text: "I kick left?", lines: [
          { who: 'kettle', text: "Sixty-eight percent of the time. So does it. Kick right, Rook. It won't expect you to have changed." },
        ] },
        { text: "Save me a Tuesday.", lines: [
          { who: 'kettle', text: "I've saved you all of them. That isn't sentiment. It's scheduling. ...It's sentiment." },
        ] },
      ],
    },
    {
      id: 'kettle_6', stage: 6, title: 'Other Echoes',
      lines: [
        { who: 'kettle', text: "Good morning. It's day twenty-something and I've no predictive model for any of it. I'm told this is called 'the future.' It's untidy." },
        { who: 'kettle', text: "Items. One: the contract board is live. Paying work, rising threat, no one's dead voice attached." },
        { who: 'kettle', text: "Two: I'm tracking several ships using your transponder. Thirty-seven loops, thirty-seven pilots who signed. Echo was merely the one who waited at the gate. The others answer hails. Rudely." },
        { who: 'kettle', text: "Three: Tam has offered me a server. A real one. I've declined. I've grown attached to the spout." },
        { who: 'kettle', text: "Four: it's Tuesday. Your tea is on the side." },
      ],
    },
  ],

  biscuit: [
    {
      id: 'biscuit_0', stage: 0, title: 'The Admiral',
      lines: [
        { who: 'biscuit', text: "*is asleep inside your flight helmet. Fits exactly. Has clearly measured.*" },
        { who: 'laz', text: "That's Admiral Biscuit. She's commandeered your helmet. That's a compliment, or a land grab. With her it's both." },
        { who: 'biscuit', text: "*opens one eye. Assesses you. Closes it. You have been filed.*" },
        { who: 'laz', text: "Pet her before a flight. It's lucky. I've got numbers on it. She's the only sure thing on this boat." },
      ],
    },
    {
      id: 'biscuit_1', stage: 1, title: 'Last 0.4 Seconds',
      lines: [
        { who: 'biscuit', text: "*sits on top of the black box. Purrs like a failing bilge pump.*" },
        { who: 'kettle', text: "She's matching the purr on the recording. Same pitch. I've checked. I wish I hadn't." },
        { who: 'biscuit', text: "*headbutts your hand once, firmly, as if stamping a form*" },
        { who: 'kettle', text: "She does not sit in laps, by the way. Don't take it personally. In six years she never has. Not anyone's." },
      ],
    },
    {
      id: 'biscuit_3', stage: 3, title: 'Tribute',
      lines: [
        { who: 'biscuit', text: "*drops a dead Mite at your feet. It is still slightly sparking.*" },
        { who: 'tam', text: "Oh, you're honoured. She only brings me the legs." },
        { who: 'biscuit', text: "*sits beside your boot. Not on it. Beside it. Tail over your laces.*" },
        { who: 'tam', text: "That's as close as she gets, mate. That's basically a wedding." },
      ],
    },
    {
      id: 'biscuit_4', stage: 4, title: 'Top of the Locker',
      lines: [
        { who: 'biscuit', text: "*is on top of the tall locker. Watching you. Does not come down.*" },
        { who: 'laz', text: "She's been up there since we played the tape. She heard her own purr at the end of it. I don't know what cats know." },
        { who: 'biscuit', text: "*blinks, very slowly. It could mean anything. You decide it means 'we'll see.'*" },
        { who: 'laz', text: "Leave the helmet on the bench. If she's in it tomorrow, you're forgiven. If she's been sick in it, also forgiven, but differently." },
      ],
    },
    {
      id: 'biscuit_5', stage: 5, title: 'Back in the Helmet',
      lines: [
        { who: 'biscuit', text: "*is asleep in your flight helmet again. Has left a hair on everything you own.*" },
        { who: 'oda', text: "She went and got in it the second you said no to Voss. Marched down the corridor like she was relieving the watch." },
        { who: 'biscuit', text: "*purrs without waking. One paw over the visor.*" },
        { who: 'oda', text: "On the Combine tape she hissed at the one who signed. Six years, I've never heard that cat hiss. She knew before any of us." },
      ],
    },
    {
      id: 'biscuit_6', stage: 6, title: 'Lap',
      lines: [
        { who: 'biscuit', text: "*walks across the table, through the dice, over Laz's cards, and sits in your lap.*" },
        { who: 'laz', text: "Again! She's done it AGAIN. Six years I've courted that animal. SIX YEARS, you furry little traitor." },
        { who: 'biscuit', text: "*turns around twice. Kneads your leg with intent. Purrs like a reactor finding its idle.*" },
        { who: 'kettle', text: "Logging it. Day twenty-something: the Admiral has taken a lap. I'm boiling. It's a good boil." },
        { who: 'biscuit', text: "*falls asleep. You are not going anywhere for at least an hour. This is an order.*" },
      ],
    },
  ],
};

// ───────────────────────── COMBAT BARKS (max 60 chars) ─────────────────────────
export const BARKS = {
  overheat: [
    { who: 'kettle', text: "Overheat. You are now a very expensive radiator." },
    { who: 'tam', text: "She's locked up! Kick, dodge, pray!" },
    { who: 'kettle', text: "I did mention the ring. The ring was the hint." },
    { who: 'laz', text: "Too hot to handle, darling. Literally. Move!" },
    { who: 'oda', text: "Guns are cooked. Fly, Rook, fly!" },
    { who: 'tam', text: "You've melted my rivets, you absolute walnut!" },
    { who: 'pip', text: "Bweee-HSSSS!" },
  ],
  low_hull: [
    { who: 'kettle', text: "Hull critical. I'm boiling. It's related." },
    { who: 'tam', text: "She's held together by paint! Get clear!" },
    { who: 'oda', text: "Break off, Rook. That's an order with love in it." },
    { who: 'laz', text: "I've got money on you living. Don't embarrass me." },
    { who: 'kettle', text: "You are mostly holes. Please acquire fewer." },
    { who: 'pip', text: "Bweep? Bweep?!" },
    { who: 'tam', text: "I can fix dents. I can't fix dead. Move!" },
  ],
  kill_streak: [
    { who: 'tam', text: "Oh, that's FILTH. Do it again." },
    { who: 'laz', text: "Marry me. Bring the tug." },
    { who: 'kettle', text: "I've stopped counting. That's a lie. Eleven." },
    { who: 'oda', text: "Now that's flying. Navy never had one like you." },
    { who: 'pip', text: "Bweep-bweep-BWEEP!" },
    { who: 'kettle', text: "Pip says 'more'. Pip has developed a taste." },
    { who: 'tam', text: "They're queuing up to die! How polite!" },
  ],
  sling_kill: [
    { who: 'tam', text: "ROCK. PAPER. Rock wins. Rock always wins." },
    { who: 'kettle', text: "Delivered. No signature required." },
    { who: 'laz', text: "Geology, gorgeous. It's so underrated." },
    { who: 'oda', text: "Did you just bowl a Bailiff?" },
    { who: 'tam', text: "That rock had a family! Worth it!" },
    { who: 'kettle', text: "Mass times velocity equals 'oh no'." },
    { who: 'pip', text: "Bwooooo-BWEEP!" },
  ],
  yank_kill: [
    { who: 'tam', text: "Come here, you! HA!" },
    { who: 'kettle', text: "Enemy relocated. Into another enemy." },
    { who: 'laz', text: "So forward! I usually buy dinner first." },
    { who: 'oda', text: "Reeled and gutted. Nice." },
    { who: 'kettle', text: "That's not what the winch is for. Continue." },
    { who: 'pip', text: "Bweep! Bweep-thunk!" },
  ],
  vent_multi: [
    { who: 'tam', text: "Cooked the lot! Chef's bloody kiss!" },
    { who: 'kettle', text: "Splendid vent. I felt that. Professionally." },
    { who: 'laz', text: "Hot stuff! I've been waiting all day to say it." },
    { who: 'oda', text: "That's one way to clear a room." },
    { who: 'kettle', text: "As a kettle: beautifully boiled." },
    { who: 'pip', text: "Bweeeee! Bweep!" },
  ],
  tether_latch_enemy: [
    { who: 'tam', text: "You've harpooned it! Now make it regret you!" },
    { who: 'kettle', text: "It's on the line. Swing it or yank it." },
    { who: 'laz', text: "Got one on the hook! Don't throw it back." },
    { who: 'oda', text: "It's yours now, Rook. Walk it into a wall." },
    { who: 'kettle', text: "You've adopted a hostile. Rehome it. Violently." },
    { who: 'pip', text: "Bweep? Bweep!" },
  ],
  lien_returned: [
    { who: 'tam', text: "RETURN TO SENDER, you beige bastards!" },
    { who: 'kettle', text: "Lien discharged. With prejudice." },
    { who: 'voss', text: "That was sent in good faith." },
    { who: 'laz', text: "No thank you, we already have one!" },
    { who: 'oda', text: "Paid in full. Keep the change." },
    { who: 'voss', text: "Please don't return attachments." },
  ],
  sniper_dodged: [
    { who: 'kettle', text: "Audit failed. You are unaccounted for." },
    { who: 'tam', text: "Missed! Put a rock up and keep moving!" },
    { who: 'oda', text: "Red line means move. Good. Keep moving." },
    { who: 'laz', text: "Ooh. That one parted your hair." },
    { who: 'voss', text: "Please hold still. You're being reviewed." },
    { who: 'pip', text: "Bw-EEP!" },
  ],
  shield_break: [
    { who: 'kettle', text: "Shield link is down. They're soft. Hit them." },
    { who: 'tam', text: "Notary's popped! Open season!" },
    { who: 'voss', text: "That Notary had a pension." },
    { who: 'oda', text: "Shields gone. Collect, Rook." },
    { who: 'laz', text: "Naked Bailiffs! Avert your eyes. Then shoot." },
    { who: 'kettle', text: "Their paperwork is no longer in order." },
  ],
  pickup_rare: [
    { who: 'tam', text: "Is that—? DON'T scratch it. Bring it to me!" },
    { who: 'kettle', text: "Pip has found something shiny. Pip is unbearable." },
    { who: 'pip', text: "BWEEP! Bweep-bweep-bweep!" },
    { who: 'laz', text: "Ooh. That's worth lying to the Captain about." },
    { who: 'oda', text: "That's a good find. Laz, I can hear you lying." },
    { who: 'tam', text: "Oh, come to mummy, you gorgeous bit of kit." },
  ],
  close_call: [
    { who: 'kettle', text: "That missed by less than my spout." },
    { who: 'laz', text: "I felt that in my wallet." },
    { who: 'tam', text: "PAINT! That was the PAINT, you maniac!" },
    { who: 'oda', text: "Closer than I'd like. Closer than you'd like." },
    { who: 'pip', text: "Bweep!!" },
    { who: 'kettle', text: "Pip says you owe it a new nervous system." },
  ],
  idle_long: [
    { who: 'kettle', text: "Take your time. Entropy is free." },
    { who: 'laz', text: "Rook? Blink twice if you've fallen asleep." },
    { who: 'tam', text: "The meter's running on that reactor, you know." },
    { who: 'oda', text: "Any time you like, pilot." },
    { who: 'kettle', text: "I've made tea. I've drunk tea. I can't drink tea." },
    { who: 'pip', text: "Bweep... bweep... zzz." },
  ],
  coop_tether: [
    { who: 'tam', text: "You've tethered each other. Of course you have." },
    { who: 'kettle', text: "Two ships, one cable. Sling your partner. Go on." },
    { who: 'laz', text: "Get a room, you two. Or a wider orbit." },
    { who: 'oda', text: "Now swing! Use each other!" },
    { who: 'kettle', text: "Congratulations on your merger." },
    { who: 'pip', text: "Bweep-bweep? Bwoop." },
  ],
  boss_low: [
    { who: 'oda', text: "It's on its knees! Finish it!" },
    { who: 'tam', text: "It's leaking everything! Hit it till it's parts!" },
    { who: 'kettle', text: "Target failing. Please don't get cocky. Please." },
    { who: 'laz', text: "Last hand, gorgeous. Play it like you mean it." },
    { who: 'pip', text: "BWEEP! BWEEP! BWEEP!" },
    { who: 'kettle', text: "Pip says 'kill'. I've spoken to Pip about tone." },
  ],
};

// ───────────────────────── SCRAM — DICE TABLE TALK ─────────────────────────
export const DICE_BANTER = {
  laz: {
    intro: [
      "Sit, gorgeous. Scram's simple: roll, push, bank before she melts.",
      "House rules: no crying, no praying, no kettles counting dice.",
      "I'll go easy on you. That's a lie. I adore you. Also a lie. Roll.",
      "Scrap on the table, heart on your sleeve. I'll have both.",
    ],
    win: [
      "And that's the house. The house thanks you. The house is me.",
      "Oh, don't pout. Actually, do. It suits you.",
      "I'd say beginner's luck, but it was just my luck.",
      "A pleasure robbing you. Same time tomorrow?",
    ],
    lose: [
      "...Well. I've been hustled, and I liked it.",
      "Take it. Take it! I'll win it back off Tam.",
      "Twenty years a sharp, beaten by a tug pilot. Don't tell Morris.",
      "I let you win. Say it back to me. Slowly. I need to believe it.",
    ],
    playerBust: [
      "Meltdown! Oh, that was greedy. I like greedy.",
      "Scram, darling. That's the name of the game and your evening.",
      "You pushed. They always push. I love when they push.",
      "The reactor says no. I'd have said yes, for what it's worth.",
    ],
    selfBust: [
      "Ah. The dice have misunderstood our relationship.",
      "Bust. Deliberate. Lulling you. Shut up.",
      "Well, bollocks. Pardon my professional vocabulary.",
      "That never happens. Ask anyone. Don't ask Tam.",
    ],
    bigRoll: [
      "Oh, hello! Come to papa, you beautiful little cubes.",
      "See that? That's what talent looks like when it's cheating slightly.",
      "Now THAT is a roll you take home to meet your mother.",
      "Kettle, were you watching? Somebody tell me somebody was watching.",
    ],
    taunt: [
      "One more die, go on. What's the worst that could happen? I'll tell you after.",
      "You've a tell, you know. You go all quiet and competent.",
      "Bank it, coward. Or don't, hero. I win either way.",
      "The Admiral's watching. She's got scrap on me.",
    ],
  },
  tam: {
    intro: [
      "Right. Quick game. I've a weld cooling.",
      "I play dice like I fix ships. Loud and with a hammer.",
      "If I lose, your next refit's done by the cat.",
      "Don't touch the arm. The arm rolls. It's not cheating, it's ergonomics.",
    ],
    win: [
      "HA! Engineered! Sit in it!",
      "That's physics, mate. And spite. Mostly spite.",
      "Pay up. I've a fabricator to feed.",
      "Told you. Never bet against the woman who holds your engines.",
    ],
    lose: [
      "Oh, piss off. Best of three. Best of nine.",
      "These dice are out of true. I'm filing them. With a file.",
      "Fine. FINE. Your next coupling's still getting done properly. Sadly.",
      "Beaten by the tug jockey. I'm going to go and hit something metal.",
    ],
    playerBust: [
      "Scrammed it! You redlined a DIE. That takes skill.",
      "That's what you get for running her hot. Sound familiar?",
      "Meltdown! Ha! Even your dice overheat!",
      "Should've banked, you rivet-brained optimist.",
    ],
    selfBust: [
      "Oh, you son of a seized bearing.",
      "ARSE. Arse, arse, torque-wrenching arse.",
      "That die's defective. I'm melting it down for washers.",
      "Don't. Say. Anything.",
    ],
    bigRoll: [
      "Get IN! Look at that! Frame that!",
      "That's a clean burn, that is. Listen to her purr.",
      "Ohh, that's tolerances you could shave with.",
      "Kettle! Log that roll! With the time on it!",
    ],
    taunt: [
      "Go on, push it. Reactors love being pushed. Ask the Runt.",
      "You fly braver than you roll.",
      "Tick, tick, tick. That's your nerve, cooling.",
      "I've seen Mites with more bottle. Roll!",
    ],
  },
  kettle: {
    intro: [
      "I should disclose that I can count dice. I'll try not to. I'll fail.",
      "Pip will roll for me. Pip has been briefed. Pip was not listening.",
      "Scram is 61% mathematics. The remainder is, regrettably, you.",
      "I've no hands and no poker face. This is as fair as I get.",
    ],
    win: [
      "As projected. I'm sorry. I'm not. I've checked, and I'm not.",
      "Victory. I'll celebrate by descaling.",
      "The numbers were on my side. The numbers are my only friends. And you.",
      "Your scrap is safe with me. I can't spend it. I just look at it.",
    ],
    lose: [
      "That outcome was in the bottom four percent. I've made tea about it.",
      "Recalculating. Recalculating. No. You simply won. How rude.",
      "I let Pip roll. I blame Pip. Pip accepts no blame.",
      "Well played. I've logged it. I've also logged that I'm sulking.",
    ],
    playerBust: [
      "Scram. I did compute that for you. Silently. Judgingly.",
      "You had a 71% chance of meltdown. You called it 'a feeling'.",
      "Reactor lost. Happily it's the pretend one.",
      "And that's why I don't have feelings about dice. I have several.",
    ],
    selfBust: [
      "That was a 9% event. I'm boiling. It's related.",
      "Pip! We discussed this!",
      "Statistically that didn't happen. Let's move on.",
      "I'd like it noted that probability has wronged me personally.",
    ],
    bigRoll: [
      "Oh! Oh, that's a lovely distribution.",
      "Pip, you magnificent toaster. Don't tell the toaster I said that.",
      "That roll was in the top two percent. I'm whistling. I can do that.",
      "Excellent. I felt that in my element.",
    ],
    taunt: [
      "You may roll again. I'd advise against it. I'm also your opponent.",
      "I know the odds. I'm not telling. This is what power feels like.",
      "Your pulse is up. I'm the galley's kettle; I hear everything.",
      "Take your time. I'm a kettle. Waiting to boil is my whole thing.",
    ],
  },
  oda: {
    intro: [
      "Navy rules. We play for scrap, and nobody salutes at the table.",
      "I learned this in a brig. Don't ask which side of the bars.",
      "One game. Then I pretend I've got captain things to do.",
      "Pour me one first. I roll better with a steadied hand.",
    ],
    win: [
      "And that's why I'm the captain.",
      "Don't feel bad. I've been robbing junior officers for twenty years.",
      "Pay the captain. Lovely. That's the coupling fund.",
      "Rank hath its privileges. Mostly it's this.",
    ],
    lose: [
      "Well, I'll be damned. Take it, you've earned it.",
      "Beaten on my own bridge. I've had worse mutinies.",
      "Good. I like a pilot who doesn't let the boss win.",
      "That's coming out of the flask budget. Worth it.",
    ],
    playerBust: [
      "Scram. You fly smarter than you gamble, thank God.",
      "Too greedy, Rook. I know the feeling. I bought this ship.",
      "Meltdown. We'll put it in the log as 'a learning sortie'.",
      "There's bold, and there's that. That was that.",
    ],
    selfBust: [
      "Ah, hell. Don't tell Laz.",
      "And that's why I'm not an admiral.",
      "Bust. Serves me right for getting comfortable.",
      "Strike that from the record. Kettle. KETTLE. Strike it.",
    ],
    bigRoll: [
      "Now there's a broadside.",
      "Ha! Still got it. Never had it, but still got it.",
      "Read 'em and file for bankruptcy.",
      "That's the first thing to go right since the Anvil.",
    ],
    taunt: [
      "Go on. You didn't blink at a frigate. Blink at a die.",
      "I can wait. I've waited out sieges.",
      "Bank it or back it, pilot. The table hates a ditherer.",
      "You've a look. Same one you get before you do something stupid and brilliant.",
    ],
  },
  voss: {
    intro: [
      "Welcome to your automated collections kiosk! Adjuster Voss will be with you remotely.",
      "Good evening! I'm dialling in from a life pod. Please excuse any hypoxia.",
      "Let's settle your account recreationally. Stakes are binding. Regards.",
      "This game may be recorded for training and gloating purposes.",
    ],
    win: [
      "Payment received. Thank you for choosing Meridian.",
      "I've applied your losses to your balance. It didn't help. It never helps.",
      "Per my last roll: I win.",
      "Wonderful. That covers one day of interest. On the interest.",
    ],
    lose: [
      "I'll need to escalate this result to my line manager. I have no line manager. He was aboard.",
      "Noted. Disputed. Filed. Refunded, under protest.",
      "Congratulations! Your win has been logged as an irregularity.",
      "This kiosk is experiencing a fault. The fault is you.",
    ],
    playerBust: [
      "Oh dear. Your reactor is in default.",
      "A meltdown! We call that an 'unscheduled write-off'.",
      "Greed, Rook. I'm in collections. I know it when I see it. Professionally, I admire it.",
      "Scram. Please find attached: my sympathy. The attachment is empty.",
    ],
    selfBust: [
      "That is... not in line with projections.",
      "I'd like to take that roll offline.",
      "Please disregard my previous dice.",
      "An error has occurred. A ticket has been raised. I am the ticket.",
    ],
    bigRoll: [
      "Ah! Compounding nicely.",
      "As per the attached: an excellent roll.",
      "That's what we in the industry call 'recovery'.",
      "I do apologise. That must be upsetting. Do carry on being upset.",
    ],
    taunt: [
      "Just circling back: it is still your turn.",
      "Gentle reminder that the dice are due.",
      "No pressure! I have eleven hours of oxygen and nothing else on.",
      "You said no to me once. You've such a talent for it. Roll.",
    ],
  },
};

// ───────────────────────── TIPS ─────────────────────────
export const TIPS = [
  "TAM: Hot guns hit harder. Ride the heat past the halfway mark, then VENT before the red. That's the whole trick.",
  "KETTLE: A Notary's link makes its friends nearly bulletproof. Kill it, drag it off, vent, or throw a rock. I have listed these four times.",
  "KETTLE: Heat is your only ammunition. Spend it. Then vent it into someone's face.",
  "TAM: A vent at ninety percent hits like a truck. A vent at ten percent is a sneeze. Run her hot.",
  "KETTLE: You cannot be hit mid-kick. I've checked. Kick through bullets, not away from them.",
  "TAM: Tether a rock, swing wide, let go. I call it 'percussive geology'.",
  "KETTLE: Yank pulls light things to you and pulls you to heavy things. Know which one you are.",
  "TAM: Kill the Notary first. No Notary, no shields, no problem.",
  "KETTLE: Auditors need line of sight. A rock is cover. A towed rock is portable cover.",
  "TAM: Lien drones can be tethered and flung back. Nothing says 'no thanks' like their own bomb.",
  "KETTLE: Bailiffs push when you overheat. They're rude like that. Vent before they notice.",
  "TAM: Welder on your hull? Kick to shake it. Or vent and serve it crispy.",
  "KETTLE: Every module has mass, power and heat. Over the power budget and Tam won't sign the launch.",
  "TAM: Tune a part down and it runs cool. Tune it up and it runs angry. I know which I'd pick.",
  "KETTLE: The fabricator, the decryptor and my probes keep working while you're away. Unlike some.",
  "KETTLE: Pet the Admiral before launch. The buff is small, measurable, and not to be questioned.",
  "TAM: Impact damage scales with speed. So does my blood pressure. Sling things FAST.",
  "KETTLE: In Scram, bank early against Laz, bank late against Tam, and never trust a kiosk.",
  "TAM: Two pilots, one cable: that's not a tangle, that's a clothesline. Use it.",
  "KETTLE: Haulers throw rocks. Rocks are tetherable. I leave the conclusion to you.",
];

// ───────────────────────── CREDITS ─────────────────────────
export const CREDITS = [
  "BAD PENNY",
  "A salvage carrier of the Hollow. Three payments behind. Thirty-eight times around.",
  "Captain — Odalys Vane, who would like it known she quit drinking on day twenty-one. And again on day twenty-three.",
  "Engineering — Tamsin Okoro. The port coupling has been fixed. Do not touch the port coupling.",
  "Quartermaster — Lazlo Brandt. All tabs are final. All debts are, for once, paid.",
  "Mission Control, Tea — KETTLE. Descaled every Thursday. Declined a server. Kept the spout.",
  "Scrap Retrieval — Pip. Bweep.",
  "Pilot — Rook. Said no.",
  "Hostile Correspondence — Adjuster Kell Voss, currently out of office with limited access to oxygen.",
  "In Memoriam — thirty-seven crews of the Bad Penny, who left notes.",
  "And one pilot who never saw day twenty.",
  "No Notaries were harmed in the making of this game. That's a lie. So many Notaries.",
  "The Meridian Combine reminds you that viewing these credits constitutes acceptance of its terms.",
  "If you're reading this — we made it. So can you.",
  "Admiral Biscuit appears courtesy of Admiral Biscuit. She is in your helmet. She is not moving.",
];

// ───────────────────────── MISSION BRIEFS ─────────────────────────
export const MISSION_BRIEFS = {
  m1: {
    title: 'First Day',
    brief: "A fresh carrier wreck with clean salvage rights, crawling with feral Gleaners. Clear it, grab the flight recorder, tow it home. Try not to die before the paperwork clears.",
    log: null,
  },
  m2: {
    title: 'Paper Trail',
    brief: "A dead woman with the Captain's voice gave us coordinates. Go and see what's at the Sister's Teeth, and get out before the Combine notices we've left the porch.",
    log: 'log1',
  },
  m3: {
    title: 'Standing Order',
    brief: "The last crew died refuelling at the Anvil, so we're going to refuel at the Anvil. Tow three power cells to arm the arc-fence, then hold the Penny when Voss keeps his appointment.",
    log: 'log2',
  },
  m4: {
    title: 'The Boneyard',
    brief: "Grid 220 by 40, past the edge of the charts. A corrupted recorder says there are more of us out there, and one box that finishes the sentence. Something big is sitting on it.",
    log: 'log3',
  },
  m5: {
    title: 'Terms & Conditions',
    brief: "The Combine frigate Fine Print is parked across our only way out, and Voss wants a private word with the new pilot. Everybody knows what he's going to offer. Nobody knows what Rook will say.",
    log: 'log4',
  },
  m6: {
    title: 'Bad Penny',
    brief: "The Lantern: the gate that broke a moon and has been mailing us our own wreckage ever since. Something is waiting there with Rook's transponder. Go and break the loop. Bring a fresh recorder.",
    log: 'log5',
  },
};

// ───────────────────────── ROOM FLAVOUR ─────────────────────────
export const ROOM_FLAVOR = {
  bridge: [
    "The chart drawer is slightly open. It clinks.",
    "A sticky note on the nav console: 'IT IS NOT FRIDAY. — O.'",
    "The captain's chair has a cat-shaped dent that the captain does not fit.",
    "A probe returns. Kettle whistles, catches itself, and stops.",
    "Somebody has drawn a moustache on the Combine's final notice.",
  ],
  hangar: [
    "Smells of flux, hot metal and a sandwich someone forgot in March.",
    "The fabricator hums a note Tam swears is a B flat.",
    "A sign reads: 'DAYS SINCE ROOK BENT SOMETHING: 0'. The zero is laminated.",
    "Tam's arm is on the bench, charging. Tam is elsewhere, swearing one-handed.",
    "The Runt ticks as she cools, like something small and proud.",
  ],
  mess: [
    "The dice table is bolted down. The stools are not. There's history there.",
    "A chalkboard lists everyone's tab. Laz's own is written very small.",
    "The kettle on the galley counter is watching you. It's allowed. It lives here.",
    "The good bottle is hidden behind the bad bottle. Everyone knows. It's the principle.",
    "A cat bowl engraved 'ADM.' sits at the head of the table.",
  ],
  archive: [
    "Black boxes on a shelf, each with the same serial number. Someone has turned them to face the wall.",
    "The decryptor ticks through a dead crew's last hour, one bit at a time.",
    "It's colder in here. Kettle says that's the server racks. There aren't any server racks.",
    "A mug of tea sits by the playback console. Nobody remembers making it. It's still warm.",
  ],
  sim: [
    "The Sim Pod smells of ozone and other people's ambition.",
    "High-score board: TAM, TAM, TAM, 'NOT TAM (cheated)', TAM.",
    "A notice: 'Sim deaths are not real. Sim grudges are.'",
    "Laz has taped betting slips to the pod door. The odds on you have shortened.",
  ],
};
