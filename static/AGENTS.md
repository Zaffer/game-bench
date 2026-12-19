# WRECKLIGHT — instructions for AI agents

WRECKLIGHT is a real-time isometric action RPG. You (an agent) can play it three ways, from easiest to most hands-on. Everything is exposed on `window.wrecklight` once `wrecklight.ready === true`.

**How you know the main story is finished** (any of these):
- `wrecklight.storyComplete === true` and `wrecklight.state().storyComplete === true`
- `document.title` becomes `WRECKLIGHT — CHAPTER ONE COMPLETE`, `<body data-story-complete="1">`
- the console logs `[wrecklight] MAIN STORY COMPLETE — ending N (...)`
- the screen shows an epilogue ending with **CHAPTER ONE COMPLETE** (element `#chapter-complete`, present while the epilogue is on screen; a pending movement command dismisses it, the other three signals persist)

After that the game continues in its endgame (the Deeps, storm surges, the Ring, tide ranks). Once the epilogue is dismissed a short morning-after scene plays at the gate, different for each ending (`state().lastScene.id === 'after'`); `state().endingTitle` names the ending and `state().epilogue` keeps its title and lines. On the first dusk after the chapter the sea shows what the choice bought: a ship passes with her lamps lit (The True Light) or another one strikes the Teeth (The Wreckers).

## 0. Loading
Open `index.html` (any static server). Useful URL flags:
- `?agent=1` — starts a new game immediately and **pauses the simulation whenever no command is running**, so you can think for as long as you like between actions.
- `?autostart=1` — skip the title screen (real-time, not paused). Add `&continue=1` to load the save instead of starting fresh.
- `?autostart=1&autoplay=1` — the built-in bot plays the whole story by itself (watch it, or use it to get unstuck).
- `?nosw=1` — do not register the service worker.

## 1. Let the bot play (zero effort)
```js
wrecklight.start();            // from the title screen (not needed with ?agent=1 / ?autostart=1)
wrecklight.autoplay(true);     // the built-in bot plays; wrecklight.autoplay(false) to take over
wrecklight.speed(4);           // optional: simulation speed 0.1–8×
// poll: wrecklight.state().storyComplete   (about 12–18 minutes of game time for the bot)
```

## 2. High-level commands (recommended for agents)
Every command returns a **Promise** that resolves with the new `state()` when it finishes or times out. In `?agent=1` mode the game is paused between commands.
```js
await wrecklight.command('objective', 20)   // follow the current story objective for up to 20 s (walks, fights, interacts); resolves early on a stage or zone change
await wrecklight.command('goto', x, y, 20)  // walk to world coordinates in the current zone (paths around obstacles), up to 20 s
await wrecklight.command('fight', 12)       // fight whatever is nearby until calm or 12 s
await wrecklight.command('interact', 2.5)   // hold the interact button (light beacons, open chests, doors, rest, pick up crates)
await wrecklight.command('talk', 'tally')   // talk to a person by id/name when within 3 units (tally, brannock, pip, hale, ansel, ferry, cook)
await wrecklight.command('rest')            // rest at a bed / lit beacon you are standing at (skips to the next low tide, heals)
await wrecklight.command('wait', 1)         // let time pass
wrecklight.command('manage')                // auto-equip the best gear, choose knacks, fill skill slots
```
Every `command()`/`step()` promise resolves by its time limit even if a screen is holding the world (a level-up choice, a shop, the card table, the ending's epilogue): while a movement command (`objective`, `goto`, `fight`, `interact`, `rest`) is pending such screens are dismissed for you (a pending knack is picked by the built-in preference list); `wait` and `step` leave them open so you can work a menu or the card table with real key events (arrows, Enter, Escape) and still let time pass. Tidelines can be played either with real key events (arrows choose, Enter confirms, Escape backs out) or through the API: `menu('cards')` sits you at the table from anywhere and returns `{open, text, focus}` (what is written on the table and which element has focus); `menu('cardkey', 'left'|'right'|'up'|'down'|'ok'|'back'|'alt'|'menu', ...)` presses those keys in order and returns the new text. Pick an opponent with left/right + ok; in a match choose a card with left/right, ok to pick it up, left/right for the lane, ok to lay it; `menu('close')` leaves the table. A simple loop that finishes the story: `while (!wrecklight.state().storyComplete) await wrecklight.command('objective', 30);` (call `wrecklight.command('manage')` now and then).

Menu actions without touching the UI (synchronous):
```js
wrecklight.menu('knack', 0|1|2)      // choose a level-up knack (see state().player.knackOffer)
wrecklight.menu('equip', itemId)     // equip a bag item (ids in state().player.bag)
wrecklight.menu('slot', 0|1|2, skillId)
wrecklight.menu('crates')            // at Tally: open carried salvage crates
wrecklight.menu('shop') / wrecklight.menu('buy', id) / wrecklight.menu('sell', id) / wrecklight.menu('sellJunk')
wrecklight.menu('upgrade', itemId)   // at Brannock
wrecklight.menu('cook', 'chowder'|'kalepie'|'glimjam'|'grill'|'eelstew'|'pearlbroth')
wrecklight.menu('pet', 'otter'|'puffin'|'crablet') / wrecklight.menu('feed', 'fish'|'berry') / wrecklight.menu('scrap')   // pet bout at Pip's: whistle (step {pet:true}) when the rival rears up; strike (step {attack:true}) when it curls up (it heals while curled; a strike then bowls it over)
wrecklight.menu('build', socketIndex, kind) / wrecklight.menu('plant', plotIndex, 'a'|'b'|'c') / wrecklight.menu('ferry', 'beacon0'..'beacon5')
wrecklight.menu('stormbell', level) / wrecklight.menu('duel', rank 0–4: Mab, Old Tar, Quick Sal, the Reeve, Hale's Champion; 5 = crew bout) / wrecklight.menu('close')
wrecklight.game.act('setDuel', 0, 1)      // crew bout in the Ring: sailors can hurt each other until one falls (with a hired hand aboard, it spars with you); 0 ends it
wrecklight.game.act('claimDeed', 0, id)   // collect a finished deed: state().deeds lists the twenty-two one-time goals ({id, text, done, paid}); also on the notice board by the gate
```

## 3. Low-level control (play it yourself)
```js
await wrecklight.step(seconds, {
  move: [sx, sy],        // screen-space direction, e.g. [1,0] = right, [0,-1] = up   (or moveWorld: [dx, dy] in world axes)
  aimAt: [x, y],         // aim at a world position
  attack: true,          // light attacks (repeats while free)
  heavy: 'hold',         // charge a heavy attack; release by calling step again without it
  dodge: true, block: 'hold', use: 'hold', flask: true, pet: true, skill: 1|2|3
})
```
`step` runs the simulation for `seconds` (max 30) with those inputs, then pauses (in agent mode) and resolves with `state()`.
Real keyboard/mouse also work: **WASD** move, **mouse** aim, **LMB / J** strike, **RMB / K** heavy (hold), **Space / L** roll, **Shift** block (tap just before a hit = parry), **E / Enter** interact, **Q** flask, **G** whistle your pet (its trick), **1 2 3** skills, **Tab** sea-bag (gear, knacks, skills, journal, chart, settings), **M** chart, **Esc** pause. Gamepad: left stick move, right stick aim, X strike, Y heavy, A roll, B interact, LB block, RB/RT/LT skills, D-pad up flask, Start menu.

## 4. Reading the game
- `wrecklight.state()` → JSON: `storyComplete`, `stage`, `zone`, tide info, `objectives` (text + target `zone/x/y`), `player` (position, hp, flask, level, prompt, bag, skills, knackOffer…), `nearby` (enemies with their AI state, people, objects with their action, loot), `exits`.
- `wrecklight.describe()` → the same as a short plain-text briefing.
- World coordinates: +x is screen right-down, +y is screen left-down (isometric). 1 unit ≈ 1 m; you run ≈ 5.6 units/s.

## 5. What to know to play well
- **The tide is the clock.** By day the sea is out and the flats are walkable. When the bell tolls the flood comes in over about a minute: wading slows you, deep water sweeps you back to your last lit beacon and you drop carried crates. Rest at a bed or a lit beacon to skip to the next ebb. `state().secondsToTurn` tells you how long you have.
- **Story stages**: `wake` (kneel by the cook at the wreck) → `strand` (walk west, light the cairn beacon, reach Lowmark's gate) → `surge` (defend the gate lantern for three waves) → `town` (look at the wall of ship name-boards by the tavern) → `leads` (three investigations in any order: the stern in the Boneyard NE, the singing nests + sinkhole SE, the sea-cave under the lighthouse N; after all three, **rest** to trigger the Long Ebb) → `ebb` (talk to Ansel at the gate; Hale sets her Reeve on you — win that duel to be given the wrecking lamp; then walk east into the Trench and beat the Undertow) → `choice` (interact with one of three objects to choose an ending) → `end`.
- **Story scenes** are staged: the world stands still, the screen letterboxes and the lines type out; interact (E / B) advances a line. When you drive the game through `command()`/`step()` the scene is skipped for you after a second and its text is in `state().lastScene` (`{id, lines:[{who,text}]}`); `state().scenePlaying` says whether one is on screen. Bosses get a two-second introduction and change their behaviour at two-thirds and one-third health (they cannot be burst past those points). If you fall to a boss, it keeps the phase you had reached when you return.
- **Falling in battle** returns you to the lit beacon nearest to where you last walked (falling to the Undertow puts you at the Trench mouth; reloading inside a wreck or cave wakes you at its entrance). A quarter of your brass and any carried salvage stay where you fell — walk over the marker to recover them (fall again first and they are gone).
- **Bosses**: the Captain charges down a red lane — step aside and she sticks in the timbers, wide open. The Matron charges the water — stand on dry rock — and when badly hurt lashes it in a line toward you: step sideways. Old Glim hides among three lights and, in its last third, bursts a ring of spores around itself: step back from it. The Reeve rolls away from heavy blows.
- **A Sail** (optional, once): at dusk (day phase 0.44–0.60, as the tide turns) on a day after your first lead, while you are out on the flats or in town and not in a boss fight (`debug.sail()` sets that moment up once at least one lead is finished, and says so otherwise; `state().sail` reads 0/1/2/3), a ship steers for the false light (banner `A SAIL`, journal entry, `debug.flags().sail === 1`). Interacting with any lit beacon out on the flats before the tide is full (about 100 s) feeds it into a warning fire and she stands off (`sail === 2`; Hale takes it badly, Pip does not). Do nothing and she strikes the Teeth (`sail === 3`; the town pays you a share next morning). The story continues either way.
- **Finds on the flats** (optional): every ebb leaves about forty small things on the sand — glinting dig spots (brass, materials, now and then gear or an angry crab), bottles with letters (eight, then empties), ship nameboards (twelve), and creatures tangled in nets. Walk up and interact; the flood hides them and each dawn lays out new ones. Three deeds count them.
- **A hired hand** (optional): a skipper sailing alone can take on an AI crewmate from the title screen ("Hired hand (AI mate)") or the pause menu ("Crew: take on a hand"), or `wrecklight.game.hireHand()` / `wrecklight.game.dismissHand()`. The hand joins like a drop-in player (own gear, levels, HUD corner), keeps to your side, fights what comes near and hauls you up when you fall, so the co-op rules (TOGETHER!, TANDEM, revives) work for one human. It never touches story objects. At the Ring, "Crew bout" then spars you against the hand (first to fall loses, no penalty). Not available while joining someone else's crossing.
- **The first walk west** has three things laid just off the line (a creature in a net, a bottle, a dig spot) and one figure: a drowned shipmate standing on the flats, looking at the town's light. He is harmless until the gate surge, when he arrives with the rest (`state().nearby` does not list him as an enemy until then).
- **Two rooms off the story path** (optional, each a deed): in the Marigold's stern, cargo is stacked across a gap in the galley's north wall at (20.5, 9.5) — break it and read the manifest in the purser's cuddy beyond (then talk to Hale). In the sea-cave, a passage runs south from the side chamber at (36, 21) through a sump (easiest when the swell is out) to the bell room at (39.5, 33): ring the bells (the sound draws whatever is near; all twelve once is its own small ending), look at the empty hook, open the chest, then talk to Ansel.
- **Water indoors**: reading the Captain's log makes the Marigold's hull let go — the hold floods from the entry upward over about a minute; follow the objective arrow back to `Climb out` at once (wading slows you, swimming drains stamina; if the water takes you, you are put ashore outside at 40 % health, with no brass lost). In the sea-cave, low sumps fill and drain on a 20-second swell with eels in them — cross when they are dry. In the Undertow's last phase the Trench slowly fills.
- **Weapons** (five classes, pick one at Tally's rack after the first surge, find or buy others): Cutlass (nimble), Gaff (reach, hooks and flips), Anchor (slow, staggers, ground slam), Boarding Axes (fastest, heavy throws one), Harpoon Gun (aimed bolts; four shots, a charged heavy spends two, then a 1.25 s reload during which you walk slowly; whatever you shoot from out of reach rushes you; fired point-blank, the muzzle blast shoves back whatever is crowding you). Light chains drain stamina; pause a moment and it returns. In co-op, two sailors hitting the same foe within a moment of each other shake it much harder (TOGETHER!), and striking a foe a crewmate staggered is a TANDEM (bonus damage, stamina back). Killing a pack's leader breaks the pack (the rest run for a moment); killing a Lamp-bearer staggers the Wearers around it.
- **Counters**: rolling while a nearby enemy is winding up or striking at you (the word SLIPPED appears, with a ring and a chime) gives a little stamina back and opens a 1.8 s window in which your next hit is a critical for double damage (×1.6 on a boss) and staggers hard (COUNTER!); a parry makes your next hit a critical for +50 % (RIPOSTE!).
- **Combat**: holding strike keeps the chain going (a timed press links a little sooner). Guarding turns a blow into a fifth of its damage for some stamina, which comes back slowly while the guard is up; a guard raised in the last quarter of a second before the blow lands is a parry (no cost, stamina back, the attacker reels); an emptied bar staggers you, and a roll that empties it leaves you winded for a moment. Enemies flash red before striking — roll through it. A hit knocks a common enemy off its swing once; after that (or when it gets up from a stagger) it steels itself for a few seconds and the next swing comes through, so attack-only play gets you hit. Pack leaders (brighter, sturdier, never knocked off a swing) carry one trait shown over their heads: TAR-SOAKED drips oil you can light, BARNACLED is armoured in front, BELL-RINGER calls nearby packs when hurt. When a Lamp-bearer's lantern flashes (look away or guard), the Wearers around it lunge together. Out on the far flats and in the wrecks and caves, common enemies are never more than two levels under the highest-level sailor (the flats near Lowmark stay low, so you feel your growth there), so rolling or guarding on the red flash matters all the way through. The Deeps open after the story: `state().places.deepsEntrance` is the chain on the dry rise of the far cairn (`beacon4`). Walk there at the ebb (`goto`, then `interact`), or at any tide stand by the Ferryman and `menu('ferry', 'beacon4')` once that cairn is lit: the chain is a few steps from where he lands you. In the Deeps `command('objective')` clears the fathom, takes the chest, goes down two fathoms and then climbs out (`state().deepsFathom`, `state().deepsBest`). After the story `command('objective')` returns within a few seconds when there is nothing story-bound to do: pick an activity yourself (bounty, Deeps, storm bell, Ring). Crabs are armoured in front: hit them from behind or charge a heavy to flip them. Staggered (yellow) enemies take +50%. Wet enemies take more shock; fire burns oil; flares and lanterns lure the Bloom (the glowing diving-suit enemies). Drink the flask (3 charges, refilled by resting) when low.
- **Difficulty**: the title screen's `Seas:` entry (also in Settings) cycles Gentle / Standard / Harsh, which scales enemy health and damage; from script, `wrecklight.game.settings.diff = 0|1|2; wrecklight.game.applySettings()`.
- **Where things are**: `state().places` lists overworld coordinates for the town's people and fixtures (tally, brannock, pip, cookpot, cardTable, noticeBoard, ring, stormBell, ferryman, bed, plots), every fishing spot and every beacon (with `lit`). Walk there with `command('goto', x, y)` and `command('interact')`.
- **Fishing** (calm, optional; at fishing spots when the tide is in; `await command('fish', 60)` walks to the nearest wet spot, casts, strikes and reels for you and reports the catch in `.fishing`): interact to cast, press interact when the float dips, then HOLD interact to reel — let go while the fish runs (`player.fish.run`) or the line parts (`player.fish.tens` reaching 1). Species depend on hour and weather.
- **Weather**: rain soaks everything outdoors (wet: shock +50 %, fire halved and burning stops); fog shortens how far enemies see. Small crabs, puffins and otters on the shore are harmless.
- **Optional threads** (not needed for the story): bury Odd at the wreck after the first surge (meals last twice as long); a Wearer in a yellow oilskin sits east of the second cairn — walk near it and it follows your light; lead it to Lowmark's gate. At Brannock's forge you may give up the Marigold's Bell charm (from the captain's log) to hang it in the chapel: every surge wave then heals and steadies everyone on the wall.
- **Town (Lowmark)**: Tally (free Oil Flask skill, your first real weapon, opens salvage crates, shop), Brannock (free Ballista skill after the surge, tempers gear), Pip (a pet, then a net), the bed (rest), the pot (cook), the card table (Tidelines), the notice board and storm bell (endgame).
- `wrecklight.debug` holds cheats for testing only (`god()`, `tp(x,y)`, `zone(id,x,y)`, `time(phase)`).
