# Lanternfall: notes for AI agents

Lanternfall is a browser game: a real-time isometric pixel-art action RPG with roguelike dungeons. Everything is static files with no build step. Open `index.html` over HTTP, for example `python3 -m http.server`, then visit `http://localhost:8000/`.

You can play in two ways:

1. **The JavaScript agent API.** This is the recommended way and is described below.
2. **Real inputs.** Keyboard, mouse, gamepad and touch all work. The full key list is at the end.

## Quick start (agent API)

The API lives at `window.lanternfall.agent`. `window.lanternfallAgent` is an alias.

```js
const A = window.lanternfall.agent;
A.help();                                 // prints this API summary
await A.newGame('Ash', 'vanguard');       // 'vanguard' | 'ranger' | 'arcanist'; or: await A.continueGame()
A.state();                                // observation JSON (see below)
A.act({ moveTo: [96.5, 97.8], frames: 120 });   // walk toward a world tile coordinate for 2 seconds
A.act({ interact: true, frames: 2 });           // talk / open / use the object shown in state().interactNow
A.menu();                                 // when a dialog or menu is open: its text + clickable items
A.choose('Next');                         // click a menu item by its text (substring) or index
```

Each `act()` applies an intent for `frames` simulation frames. There are 60 frames per second. The game keeps running in real time unless you pause it:

```js
A.pause(true);              // freeze the real-time loop
await A.step(30);           // advance exactly 30 frames, returns state()
A.pause(false);
```

### act() fields

| field | meaning |
| --- | --- |
| `move: [dx, dy]` | Move in a **screen** direction. `[0,-1]` is up and `[1,0]` is right. |
| `moveTo: [x, y]` | Walk straight toward **world tile** coordinates. Stops when it arrives. |
| `aim: [x, y]` / `aimAt: id` | Aim at a world point, or at an entity id from `state().enemies`. |
| `attack: true` | Hold basic attack for the duration. |
| `skill: 0..3` | Cast the skill in that slot once, on the first frame. |
| `hold: {skill: n}` | Keep a skill button held. This is for Vanguard's *Bulwark* block. |
| `dodge: true` | Dodge-roll once, in the `move` direction if given. |
| `interact`, `flare`, `flask`, `pet` | One-shot actions: use, Lantern Flare, drink a flask, companion special. |
| `frames` / `ms` | How long the intent lasts. The default is 30 frames. |

### state() highlights

- `player`: position, hp, focus, level, talent points, skills (with `ready` and `cd`), dodge charges, `flareCd`, `flasks`.
- `enemies[]`: the nearest 12, each with `id`, `name`, `x`, `y`, `dist`, `hp`, `elite`, `boss`, `state`, `shrouded` and `staggered`.
- `telegraphs[]`: incoming attacks as **ground shapes** (`circle`, `cone`, `line`, `ring`), with `remaining` seconds. Move out of them, or dodge through them when `remaining` is about 0.3.
- `quest`: the tracker lines. `questMarker` gives the objective's world position and distance.
- `interactables[]` lists what is nearby. `interactNow` is what `interact` would use this frame.
- `menu` and `menuItems`: set when a dialog or panel is open. Gameplay is paused while a non-HUD menu is open.

## How to win (Chapter One)

1. Talk to **Elder Maren** at the Great Lantern in the village centre (around 96, 97). Then talk to **Captain Ostrow** at the east gate (109, 91.5) and clear the three Thornlings outside the gate.
2. Recover the three **Ember Hearts**. Each one is in a rift dungeon guarded by a boss:
   - Whisperwood rift at (166, 46): the **Thornmother**. Recommended level 3 or higher.
   - Sunken Fen rift at (40, 162): **Grulmog the Bog King**. Recommended level 6 or higher.
   - Cinder Peaks rift at (166, 166): **Ashwing**. Recommended level 9 or higher.

   A rift is a series of rooms. Clear a room, then step through a door; the symbol on each door shows its reward (✦ boon, $ gold, ▲ gear, ♥ heal, ! elite). Boons last for that run only.
3. After each boss, pick up the Heart and bring it to the **Great Lantern** (`interact` beside it).
4. After two Hearts, talk to **Hobb the Builder** (101, 109). Build defences using **Build Defenses**, then ring the **Siege Bell** (102.5, 111.5) and survive 5 waves.
5. When all three Hearts are in the Lantern and the siege is won, the **Gloam Veil** at (64, 64) opens. Enter the **Hollow Spire** at (40, 40) and defeat **Sera**. That completes the chapter.
6. The endgame follows: Deep Rifts (the obelisk at 96, 104), Gloam Nights (the bell), the card and pet championships, and bounties.

## Combat tips for bots

- Red, purple or orange ground shapes fill up and then hit. Leave them, or dodge (`dodge: true` plus `move`) when they are almost full. A dodge timed in the last 0.2 s is a *perfect dodge*: it slows time and guarantees your next hit crits.
- A **shrouded** enemy takes 70% less damage. Use `flare: true` when it is within about 3 tiles.
- Enemies have **poise** (the yellow bar). Heavy hits and reactions break it, and a staggered foe takes +50% damage.
- **Elemental reactions** follow these rules:
  - Fire on a frozen or chilled foe gives *Melt*.
  - Storm on a burning foe, or fire on a shocked one, gives *Overload*.
  - Frost on a wet foe gives *Freeze*.
  - Storm on a wet foe gives *Conduct*.
  - A heavy hit on a frozen foe gives *Shatter*.
- Use the `flask` when hp drops below about 40%. Waystones refill flasks, and kills slowly refill them too.
- When `player.talentPoints > 0`, open `A.open('talents')` and `choose()` a talent node. `A.open('hero')` opens the inventory; **Equip best** equips upgrades automatically.

## Controls (real input)

Keyboard and mouse:

| Key | Action |
| --- | --- |
| WASD | Move |
| Mouse | Aim |
| LMB | Attack |
| RMB or 1, Q, E, R | Skills |
| Space | Dodge |
| F | Interact |
| C | Lantern Flare |
| V | Flask |
| G | Pet special |
| I / T / L / M | Inventory / talents / journal / map |
| Esc | Menu |

Gamepad (standard mapping):

| Button | Action |
| --- | --- |
| Left stick | Move |
| Right stick | Aim (auto-aim when idle) |
| A | Attack or interact |
| X, Y, RB, RT | Skills |
| B | Dodge |
| LT | Flare |
| LB | Flask |
| D-pad | Inventory, talents, journal, pet |
| View | Map |
| Menu | Pause |

In menus, use the D-pad or stick to move, A to confirm, B to go back, and LB/RB to switch tabs.

Touch uses a virtual stick on the left and buttons on the right.

## Code map

- `src/main.js`: boot and the fixed-timestep loop (`tick`, `step`).
- `src/game.js`: world setup, rewards, XP, interaction, death and saving.
- `src/player.js`, `src/skills.js`, `src/combat.js`: hero, skills, talents, and the damage, status and reaction pipeline.
- `src/mobs.js`, `src/bosses.js`: monster AI, telegraphs and bosses.
- `src/overworld.js`, `src/rift.js`, `src/level.js`: world generation, rift rooms, collision and pathfinding.
- `src/story.js`: quests and dialogue.
- `src/pets.js`, `src/cards.js`, `src/farm.js`, `src/siege.js`: side systems.
- `src/net.js`: online play over trystero. Add `?` and choose *Same-device test* in the lobby to test with BroadcastChannel.
- `src/agent.js`: this API.

Save data is a single localStorage key, `lanternfall:save`; settings are in `lanternfall:settings`.
