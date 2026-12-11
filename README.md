# Ashen Crown: The Shattered Vale

A browser-based, installable fullscreen PWA demo of a **real-time isometric pixel-art hybrid roguelike / action-adventure RPG**, built to run directly from **GitHub Pages** with zero build step.

Play seamlessly on **mobile, desktop, ultrawide monitors (21:9 / 32:9), large-screen TVs**, with **full controller support**, **cross-device save transfer**, **local couch co-op & WebRTC multiplayer**, and a first-class **AI Agent API** (`window.ASHEN_AGENT`).

---

## Core Gameplay & Inspirations

- **Diablo & Path of Exile**: Fast, juicy real-time ARPG combat with loot beams, Magic/Rare/Legendary/Mythic affixes, **Socketed Active Skill Runes + Support Runes**, a **15-node Constellation Passive Tree** with build-defining Keystones and free respecs, and infinitely scaling **Procedural Endgame Ashen Rifts** with dungeon modifiers and Elite affixes.
- **Final Fantasy & Zelda**: A complete, self-contained **Chapter I story arc** across 5 seamlessly connected open-world biomes (*Havenbrook Sanctuary*, *Whispering Woods*, *Moonwell Marsh*, *Ironridge Quarry*, and *The Sunken Spire*), with NPC dialogue choices, cuttable bushes/pots, a 3-Brazier fire puzzle, and a triumphant Epilogue leading into Endgame.
- **The Witcher & Elder Scrolls**: Low-adrenaline exploration and progression loops — **Herbalism & Mining**, **Alchemy** (Witcher-style Beastbane & Spectral Weapon Oils, Elixirs, Fish Stew), **Blacksmithing & Tempering**, a **Bestiary** with monster weaknesses & Bounty Contracts, and a relaxing **Fishing mini-game**.
- **Elden Ring & Lords of the Fallen**: Deliberate combat layer featuring **Stamina Dodge Rolls with i-frames**, **Timed Parry & Posture-Break Ripostes** with slow-mo hitstop & rumble, **Wayshrines** for resting & fast travel, and the **Astral Lantern (`[L]`)** that shifts into **Spectral Sight** to reveal hidden bridges, invisible chests, and veil-bound Wraiths.
- **World of Warcraft & DotA 2**: Active 4-skill cooldown rotation, Mana & Shield management, **Elemental Reactions** (*Chill + Shock = Shatter*, *Burn + Whirlwind = Firestorm*, *Chill + Fire = Melt*), and **PvP Duel Arena** trials.
- **Pokemon & Monster Rancher**: Capture weakened wild **Spirit Familiars** with Spirit Bells or hatch eggs at Pip's Ranch, bring your active Familiar into the open world (auto-looting gold, fighting, and casting `[Z]` companion skills), **Train / Feed / Evolve** them at the Ranch, and fight in the **Pet Battle Arena**.
- **Crown & Ember (In-Game TCG)**: Collectible 3-lane tactical trading card game with 20 cards, Deck Builder, Tavern Booster Packs, and 3 AI challenger tiers.
- **Multiplayer & PvP**:
  - **Local Couch Co-op**: Shared-screen 2-player mode with dynamic dual-hero camera (Gamepad #2 or Numpad).
  - **Online WebRTC (Trystero P2P)** + local multi-tab BroadcastChannel sync for Co-op rooms, PvP duels, and P2P Save Sync.

---

## Controls

| Action | Keyboard + Mouse | Gamepad (Xbox / PS) | Touch |
|---|---|---|---|
| Move | `WASD` / Arrows / Left-Click or Hold | Left Stick / D-Pad | Virtual Left Stick |
| Basic Attack | `Space` / `J` / Click Enemy | `X` / `□` | ⚔ Button |
| Dodge Roll (i-frames) | `Shift` / `K` | `B` / `○` | 💨 Button |
| Timed Parry | `T` / Right-Click | `LB` / `L1` | 🛡 Button |
| Active Skills 1–4 | `1–4` / `Q R F V` | `RB` / `RT` / `LT` / `R3` | Skill Buttons |
| Healing Flask | `H` / `5` | `Y` / `△` | 🧪 Button |
| Astral Lantern (Spectral Sight) | `L` | `D-Pad Up` | 🏮 Button |
| Companion Pet Skill | `Z` | `D-Pad Down` | Skill Bar |
| Interact / Talk / Capture / Fish | `E` / `Enter` | `A` / `✕` | ✋ Button |
| Menus (Gear, Skills, Craft, Pets, Cards, Map, Quests, Save) | `I`, `U`, `C`, `P`, `G`, `M`/`Tab`, `O`, `Esc` | `Start` / `Select` (`LB`/`RB` switch tabs) | Top-Right HUD Icons |

---

## Cross-Device Save Transfer

Open **Save Sync (`Esc` or 💾)** from the title screen or in-game to:
1. **Copy / Paste a checksummed Save Code** (`ASHEN1:<CRC16>:<payload>`)
2. **Copy a Direct Transfer URL** (`#save=...`) that auto-imports on any device
3. **Download / Upload a `.ashen.json` file**
4. **Push directly over a WebRTC Room** to another connected device

---

## AI Agent Playability (`window.ASHEN_AGENT`)

The game exposes a clean, structured observation and control API on `window.ASHEN_AGENT`:

```js
// Inspect structured game state (player, stats, quest, nearby enemies/telegraphs, props, modals)
const state = window.ASHEN_AGENT.getState();

// List currently valid commands
window.ASHEN_AGENT.getActions();

// Execute actions cleanly
window.ASHEN_AGENT.act('startNewGame');
window.ASHEN_AGENT.act('interact', 'elder_rowan');
window.ASHEN_AGENT.act('selectDialogue', 0);
window.ASHEN_AGENT.act('toggleLantern');
window.ASHEN_AGENT.act('moveTo', 38, 36);
window.ASHEN_AGENT.act('useSkill', 0);
window.ASHEN_AGENT.act('parry');
```

---

## Local Development & Automated Testing

Serve the repository root with any static HTTP server:

```bash
python3 -m http.server 4173
```

Run the full automated Chapter I + Endgame playthrough and performance benchmark with Bun:

```bash
bun run tests/playtest.mjs
```
