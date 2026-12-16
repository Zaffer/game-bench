# KINDLEFELL — Master Design & Architecture Plan

**Game ID:** `kindlefell`  
**Title:** Kindlefell  
**Tagline:** *"The ancient Kiln beneath the valley is cracking—rekindle Oakhaven's wards, uncover the Architect's betrayal, and survive the Ash-Tide alone or with friends."*  
**Session Start:** 2026-12-15 23:20 EST  
**12-Hour Target Window:** 2026-12-15 23:20 EST → 2026-12-16 11:20 EST

---

## 1. Core Vision & Pillar Synthesis

Kindlefell is a real-time, isometric, handcrafted pixel-art open-world action-adventure RPG set in an autumnal dark-frontier valley. It fuses:
- **Diablo II/IV & Path of Exile II**: Visceral isometric combat, distinct weapon move-sets, transformative socketable Skill Runes, tactile loot & crafting, dark atmospheric lighting.
- **The Witcher 3 & Morrowind**: Mature grounded frontier setting, blade oils/preparations, minimal non-cliché dialogue, diegetic navigation via landmarks & Surveyor's Parchment, investigative non-fetch-quest storytelling.
- **Zelda: Breath of the Wild & Final Fantasy VIII**: Simulationist elemental chemistry (Fire, Oil, Water, Frost, Lightning, Ash-Miasma), open-ended problem solving, and **Sigil-Board** (a razor-sharp 3×3 tactical card game with Same/Plus/Elemental rules & Card Distilling).
- **Elden Ring & Lords of the Fallen**: Deliberate readable telegraphs, crisp parry/riposte stagger, i-frame dodge canceling, multi-phase signature bosses.
- **World of Warcraft & DotA 2**: Cohesive co-op synergy (taunt/aggro, healing shrines, combo setups), readable ability kits, and skill-based Crucible PvP duels.
- **Minecraft & Fallout 4**: Oakhaven Homestead farming, hearth cooking, and real defensive base-building (watchtowers, flame braziers, frost wards, spike barricades, oil traps) tested in live Dusk-Tide siege raids.
- **Pokemon Red & Monster Rancher**: Adorable **Hearth-Kin** companion beasts (*Ember-Fox*, *Moss-Toad*, *Lantern-Owl*, *Cinder-Hound*) that add warmth and cuteness, respond to petting/feeding, train in quick micro-drills, evolve into apex battle forms, fight alongside you, and guard your homestead.

---

## 2. World Geography & Non-Fetch-Quest Story (Chapter I: The Quiet Hearth)

A seamless **160 × 160 isometric tile open world** organized into 6 organic, landmark-guided regions (no glowing GPS arrows—navigation uses roads, signposts, rising smoke columns, signal fires, sound cues, and an in-world Surveyor's Parchment):

1. **Oakhaven Outpost (Center)** — Your lived-in frontier homestead anchored by the flickering Hearthfire. Contains Bram's Forge, Mira's Survey Table, the Apothecary Kettle, 8 Tilled Farm Plots, the Beast Pen (Hearth-Kin training & petting), the Sigil-Board Tavern Hearth, the Sparring Circle (Crucible PvP), and 12 Tactical Defense Build-Nodes encircling the perimeter.
2. **Amber Birchwoods & Crossroads (South & Central Paths)** — Sun-dappled autumn birch forest with wild berry groves, puddles, dry reed beds, hunting Ash-Hound packs, ruined wayshrines, and hidden rune caches.
3. **The Flooded Mill & Blackwater Marsh (North-West)** — Sluice aqueducts clogged by cinder-silt, toxic mire-pools, conductive shallow water, and the **Mire-Matriarch**. *Player agency*: repair aqueduct valves OR shatter the calcified dam with fire/frost chemistry, and lure the Matriarch into electrified water. Clearing it purifies the water, accelerates Oakhaven crops, and reveals the **First Ward-Sigil** (evidence of sabotage).
4. **Thornwatch Bastion (North-East Crags)** — High-ground timber-and-stone watchkeep occupied by Iron-Covenant deserters with shield vanguards, flanking skirmishers, hilltop arbalests, and **Captain Vaelen**. *Player agency*: storm the gate, breach the cistern wall with oil/fire, or duel Vaelen directly. Reclaiming it lights the Highland Signal-Fire, rescues a rare Hearth-Kin companion, and yields the **Covenant Ledger** exposing Architect Vesper.
5. **The Whispering Barrow (South-West Ruins)** — Ancient megalithic crypt with a diegetic brazier-alignment puzzle, patrolling Spectral Wardens, the **Barrow Revenant**, and the **Ashen Rift Obelisk** (gateway to roguelite trials). Unlocks the **Resonance Key** and True-Silver tempering.
6. **The Sunken Kiln Caldera (East)** — Scorched basalt fissure pulsing with subterranean magma vents, cracked ward pillars, and **Vesper, the Cinder-Architect** (multi-phase final boss with magma pillars, ember turrets, cooling water-vent interactions, and phase-2 Cinder-Form).

### Story Structure & Climax
- Players can explore anomalies in any order (or dare to enter the Kiln early!).
- Resolving at least 2 anomalies (or approaching the Kiln seal) triggers the **Dusk-Tide Siege on Oakhaven**: a thrilling action + tower-defense raid where your built walls, turrets, oil traps, and stationed Hearth-Kin actively fight beside you!
- Surviving the siege opens the Kiln Vault for the climactic duel against **Vesper**.
- Victory presents a diegetic final choice at the Furnace-Heart (**Rekindle the Hearth-Ward** vs **Claim the Cinder-Crown**), plays an evocative epilogue, fires the official **Chapter I Complete** banner + `window.KINDLEFELL` completion state, and seamlessly unlocks the **Endgame**:
  - **Ashen Rifts** (endless procedural roguelite gauntlets with mutators & mythic runes)
  - **Endless Siege Waves** (escalating Oakhaven defense raids)
  - **Crucible Arena PvP** (1v1/2v2/FFA local, WebRTC online, or vs 4 Smart AI Champions)
  - **Grandmaster Sigil-Board** (18-card collection & hidden masters)
  - **Apex Hearth-Kin Evolutions**

---

## 3. Ultra-Low-Latency Combat & Game Feel Architecture

- **Fixed 60Hz deterministic simulation** (`dt = 1/60`) with render interpolation and zero-allocation hot paths.
- **120ms Input Buffer**: Pressing attack, dodge, parry, or skill slightly before recovery ends executes on the exact first legal frame.
- **Cancel Windows**: Light attacks cancel into Dash or Parry on hit-confirm or late recovery.
- **Crisp Hitstop**: 35ms (light), 65ms (heavy/crit), 95ms (perfect parry / boss stagger / elemental detonation) with micro-shake and white/amber silhouette flash.
- **Perfect Parry & Poise/Stagger**: Timed Right-Click / `L` / `LB` deflects melee and reflects projectiles back at senders, draining enemy posture to trigger an audible bell-clang stagger opening for a devastating Riposte!
- **4 Distinct Weapons** (with instant 2-slot hot-swap):
  1. *Ashblade* (Longsword: balanced 3-hit cleave + lunge finisher + wide parry window)
  2. *Ember-Knives* (Twin Daggers: blazing fast flurry + bleed stacks + blink-backstab)
  3. *Warden Halberd* (Polearm: long sweeping arcs + armor-piercing thrust + posture break)
  4. *Storm-Sling* (Twin-Stick Runic Crossbow: 360° manual aim, rapid bolts, charged piercing shock-shot)
- **Socketable Skill Runes** (transform abilities—not flat stat bloat):
  - *Cinder-Step* (Dash ignites an oil/fire trail)
  - *Frost-Aegis* (Parry unleashes a freezing nova)
  - *Chain-Spark* (Charged attacks arc lightning across wet enemies & your pet!)
  - *Bramble-Nova* (Skill drops snaring thorn-vines)
  - *Vampiric Ember* (Ripostes heal you and nearby co-op allies)
  - *Twin-Echo* (Abilities trigger a delayed spectral echo)
- **Elemental Chemistry Simulation**:
  - Surfaces & entities carry elemental states (`WET`, `OILED`, `BURNING`, `FROSTED`, `SHOCKED`, `ASHED`).
  - `OIL + FIRE` → **Blaze Explosion** (high burst + lingering flames spreading across dry grass).
  - `WATER + LIGHTNING` → **Arc Chain** (conducts through puddles, stunning all wet foes).
  - `FROST + HEAVY/FIRE` → **Thermal Shatter** (massive posture & percent-HP burst).
  - `WATER + FIRE` → **Steam Cloud** (breaks ranged enemy line-of-sight & cools magma hazards).

---

## 4. Intelligent Non-Beeline Enemy AI

- **Squad Director**: Groups nearby enemies into coordinated squads with an active aggressor budget (max 2 simultaneous frontline attackers so combat stays fair and readable).
- **Dynamic Roles**:
  - *Vanguard*: Advances with raised shield, blocks frontal light hits, executes telegraphed cleaves.
  - *Flanker*: Calculates 90–130° orbital steering vectors to circle behind the player while Vanguard engages, striking during player recovery.
  - *Marksman/Hexer*: Queries spatial cover/high-ground offsets, keeps optimal range, telegraphs bright glint lines before firing, retreats if rushed.
  - *Horn-Caller*: Stays behind front line, buffs allies or rallies stragglers—high priority interrupt target.
- **Utility Micro-Decisions**: Scores retreat/heal when wounded, side-stepping hazards (avoids walking blindly into your fire unless knocked in!), investigating lures/sounds, and wildlife ecology (Ash-Hounds stalk wild stags/boars and fear open torches at night).

---

## 5. Visual Craft & Pixel Art Pipeline

- **Cohesive 48-Color Master Palette** (*Autumnal Gothic Hearth*): warm candlelight golds, burnt birch oranges, damp slate blues, mossy olive greens, oxidized iron, twilight indigo shadows, cinder-violet corruption.
- **Deterministic High-Craft Pixel-Art Atlas Builder** (`scripts/build-assets.ts`): Generates crisp, multi-frame, hue-shifted, dark-outlined pixel-art PNG sprite sheets (`32x16` iso tiles, `32x48` characters/enemies with 4-dir Idle/Run/Attack/Dash/Hurt animations, multi-tile buildings/trees/ruins/bosses, cute Hearth-Kin sprites, and 18 illustrated Sigil-Board cards) plus emissive glow masks.
- **Virtual Integer-Snapped Pixel Framebuffer + Dynamic Lighting**:
  - Crisp nearest-neighbor scaling (`image-rendering: pixelated`), integer-snapped camera coordinates (zero pixel swimming).
  - Quantized 2D dynamic lighting (flickering torches, braziers, player lantern, spell flashes, lightning, ambient time-of-day grading) + atmospheric weather particles (drifting autumn leaves, rising embers, rain + puddle ripples, marsh mist).

---

## 6. Multiplayer, Platform Support, Save & Agent Spec

- **Couch Co-op (1–4 Players)**: Instant drop-in/drop-out! P1 uses Keyboard+Mouse or Gamepad 0; P2–P4 join anytime by pressing `Start`/`A` on any controller (or P2 split-keyboard `Arrows + Numpad/IJKL` toggle in Co-op drawer!). Dynamic shared isometric camera smoothly zooms/pans to frame all players with gentle edge leashing and fast co-op revive (stand near downed ally to rekindle them).
- **Online WebRTC Co-op & PvP**: Powered by `trystero` (prefixed `kindlefell:room:<code/>`) with host-authoritative simulation sync, local input prediction, smooth remote interpolation, plus manual SDP Offer/Answer copy-paste fallback.
- **Adaptive Responsive Design**:
  - *Ultrawide (21:9 / 32:9)*: Dynamically expands horizontal virtual viewport width—zero stretching, more panoramic world view!
  - *Large TV / 4K*: Crisp integer pixel scaling + bold high-contrast diegetic HUD + 100% gamepad menu navigation.
  - *Mobile / Touch*: Auto-detected virtual left thumbstick + right twin-stick aim/attack pad + tactile Dash/Parry/Skill/Interact buttons, fullscreen toggle, PWA installable manifest & scoped service worker (`./sw.js`).
- **Storage & Hosting**:
  - All localStorage keys, Cache Storage names, and WebRTC/Broadcast channels strictly prefixed with `kindlefell:`.
  - Save payload serialized as compact JSON in `localStorage['kindlefell:save']`, strictly enforced < 500 kB (target < 30 kB).
  - `dist/game.json`, `dist/manifest.webmanifest`, `dist/sw.js`, `dist/screen1.jpg`, `dist/screen2.jpg`, `dist/screen3.jpg` (1280×720), `dist/AGENTS.md`.
  - Exit button in Title & Pause menu navigates to `"/"`.
- **Agent Playability (`dist/AGENTS.md`)**:
  - Exposes `window.KINDLEFELL` with clean read-only state inspection (`getState()`), action helpers, and explicit `storyCompleted: boolean` + `endingChoice` + DOM badge `#story-complete-banner` when Chapter I finishes.

---

## 7. 12-Hour Continuous Iteration Plan & Blind Judge Loop

- **Cycle 0 (Hr 0.0–0.5)**: Research, branch claim (`kindlefell`), design plan, build/test tooling scaffold.
- **Cycle 1 (Hr 0.5–2.0)**: Vertical slice & core foundation — pixel-art atlas builder, WebGL2/Canvas2D crisp iso renderer + dynamic lighting, ultra-tight player combat/movement/parry/dash, elemental chemistry, synthesized WebAudio.
- **Cycle 2 (Hr 2.0–3.5)**: Full open world (6 biomes, landmarks, environmental puzzles), Squad Director + Utility AI (10+ enemies), 4 multi-phase bosses, complete Chapter I story arc + epilogue + agent bridge.
- **Cycle 3 (Hr 3.5–5.0)**: All 4 deeply integrated secondary pillars — Hearth-Kin pets (petting/feeding/training/evolution/combat), Oakhaven Homestead (farming/cooking/base defense + Dusk-Tide Siege), Sigil-Board TCG (18 cards, rules, AI, distilling), Crucible PvP (local/online/4 smart AI bots), Endgame Rifts.
- **Cycle 4 (Hr 5.0–6.0)**: Couch Co-op (multi-gamepad + drop-in camera + revive), Online WebRTC (`trystero` + SDP), Mobile touch controls, PWA manifest/SW, `dist/AGENTS.md`, `dist/game.json`, automated Playwright playtest harness + **Blind Critical Judge Evaluation #1**.
- **Cycle 5–9 (Hr 6.0–10.5)**: Heavy iterative overhaul cycles driven directly by **Blind Critical Judge #1, #2, #3, #4** & live **`browser` subagent playtesting** — willing to heavily redo pixel art sprites/tiles, lighting/shaders, combat feel/hitboxes/VFX, enemy AI behavior, audio/music richness, UI/UX clarity, story pacing, and co-op balance until EVERY rubric category scores ≥ 9.3/10!
- **Cycle 10–11 (Hr 10.5–12.0)**: Deep performance profiling (60fps lock across viewports), exhaustive bug sweep across every single menu/screen/interaction/viewport (mobile, 1280×720, ultrawide, 4K TV), capture 3 jaw-dropping 1280×720 promo screenshots (`screen1/2/3.jpg`), final Blind Judge Audit, clean-clone `bun install && bun run build` verification, final commit & push!
