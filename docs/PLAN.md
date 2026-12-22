# COALBEARERS: full plan

**One line.** The vale has been frozen for eleven years. You are coalbearers: you walk live fire between hearths. Something under the lake is taking the heat. Go and find out why, then decide what is owed.

**The one idea everything hangs on: heat is physical, and it is the only currency.**
Warmth is life. Coals are ammunition, magic, medicine and light. Enemies sense heat, so they are lured by it, scared of it, or steal it. Fire melts snow, dries wood, softens ice-armour. Frozen things shatter. Lit hearths thaw the land around them, and that thaw *is* the progression bar.

## Pillars (each decision is tested against these)
1. **Hands first.** Input is sampled right before the sim, sim is 120 Hz, dash cancels everything, 150 ms buffers, per-entity hitstop. If a feature costs feel, cut the feature.
2. **Two on a sofa.** Shared camera, revive is a hug, warmth can be shared, one cracks and the other shatters. Solo must be complete, not a compromise.
3. **Win by hands or by head.** Every encounter has a lazy-hard way and a clever-easy way (lure, thaw, drop through the ice, scare, turn factions on each other).
4. **The world answers.** One heat grid drives snow, grass, water, ice, fire, enemies and visuals. No fake exceptions.
5. **Grim trade, warm hearts.** The adults are tired and complicit; the soup is good and the dog is excellent.

## Story
Eleven years ago, in a killing winter, four people from Hob went under the ice of the Mere, found something warm as bread, and carried it home. It has burned in the Great Hearth ever since without fuel: **the Everember**. It is an egg. Its mother, an enormous old salamander, has been drawing the heat out of the vale ever since, trying to keep warm a nest that is empty. The winter is grief.

Players carry coals lit from the Everember, and coal "leans to its mother": the pot's sparks always drift. That folk saying is the navigation mechanic *and* the clue.

The four: **Isolde Marrow** (Reeve of Hob, knows, lies by omission, has a reason), **Dagny Clinker** (mine foreman, found out, left, now runs the Sootcoats), **Sister Vesper** (kept the bell and the record), **Tam Orrin** (never came home; still pruning his orchard, frozen).

Structure: open. Prologue teaches, then three testimonies in any order, each resolvable at least two ways, each contradicting the others a little, each handing over something that changes the finale. The Mere may be attempted at any time. The Everember may be *looked at closely* from the first minute: knowledge is the gate, not a key.

- **The Glass Orchard (east).** Tam. Shatter him, or keep three braziers burning while fighting so that he thaws and speaks. Gives: the lullaby.
- **The Deep Seam (west).** Dagny. Fight through, sneak, or bring coal and parley; duel to first blood. Oust or ally. Gives: blasting powder or Sootcoat help.
- **The Drowned Bell (south marsh).** Vesper and the Grey Abbot, a giant heron. Gives: the bell that calls the mother.
- **The Mere.** Kill the mother (heat comes back in a flood, egg stays fuel), or steal the egg from Hob and carry it home across the ice at night while she rages (one carries, one guards). How many hearths were lit decides how Hob survives without the Everember.

Endings change the world permanently and the endgame continues in it.

## Cast (playable: pick any, any tool usable by all)
Maren Tull (slice-bar, dry), Odd Pell (maul, bakes), Ines Quill (twin hatchets, in debt), Brother Cob (chain censer, lapsed). They bark at each other in co-op.

## Mechanics
- **Moves:** strike chain, heavy/charge, dash (i-frames), lid (guard; tapped just in time, deflects), throw coal, two workings, stoke (spend a coal to warm up; next to a friend it is a hug that warms both), interact.
- **Resources:** Warmth 100; coals 5, refilled by landing blows and at any fire. One pool feeds attack and healing.
- **States:** burning, wet, frozen, cracked. Three rules only: fire softens ice and frightens beasts; wet plus cold freezes; frozen shatters to a heavy.
- **Progression, no XP grind:** each relit hearth = pick 1 of 3 tempers; tools improved at the smith with bog iron; fittings and coats that change behaviour, not just numbers; workings learned from people and places.
- **Failure:** you freeze; a friend can hug you awake. All down: the dog drags you to the last lit hearth, your coals still glow where you fell.

## Creatures (each has a reason to act)
Nippers (steal coals and run), rimewolves (pack: distract, flank, feint, fear fire), the Hearthless (frozen people drawn to warmth; shatter, or warm them to rest), marsh herons (spacing, spear, leave when crowded), snuffers (put fires out), muskoxen (charge, break through ice), Sootcoats (human squad tactics, morale, surrender). Squad brain hands out roles and attack tokens. Decisions use heat sense, sight, hearing, last-known position, morale.

## Calm things
Planting in thawed ground, soup, dog and tamed creatures, fishing through ice, smithing, hearth defences, a card game at the inn if it can be good.

## Endgame
Long Night sieges at a chosen hearth (defence building), the Hollows (generated ice caves, roguelite depth), duels (versus friend or AI), remaining hearths, pets.

## Tech
TypeScript, Bun, Three.js (WebGL2). `src/sim` is pure and headless (bots can play it in Bun), everything else reads it.
- Render: 3D world, orthographic iso, **deferred at ~360p**, integer upscale, toon ramp, depth/normal outlines, snow and thaw from the heat grid in the shaders.
- Models: code-built, rigid-part rigs, procedural animation. Audio: synthesised offline in Python to opus.
- Net: trystero, host-authoritative snapshots, local movement predicted.
- Agent API: `window.coalbearers`, input-level only, reports only what the screen shows, optional pause-between-actions.
- Saves: `coalbearers:` keys in localStorage.

## Definition of excellent (scored by blind judge, 0-10, target >= 8 each)
Game feel 20%, combat depth and AI 15%, visual 15%, fun/variety 15%, story and characters 10%, co-op 10%, progression 5%, audio 5%, UX/onboarding/controls 5%.
