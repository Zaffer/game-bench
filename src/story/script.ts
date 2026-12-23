// The whole script. Ids are generated as `${scene}_${path}` so voices, subtitles and code all agree.
export interface Line { id?: string; w: string; t: string; m?: string; say?: string; fx?: string; if?: string }
export interface Opt { t: string; then: Node[]; rel?: [string, number]; flag?: string; need?: string }
export type Node = Line | { opts: Opt[]; id?: string };
const l = (w: string) => (t: string, m = 'neutral', x: Partial<Line> = {}): Line => ({ w, t, m, ...x });
const P = l('pym'), T = l('tam'), Q = l('quill'), A = l('tutt'), H = l('hob'), W = l('wick'), D = l('dobbs'), M = l('qm'), S = l('system'), G = l('gasket');
const O = (...opts: Opt[]): Node => ({ opts });
export const SCENES: Record<string, Node[]> = {
  // ───────────────────────── sortie 1: First Day
  m1_open: [
    P('Tug One, this is the Second Helping. Captain Pym speaking. You are late, which I will forgive, and alive, which I will try to preserve.'),
    P('One hand flies. The other hand points. That is nine tenths of the job and all of the training.'),
  ],
  m1_tam: [T('Hi. Tam, engineer. That tug has a name but it\'s rude. She pulls left. Don\'t let her know you noticed.', 'grin')],
  m1_shoot: [T('See those old marker buoys? Shoot them. They\'ve had it coming for years.', 'grin')],
  m1_heat: [
    T('See the ring around you? Left side is hull. Right side is heat. Everything you do makes heat. Fill it up and the guns seize.'),
    T('So vent it. But wait. Let it climb past the white tick, right to the edge, and then vent. Trust me. It\'s the best thing about this boat.', 'grin'),
  ],
  m1_vented: [T('There it is! White vent. Now your guns run cool and mean for a couple of seconds. Everybody nearby has a terrible day.', 'grin')],
  m1_hook: [
    P('There is a hook on the front. The hook is the job. The gun is merely how one gets to the hook in one piece.'),
    P('Bite something. Hold on. It will come to you, and then go wherever you point. Let go, and it leaves.'),
  ],
  m1_threw: [P('Congratulations. You are now artillery.', 'amused')],
  m1_rec: [
    P('Orange box, blinking. That is a flight recorder. Whoever was flying is still in there, in the only sense that matters to their mother.'),
    P('Nine hundred marks apiece, on delivery. Hook it and bring it home. Gently.'),
    P('And there is one rule in this trade. We do not listen to them. We carry them.', 'stern'),
  ],
  m1_shift: [
    T('Captain. Shift change.', 'neutral'),
    P('Yes, Tamsin, I have eyes. Tug One. Be very small for a moment.', 'stern'),
  ],
  m1_war: [
    P('On your left, the Ninth Concord. On your right, the Free Berths. They signed the peace nineteen years ago.'),
    P('Nobody told the guns.', 'grief'),
  ],
  m1_fight: [T('Some of them have noticed you. That\'s fine! That\'s what the rivets are for!', 'angry')],
  m1_home: [P('Good. That is what a day looks like. Bring the box home, there\'s soup.', 'amused')],
  // ───────────────────────── sortie 2: Small Debts
  // ── odd jobs
  o_pan: [H('IT IS CALLED GOOD PAN. THERE ARE OTHER PANS. THEY ARE NOT CALLED GOOD PAN. BRING IT TO ME.', 'cross')],
  o_pan2: [H('THERE IS A DENT.', 'cross'), T('That was there before.'), H('THERE IS A SECOND DENT. IT WILL BE IN THE SOUP. YOU WILL TASTE IT.', 'cross')],
  o_cable: [T('Six winches, going spare. The owners won\'t mind. I did ask. Sweep comes through in a minute and a half, so don\'t get precious.', 'grin')],
  o_cable2: [T('That\'s three. Three\'s plenty. There\'s three more, though.', 'grin')],
  o_cable3: [T('That\'s the sweep. Big one at the front. Come home now, or come home later in a bucket.', 'angry')],
  o_parcels: [A('Twelve parcels, twelve lamps. Fly through, don\'t stop, and if customs wants a name, give them Quill\'s.', 'charm'), Q('I heard that.')],
  o_parcels_bad: [A('Four lamps. I have a wall full of brackets and four lamps. Never mind. There will be another boat.', 'worried')],
  o_parcels2: [A('Ah. Customs. Wave at them. They hate that.', 'charm')],
  o_cat: [T('It\'s fine. It\'s in a crate. It likes crates. Everything\'s fine. Please find it.')],
  o_cat2: [P('Tam has now looked in Hob four times. He is being very good about it. Do hurry.')],
  o_cat3: [T('That\'s it. That\'s the purr. Oh, you rotten little barnacle. Bring it home.', 'grin')],
  o_cat4: [T('It had the hat on the whole time.', 'grin')],
  o_school: [D('Class, this is the hire. The hire is going to hit you. Not hard. Not hard, please. The lesson is what you do next.')],
  o_school2: [D('That was Baz. Baz had a note.', 'scared')],
  o_school3: [D('Everybody passed. And nobody died. Write that down, nobody died. That\'s the best class we\'ve ever had.', 'smile')],
  o_school5: [D('I think, um. I think we\'ll do that one again. When everybody\'s had a lie down.', 'scared')],
  o_school4: [D('That\'s the bell. Good effort, everybody. Same time next week.')],
  o_duel: [P('Nine days, and not one good morning. Go and ask it what it wants. Loudly.', 'stern')],
  o_duel2: [Q('It\'s talking. It says it is awaiting instructions. It has been awaiting them for nineteen years.'), P('Hold it still, please. I shall tell it myself.', 'stern')],
  o_duel3: [P('Good morning. This is Commodore Pym. You may stand down.', 'grief'), l('c4')('Oh, thank God. Good morning, ma\'am. I didn\'t like to ask.', 'neutral', { fx: 'dead' })],
  o_bell: [P('The Clemency\'s bell. It rang every watch for six years, and I should like it back. Do not ring it. Everyone out there is asleep, and they have been sleeping badly.')],
  o_bell2: [P('That is what we used to call the breakfast bell.', 'stern')],
  o_bell3: [P('Not a sound. I should like to ring it now. Once. If nobody minds.', 'grief')],
  o_bell4: [P('I expect they heard that at the Depot. It does have a lovely tone, though. Doesn\'t it.', 'amused')],
  o_bell5: [P('That is not a bell any more. That is an alarm with a handle. Put it back, please, and we shall try again on a quieter night.', 'stern')],
  a_odd_pan_hob: [H('GOOD PAN IS HOME. IT HAS TOLD ME EVERYTHING. FROM NOW ON THERE ARE SECONDS.', 'pleased')],
  a_odd_cable_tam: [T('Forty metres. I measured it twice, and then I lay down next to it for a bit.', 'grin'), T('I\'ve spliced it on to your reel. You can now be rude to things from much further away.', 'grin')],
  a_odd_parcels_tutt: [A('My lamps! Every one of them a lamp. If one of them ticks, put it down and walk.', 'charm')],
  a_odd_cat_tam: [T('It won\'t get off your seat now. I\'ve given it a seatbelt. It has lodged a complaint about the seatbelt.', 'grin')],
  a_odd_cat_pym: [P('Tamsin sat up with that limpet all night. She says she was checking it for dents. I took her a blanket, and we did not discuss it.', 'amused')],
  a_odd_school_quill: [Q('Little Tom passed. He asked me to write and tell his headmaster. The school closed eleven years ago. I\'m writing anyway.', 'solemn')],
  a_odd_duel_pym: [P('It had followed us for nine days because it knew my voice. It was waiting for somebody to say good morning back.', 'grief')],
  a_odd_bell_pym: [P('I rang it once, at the change of the watch. Down in the chapel every one of them went quiet. Quill says they were standing up. I don\'t know how she can tell.', 'grief')],
  m2_open: [
    P('Three boxes out there today, and a Concord patrol that thinks it is still guarding something. Bring me the boxes. What you do about the patrol is your own affair.'),
    T('Blue ones are Concord. They fly in formation and they talk constantly. Listen to them, they\'ll tell you exactly what they\'re about to do. They always do.'),
  ],
  m2_lancer: [T('That long one\'s a Lancer. It lines up, then it commits. So be somewhere else, preferably with a rock behind you.', 'grin')],
  m2_tear: [T('See the engine bolted on its back? Hook it and hold. Bolts are only so strong. Tear off anything you fancy, and if you reel it in close, it\'s yours.', 'grin')],
  m2_box: [T('That\'s a box. Get it aboard and we\'ll swing in for it.')],
  m2_last: [P('Last one. It is sitting in the open, which means somebody is sitting near it.', 'stern')],
  m2_dobbs: [D('Um. Corporal Dobbs to, to unknown tug. You\'re in a restricted area. I think. Could you, could you leave, please?', 'neutral')],
  m2_dobbs2: [D('Right. Well. I did ask.', 'scared')],
  m2_end: [P('Three boxes. Three families. Home.', 'neutral')],
  // ───────────────────────── sortie 3: Third Party
  m3_open: [
    T('Okay, so, both sides are moving freight through the same gap at the same time. They are about to have a disagreement.'),
    P('There is a sealed crate on the Concord barge and I should like to know what is in it. You are not on anybody\'s side. Try to look like it.'),
  ],
  m3_watch: [T('Let them chew on each other. Or pick somebody and help. Or make it worse. I\'m an engineer, not your mother.', 'grin')],
  m3_run: [T('That barge isn\'t stopping for anybody. Two big engines on the back. You\'ve got a hook. I\'m not saying anything, I\'m just saying it.', 'grin')],
  m3_stop: [T('Oh, it\'s stopped. It has stopped and it is furious.', 'grin')],
  plate: [T('That one\'s wearing plate. Rivets just ping off it. Hit it with something heavy. A rock, a vent. A smaller enemy.', 'grin')],
  read: [T('The one with the aerial has worked you out. It\'s telling the others. Do something else, or go and break it.', 'worry')],
  plateoff: [T('Plate\'s off! Now shoot it!', 'angry')],
  m3_bul: [T('Bulwark. Big shield up front, slow to turn. Go round it. Or hook the shield and take the whole thing off it, that\'s funnier.', 'grin')],
  m3_crate: [P('There. Grey crate, Concord seals, three clamps. Take the clamps off it, then bring it to me.')],
  m3_gun: [T('Two gunships. One each. They both want the crate, and they both think you\'re helping. Pick one. Or pick neither, and I\'ll get a chair.', 'grin')],
  m3_side: [P('You appear to have an escort. Do enjoy it. It will last precisely until they look at what you are towing.', 'amused')],
  m3_turn: [T('Ah. They\'ve looked.', 'grin')],
  m3_dobbs: [D('You again? Wait. Have we met? I feel like we\'ve met.', 'neutral'), D('Never mind! Sorry! Firing now!', 'scared')],
  m3_end: [T('Got it. Captain, this crate weighs the same as a Pip. A whole one.'), P('Yes. I was rather afraid of that.', 'grief')],
  // ───────────────────────── sortie 4: Compliance
  m4_open: [
    M('Good morning. This is the office of the Quartermaster. Our records show an unregistered tug operating in the Sill.'),
    M('An Auditor has been assigned to you. Please remain stationary while you are audited.'),
    T('Well, that\'s a frigate. That\'s an entire frigate.', 'angry'),
    P('It is also bolted together, like everything else. Take its guns off it, one at a time, and then we shall see about the rest.', 'stern'),
  ],
  m4_guns: [M('You are removing office property. Please stop removing office property.')],
  m4_half: [M('I note that you are still here. I am disappointed, but I am not surprised. Reinforcements have been requisitioned from both departments.', 'displeased')],
  m4_both: [T('Both? Why would it have both? Captain, those are Concord and Berths. On the same side!', 'angry')],
  m4_recess: [M('This audit will now adjourn. Clerks, please restore the missing items.'), T('It\'s bolting its guns back on! Those little ones, get the little ones!', 'angry')],
  m4_resume: [M('Thank you for your patience. Where were we.', 'neutral')],
  m4_core: [T('Hatch is off! That\'s the heart of it. Hook it and pull!', 'grin')],
  m4_down: [M('The audit is suspended. Your file has been marked. Have a pleasant day.', 'displeased')],
  m4_box: [P('There\'s a recorder in the wreckage. An orange one, in the pilot\'s seat. There should not be a pilot\'s seat.', 'stern')],
  m4_voice: [
    l('c2')('Hello? Is somebody there?', 'neutral', { fx: 'dead' }),
    T('That\'s not us. Who is that?'),
    l('c2')('It\'s very dark. I was told to hold until relieved. I\'ve been holding. Could you tell me what the date is, please?', 'neutral', { fx: 'dead' }),
    P('Tug One. Come home. Do not answer it. Just come home.', 'grief'),
  ],
  // ───────────────────────── sortie 5: Lights Out
  m5_open: [
    Q('The flagship Clemency died in this storm. She carried a hailing mast that could reach every radio in the Sill. I want it.', 'solemn'),
    T('The storm eats light, so your lamp\'s about all you get. Run cold and most things won\'t see you. Run hot and everything will.'),
  ],
  m5_bolt: [T('When the dust starts to crackle, move. Or get something you don\'t like to stand there instead.')],
  m5_snare: [T('Snares! They hook you, and I resent that, that\'s our thing. Kick to break the cable!', 'angry')],
  m5_wake: [Q('There. It still has charge. Oh, you beauty. Stay close, and keep them off me while it warms. When it sings, they stop to listen.', 'smirk')],
  m5_mast: [Q('That\'s all of it awake. Three clamps hold it down. Hook each one and pull. I\'ll hum something.', 'smirk')],
  m5_wick1: [
    W('There\'s a tug on my line.', 'pain'),
    T('What was that?'),
    W('Cut it. Cut the line. Somebody cut the line.', 'pain'),
  ],
  m5_wick2: [
    T('That kick. Left, then straight through. I built that kick. I built that kick for one person.', 'hurt'),
    P('Tug One, get out of there. That is an order.', 'stern'),
  ],
  m5_wick3: [T('Wick? Wick, it\'s Tam. It\'s Tam!', 'hurt'), W('Restricted area. Leave. Leave. Please leave.', 'pain')],
  m5_end: [Q('I have the mast. I also have an engineer who has stopped speaking. Come home quietly.', 'solemn')],
  // ───────────────────────── sortie 6: Dead Letters
  m6_open: [
    Q('The mast works. Stun one, put your hook in it, and hold. I will play it its own last message. After that, it is a conversation.', 'solemn'),
    Q('Some of them won\'t want to know. Would you?', 'neutral'),
  ],
  m6_first: [l('c3')('What? No. No, I\'ve got a shift at six, I\'ve got... Oh. Oh, no. How long?', 'neutral', { fx: 'dead' }), Q('Nineteen years, sweetheart. You can stop now.', 'solemn'), l('c3')('Then what in God\'s name am I still doing in formation? Tug, who are we shooting?', 'neutral', { fx: 'dead' })],
  m6_more: [Q('It\'s spreading. They\'re asking each other what year it is.', 'smirk')],
  m6_letter: [M('You are inducing staff to leave their posts. This is a serious matter. I have forty thousand people to look after and you have given me paperwork.', 'displeased')],
  m6_dobbs: [
    D('Unknown tug! You\'re in a... oh, it\'s you. I do know you. Why do I know you?', 'neutral'),
    Q('That\'s him. That\'s Dobbs. Hold him steady, please. I\'ve been saving this one.', 'solemn'),
  ],
  m6_dobbs2: [
    D('Hello, Mum. It\'s Alfie. If you\'re getting this I\'ve been, um. Well. The jumper fit. I didn\'t want you wondering.', 'neutral'),
    D('That\'s me. That\'s... I remember recording that. I remember it being a joke.', 'scared'),
    D('I\'m dead, aren\'t I? I\'m really quite dead.', 'scared'),
    P('Yes, Corporal. I\'m so very sorry.', 'grief'),
    D('How many times have you shot me?', 'neutral'),
    P('We don\'t need to...', 'grief'),
    D('No, no. It\'s all right. I was rubbish at it. Can I come with you?', 'smile'),
  ],
  m6_end: [D('Is there soup? I know I can\'t. I\'d just like to know if there\'s soup.', 'smile'), P('There is soup, Corporal.', 'grief')],
  // ───────────────────────── sortie 7: Wick
  m7_open: [
    P('The Depot has one gate, and the gate has one guard.', 'stern'),
    T('I\'m on the mast. Nobody talks to him but me. Tug One, I need you to hook him and hold him still. He\'ll hate it. Do it anyway.', 'hurt'),
  ],
  m7_first: [
    W('Tug on my line. Cut it.', 'pain'),
    T('No. Nobody\'s cutting it this time. Wick, listen to me. You left on a Tuesday.', 'hurt'),
    W('It was a Tuesday. There was a jam in the winch. I said, I can fix it from out here.', 'pain'),
  ],
  m7_second: [
    T('You said that. You idiot. You always say that.', 'hurt'),
    W('The line went slack, Tam. I looked back and the line went slack.', 'pain'),
    P('That was me. I cut it. Eleven more seconds and we would all have gone in after you. I counted them. I still do.', 'grief'),
  ],
  m7_third: [
    W('Captain?', 'neutral'), P('Yes, Ludo.', 'grief'),
    W('Was that the right thing? The eleven seconds?', 'neutral'), P('I don\'t know. I have never known.', 'grief'),
    W('All right. All right. Good. I\'d have been cross if you\'d been sure.', 'peace'),
    W('Tam. Did you move my mug?', 'peace'), T('No. No, I didn\'t move your bloody mug.', 'hurt'), W('Good. Reel me in, then.', 'peace'),
  ],
  m7_office: [M('That employee has not been released. Kindly put him back.', 'displeased')],
  m7_jam: [
    T('The winch has jammed. No. No, no, no. Not today. Keep him close, I\'m going out there.', 'hurt'),
    W('It\'s the pawl, love. It\'s always the pawl. Hit it.', 'peace'),
    P('I am not holding the axe, Tamsin. I have put it over the side.', 'grief'),
  ],
  m7_point: [W('I can still point, you know. Point me at something.', 'peace')],
  m7_free: [T('It\'s moving! It\'s moving! Bring him in!', 'grin')],
  m7_end: [T('He\'s in the reel. He\'s in the reel. Oh, God, he\'s heavy. Okay. Okay, come home.', 'hurt')],
  // ───────────────────────── sortie 8: Relief
  m8_open: [
    P('Radio check. This is, ah. This is Commodore Halloran Pym, in the pod behind you. I have not been in one of these in nineteen years, and I see they have not improved the seat.', 'amused'),
    P('You tow. I talk. It must be done in person, by the officer who gave the order. That was the whole trouble with it.', 'stern'),
    D('Morning! We\'ve got your left. Well, my left. Which is, hang on. We\'ve got a side!', 'smile'),
  ],
  m8_gate: [M('Commodore Pym. You are nineteen years, two months and four days late. I kept your office exactly as you left it.', 'neutral'), P('I know you did. That\'s the worst part.', 'grief')],
  m8_nodes: [T('Three pylons feed its shutters. Kill those and you\'ll have a clear run at the eye.', 'neutral'), M('Please do not touch the pylons. They are load-bearing. So am I.', 'displeased')],
  m8_eye: [
    M('Do you know what I was told? Keep them supplied. Hold until relieved. So I kept them. All of them. Nobody else kept them.', 'neutral'),
    P('You kept them fighting.', 'stern'), M('I kept them company.', 'neutral'),
  ],
  m8_wick: [W('Second Helping, this is Wick. I\'m borrowing the spare tug. Tam says it pulls left.', 'peace'), T('It does pull left!', 'grin')],
  m8_close: [M('This window is now closed. Please take a number.', 'displeased'), P('It isn\'t angry, you know. It\'s frightened. Keep going.', 'grief')],
  m8_names: [D('Tug One, it\'s Dobbs! I told section nine what the date is. They told section ten. They\'d all like a word with the management.', 'smile'), T('Look at that. Look at them all coming.', 'grin')],
  m8_low: [M('I cannot stop. Do you understand? I am not refusing. There is no part of me that stops. Somebody has to say it.', 'displeased')],
  m8_say: [T('Shutters are gone! Get her to the eye. Get her right up close!', 'angry')],
  m8_final: [
    P('Quartermaster.', 'stern'), M('Commodore.', 'neutral'),
    P('You have held for nineteen years, against all sense and every enemy, including me. It was a cruel order. You carried it out with care.', 'grief'),
    P('You are relieved.', 'grief'),
    M('Thank you, ma\'am. I had begun to worry that I was doing it wrong.', 'still'),
    M('There is one matter outstanding. Forty thousand, one hundred and six staff. The post cannot stand empty while they are in my care. What shall I tell them?', 'neutral'),
  ],
  end_rest: [
    P('Tell them it is over. Tell them all to stand down, and that they were very good.', 'grief'),
    M('Yes, ma\'am. Lights out by section, then. They will like that. It will be like the end of term.', 'neutral'),
    D('Oh. It\'s going quiet. That\'s nice, actually. I\'d forgotten quiet.', 'smile'),
    D('Night, then, Tug One. Thanks for the, um. Thanks for asking me twice.', 'smile'),
    W('Tam. I\'m going to go when they go. You know that.', 'peace'), T('I know. I washed your mug.', 'hurt'), W('You monster.', 'peace'),
    P('Second Helping, this is Pym. It\'s done. I should like to come home now, please.', 'grief'),
  ],
  end_choose: [
    P('Tell them the truth. Tell them the date. And then let them do as they like about it.', 'stern'),
    M('And the post, ma\'am? It cannot stand empty.', 'neutral'),
    P('No. I suppose it can\'t. Move over.', 'amused'),
    T('Captain? Captain, what are you doing?', 'angry'),
    P('Holding the door, Tamsin. Somebody should be here while they make up their minds. You have the ship. You\'ve had it for years, I only sat in the chair.', 'amused'),
    D('I think I\'ll go and see my mum. Is that allowed? She\'ll be ever so old. I\'ll have to explain about the, um. About the wings.', 'smile'),
    W('I\'ve got a thing to do first. It\'s about a mug.', 'peace'),
  ],
  m8_throw: [P('Did you just throw me?', 'stern'), T('That was so good. Do it again.', 'grin')],
  truce1: [T('The Concord\'s holding fire on you. You shot the people they wanted shot. Congratulations, you have friends.', 'grin')],
  truce2: [T('The Berths have stopped shooting at you. Enemy of my enemy, all that. Don\'t bump into them.', 'grin')],
  truceoff: [T('Aaand you hit a friendly. They\'re not friendly any more.', 'angry')],
  // ───────────────────────── failure flavour
  fail: [P('I have you on the reel. Don\'t apologise, it only fogs the glass.', 'amused')],
  fail2: [T('You\'re alive, the tug is... tug-shaped. Give me a minute with a hammer.', 'grin')],
  fail3: [P('Wick used to say a bad day is one you learn nothing from. So. What did we learn?', 'neutral')],
  reel1: [P('Reeling you in. Do hold on to something.', 'neutral')],
  reel2: [T('Got you, got you! New hull plates, same old you. Go!', 'angry')],

  // ───────────────────────── base: one conversation per person per stage. stage = missions completed
  b1_pym: [
    P('There you are. Boots off the good rug. Welcome aboard the Second Helping. She was a grain barge, then a hospital, and now she is mine.', 'neutral'),
    P('We go out. We find the boxes. We bring them home and a very discreet client pays nine hundred marks for each one. It isn\'t a noble living, but it is a clean one.'),
    O({ t: 'Who\'s the client?', then: [P('A discreet one.', 'stern')] }, { t: 'What happened to the last pilot?', then: [P('There is a line on every tug, you know. If your hull goes, we reel you in. It works every time.', 'neutral'), P('Nearly every time.', 'grief')], rel: ['pym', 1] }, { t: 'Is there really soup?', then: [P('There is always soup. Talk to Hob. Do not criticise the soup.', 'amused')], rel: ['hob', 1] }),
    P('Go and see Tamsin about your tug. She will be rude to you. It means she has started thinking about your survival.', 'amused'),
  ],
  b1_tam: [
    T('So you\'re the new Wick. Sorry. Pilot. New pilot. Come here, look at this.', 'neutral'),
    T('Your tug\'s a grid. Guns, reactor, fins, pipes. Heat moves through all of it. Put a gun next to a fin and it sings. Put it next to the reactor and it cooks.'),
    T('Get it right and she\'ll sing all day. Get it wrong and you come home medium rare.', 'grin'),
    O({ t: 'Whose mug is that?', then: [T('Nobody\'s. Don\'t touch it.', 'hurt')], rel: ['tam', 1] }, { t: 'I\'ll try not to dent it.', then: [T('You\'ll dent it. Just dent the front. The front\'s cheap.', 'grin')], rel: ['tam', 1] }),
  ],
  b1_quill: [
    Q('Hello. I\'m Quill. I used to be a nun. I left over a disagreement about the hours.', 'neutral'),
    Q('You bring the boxes, I open them. I write down the last thing each one said, and I send it to whoever they said it to. I\'m the one who\'s allowed to listen.'),
    O({ t: 'Does it get to you?', then: [Q('Everything gets to me. I\'ve just got very good manners about it.', 'smirk')], rel: ['quill', 1] }, { t: 'Nice tattoos.', then: [Q('They\'re names. I ran out of arm.', 'smirk'), Q('You can ask to see the rest when you\'ve brought me fifty.', 'smirk')], rel: ['quill', 1] }),
  ],
  b1_hob: [H('NEW MOUTH. SIT. EAT. YOU ARE THIN IN THE MORALE.', 'neutral'), H('BRING ME THINGS FROM THE DEEP. I WILL MAKE THEM INTO COURAGE.', 'pleased')],
  b1_gasket: [S('It is a limpet. It is wearing a hat. It regards you with total and undeserved trust.')],
  b2_pym: [
    P('You flew well. You talk to yourself on an open channel, did you know? I found it companionable.', 'amused'),
    O({ t: 'One of them asked me to leave. Politely.', then: [P('The Concord always had lovely manners. They have a box of recorded phrases, and they play them. That is all it is.', 'neutral'), P('That is all it is.', 'grief')], rel: ['pym', 1] }, { t: 'Why do you do this?', then: [P('Somebody left a very large mess, and I happened to be standing near it.', 'neutral')], rel: ['pym', 1] }),
  ],
  b2_tam: [
    T('Funny thing. I had the radio on while you were out. One of the Pips called itself Dobbs.'),
    T('Quill just opened a box you brought in. Guess whose name is on the label.'),
    O({ t: 'Coincidence.', then: [T('Sure. Big war. Lots of Dobbses.', 'neutral')] }, { t: 'That box is nineteen years old.', then: [T('Yeah. So who did you shoot this afternoon?', 'hurt')], rel: ['tam', 1] }),
    T('Anyway! The furnace is up. Feed it a part and it comes out better. It takes real time, so start one and go do something useful.', 'grin'),
  ],
  b2_quill: [
    Q('Corporal Alfie Dobbs. Nineteen. His message is to his mother, and it is about a jumper.', 'solemn'),
    Q('I\'ve heard four thousand of these. They\'re almost never about dying. It\'s always the jumper.', 'neutral'),
    O({ t: 'Play it for me.', then: [D('Hello, Mum. It\'s Alfie. If you\'re getting this I\'ve been, um. Well. The jumper fit. I didn\'t want you wondering.', 'neutral'), Q('There. Now you\'re allowed to listen, too. I\'m sorry. It\'s not a promotion.', 'solemn')], rel: ['quill', 2], flag: 'heardDobbs' }, { t: 'We carry them. We don\'t listen.', then: [Q('That\'s the Captain\'s rule. Ask her some time why she needs one.', 'neutral')], rel: ['pym', 1] }),
  ],
  b2_tutt: [
    A('Ah! The new pilot. Ambrose Tutt, importer. I would get up, but this gown has a structural limit and we have found it.', 'charm'),
    A('I sell things that fell off warships. I also run a small, tasteful, entirely illegal ring where pilots knock lumps out of each other for money.', 'charm'),
    O({ t: 'What are you hiding from?', then: [A('My wives. The Concord revenue. A man named Desmond. In ascending order of handsomeness.', 'charm')], rel: ['tutt', 1] }, { t: 'What have you got?', then: [A('Direct. I like it. My mother would have hated you, and she was a dreadful woman.', 'charm')], rel: ['tutt', 1] }),
  ],
  b2_hob: [H('THE HATCH AT THE STERN IS OPEN. DROP A LINE. THE DEEP IS FULL OF DINNER.', 'pleased'), H('SOME OF THE DINNER IS HISTORICAL. BRING ME THAT ALSO.', 'neutral')],
  b3_pym: [
    P('So. The crate. A factory-new Concord Pip, still in its grease. Built eleven days ago.', 'stern'),
    O({ t: 'The Concord doesn\'t exist any more.', then: [P('No. It doesn\'t.', 'grief')] }, { t: 'You knew.', then: [P('I suspected. It is an entirely different word, and I have been hiding behind it for some time.', 'grief')], rel: ['pym', 1] }),
    P('There is a letter for you on the chart table. It\'s addressed to the operator of the unregistered tug. The stationery is beautiful.', 'stern'),
  ],
  b3_letter: [
    M('To the operator of the unregistered tug. Dear Sir or Madam. My records show that you have destroyed a quantity of Concord equipment, and a quantity of Berths equipment.'),
    M('Both accounts are managed by this office. Replacements have been arranged. There is no charge at this time.'),
    M('If you are lost, please say so. If you are dead, please report to the nearest depot and we will find you something to do. Yours in readiness, the Quartermaster.'),
  ],
  b3_tam: [
    T('I put the two side by side. Concord bolts, Berths bolts. Same thread. Same machine. Same little scratch on the die.', 'angry'),
    T('It\'s one shop. Both sides of the war, one shop, and it never closed.', 'angry'),
    O({ t: 'Somebody should close it.', then: [T('See, now you sound like him.', 'hurt')], rel: ['tam', 1] }, { t: 'That\'s almost impressive.', then: [T('It is! It\'s incredibly good work! That\'s what\'s making me sick!', 'angry')], rel: ['tam', 1] }),
  ],
  b3_quill: [
    Q('The Quartermaster. Logistics mind. The Concord hired it. So did the Berths. It must have seemed so efficient.', 'smirk'),
    Q('"If you are dead, please report to the nearest depot." I\'ve been reading that line all evening. It isn\'t a joke. Things like that don\'t joke.', 'solemn'),
  ],
  b3_tutt: [
    A('I bought from it once, you know. The Quartermaster. Lovely to deal with. It asked after my health. In writing. In triplicate.', 'charm'),
    A('I stopped when it offered me a position. It said the hours were long but the term was indefinite.', 'worried'),
  ],
  b3_hob: [H('I ALSO WAS MADE BY A QUARTERMASTER. A SMALLER ONE. IT WAS KIND. IT GAVE ME A DOOR THAT CLOSES SOFTLY.', 'neutral')],
  b4_quill: [
    Q('Sit down. No, properly.', 'solemn'),
    Q('I plugged her in. The voice from the Auditor. I asked her a question, and she thought about it, and she answered. A recording can\'t do that.', 'solemn'),
    Q('They aren\'t messages. The boxes. They never were. They\'re the people. The Quartermaster has been taking them out of the wrecks and putting them in new hulls, and telling them to hold.', 'solemn'),
    O({ t: 'So every one I\'ve shot...', then: [Q('I\'ve been counting. I thought somebody should.', 'solemn'), Q('It puts them back. Every time. They don\'t remember. If it helps, you\'ve been giving them the night off.', 'smirk')], rel: ['quill', 2] }, { t: 'The call-outs. "Behind the shield."', then: [Q('Yes. Real voices, really frightened, and really quite brave. For nineteen years.', 'solemn')], rel: ['quill', 1] }),
    Q('Her name is Josephine. She\'d like to know if it\'s raining anywhere.', 'solemn'),
  ],
  b4_pym: [
    P('I told you not to listen to them.', 'grief'),
    O({ t: 'You knew what they were.', then: [P('I knew what I was afraid they were. I bought them out of there, one at a time, so that I needn\'t find out.', 'grief')], rel: ['pym', 1] }, { t: 'There\'s no client, is there?', then: [P('There is a pension. A Commodore\'s. It is really very generous, for what I did.', 'grief')], rel: ['pym', 2], flag: 'pension' }),
    P('Ask me the rest another day. I will tell you. I find I would like to be asked first.', 'grief'),
  ],
  b4_tam: [
    T('They\'re people. I\'ve been rating my guns on how well they, on how fast they, oh, hell.', 'hurt'),
    T('Okay. New job. We find a way to talk to them. I need a transmitter the size of a church, and Quill knows where one crashed.', 'angry'),
    O({ t: 'Are you all right?', then: [T('If you die out there, it takes you. If you die out there and the reel doesn\'t bring you back, it takes you and puts you in a...', 'hurt'), T('I need to go and check something. Leave the mug.', 'hurt')], rel: ['tam', 2] }, { t: 'Church-sized. Got it.', then: [T('Small church. Chapel. Go on.', 'grin')], rel: ['tam', 1] }),
  ],
  b4_tutt: [A('I have sold those boxes, you know. Before I came aboard. As curios. As doorstops.', 'worried'), A('I have given Quill the ledger. Every address. I would be obliged if you never mentioned that I did a decent thing.', 'charm')],
  b4_hob: [H('I HAVE SET FOUR THOUSAND PLACES AT THE TABLE. IT IS A SMALL TABLE. I AM DOING IT IN SHIFTS.', 'neutral')],
  b5_tam: [
    T('I found the old reel drum. The one from the day Wick died. She told me the line snapped.', 'hurt'),
    T('It didn\'t snap. Snapped cable frays. This was cut. Clean. From our end.', 'angry'),
    O({ t: 'Ask her.', then: [T('I\'ve lived with that woman nineteen months, I\'ve fixed her heater, I\'ve cut her hair. I\'m scared she\'ll tell me.', 'hurt')], rel: ['tam', 2] }, { t: 'She must have had a reason.', then: [T('Yeah. That\'s what I\'m frightened of. That it\'s a good one.', 'hurt')], rel: ['tam', 1] }),
    T('He\'s out there. He\'s flying my kick, he\'s got my winch, and he doesn\'t know his own name. We\'re getting him back.', 'angry'),
  ],
  b5_pym: [
    P('She\'s found the drum.', 'grief'),
    O({ t: 'Did you cut it?', then: [P('He had caught on something enormous, and it was pulling us in. There were four of us aboard. I had the axe. I counted to eleven, and then I used it.', 'grief'), P('I told her it snapped. It was the kindest thing I could think of. It has turned out not to be kind at all.', 'grief')], rel: ['pym', 2] }, { t: 'Tell her. Before he does.', then: [P('Yes. That would be the brave thing. I shall have to look up how it\'s done.', 'grief')], rel: ['pym', 1] }),
  ],
  b5_quill: [
    Q('The mast is wired in. We can reach them now, if you can hold one still long enough to hear itself.', 'neutral'),
    Q('People think confession is about guilt. It isn\'t. It\'s about being told what time it is.', 'smirk'),
    O({ t: 'Were you a good nun?', then: [Q('I was a terrible nun. I was an excellent listener. They\'re easily confused.', 'smirk')], rel: ['quill', 1] }, { t: 'What did you ever confess?', then: [Q('Buy me a drink that isn\'t soup, bring them all home, and find out.', 'smirk')], rel: ['quill', 2] }),
  ],
  b5_tutt: [A('Pilot. If I should ever be, ah, mislaid out there. In the dust. You\'d come and fetch me?', 'worried'), O({ t: 'Of course.', then: [A('Good. Good. I\'ve a face for many things but not for munitions.', 'charm')], rel: ['tutt', 2] }, { t: 'For nine hundred marks.', then: [A('Ha! Oh, you\'ve been spending time with the right people.', 'charm')], rel: ['tutt', 1] })],
  b5_hob: [H('THE ENGINEER HAS NOT EATEN. I HAVE MADE THE DUMPLINGS OF HER HOME PORT. SHE HAS WEPT ON THEM. THEY ARE NOW CORRECTLY SALTED.', 'pleased')],
  b6_pym: [
    P('Dobbs has asked to be plugged in at the galley, so that he can listen to people eat. I said yes. I went to my cabin for a while.', 'grief'),
    P('You had better have the rest. The order to hold. "Hold until relieved." Somebody signed that.', 'grief'),
    P('I was the ranking officer on the last day. The peace was four hours away. I thought it would be for one night.', 'grief'),
    O({ t: 'And then?', then: [P('And then there was a peace, and a parade, and I took the insignia off my coat and got on a train. An order like that can only be ended in person, by the officer who gave it. I have had nineteen years to go in there and say it.', 'grief')], rel: ['pym', 2] }, { t: 'You left them there.', then: [P('Yes. I did. Thank you for not dressing it up.', 'grief')], rel: ['pym', 1] }),
    P('I am going in. You will tow me. First we need the gate open, and we both know who is standing at the gate.', 'stern'),
  ],
  b6_tam: [
    T('She told me. About the axe. She stood right there and told me, and she didn\'t make one excuse.', 'hurt'),
    O({ t: 'What did you say?', then: [T('I said, eleven seconds is a long time, for you. You usually decide things in two.', 'hurt'), T('And then I cut her hair, because it needed it.', 'neutral')], rel: ['tam', 2] }, { t: 'Do you forgive her?', then: [T('Ask me when he\'s home.', 'angry')], rel: ['tam', 1] }),
  ],
  b6_quill: [Q('I\'ve got eleven of them awake in the chapel. They\'re singing. Two of them are flat. It\'s the best thing I have ever heard.', 'smirk'), Q('When this is done, I\'d like to show you the back of this dress. It\'s mostly names. It\'s partly not.', 'smirk')],
  b6_tutt: [A('The dead men wanted a go in the Ring. I let them. I have never been so soundly beaten, or so pleased about it.', 'charm')],
  b6_hob: [H('THE SMALL DEAD ONE DESCRIBED THE SOUP TO THE OTHERS. HE WAS ACCURATE. I HAVE PROMOTED HIM TO SPOON.', 'pleased')],
  b7_tam: [
    T('He\'s in the workshop. He can\'t hold the mug. He asked me to put it where he can see it.', 'hurt'),
    W('She moved it. Two inches. I can tell.', 'peace'),
    T('I will unplug you.', 'grin'),
    O({ t: 'How are you, Wick?', then: [W('Dead. Otherwise good. You fly like someone who\'s been hit a lot. It suits you.', 'peace')], rel: ['tam', 2] }, { t: 'I\'ll leave you two alone.', then: [T('Stay a minute. It\'s been quiet in here for a long time.', 'grin')], rel: ['tam', 2] }),
  ],
  b7_pym: [
    P('I have found my old coat buttons. I thought I should look like the person who gave the order.', 'neutral'),
    O({ t: 'You look terrifying.', then: [P('Good. I feel like an old woman about to apologise to a building.', 'amused')], rel: ['pym', 1] }, { t: 'We\'ll get you there.', then: [P('I know you will. I hired you because you were late to the interview. You\'d stopped to pull somebody out of a drift. You never mentioned it.', 'amused')], rel: ['pym', 2] }),
    P('Whenever you are ready, Tug One. I have been late for nineteen years. Another cup of tea won\'t hurt.', 'neutral'),
  ],
  b7_quill: [Q('I\'ve written something for tomorrow. Then I crossed it out. It just says: thank you for waiting.', 'solemn')],
  b7_tutt: [A('Take this. It is the good brandy. It is not a gift, I want it back. That is the entire point of it.', 'worried')],
  b7_hob: [H('EAT. ALL OF IT. HEROISM IS NINETY PERCENT STARCH.', 'pleased')],
  // after the end
  b8_pym: [
    P('I keep waiting for someone to be angry with me. Josephine\'s family sent biscuits.', 'amused', { if: 'rest' }),
    P('The Sill is deep, and radio only goes so far. There are stragglers out there who still haven\'t heard. Somebody has to go and tell them. Nine hundred marks apiece.', 'neutral', { if: 'rest' }),
    P('Second Helping, this is the Depot. I have rearranged the filing. The Quartermaster is teaching me to knit.', 'amused', { if: 'choose', fx: 'radio' }),
    P('There are stragglers in the deep Sill, past where I can reach. Go and tell them the date, would you? Gently. Hook first, then talk.', 'neutral', { if: 'choose', fx: 'radio' }),
  ],
  b8_tam: [
    T('I washed the mug. I put it back. Then I made myself a coffee in it. It\'s a good mug.', 'grin', { if: 'rest' }),
    T('Captain Oyelaran. Doesn\'t that sound awful? Wick keeps saluting. He hasn\'t got arms.', 'grin', { if: 'choose' }),
    T('Go deep. Bring me ridiculous parts. I want to build something that frightens God.', 'grin'),
  ],
  b8_quill: [Q('Forty thousand letters to send. I\'ve hired Tutt. He has beautiful handwriting and no shame.', 'smirk'), Q('You did promise me a drink that wasn\'t soup.', 'smirk')],
  b8_tutt: [A('I am licking envelopes for a nun. I have never been happier. Tell no one. Tell Desmond.', 'charm')],
  b8_hob: [H('FORTY THOUSAND FOR DINNER. FINALLY. A REAL SHIFT.', 'pleased')],
  // milestones in the endless Sill
  deep5: [T('Depth five. That\'s further than Wick ever went. He\'s pretending not to be impressed.', 'grin')],
  deep10: [Q('Depth ten. There are voices down here speaking a dialect nobody\'s used in a century. How long has the war been going on?', 'solemn')],
  // the Deep (minigame)
  deep_1: [S('Fifty fathoms. The line hums. Something down there is humming back.')],
  deep_2: [S('A brass plate, green with age. It reads: QUARTERMASTER, FIRST PATTERN. PLEASE RING FOR ATTENTION.')],
  deep_3: [S('A bell. When you lift it, it rings once, very politely. Far below, something stands up.')],
  deep_4: [S('It is an office. A small one, long drowned. There is one chair. On the desk is a note: GONE TO FIND THEM. BACK SOON.')],
  // shift
  shift_go: [T('Furnace shift! Read the ticket. Fire, press, quench, in the order it says, then down the hatch. Don\'t dawdle, don\'t trip, don\'t hug them!', 'grin')],
  shift_end: [T('That\'ll do! You\'ve shaved real time off the furnace. My back thanks you. My back hates you.', 'grin')],
};
/** last messages: [name, service, message, voice] */
export const RECORDERS: { n: string; s: string; t: string; v: string }[] = [
  { n: 'Cpl. Alfie Dobbs', s: 'Ninth Concord', t: 'Hello, Mum. It\'s Alfie. The jumper fit. I didn\'t want you wondering.', v: 'dobbs' },
  { n: 'Stoker Ines Varga', s: 'Free Berths', t: 'Tell Papa I took the good knife. I\'m sorry. It was a very good knife.', v: 'c1' },
  { n: 'Lt. Obadiah Crane', s: 'Ninth Concord', t: 'If the cat is still alive, his name was never Admiral. It was Kevin. I was embarrassed.', v: 'c4' },
  { n: 'Cdr. Josephine Achterberg', s: 'Ninth Concord', t: 'I left the bathroom window open. I have thought about it every day.', v: 'c2' },
  { n: 'Rigger Tomas Bly', s: 'Free Berths', t: 'Marta. Yes. The answer was yes. I was going to say it on the Sunday.', v: 'c5' },
  { n: 'Ens. Pru Halloway', s: 'Ninth Concord', t: 'To whoever has my bunk. The third slat is loose. There\'s chocolate in it.', v: 'c3' },
  { n: 'Gunner Osei Lund', s: 'Free Berths', t: 'I didn\'t fire. On the last day. I want somebody to know I didn\'t fire.', v: 'c6' },
  { n: 'Cook Second Class Betty Marsh', s: 'Ninth Concord', t: 'It was paprika. All those years they asked. It was only paprika.', v: 'c1' },
  { n: 'Pilot Rafe Oduya', s: 'Free Berths', t: 'Dad, I can see the shop from here. Well. I can see where it would be.', v: 'c4' },
  { n: 'Sgt. Wilhelmina Toft', s: 'Ninth Concord', t: 'Somebody feed the plant on deck nine. It isn\'t mine. I just like it.', v: 'c3' },
  { n: 'Deckhand Pio Serrano', s: 'Free Berths', t: 'I learned the whole song. Come home and I\'ll play it, all four verses. Come home.', v: 'c5' },
  { n: 'Midshipman Lucy Farrow', s: 'Ninth Concord', t: 'It\'s actually very beautiful out here. I keep forgetting to say so.', v: 'c2' },
  { n: 'Welder Gwen Achebe', s: 'Free Berths', t: 'My half of the rent is in the teapot. Don\'t let Colin tell you it isn\'t.', v: 'c6' },
  { n: 'Lt. Cdr. Hugo Brandt', s: 'Ninth Concord', t: 'I was wrong about your husband. He\'s a good man. I should have come to the wedding.', v: 'c4' },
  { n: 'Signaller Anya Petrosyan', s: 'Free Berths', t: 'Message ends. No, wait. Message doesn\'t end. I love you. Now message ends.', v: 'c1' },
  { n: 'Cadet Finn Osgood', s: 'Ninth Concord', t: 'I got top marks. They said to tell you. They said you\'d be pleased.', v: 'c5' },
  { n: 'Bosun Delia Knox', s: 'Free Berths', t: 'If this is the end, I\'d like it noted that I was right about the valve.', v: 'c3' },
  { n: 'Surgeon Matthias Oyelowo', s: 'Ninth Concord', t: 'I lost count of the ones I saved, and I never lost count of the others. Isn\'t that stupid?', v: 'c6' },
  { n: 'Loader Kit Vance-Abara', s: 'Free Berths', t: 'Happy birthday, sprout. I\'m singing it now, just in case I\'m late.', v: 'c2' },
  { n: 'Navigator Iris Cole', s: 'Ninth Concord', t: 'North is a habit. I\'ve always gone home by smell.', v: 'c1' },
  { n: 'Pvt. Samuel Rook', s: 'Free Berths', t: 'Tell the lads I died doing something cool. Make something up.', v: 'c4' },
  { n: 'Chaplain Ruth Abel', s: 'Ninth Concord', t: 'I\'m not worried. I just wish I\'d packed a book.', v: 'c3' },
  { n: 'Tug Pilot Ludo Wickham', s: 'MV Second Helping', t: 'Tam, love. I can fix it from out here. Put the kettle on.', v: 'wick' },
  { n: 'Recorder 00001', s: 'Service unknown', t: 'First day. They\'ve given me a desk, and a lamp, and a stamp. I think I\'m going to be good at this.', v: 'qm' },
];
/** squad call-outs. Honest intel: each one is what the squad is actually doing. */
export const BARKS: Record<string, string[]> = {
  alert: ['Contact! Is that a tug? Why is there a tug?', 'There! In the dust! Hold formation!', 'Somebody\'s out there. Look sharp.'],
  press: ['Keep on them! Keep firing!', 'Steady. Steady. Push!'],
  pincerL: ['Split up! I\'ll go left, you go right!', 'Both sides! Take both sides!'],
  pincerR: ['Go round! Get either side of them!', 'Pincer! Like we practised!'],
  bait: ['Fall back! Make them follow!', 'Pull back, let them come to us!'],
  suppress: ['Mortars, keep their head down! Pips, go round the back!', 'Pin them there! Flankers, move!'],
  wall: ['Behind the shield! Everyone behind the shield!', 'Form up on the Bulwark!'],
  rush: ['Their guns have seized! Go, go, go!', 'They\'re hurt! Finish it, now!'],
  readg: ['It\'s all guns! Weave! Don\'t fly straight!', 'Watch the barrels! Keep moving!'],
  readi: ['It throws things! Watch the rocks, not the tug!', 'Something heavy coming! Step aside!'],
  readv: ['It breathes fire! Stay out of its breath!', 'Back off! Don\'t let it get close!'],
  regroup: ['Too many down! Back to the line!', 'I don\'t want to do this any more! Regroup!'],
  panic: ['The Herald\'s gone! Who\'s giving orders?', 'We\'ve lost command! Scatter!'],
  snare: ['Got a line on them! Pull!', 'Hooked! Hold still, will you!'],
};
export const NAMES = ['Dobbs', 'Varga', 'Crane', 'Achterberg', 'Bly', 'Halloway', 'Lund', 'Marsh', 'Oduya', 'Toft', 'Serrano', 'Farrow', 'Achebe', 'Brandt', 'Petrosyan', 'Osgood', 'Knox', 'Rook', 'Cole', 'Abel', 'Whitlock', 'Mbeki', 'Tanaka', 'Pell', 'Gorse', 'Lindqvist', 'Hatch', 'Quint', 'Amadi', 'Fenn'];
export const WHO: Record<string, { n: string; c: string }> = { pym: { n: 'Captain Pym', c: '#9fc3ff' }, tam: { n: 'Tam', c: '#ffb257' }, quill: { n: 'Quill', c: '#c9a2ff' }, tutt: { n: 'Ambrose Tutt', c: '#ff8fd0' }, hob: { n: 'Hob', c: '#ff9a7a' }, wick: { n: 'Wick', c: '#ffc46b' }, dobbs: { n: 'Cpl. Dobbs', c: '#8fc7ff' }, qm: { n: 'The Quartermaster', c: '#f4f1ea' }, system: { n: '', c: '#c8bfae' }, gasket: { n: 'Gasket', c: '#8ff0c8' }, c1: { n: 'Unknown voice', c: '#a9c4d8' }, c2: { n: 'Josephine', c: '#a9c4d8' }, c3: { n: 'Pilot Halloway', c: '#a9c4d8' }, c4: { n: 'Unknown voice', c: '#a9c4d8' }, c5: { n: 'Unknown voice', c: '#a9c4d8' }, c6: { n: 'Unknown voice', c: '#a9c4d8' } };
// assign ids
const stamp = (pre: string, ns: Node[]) => ns.forEach((n, i) => { const id = `${pre}_${i}`; if ('opts' in n) { n.id = id; n.opts.forEach((o, k) => stamp(`${id}${'abcd'[k]}`, o.then)); } else n.id = id; });
for (const k in SCENES) stamp(k, SCENES[k]!);
export function allLines(): { id: string; who: string; text: string; say?: string; fx?: string }[] {
  const out: any[] = []; const walk = (ns: Node[], sc: string) => ns.forEach(n => { if ('opts' in n) n.opts.forEach(o => walk(o.then, sc)); else out.push({ id: n.id, who: n.w, text: n.t, say: n.say, fx: n.fx ?? (/^(m\d|reel|fail)/.test(sc) && ['pym', 'tam', 'quill'].includes(n.w) ? 'radio' : undefined) }); });
  for (const k in SCENES) walk(SCENES[k]!, k); RECORDERS.forEach((r, i) => out.push({ id: `rec_${i}`, who: r.v, text: r.t, fx: r.v === 'wick' || r.v === 'dobbs' || r.v === 'qm' ? undefined : 'dead' }));
  for (const k in BARKS) BARKS[k]!.forEach((t, i) => { for (const v of [1 + (i * 2 + k.length) % 6, 1 + (i * 2 + k.length + 3) % 6]) out.push({ id: `bark_${k}_${i}_${v}`, who: 'c' + v, text: t, fx: 'dead' }); }); return out;
}
void G;
