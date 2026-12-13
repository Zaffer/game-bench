# Ashen Crown: The Shattered Vale

A browser-based, installable fullscreen PWA demo of a **real-time isometric pixel-art hybrid roguelike / action-adventure RPG**, built to load directly from **GitHub Pages** as static files with relative paths (`id: "ashen-crown"`).

Play seamlessly on **mobile, desktop, ultrawide monitors (21:9 / 32:9), and large-screen TVs**, with **full controller support**, **localStorage-only isolated saves (<100 KB)**, **farming & base defense building**, **local couch co-op & WebRTC multiplayer**, and a first-class **AI Agent API** (see [AGENTS.md](./AGENTS.md)).

---

## Core Gameplay & Inspirations

- **Diablo & Path of Exile**: Fast, juicy real-time ARPG combat with loot beams, Magic/Rare/Legendary/Mythic affixes, **Socketed Active Skill Runes + Support Runes**, a **15-node Constellation Passive Tree** with build-defining Keystones and free respecs, and infinitely scaling **Procedural Endgame Ashen Rifts** with dungeon modifiers and Elite affixes.
- **Final Fantasy & Zelda**: A complete, self-contained **Chapter I story arc** across 5 seamlessly connected open-world biomes (*Havenbrook Sanctuary*, *Whispering Woods*, *Moonwell Marsh*, *Ironridge Quarry*, and *The Sunken Spire*), with NPC dialogue choices, cuttable bushes/pots, a 3-Brazier fire puzzle, and a triumphant Epilogue leading into Endgame.
- **The Witcher & Elder Scrolls**: Low-adrenaline exploration and progression loops — **Herbalism & Mining**, **Alchemy** (Beastbane & Spectral Weapon Oils, Elixirs, Feasts), **Blacksmithing & Tempering**, a **Bestiary** with monster weaknesses & Bounty Contracts, and a relaxing **Fishing mini-game**.
- **Elden Ring & Lords of the Fallen**: Deliberate combat layer featuring **Stamina Dodge Rolls with i-frames**, **Timed Parry & Posture-Break Ripostes** with slow-mo hitstop & rumble, **Wayshrines** for resting & fast travel, and the **Astral Lantern (`[L]`)** that shifts into **Spectral Sight** to reveal hidden bridges, invisible chests, and veil-bound Wraiths.
- **World of Warcraft & DotA 2**: Active 4-skill cooldown rotation, Mana & Shield management, **Elemental Reactions** (*Chill + Shock = Shatter*, *Burn + Whirlwind = Firestorm*, *Chill + Fire = Melt*), and **PvP Duel Arena** trials.
- **Pokemon & Monster Rancher**: Capture weakened wild **Spirit Familiars** with Spirit Bells or hatch eggs at Pip's Ranch, bring your active Familiar into the open world (auto-looting gold, fighting, and casting `[Z]` companion skills), **Train / Feed / Evolve** them at the Ranch, and fight in the **Pet Battle Arena**.
- **Minecraft & Fallout (Havenbrook Homestead)**: Plant, water, and harvest crops (*Sunwheat*, *Emberroot*, *Moonpetal*, *Starbloom*) on 6 farm plots, build & upgrade **Base Defense** structures (*Ironwood Barricades*, *Flame Brazier Turrets*, *Frost Obelisks*, *Arcane Tesla Pylons*, *Hearth Healing Beacons*) along Havenbrook's eastern Bastion, and trigger escalating **Live Raid Waves**!
- **Crown & Ember (In-Game TCG)**: Collectible 3-lane tactical trading card game with 20 cards, Deck Builder, Tavern Booster Packs, and 3 AI challenger tiers.
- **Multiplayer & PvP**: Local 2-player **Couch Co-op** + online **WebRTC (Trystero)** / local multi-tab BroadcastChannel Co-op & PvP rooms.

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
| Interact / Talk / Capture / Fish / Farm | `E` / `Enter` | `A` / `✕` | ✋ Button |
| Menus (Gear, Skills, Craft, Homestead, Pets, Cards, Map, Quests, Save/Exit) | `I`, `U`, `C`, `Y`, `P`, `G`, `M`/`Tab`, `O`, `Esc` | `Start` / `Select` (`LB`/`RB` switch tabs) | Top-Right HUD Icons |

---

## Hosting, Saves & Exit

- **Shared-Origin Isolation**: Every `localStorage` key, Service Worker cache, BroadcastChannel, and Trystero app ID is strictly prefixed with `ashen-crown:`.
- **LocalStorage Saves (<100 KB)**: Progress auto-saves to `localStorage` under `ashen-crown:save_slot_0..2`, loads automatically on startup, and only modifies or clears its own `ashen-crown:` keys.
- **Exit**: Available on the Title Screen, top-right HUD (`🚪`), and System Menu (`Esc`), navigating cleanly to site root `"/"`.
- **AI Agent Instructions**: See [AGENTS.md](./AGENTS.md).

---

## Local Development & Automated Testing

```bash
python3 -m http.server 4173
bun run tests/playtest.mjs
```
