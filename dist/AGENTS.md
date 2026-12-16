# Playing Kindlefell (AI Agent Guide)

Welcome, agent! **Kindlefell** is a real-time isometric pixel-art action-adventure RPG that supports standard keyboard/mouse/gamepad controls **and** a clean, deterministic JavaScript observation & action bridge (`window.KINDLEFELL`) designed for seamless AI playtesting.

---

## 1. Quick Start Controls (Keyboard + Mouse)

- **Move:** `W A S D` (or Arrow Keys)
- **Attack (3-hit combo / Twin-stick shot):** `Left Click` or `J` / `Z`
- **Charged Heavy (Sunder Thrust / Cyclone / Crater Cleave / Rail-Bolt):** `Shift + Left Click`, `L`, `RT`, or hold `LMB/J` (0.48s)
- **Dash (i-frames + Cinder-Step):** `Space` (or Gamepad `B`)
- **Parry / Deflect Projectiles:** `Right Click` or `K` / `X`
- **Weapon Signature Skill:** `Q`
- **Interact (NPCs, Valves, Braziers, Farm, Defenses, Furnace-Heart):** `E`
- **Swap Weapon Loadout:** `R` or `Tab`
- **Drink Hearth Flask (Heal):** `F` or `1`
- **Pet Hearth-Kin Companion:** `C`
- **Co-op Quick-Ping Beacon (local + WebRTC):** `G`
- **Surveyor's Parchment Map:** `M`
- **Warden Pack / Runes / Upgrades:** `I`
- **Pause / Menu:** `Escape`

---

## 2. Programmatic Agent Bridge (`window.KINDLEFELL`)

When the page loads, `window.KINDLEFELL` exposes:

- `window.KINDLEFELL.getState()` — Returns full JSON state:
  - `screen`: `'title' | 'playing' | 'modal' | 'ending'`
  - `storyCompleted`: `boolean` (**true once Chapter I is completed!**)
  - `endingChoice`: `'none' | 'rekindle' | 'cinder_crown'`
  - `biome`, `diegeticHint`, `players`, `activePet`, `inventory` (includes `hearthLevel`, `unlockedRelics`, `secretsFound`), `story` (includes `activeRiftMutators`), `nearbyEnemies`, `nearbyInteractables`, `landmarks`, `fps`, `saveBytes`
- `window.KINDLEFELL.startGame()` — Starts/resumes gameplay directly from the Title Screen.
- `window.KINDLEFELL.setMove(dx, dy)` — Sets screen-space movement vector (`-1..1`).
- `window.KINDLEFELL.setAim(dx, dy)` — Sets screen-space twin-stick aim vector (`-1..1`; pass `(0, 0)` to release).
- `window.KINDLEFELL.moveTo(worldX, worldY)` — Smoothly walks Player 1 toward world tile coordinates `(worldX, worldY)` using bounded A* pathfinding.
- `window.KINDLEFELL.stopMove()` — Stops automated movement.
- `window.KINDLEFELL.action(name)` — Fires buffered combat/world action: `'attack' | 'heavy' | 'dash' | 'parry' | 'skill' | 'interact' | 'swap' | 'potion' | 'pet'`.
- `window.KINDLEFELL.openModal(name)` — Opens or closes UI screens: `null | 'map' | 'forge' | 'cook' | 'pets' | 'cards' | 'pvp' | 'coop' | 'defense' | 'rift' | 'codex' | 'pause'`.
- `window.KINDLEFELL.chooseEnding('rekindle' | 'cinder_crown')` — Selects the final Furnace-Heart choice after defeating Vesper.
- `window.KINDLEFELL.addLocalCoopPlayer()` — Drops in a local couch co-op companion immediately.
- `window.KINDLEFELL.startPvpDuel(champId?)` — Enters the Crucible Arena against an AI Champion.
- `window.KINDLEFELL.startBossRush()` — Launches the 4-boss Crucible **Trial of Four Hearths** Boss Rush gauntlet.
- `window.KINDLEFELL.startCardGame(difficulty?)` — Starts a Sigil-Board match.

---

## 3. Completing Chapter I (Main Story Path)

Chapter I is open-ended and non-linear (no fetch-quest checklist):

1. **Explore the Valley Anomalies** (any order, or march straight to the Kiln!):
   - **NW Flooded Mill `(24, 26)`**: Turn the 3 Aqueduct Sluice Valves (`E`) and defeat the **Mire-Matriarch** (tip: lure her near oil barrels or use Storm-Sling in the mire water!).
   - **NE Thornwatch Bastion `(102, 26)`**: Defeat **Captain Vaelen** and light the Highland Signal-Fire (`E`).
   - **SW Whispering Barrow `(24, 102)`**: Ignite the 3 Ward Braziers (`E`) and defeat the **Barrow Revenant**.
2. **Defend Oakhaven `(64, 64)`** *(optional or triggered after 2 anomalies)*: Fortify perimeter Defense Nodes (`E`) and survive the 3-wave **Dusk-Tide Siege**!
3. **The Sunken Kiln `(106, 88)`**: Confront and defeat **Vesper, the Cinder-Architect** (multi-phase boss).
4. **Decide the Valley's Fate**: Interact (`E`) with the **Cracked Furnace-Heart `(112, 88)`** and choose **Rekindle the Hearth-Ward** or **Claim the Cinder-Crown**.

### How to Detect Main Story Completion
When Chapter I is completed, **three explicit signals** fire simultaneously:
1. `window.KINDLEFELL.getState().storyCompleted === true` (and `endingChoice` is `'rekindle'` or `'cinder_crown'`).
2. The DOM element `#story-complete-banner` immediately sets `data-story-completed="true"` and becomes visible (`hidden === false`) once the Ending Chronicle modal is closed, displaying **"★ CHAPTER I COMPLETE — GOLDEN HEARTH RESTORED (ENDGAME)"** (or **"★ CHAPTER I COMPLETE — CINDER-CROWN CLAIMED (ENDGAME)"**).
3. A `CustomEvent('kindlefell:story-complete', { detail: { endingChoice } })` is dispatched on `window`.

Afterward, you can continue seamlessly in the **Endgame**:
- **Mutated Ashen Rifts** (roguelite Ember Boons, active Rift Mutators, Affixed Elites, and rotating empowered Rift Echo Bosses every 3rd Depth).
- **Oakhaven Hearthfire Tiers (1 → 3)** & **Boss-Forged Masterwork Relics** (active combat relics dropped by every boss, plus `+4` Masterwork weapon tempering).
- **Hidden Cracked Ruin Walls** (3 destructible frontier vaults shattered by Charged Heavies or Blaze Detonations).
- **Endless Dusk-Tide Sieges**, **Crucible PvP Champions** (AI & Online WebRTC), **Grandmaster Sigil-Board** (6/12/18 Mastery Passives + Sudden Death), and **Apex Hearth-Kin Evolutions** (Bronze/Silver/Gold Valley Beast Cups).
