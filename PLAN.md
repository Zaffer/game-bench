# WRECKLIGHT — Chapter One: "The False Light"

Full plan expanded from MEMO.md. This file is the source of truth for design + architecture.
See GOALS.md for the scored rubric and WORKLOG.md for progress/state (read both after any context reset).

- **ID / branch**: `wrecklight` (all storage keys, caches, channels, rooms start with `wrecklight:`)
- **Tagline**: "Your ship was lured onto the rocks by a false light. The town that lit it just pulled you from the sea."
- **Deadline**: started 2026-12-17 23:26 EST → keep improving until 2026-12-18 11:26 EST.

## 1. Pillars (what the memo asks for, in priority order)
1. **Fun, Friday-night co-op**: couch (1–4 local, drop-in) and online (WebRTC, 2–4). Revive downed friends, shared loot (instanced per player), shanty buff, combos between players.
2. **Game feel**: zero-latency input, fixed 60 Hz sim, input buffer, cancels, hitstop, shake, knockback, rumble, layered SFX.
3. **Combat = reaction OR thinking**: dodge/parry/stagger for reflexes; light-lures, oil+fire, wet+shock, bait, nets, turrets, flanking armoured crabs, tide terrain for planners.
4. **AI with behaviours**: perception, attack tokens, strafing/flanking roles, morale, ambush, ecology (factions fight each other, gulls steal loot, everything from the Deep is drawn to light).
5. **Worthwhile progression without grind**: level every ~5 min with a 1-of-3 Knack draft, weapons with movesets, skills from the world, affix loot + uniques, beacons, town upgrades.
6. **A real story**: investigation with three leads in any order, a moral reveal, a finale and a choice with consequences. Minimal dialogue, environmental storytelling.
7. **Diegetic + simulationist**: one world rule drives everything — the sea leaves by day and returns by night, and the Deep follows light.
8. **Calm activities**: fishing, cooking, farming, card game, pet, building wall defences, exploring/charting.
9. Pick-up-and-play: controller, keyboard+mouse, touch; novice assist options; agent API.

## 2. World fiction (self-consistent rules)
- **The tide**: on this coast the sea withdraws to the horizon by day and returns at night. Low tide exposes the seabed (the open world: flats, kelp, wrecks, reef, trench). High tide floods it. Day/night = tide cycle (~12 min; rest at beds/camps to skip).
- **Lowmark**: stilt town on a rock. It lives on salvage. Truth: for 30 years harbour-mistress **Hale** has had the lighthouse keeper **Ansel** swing a false light to wreck ships on the Teeth. The tavern wall is hung with ship name-boards.
- **The Bloom / Wearers**: a colonial deep-sea organism that wears things — shells, hulls, diving suits, drowned sailors. It follows light. Decades of wrecks (lamps, fires) have fed it and taught it where light means food. Its body, **the Undertow**, now comes higher each tide toward the brightest light on the coast: Lowmark.
- **You**: survivors of the *Marigold*, wrecked last night by the false light. Co-op players are fellow survivors.
- **Salt** (XP): deep creatures are crusted with deep-salt; those who fight them get "salted" (tougher). Levels = Salt. Each level: draft 1 of 3 **Knacks**.
- **Death**: the tide carries you to the last lit beacon/bed. Carried **salvage crates** stay where you fell (lost if you fall again). In co-op you are *downed* first and can be hauled up by a friend.
- **Fast travel**: at high tide the ferryman rows between **lit beacons**; at low tide you walk.
- **Respawns**: each tide restocks the flats with creatures (explains respawn).
- **Loot**: salvage crates from wrecks (opened in town by **Tally**), gear worn by Wearers, parts from creatures. Currency: brass.
- **Skills** are tools/techniques, not spells: oil flask, flare, net, eel coil, bait, harpoon pull, shanty, ballista, lantern ward, ink, whirl, charge.

## 3. Story — "The False Light" (~60 min)
Told through play, barks (≤12 words), journal sketches and props. No quest-giver fetch chains: the journal holds **questions**, not tasks.
1. **Wash-up (0–10)**: wake on the seabed by the broken *Marigold* at dawn-ebb. Learn move/attack/dodge on debris + scuttlers. Dying cook: "That light… it *moved*." Cross the Strand as the tide turns, light first beacon, reach Lowmark gate at dusk. Town is hauling in crates stamped MARIGOLD.
2. **First surge (10–15)**: night; things climb the seawall. Hold the gate with townsfolk (ballista tutorial). Dawn: bed, Tally (crates), Brannock (smith), Pip + otter. Tavern: your ship's name-board is being nailed to the wall beside dozens of others.
3. **Three questions (15–48)**, any order, each = place + mechanic + reveal + boss + reward:
   - *"The light moved."* → **The Candle** (lighthouse rock; causeway at low tide; sea-cave under it with the Angler — a light that lures; tower floors; ledger of ships; two lamps). Ansel doesn't fight: "Hale holds the oil. I hold the match." Reward: **Flare/Lens**.
   - *"Where is the captain?"* → **The Boneyard** (wreck maze; Wearer squads; Hullback; the *Marigold*'s stern interior). Boss: **the Captain**, worn by the Bloom. Log: "Light two points off the bow where none is charted." Old wrecks carry Hale's salvage marks. Reward: **Captain's Cutlass**, ship's bell.
   - *"What comes up with the tide?"* → **The Tangle** (kelp forest; follow the Singing to the Sinkhole nursery where the Bloom grows inside diving suits; polyps turn toward the lighthouse beam). Boss: **the Matron** (queen eel, uses water + shock). Reward: **Glim Lantern** (lure ward).
4. **The Long Ebb (48–60)**: after ≥2 leads the spring tide comes: the sea draws back further than ever, opening **the Trench**. Hale: "Every town on this coast starved. Not mine." With Ansel you unbolt the wrecking lamp and carry it into the Trench as bait. Boss: **the Undertow** (multi-phase; it attacks toward light — place/carry the lamp to steer it; tide returns as soft enrage).
5. **Choice by action** (three objects, no dialogue wheel): **Smash the lamp** (true light; honest, poorer Lowmark; name-boards come down) / **Carry it back to Hale** (you become a wrecker; rich, haunted) / **Sink it burning into the Deep** (the Undertow follows it down; Ansel goes with it). Short wordless dawn epilogue reflecting the choice → **"CHAPTER ONE COMPLETE"** banner, `storyComplete` flag, console + API notice.
6. **Endgame**: the Deeps (endless roguelite descent with modifiers, bank-or-risk), Storm Bell (summon surges, tower defence at chosen intensity), bounties (named elites, uniques), the Ring (AI duel ladder + PvP), Tide Rank (world tier), collections (cards, pets, charts, bestiary).

## 4. Systems
- **Controls**: twin-stick. Pad: LS move, RS aim, X light, Y heavy (hold=charge), A dodge, B interact, LB block/parry, RB/RT/LT skills, D-pad↑ flask, D-pad↓ whistle pet, Start menu, Back chart. KBM: WASD, mouse aim, LMB/RMB, Space dodge, Shift block, 1/2/3 (or R/F/C) skills, Q flask, E interact, Tab menu, M chart. Touch: floating stick + button cluster with aim assist.
- **Feel numbers**: accel to full speed ≤50 ms; light windup 70–100 ms, active 80, recovery 150–220 (combo cancel at 60 %, dodge cancels anything but hit-stun); buffer 180 ms; roll 280 ms with i-frames 40–220, 3.2 u; parry window 130 ms; hitstop 50/90/130 ms; melee auto-step + soft aim assist (±35°).
- **Stats**: HP, stamina (100, regen 35/s after 0.6 s), poise. Enemies have poise → stagger/break (+50 % dmg). Back hits crit.
- **Statuses**: Wet (water/splash: shock amp + chains, burn immune), Burn, Shock, Poison, Snared, Dazzled (drawn to light), Oiled.
- **Weapons** (movesets): Gaff (reach, heavy = hook pull/flip), Cutlass (fast, lunge), Maul/Anchor (slow, slam AoE, poise), Harpoon gun (ranged, charged pierce). Stretch: twin hatchets.
- **Gear**: weapon, coat, hat, 2 charms. Rarity Common/Fine/Rare/Relic(unique). Affix pool ~18. ~10 uniques with build-defining effects. Smith upgrades tiers with parts.
- **Enemies**: Scuttler (armoured front, sidesteps, burrows), Gull (swoops, steals loot), Spitter anemone (lobbed acid, closes up), Lash-eel (pool ambush, shock), Drifter jelly (pops into poison, knockable), Urchin (rolling charge), Angler (false-loot light ambush), Wearers: Deckhand / Brute / Harpooner / Lamp-bearer squads, Hullback (elite). Bosses: Angler-queen (cave), Captain, Matron, Undertow.
- **AI**: senses (sight cone, hearing, last-known position, search), group blackboard with attack tokens, roles (flank, strafe, kite, guard), context steering, morale/retreat + call for help, light attraction (flares/lanterns pull Bloom creatures), factions (crabs vs gulls vs Bloom), tide reactions.
- **Tide gameplay**: elevation map; water depth = tide − elevation. <0.25 walk, <0.6 wade (slow), deeper swim (no attacks, stamina drains → swept to last beacon). Channels flood first and cut routes. Bell tolls at the turn.
- **Town**: bed (rest/skip), Tally (crates/shop), Brannock (upgrades), kitchen (cook fish/crops → buffs), Pip (pets), tavern (cards, name-boards), seawall build sockets (ballista, oil trench, lamp-lure, barricade), farm plots (grow per tide), notice board, Ring.
- **Side systems** (ship only if good): defence ✔ core; fishing ✔ small; pet companion (otter/crab/puffin: follows, fights, fetches, grows by feeding, one trick each); card game "Tidelines" (original, 3-lane, creature cards from first kills, tavern opponents); farming (6 plots); PvP Ring.
- **Co-op**: local drop-in (any pad/keyboard), shared camera with leash; online host-authoritative world, client-authoritative own player (instant feel), client-side hit claims, defender-side i-frame confirm, snapshots 20 Hz + interpolation. Transports: trystero (WebRTC) and BroadcastChannel (same-origin test). Room codes.
- **Save**: `localStorage["wrecklight:save"]`, versioned, <500 kB, autosave on events + interval.
- **Agent support**: `window.wrecklight` API (state(), describe(), step(), goto(), high-level commands, autoplay), `?agent=1`, dist/AGENTS.md, story-complete notice in DOM/title/console/API.

## 5. Art + tech
- **Stack**: TypeScript, Bun bundler, custom WebGL2 renderer, DOM UI, Web Audio synth, trystero. No engine.
- **Pixel art pipeline** (Dead Cells–style): characters, creatures and props are small procedural 3D models (SDF primitives with smooth blends + bone rigs + procedural animation) **baked at build time** by `tools/bake` into palette-indexed, outlined, no-AA sprites, 8 directions, with a per-pixel depth channel. Hand-picked hue-shifted ramps. Runtime palette rows for variants (player colours, elites, tiers).
- **Renderer**: low-res virtual framebuffer (~270–300 px tall, integer scale, sub-pixel smooth scroll). Pass 1: procedural pixel ground + tide water shader (world-space, type/elevation textures). Pass 2: depth-buffered sprites (baked per-pixel depth → exact occlusion, burial, wading). Pass 3: shadows/FX/particles. Pass 4: light buffer (ambient by time, lights, lighthouse beam) composited with banded/dithered quantisation. DOM HUD above.
- **Sim**: pure TS, no DOM, deterministic fixed step → runs headless in Bun for bot playthroughs and balance tests. Zones (overworld + interiors). Spatial hash. Event bus → renderer/audio/UI/net.
- **Audio**: all synthesised (SFX recipes + generative music moods: town, ebb, flood, combat, boss; ambience by tide).
- **PWA**: manifest (fullscreen, landscape), service worker (relative scope, versioned `wrecklight:` cache), icons baked.
- **Layout**: `src/sim` (world, entities, combat, ai, items, story, tide), `src/render`, `src/ui`, `src/audio`, `src/net`, `src/input`, `tools/bake`, `tools/build.ts`, `tools/test` (bot + playwright), `dist/`.

## 6. Process
1. Research (design + tech briefs via sub-agents) → fold findings into this plan.
2. Build order: bake pipeline → renderer → player feel → world/tide → enemies/AI → loot/progression/UI → story → audio → save/PWA → co-op local → online → defence → side systems → endgame.
3. Loop (every milestone): build → headless bot playthrough + screenshot QA → fix → commit/push → update WORKLOG + GOALS scores.
4. Blind judge sub-agent (no access to plan, only dist/ + AGENTS.md, compares against acclaimed indie/AAA bar) at ~hours 5, 7, 9, 10.5; every finding triaged; redo anything weak.
5. Final hours: perf profiling, every-menu bug sweep, screenshots, size check, clean-clone build check.
